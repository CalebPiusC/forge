import type { ErrorCode } from '@forge/types'

/**
 * The provider error taxonomy (ADR-0027 §4, provider-interface-spec §4).
 *
 * Eight kinds, closed. A ninth refusal — an unsupported capability — is a
 * *decision* taken before a request exists, not a provider failure, so it is
 * represented as an error code with no kind (see `unsupportedCapability`).
 */

/** The closed set of classified provider failures. */
export const PROVIDER_ERROR_KINDS = [
  'auth',
  'rate-limited',
  'timeout',
  'unavailable',
  'invalid-request',
  'content-filter',
  'not-configured',
  'unknown',
] as const

export type ProviderErrorKind = (typeof PROVIDER_ERROR_KINDS)[number]

/** What the orchestrator should do with a failure. */
export type RetryDecision =
  { readonly retry: false } | { readonly retry: true; readonly honourRetryAfter: boolean }

/**
 * How one kind maps onto the rest of the system.
 *
 * This is **data**, not a `switch`, so a test can enumerate every kind and prove
 * the mapping is total. A kind added without a mapping fails that test rather
 * than failing at runtime inside a request.
 */
export interface ProviderErrorMapping {
  /** HTTP status returned to the browser. */
  readonly status: number
  /** The stable code carried in the API error envelope. */
  readonly code: ErrorCode
  /** Whether the resilience decorator may retry, and on what terms. */
  readonly retry: RetryDecision
  /**
   * Whether the failure is worth telling the developer to fix configuration.
   * Drives the message chosen by the route layer, not the provider layer.
   */
  readonly actionable: boolean
}

/**
 * The single source of truth for kind → status → code → retry.
 *
 * The statuses and codes are copied from provider-interface-spec §4 verbatim.
 * `auth`, `invalid-request`, `content-filter`, `not-configured` and `unknown`
 * are never retried; retrying a revoked key or a malformed request only makes
 * the failure slower.
 */
export const PROVIDER_ERROR_MAPPING: Readonly<
  Record<ProviderErrorKind, ProviderErrorMapping>
> = {
  auth: {
    status: 409,
    code: 'PROVIDER_AUTH_FAILED',
    retry: { retry: false },
    actionable: true,
  },
  'rate-limited': {
    status: 429,
    code: 'PROVIDER_RATE_LIMITED',
    retry: { retry: true, honourRetryAfter: true },
    actionable: false,
  },
  timeout: {
    status: 504,
    code: 'PROVIDER_TIMEOUT',
    retry: { retry: true, honourRetryAfter: false },
    actionable: false,
  },
  unavailable: {
    status: 503,
    code: 'PROVIDER_UNAVAILABLE',
    retry: { retry: true, honourRetryAfter: false },
    actionable: false,
  },
  'invalid-request': {
    status: 502,
    code: 'PROVIDER_REQUEST_REJECTED',
    retry: { retry: false },
    actionable: false,
  },
  'content-filter': {
    status: 422,
    code: 'PROVIDER_CONTENT_FILTERED',
    retry: { retry: false },
    actionable: false,
  },
  'not-configured': {
    status: 409,
    code: 'PROVIDER_NOT_CONFIGURED',
    retry: { retry: false },
    actionable: true,
  },
  unknown: {
    status: 502,
    code: 'PROVIDER_FAILED',
    retry: { retry: false },
    actionable: false,
  },
}

/**
 * A provider failure, already classified.
 *
 * Two properties are load-bearing for security (NFR-024, ADR-0026 §5):
 *
 * 1. **The provider's own message is never stored.** It can echo the request,
 *    which contains project content, and it can echo headers. `message` here is
 *    a fixed, safe sentence chosen from the kind.
 * 2. **There is no field that could hold a credential.** That is why this class
 *    has no `cause`/`details` passthrough. A raw error is logged (redacted) at
 *    the transport layer; it does not travel with this object.
 */
export class ProviderError extends Error {
  readonly kind: ProviderErrorKind
  readonly code: ErrorCode
  readonly status: number
  /** Seconds to wait, only when the provider supplied a usable value. */
  readonly retryAfterSeconds: number | undefined
  /** Provider and model, for correlating a log line without exposing content. */
  readonly providerId: string | undefined
  readonly modelId: string | undefined

  constructor(
    kind: ProviderErrorKind,
    options: {
      retryAfterSeconds?: number
      providerId?: string
      modelId?: string
    } = {},
  ) {
    super(SAFE_MESSAGES[kind])
    this.name = 'ProviderError'
    this.kind = kind
    const mapping = PROVIDER_ERROR_MAPPING[kind]
    this.code = mapping.code
    this.status = mapping.status
    this.retryAfterSeconds = options.retryAfterSeconds
    this.providerId = options.providerId
    this.modelId = options.modelId
  }

