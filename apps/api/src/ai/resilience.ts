import { PROVIDER_ERROR_MAPPING, toProviderError } from './errors.js'
import type {
  ProviderAdapter,
  ProviderEvent,
  ProviderRequest,
  AdapterContext,
} from './ports.js'

/**
 * The resilience decorator (ADR-0027 §5, provider-interface-spec §6).
 *
 * Retry is a decorator over the port so that adapters stay single-attempt and
 * the policy is decided — and tested — in exactly one place. An adapter that
 * retried internally would make this policy unknowable from the outside and
 * would multiply attempts.
 *
 * ## What may be retried
 *
 * **Only what `PROVIDER_ERROR_MAPPING` says.** The mapping in `errors.ts` is the
 * sole source of retryability; this file deliberately re-derives nothing. If a
 * future kind is retryable, adding it there is enough. That is the reason the
 * mapping carries `retry` as data rather than the code carrying a `switch`.
 *
 * Concretely, retryable: `rate-limited`, `timeout`, `unavailable`.
 * Never retryable: `auth`, `invalid-request`, `content-filter`,
 * `not-configured`, `unknown`. Retrying a revoked key or a malformed request
 * only makes the same failure slower.
 *
 * ## Three bounds, all required
 *
 * 1. **Attempts** — `maxAttempts`, counting the first.
 * 2. **Total elapsed time** — `totalBudgetMs` covers the attempts *and* the
 *    delays between them. Three attempts of sixty seconds is not a sixty second
 *    budget.
 * 3. **First output** — once a `text-delta` has been handed to the caller, the
 *    stream is committed and no retry may happen. A retry after visible output
 *    would duplicate text, which is worse than a failure.
 *
 * ## Cancellation
 *
 * The caller's signal is checked before each attempt and aborts a pending
 * backoff immediately, so cancelling does not have to wait out a delay. An
 * aborted call surfaces as `timeout` through `classifyError`, matching the
 * transport: this codebase aborts for deadlines and for the developer pressing
 * stop, and both read to the caller as "no answer arrived".
 */

/** Retry policy. Defaults are the ones specified in provider-interface-spec §6. */
export interface ResiliencePolicy {
  /** Total attempts including the first. Must be >= 1. */
  readonly maxAttempts: number
  /** First backoff, doubled per attempt before jitter. */
  readonly baseDelayMs: number
  /** Ceiling for a single backoff, before the total budget is applied. */
  readonly maxDelayMs: number
  /** Wall-clock ceiling for the whole call, attempts and delays included. */
  readonly totalBudgetMs: number
}

/** The specified defaults, exported so a caller can widen them deliberately. */
export const DEFAULT_RESILIENCE_POLICY: ResiliencePolicy = {
  maxAttempts: 3,
  baseDelayMs: 250,
  maxDelayMs: 8_000,
  totalBudgetMs: 60_000,
}

/** Injected so tests never sleep for real. */
export interface ResilienceDependencies {
  /** Monotonic milliseconds. Defaults to `Date.now`. */
  readonly now?: () => number
  /** Abortable sleep. Defaults to a real timer that rejects on abort. */
  readonly sleep?: (ms: number, signal?: AbortSignal) => Promise<void>
  /** Jitter source in [0, 1). Defaults to `Math.random`. */
  readonly random?: () => number
  /** Injected for tests; carries policy decisions out without a logger. */
  readonly log?: (event: RetryLogEvent) => void
}

/** One retry decision, shaped so a log line cannot carry request content. */
export interface RetryLogEvent {
  readonly event: 'provider-retry' | 'provider-retry-exhausted'
  readonly kind: string
  readonly attempt: number
  /** Delay before the next attempt. Absent on exhaustion. */
  readonly delayMs?: number
  /** Elapsed milliseconds at the time of the decision. */
  readonly elapsedMs?: number
}

/**
 * Wrap an adapter with retry.
 *
 * The returned adapter is a drop-in `ProviderAdapter`: same `providerId`, `wire`
 * and `capabilities`, same stream contract. Callers cannot tell whether they
 * hold a retrying adapter, which is what lets tests use the bare fake and
 * production use the wrapped one.
 */
