import type { ProviderErrorKind } from './errors.js'
import type { CanonicalSchema, FinishReason, ProviderId, WireProtocol } from './types.js'

/**
 * The provider port (ADR-0007 as amended by ADR-0027).
 *
 * Five rules shaped this file, each of which removed something:
 *
 * 1. **Only what FORGE uses** — four members, not a provider SDK surface.
 * 2. **No provider nouns** — no brand, no model family. A provider name appears
 *    in the registry and in an adapter file, nowhere here.
 * 3. **Data in, events out** — no callbacks, no emitters, no inheritance.
 * 4. **Failure is a typed throw**, never a sentinel event a caller can forget
 *    to check.
 * 5. **Nothing here knows about HTTP, keys, config or the database.**
 *
 * Amended from ADR-0007's original sketch:
 * - `usage(completion)` is removed. It was a method taking the completion as its
 *   only argument, which is a field with extra steps. `Completion.usage` holds it.
 * - `maxContextTokens` is removed from the capability descriptor. It is a
 *   property of the *model*, not the wire protocol, and lives in the registry
 *   (see `types.ts` `ModelDefinition`).
 */

/** A message in the conversation. Roles are FORGE's; adapters map them. */
export interface ChatMessage {
  readonly role: 'user' | 'assistant'
  readonly content: string
}

/**
 * One generation request, fully resolved.
 *
 * `model` is an exact identifier, never a family or an alias, because it is
 * recorded on the artefact (FR-080) and must be reproducible.
 *
 * There is no `apiKey` field and no `signal` field. The key travels out of band
 * in `AdapterContext` so it cannot be captured in a request object that is
 * logged or stored (ADR-0026 §2). Cancellation and deadlines belong to the HTTP
 * layer, so adapters never own abort semantics.
 */
export interface ProviderRequest {
  /** Exact model identifier. Never a family, alias or "latest" tag. */
  readonly model: string
  /** Rendered from a versioned template (ai-architecture §10). */
  readonly systemPrompt: string
  readonly messages: readonly ChatMessage[]
  /** Canonical schema for the envelope. Dialect compatibility is checked before use. */
  readonly responseSchema: CanonicalSchema
  /** Hard ceiling on generated tokens. Required by some providers; always sent. */
  readonly maxOutputTokens: number
  /** 0–2. Omitted means "provider default", which is not the same as 0. */
  readonly temperature?: number
}

/** Token accounting for one completion. */
export interface Usage {
  readonly inputTokens: number
  readonly outputTokens: number
  /**
   * The part of `inputTokens` served from a provider cache. Zero when the
   * provider reports no cache, not `undefined`: "no cache used" and "no cache
   * concept" are not worth distinguishing to the caller.
   */
  readonly cachedInputTokens: number
  /**
   * Absent, never zero, when no price is known (ADR-0027 §Cost). A local model
   * is free; an unpriced cloud model is unknown. Those are different facts.
   */
  readonly estimatedCostUsd?: number
}

/** The result of one successful generation. */
export interface Completion {
  readonly providerId: ProviderId
  readonly model: string
  readonly text: string
  readonly usage: Usage
  /**
   * Why generation stopped. `length` means the output was truncated, which must
   * be surfaced rather than allowed to look like a schema failure — a truncated
   * JSON body produces a confusing validation error otherwise.
   */
  readonly finishReason: FinishReason
  /** Provider-side request id, for support correlation without exposing content. */
  readonly providerRequestId?: string
  readonly latencyMs: number
}

/** What an adapter yields. Text arrives incrementally, then exactly one `done`. */
export type ProviderEvent =
  | { readonly type: 'text-delta'; readonly text: string }
  | { readonly type: 'done'; readonly completion: Completion }

/**
 * A credential, held as an opaque handle rather than a string.
 *
 * This exists so that no request, domain type or response can carry a secret
 * (ADR-0026 §2). Properties are not enumerable and `toJSON` returns only
 * non-secret metadata, so an accidental `JSON.stringify` cannot leak it.
 *
 * `reveal()` is called in exactly one place — the outbound header builder in
 * `http.ts` — and a test asserts that. See `credentials/PENDING` in the roadmap:
 * the implementation lands with P8; this is the contract only.
 */
export interface CredentialHandle {
  /** Reveals the secret. Only the HTTP header builder may call this. */
  reveal(): string
  /** Log-safe identity: provider id plus the last four characters. */
  readonly fingerprint: string
}

/**
 * Per-call context, supplied by the layer above the adapter.
 *
 * Never serialised, never stored. `fetch` is injected so every adapter test can
 * run without a socket (ADR-0027 §Tests).
 */
export interface AdapterContext {
  /** `null` when the provider needs no credential (Ollama). */
  readonly credential: CredentialHandle | null
  readonly baseUrl: URL
  /** Injected for tests; production passes the global `fetch`. */
  readonly fetch: typeof globalThis.fetch
  /** Per-attempt deadline, applied by the HTTP layer. */
  readonly timeoutMs: number
  /**
   * The caller's cancellation, forwarded rather than interpreted.
   *
   * This does **not** contradict the rule that adapters never own abort
   * semantics: the adapter does not decide when to abort, it only passes this
   * to the transport so a request already in flight stops when the layer above
   * gives up. Without it, cancellation could not reach `fetch` at all, because
   * the adapter is what builds the `TransportRequest` that carries the signal.
   *
   * It lives on `AdapterContext` and not on `ProviderRequest` because a request
   * is a data object that may be logged or stored, and a signal is neither.
   *
   * Absent means "no caller cancellation" — the deadline still applies.
   */
  readonly signal?: AbortSignal
}

/**
 * Properties of the **wire protocol**.
 *
 * These answer "can this protocol express X?", never "does this model support
 * X?". That question is answered by `ModelDefinition` in the registry, and every
 * runtime decision reads the model entry (review finding F7). An OpenAI-
 * compatible endpoint can carry a schema while a specific model behind it
 * cannot; asking the adapter would give the wrong answer.
 */
export interface WireCapabilities {
  readonly structuredOutput: boolean
  readonly streaming: boolean
  readonly discovery: boolean
  /** False only for local providers. Absence of a credential is a normal state. */
  readonly requiresCredential: boolean
}

/**
 * The port every adapter implements.
 *
 * Three members. `providerId`, `wire` and `capabilities` are data; `stream` and
 * `classifyError` are the behaviour. There is no `usage()` and no `health()`;
 * both are specified elsewhere and would widen the surface for no benefit.
 */
export interface ProviderAdapter {
  readonly providerId: ProviderId
  /** The protocol this adapter speaks. One adapter per protocol, not per brand. */
  readonly wire: WireProtocol
  readonly capabilities: WireCapabilities

  /**
   * Perform one generation: exactly one network attempt.
   *
   * Contract:
   * - Yields `text-delta` events as text arrives, then exactly one `done`.
   * - On failure, throws `ProviderError`. Never yields an error event.
   * - **Never retries.** Retry is a decorator (ADR-0027 §6).
   * - Never logs, never reads config, never writes.
   */
  stream(request: ProviderRequest, context: AdapterContext): AsyncIterable<ProviderEvent>

  /**
   * Map anything thrown or returned into FORGE's closed taxonomy.
   *
   * Must be **total**: every input maps to a kind, never throws. That totality
   * is what lets the retry decorator work without knowing any provider.
   */
  classifyError(error: unknown): ProviderErrorKind
}