  /** Whether the resilience decorator may retry this failure. */
  get retryable(): boolean {
    return PROVIDER_ERROR_MAPPING[this.kind].retry.retry
  }

  /** A log-safe representation. Contains no provider text and no credential. */
  toLogContext(): Record<string, string | number> {
    return {
      kind: this.kind,
      code: this.code,
      status: this.status,
      ...(this.retryAfterSeconds !== undefined
        ? { retryAfterSeconds: this.retryAfterSeconds }
        : {}),
      ...(this.providerId !== undefined ? { providerId: this.providerId } : {}),
      ...(this.modelId !== undefined ? { modelId: this.modelId } : {}),
    }
  }
}

/**
 * Messages safe to show a developer.
 *
 * Fixed strings, chosen per kind, never derived from provider output. Each one
 * says what to do next or states that nothing was saved, because "nothing was
 * written" is the property the developer most needs to trust (NFR-011,
 * ADR-0028 §4).
 */
const SAFE_MESSAGES: Readonly<Record<ProviderErrorKind, string>> = {
  auth: 'The provider refused the API key. Check it in provider settings.',
  'rate-limited': 'The provider is rate limiting requests. Try again shortly.',
  timeout: 'The provider took too long to respond. Nothing was saved.',
  unavailable: 'The provider could not be reached. Approved work is unaffected.',
  'invalid-request': 'The provider rejected the request. Nothing was saved.',
  'content-filter': 'The provider declined to answer this request.',
  'not-configured': 'No provider is configured. Choose one in provider settings.',
  unknown: 'The provider request failed. Nothing was saved.',
}

/**
 * A capability refusal: the selected model cannot perform the operation.
 *
 * Kept out of `ProviderError` because **no request was made**. Conflating it
 * with `invalid-request` would suggest the provider rejected something, when in
 * fact FORGE refused before sending (provider-interface-spec §7, finding F7).
 */
export class CapabilityError extends Error {
  readonly code: ErrorCode = 'PROVIDER_CAPABILITY_UNSUPPORTED'
  readonly status = 409

  constructor(
    readonly capability: Capability,
    readonly providerId: string,
    readonly modelId: string,
  ) {
    super(
      `The selected model (${providerId}/${modelId}) cannot ${CAPABILITY_LABELS[capability]}.`,
    )
    this.name = 'CapabilityError'
  }
}

/** The capabilities a request can require, and therefore a model can lack. */
export const CAPABILITIES = ['structuredOutput', 'streaming'] as const

export type Capability = (typeof CAPABILITIES)[number]

const CAPABILITY_LABELS: Readonly<Record<Capability, string>> = {
  structuredOutput: 'produce schema-constrained output',
  streaming: 'stream responses',
}

/**
 * Normalise anything a provider threw into one of the eight kinds.
 *
 * **Total**: every input maps to a kind, and this function never throws. That
 * totality is what lets the retry decorator work without knowing any provider.
 *
 * The input is `unknown` on purpose. Adapters call this from inside a `catch`
 * block where the thrown value could be an `AbortError`, a `TypeError` from
 * `fetch`, a plain object, or a string. Guessing from the *shape* is the only
 * thing available at this layer; adapters that have richer information (an HTTP
 * status, a provider error code) convert it to the appropriate kind themselves
 * rather than relying on this fallback.
 *
 * `AbortError`/`TimeoutError` become `timeout` because that is the only reason
 * this codebase aborts (see `http.ts` in P2). A caller that aborts for another
 * reason should throw its own classified error instead.
 */
export function classifyError(error: unknown): ProviderErrorKind {
  if (error instanceof ProviderError) return error.kind
  if (error instanceof CapabilityError) return 'invalid-request'

  if (isAbortLike(error)) return 'timeout'

  if (error instanceof TypeError) return 'unavailable'

  return 'unknown'
}

/**
 * Recognise the abort shape without depending on the DOM `DOMException` type,
 * which is not in this package's `lib`.
 */
function isAbortLike(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false
  const name = (error as { name?: unknown }).name
  return name === 'AbortError' || name === 'TimeoutError'
}

/**
 * Build a `ProviderError` from anything thrown during a provider call.
 *
 * `override` lets an adapter that knows better supply the kind — for example a
 * 401 response is `auth` regardless of how the HTTP client surfaced it.
 */
export function toProviderError(
  error: unknown,
  override?: ProviderErrorKind,
  context: { retryAfterSeconds?: number; providerId?: string; modelId?: string } = {},
): ProviderError {
  if (error instanceof ProviderError && override === undefined) return error
  return new ProviderError(override ?? classifyError(error), context)
}
