import { ProviderError } from './errors.js'
import type {
  AdapterContext,
  ProviderAdapter,
  ProviderEvent,
  ProviderRequest,
  WireCapabilities,
} from './ports.js'
import type { ProviderId } from './types.js'

/**
 * An in-process provider for tests.
 *
 * Exists so the orchestrator and the resilience decorator can be tested end to
 * end without a socket, a key or an installed model. It is **not** a mock: it
 * implements the real `ProviderAdapter` port, which means the tests exercise the
 * same contract every adapter will satisfy. If the orchestrator works against
 * this, it works against a provider.
 *
 * Deliberately reusable rather than test-local: the conformance suite (P11) and
 * the orchestrator tests share it, and duplicating it would let the two drift.
 *
 * ## What it can simulate
 *
 * - a successful stream, in one or more deltas;
 * - a failure before any output (retryable and non-retryable kinds);
 * - a failure *after* output (the case retry must never repeat);
 * - a hang, for timeout and cancellation tests;
 * - arbitrary latency between events.
 *
 * Every scripted response is consumed in order, so one instance can model
 * "fails twice, then succeeds" without special-casing.
 */

/** One scripted outcome. */
export type FakeStep =
  /** Emit these deltas, then a `done` built from `text` (defaults to the join). */
  | {
      readonly type: 'success'
      readonly deltas?: readonly string[]
      readonly text?: string
    }
  /** Emit these deltas, then throw — the "failed after visible output" case. */
  | {
      readonly type: 'fail-after-output'
      readonly deltas: readonly string[]
      readonly kind?: ProviderErrorKindName
    }
  /** Throw immediately, before any event. */
  | {
      readonly type: 'fail'
      readonly kind?: ProviderErrorKindName
      readonly retryAfterSeconds?: number
    }
  /** Never resolve: exercises deadlines and cancellation. */
  | { readonly type: 'hang' }

type ProviderErrorKindName =
  | 'auth'
  | 'rate-limited'
  | 'timeout'
  | 'unavailable'
  | 'invalid-request'
  | 'content-filter'
  | 'not-configured'
  | 'unknown'

/** What the fake records about one call, without recording any content. */
export interface FakeCall {
  readonly model: string
  readonly timeoutMs: number
  readonly hadSignal: boolean
  readonly systemPromptLength: number
  readonly messageCount: number
}

export interface FakeProviderOptions {
  /** Outcomes consumed in order. The last one repeats if calls exceed steps. */
  readonly script: readonly FakeStep[]
  readonly providerId?: ProviderId
  readonly capabilities?: Partial<WireCapabilities>
  /** Milliseconds to wait between deltas. Zero by default so tests are fast. */
  readonly deltaDelayMs?: number
}

export interface FakeProvider extends ProviderAdapter {
  /** Every call made so far, in order. */
  readonly calls: readonly FakeCall[]
  /** How many times `stream` was invoked. */
  readonly callCount: number
  /** Reset the script cursor and the call log. */
  reset(script?: readonly FakeStep[]): void
}

/**
 * Build a fake adapter.
 *
 * `capabilities` defaults to a fully capable adapter; override to test the
 * capability refusal path without needing a disabled real provider.
 */
export function createFakeProvider(options: FakeProviderOptions): FakeProvider {
  const providerId = options.providerId ?? 'ollama'
  const deltaDelayMs = options.deltaDelayMs ?? 0
  const calls: FakeCall[] = []
  let script = [...options.script]
  let cursor = 0

  const capabilities: WireCapabilities = {
    structuredOutput: true,
    streaming: true,
    discovery: true,
    requiresCredential: false,
    ...options.capabilities,
  }

  const adapter: FakeProvider = {
    providerId,
    wire: 'ollama',
    capabilities,

    get calls() {
      return calls
    },
    get callCount() {
      return calls.length
    },
    reset(next?: readonly FakeStep[]) {
      if (next) script = [...next]
      cursor = 0
      calls.length = 0
    },

    async *stream(
      request: ProviderRequest,
      context: AdapterContext,
    ): AsyncIterable<ProviderEvent> {
      calls.push({
        model: request.model,
        timeoutMs: context.timeoutMs,
        hadSignal: context.signal !== undefined,
        systemPromptLength: request.systemPrompt.length,
        messageCount: request.messages.length,
      })

      if (script.length === 0) {
        throw new Error('fake provider was called with an empty script')
      }
      // The last step repeats, so "always fails" needs one step, not a guess at
      // how many attempts the policy will make.
      const step = script[Math.min(cursor, script.length - 1)]
      cursor += 1
      if (!step) throw new Error('unreachable: empty script')

      switch (step.type) {
        case 'hang': {
          // Resolve never. The caller's signal is what ends this, which is the
          // behaviour under test.
          await new Promise<void>((_resolve, reject) => {
            const signal = context.signal
            if (!signal) return
            if (signal.aborted) {
              reject(abortShaped())
              return
            }
            signal.addEventListener('abort', () => reject(abortShaped()), {
              once: true,
            })
          })
          return
        }

        case 'fail': {
          throw new ProviderError(step.kind ?? 'unavailable', {
            ...(step.retryAfterSeconds !== undefined
              ? { retryAfterSeconds: step.retryAfterSeconds }
              : {}),
            modelId: request.model,
          })
        }

        case 'fail-after-output': {
          for (const delta of step.deltas) {
            await wait(deltaDelayMs, context.signal)
            yield { type: 'text-delta', text: delta }
          }
          throw new ProviderError(step.kind ?? 'unavailable', {
            modelId: request.model,
          })
        }

        case 'success': {
          const deltas = step.deltas ?? []
          for (const delta of deltas) {
            await wait(deltaDelayMs, context.signal)
            yield { type: 'text-delta', text: delta }
          }
          yield {
            type: 'done',
            completion: {
              providerId,
              model: request.model,
              text: step.text ?? deltas.join(''),
              usage: { inputTokens: 0, outputTokens: 0, cachedInputTokens: 0 },
              finishReason: 'stop',
              latencyMs: 0,
            },
          }
          return
        }
      }
    },

    classifyError(error: unknown) {
      if (error instanceof ProviderError) return error.kind
      const name = (error as { name?: string } | null)?.name
      if (name === 'AbortError' || name === 'TimeoutError') return 'timeout'
      return 'unknown'
    },
  }

  return adapter
}

/** An error shaped like a real abort, without depending on the DOM type. */
function abortShaped(): Error {
  const error = new Error('aborted')
  error.name = 'AbortError'
  return error
}

/** Await a delay, rejecting if the caller aborts. Zero avoids a timer entirely. */
function wait(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) return Promise.reject(abortShaped())
  if (ms <= 0) return Promise.resolve()
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    timer.unref?.()
    function onAbort(): void {
      clearTimeout(timer)
      reject(abortShaped())
    }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}