export function withResilience(
  adapter: ProviderAdapter,
  policy: ResiliencePolicy = DEFAULT_RESILIENCE_POLICY,
  dependencies: ResilienceDependencies = {},
): ProviderAdapter {
  assertPolicy(policy)
  const now = dependencies.now ?? Date.now
  const sleep = dependencies.sleep ?? abortableSleep
  const random = dependencies.random ?? Math.random

  return {
    providerId: adapter.providerId,
    wire: adapter.wire,
    capabilities: adapter.capabilities,

    async *stream(
      request: ProviderRequest,
      context: AdapterContext,
    ): AsyncIterable<ProviderEvent> {
      const startedAt = now()
      // The caller's cancellation arrives on `AdapterContext.signal`. The
      // adapter does not interpret it — it forwards it to the transport — but
      // the decorator needs it too, to abort a pending backoff and to avoid
      // starting an attempt nobody is waiting for.
      const signal = context.signal

      for (let attempt = 1; ; attempt += 1) {
        throwIfAborted(signal)

        const elapsed = now() - startedAt
        if (elapsed >= policy.totalBudgetMs) {
          // Out of time before the attempt even starts: report it as a timeout,
          // which is what the caller experienced.
          emit(dependencies.log, {
            event: 'provider-retry-exhausted',
            kind: 'timeout',
            attempt: attempt - 1,
            elapsedMs: elapsed,
          })
          throw toProviderError(new Error('budget exhausted'), 'timeout')
        }

        const remaining = policy.totalBudgetMs - elapsed

        // ---- one attempt -------------------------------------------------
        let delivered = false
        try {
          for await (const event of adapter.stream(request, {
            ...context,
            timeoutMs: Math.min(context.timeoutMs, remaining),
          })) {
            if (event.type === 'text-delta') delivered = true
            yield event
          }
          return
        } catch (error) {
          const providerError = toProviderError(error)

          // A failure after output has been seen can never be retried: the
          // caller already holds part of the answer (ADR-0027 §5).
          if (delivered) throw providerError

          const mapping = PROVIDER_ERROR_MAPPING[providerError.kind]
          if (!mapping.retry.retry) throw providerError

          if (attempt >= policy.maxAttempts) {
            emit(dependencies.log, {
              event: 'provider-retry-exhausted',
              kind: providerError.kind,
              attempt,
              elapsedMs: now() - startedAt,
            })
            throw providerError
          }

          // ---- decide the delay -------------------------------------------
          const serverHint = mapping.retry.honourRetryAfter
            ? providerError.retryAfterSeconds
            : undefined

          const backoff = jitteredBackoff(
            policy,
            attempt,
            random(),
            serverHint !== undefined ? serverHint * 1_000 : undefined,
          )

          const elapsedNow = now() - startedAt
          const budgetLeft = policy.totalBudgetMs - elapsedNow

          // Waiting must leave time for an attempt; a delay that consumes the
          // whole remaining budget is not a retry, it is a slower failure.
          if (backoff >= budgetLeft) {
            emit(dependencies.log, {
              event: 'provider-retry-exhausted',
              kind: providerError.kind,
              attempt,
              elapsedMs: elapsedNow,
            })
            throw providerError
          }

          emit(dependencies.log, {
            event: 'provider-retry',
            kind: providerError.kind,
            attempt,
            delayMs: backoff,
            elapsedMs: elapsedNow,
          })

          try {
            await sleep(backoff, signal)
          } catch (sleepError) {
            // A cancelled delay is a cancelled call. Classify it here so the
            // caller never sees a bare AbortError, and never sees it as an
            // unretryable `unknown`.
            throw toProviderError(sleepError, 'timeout')
          }
        }
      }
    },

    classifyError(error: unknown) {
      return adapter.classifyError(error)
    },
  }
}

/**
 * Exponential backoff with full jitter (provider-interface-spec §6.5).
 *
 * The uncapped value doubles per attempt; the server's `retry-after` replaces it
 * when larger, because a provider that says "wait 30 s" is not helped by our
 * 250 ms. Full jitter — a uniform draw from `[0, delay]` — is what prevents a
 * set of clients that failed together from retrying together.
 *
 * The result is always capped by `maxDelayMs` so a pathological `retry-after`
 * cannot push a single wait beyond the configured ceiling; the total budget
 * decides whether even that fits.
 */
function jitteredBackoff(
  policy: ResiliencePolicy,
  attempt: number,
  draw: number,
  serverHintMs?: number,
): number {
  const exponential = policy.baseDelayMs * 2 ** (attempt - 1)
  const target = Math.min(policy.maxDelayMs, Math.max(exponential, serverHintMs ?? 0))
  // `draw` is in [0, 1); clamp defensively so a bad injected source cannot
  // produce a negative or oversized delay.
  const clamped = Math.min(Math.max(draw, 0), 0.999_999)
  return Math.round(target * clamped)
}

/**
 * A real, abortable sleep.
 *
 * Rejects with an `AbortError`-shaped error so `classifyError` maps it to
 * `timeout` without the decorator needing a special case.
 */
function abortableSleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve()
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError())
      return
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    // Never keep the process alive just for a retry delay.
    timer.unref?.()

    function onAbort(): void {
      clearTimeout(timer)
      reject(abortError())
    }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

function abortError(): Error {
  const error = new Error('aborted')
  error.name = 'AbortError'
  return error
}

/**
 * Fail fast when the caller has already given up.
 *
 * Throws a classified `ProviderError` rather than a bare `AbortError` so the
 * caller sees the same `timeout` kind the transport would produce. Every failure
 * leaving this decorator is a `ProviderError`; that is what lets the layer above
 * match on kind without special cases.
 */
function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw toProviderError(abortError(), 'timeout')
  }
}

function emit(log: ResilienceDependencies['log'], event: RetryLogEvent): void {
  if (!log) return
  try {
    log(event)
  } catch {
    // Logging must never turn a handled failure into an unhandled one.
  }
}

/** A policy that cannot work is a programming error, not a runtime condition. */
function assertPolicy(policy: ResiliencePolicy): void {
  if (!Number.isInteger(policy.maxAttempts) || policy.maxAttempts < 1) {
    throw new RangeError('maxAttempts must be an integer >= 1')
  }
  for (const key of ['baseDelayMs', 'maxDelayMs', 'totalBudgetMs'] as const) {
    if (!Number.isFinite(policy[key]) || policy[key] < 0) {
      throw new RangeError(`${key} must be a non-negative number`)
    }
  }
}
