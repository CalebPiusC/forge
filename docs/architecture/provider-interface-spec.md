# Provider interface specification

This document specifies the exact interface between FORGE and an AI provider. It
is the contract that adapters implement, the orchestrator calls, and tests
substitute. It is **not** an implementation: no file in this document has been
created in the repository.

**Status:** proposed, pending approval. Implements ADR-0007 as amended by
ADR-0027. Design context in
[ai-provider-architecture.md](ai-provider-architecture.md).

**Scope.** Transport-level contract only. The prompt, the context pack, the
validation stages and the draft write are specified by ADR-0006, ADR-0008 and
ai-architecture §§5–6 and are referenced, not restated.

## 1. Design rules for this interface

Five rules, each of which removed something from the interface:

1. **Only what FORGE uses.** Four members, not a provider SDK surface.
2. **No provider nouns.** The interface mentions no provider, no brand, no
   model family. A provider name appears only in a registry entry and in an
   adapter file.
3. **Data in, events out.** Requests are plain data. Responses are a stream of
   typed events. There are no callbacks, no emitters, no inheritance.
4. **Failure is a typed throw, not a sentinel event.** A failed generation is an
   exception carrying a normalised kind, never a `{ error }` variant that a
   caller can forget to check.
5. **Nothing here knows about HTTP, keys, config or the database.** Those belong
   to the layer above and below. An adapter is a pure translation.

## 2. Types

All types below live in `apps/api/src/ai/ports.ts`. The JSON-schema types live in
the shared contract package (§7).

```ts
/** A provider FORGE can be configured to use. */
type ProviderId = 'openai' | 'anthropic' | 'gemini' | 'groq' | 'openrouter' | 'ollama'

/**
 * The wire protocol an adapter speaks — not the brand.
 * openai-compatible serves OpenAI, Groq and OpenRouter.
 */
type WireProtocol = 'openai-compatible' | 'anthropic' | 'gemini' | 'ollama'
```

```ts
interface ProviderRequest {
  /** Fully resolved model identifier. Never a family or an alias. */
  readonly model: string
  /** Rendered from a versioned template (ai-architecture §10). */
  readonly systemPrompt: string
  /** Conversation. `assistant` and `user` map to provider role names inside the adapter. */
  readonly messages: readonly ChatMessage[]
  /** Canonical schema for the response envelope. Dialect projection is the adapter's job. */
  readonly responseSchema: CanonicalSchema
  /** Hard ceiling on generated tokens. Required by some providers; always sent. */
  readonly maxOutputTokens: number
  /** 0–2. Omitted means "provider default", which is not "0". */
  readonly temperature?: number
}

interface ChatMessage {
  readonly role: 'user' | 'assistant'
  readonly content: string
}
```

Three deliberate omissions:

- **No `signal`.** Cancellation and deadlines are the HTTP layer's concern
  (ADR-0027 §Resilience). Passing a signal through the port would make every
  adapter responsible for abort semantics.
- **No `apiKey`.** The key is supplied out-of-band in `AdapterContext` so it
  cannot be captured in a request object that is logged, serialised or stored.
- **No `tools`, `reasoningEffort`, `promptCaching`.** Not needed; adding them
  later is additive.

```ts
/** Out-of-band, per-call context. Never serialised. */
interface AdapterContext {
  /** A secret handle, not a string. See §9 of the architecture document. */
  readonly credential: CredentialHandle | null
  readonly baseUrl: URL
  /** Injected so adapters are testable without a socket. Defaults to global fetch. */
  readonly fetch: typeof globalThis.fetch
  /** Per-attempt deadline, applied by the HTTP layer. */
  readonly timeoutMs: number
}

interface CredentialHandle {
  /** Reveals the secret to the HTTP client only. Not exported publicly. */
  reveal(): string
  /** Safe for logs and error messages: provider id + last four characters. */
  readonly fingerprint: string
}
```

```ts
type ProviderEvent =
  | { readonly type: 'text-delta'; readonly text: string }
  | { readonly type: 'done'; readonly completion: Completion }
```

```ts
interface Completion {
  readonly providerId: ProviderId
  readonly model: string
  readonly text: string
  readonly usage: Usage
  /** Why generation stopped. `length` means truncation and must be surfaced. */
  readonly finishReason: 'stop' | 'length' | 'content-filter' | 'unknown'
  /** Provider-side request id, for support without exposing content. */
  readonly providerRequestId?: string
  readonly latencyMs: number
}

interface Usage {
  readonly inputTokens: number
  readonly outputTokens: number
  /** Subset of inputTokens that was served from cache, when a provider reports it. */
  readonly cachedInputTokens: number
  /** Cost is absent unless a price is configured. Absence means "unknown", not zero. */
  readonly estimatedCostUsd?: number
}
```

`finishReason: 'length'` being distinct is not pedantry: a truncated JSON body
fails schema validation with a confusing error, and the honest message is "the
model ran out of output budget".

## 3. The port

```ts
interface ProviderAdapter {
  /** Provider identity, for error messages and recorded metadata. */
  readonly providerId: ProviderId
  /** Wire protocol, used by the conformance suite to pick fixtures. */
  readonly wire: WireProtocol
  /** Intrinsic to the wire protocol, not to a model. */
  readonly capabilities: WireCapabilities

  /**
   * Perform one generation. Exactly one network attempt.
   *
   * Contract:
   * - Yields `text-delta` events as text arrives, then exactly one `done`.
   * - On failure, throws `ProviderError` (never yields an error event).
   * - Never retries. Retry is a decorator (§6).
   * - Never logs. Never reads config. Never writes.
   */
  stream(request: ProviderRequest, context: AdapterContext): AsyncIterable<ProviderEvent>

  /**
   * Map anything the provider threw or returned into FORGE's closed taxonomy.
   * Must be total: every input maps to a kind, never throws.
   */
  classifyError(error: unknown): ProviderErrorKind
}

interface WireCapabilities {
  /** CAN this protocol carry a schema at all? Never "does this model honour it". */
  readonly structuredOutput: boolean
  /** Can this protocol stream at all? Per-model support lives in ModelDefinition. */
  readonly streaming: boolean
  /** Whether the provider exposes a model listing endpoint. */
  readonly discovery: boolean
  /** Whether a credential is required at all. False only for local providers. */
  readonly requiresCredential: boolean
}
```

**One fact, one owner.** `structuredOutput` and `streaming` appear here _and_ on
`ModelDefinition`, and that duplication is a real hazard: an OpenAI-compatible
endpoint can carry a schema (protocol: true) while a specific model behind it
cannot honour it (model: false). The rule that resolves it:

> The adapter answers **"can this protocol express X?"**.
> The registry answers **"does this model support X?"**.
> **Every runtime decision reads the model entry, never the adapter flag.**

The adapter flags exist only so a request can be rejected before it is built
(there is no point projecting a schema for a protocol that cannot carry one).
A model whose entry says `structuredOutput: false` is refused at resolution with
`PROVIDER_CAPABILITY_UNSUPPORTED`, even when its protocol supports schemas. This
is tested: a model flag `false` on a protocol flag `true` must be refused, not
attempted.

**Amendment to ADR-0007.** ADR-0007 listed `usage(completion)` as a fourth
member. It is removed and replaced by `Completion.usage`, because usage arrives
with the final stream chunk on every provider surveyed: a separate method would
either re-derive it or take the completion as an argument, which is a field
spelling. Recorded as an amendment note on ADR-0007 rather than a rewrite.

**Amendment to ADR-0007.** ADR-0007's capability descriptor had three fields
(`streaming`, `structuredOutput`, `maxContextTokens`). `maxContextTokens` is
moved to per-model metadata in the registry (§7), because it is a property of
the model, not the wire protocol — proven by the capability matrix, where two
models behind the same OpenAI-compatible endpoint have different windows and
Groq's token ceiling differs from OpenAI's.

## 4. Error taxonomy

A closed set. `classifyError` must be total.

```ts
type ProviderErrorKind =
  | 'auth' // 401/403, revoked or malformed key
  | 'rate-limited' // 429, quota exhausted
  | 'timeout' // our deadline, or the provider's
  | 'unavailable' // connection refused, DNS, 5xx, local model not running
  | 'invalid-request' // 400/422 after all local validation passed
  | 'content-filter' // provider refused the content
  | 'not-configured' // no credential where one is required (raised above the adapter)
  | 'unknown'
```

| Kind              | Retryable               | HTTP status to the browser | `ERROR_CODES` entry         |
| ----------------- | ----------------------- | -------------------------- | --------------------------- |
| `auth`            | **No**                  | 409                        | `PROVIDER_AUTH_FAILED`      |
| `rate-limited`    | Yes, after `retryAfter` | 429                        | `PROVIDER_RATE_LIMITED`     |
| `timeout`         | Yes, bounded            | 504                        | `PROVIDER_TIMEOUT`          |
| `unavailable`     | Yes, bounded            | 503                        | `PROVIDER_UNAVAILABLE`      |
| `invalid-request` | **No**                  | 502                        | `PROVIDER_REQUEST_REJECTED` |
| `content-filter`  | **No**                  | 422                        | `PROVIDER_CONTENT_FILTERED` |
| `not-configured`  | **No**                  | 409                        | `PROVIDER_NOT_CONFIGURED`   |
| `unknown`         | **No**                  | 502                        | `PROVIDER_FAILED`           |

Two rules that matter more than the table:

- **Auth failures are never retried.** A revoked key retried three times is
  three 401s and a slower failure.
- **The browser sees a FORGE code and a sentence, never the provider's message.**
  Provider error bodies can echo the request, which contains project content
  (NFR-020, NFR-024). The raw message goes to the server log at `debug`, with the
  credential redacted by construction (it is never in the error object).

New `ERROR_CODES` entries are **additive** to
`packages/types/src/api.ts`. The schema is `z.string()`, so adding entries cannot
break an existing client — verified against the current type.

## 5. Schema dialect projection

The hard part. One canonical schema, six dialects, and no provider-specific
branching in the domain.

```ts
interface CanonicalSchema {
  readonly name: string // required by some providers (OpenAI name field)
  readonly version: number // recorded with each artefact (ADR-0008)
  readonly jsonSchema: JsonSchemaObject // draft 2020-12, FORGE-authored
}
```

The adapter projects `CanonicalSchema` to its dialect before sending:

| Dialect               | Projection                                                                                                                                                                  |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `openai-strict`       | Remove unsupported keywords; force `additionalProperties: false`; convert optional properties to required-with-`null`; assert the strict subset and fail loudly if violated |
| `anthropic`           | Pass JSON Schema; no citations configuration alongside it                                                                                                                   |
| `gemini`              | Map to the supported subset; set MIME type and schema together                                                                                                              |
| `ollama`              | Pass through unchanged                                                                                                                                                      |
| `groq` / `openrouter` | As OpenAI; refuse at resolution time if the pinned model cannot honour it                                                                                                   |

**This is why the contract package cannot simply be a JSON Schema constant.** A
single schema cannot be simultaneously valid in OpenAI strict mode (all
properties required) and natural in Ollama (nullable optional fields). The
canonical schema is written once to the _strictest_ rules, and projection is a
pure function tested per dialect.

**The verified constraint behind this section.** Zod 3.25.76 is pinned, and
`z.toJSONSchema()` exists only on the `zod/v4` subpath — and it **rejects a
schema authored with the v3 API** (verified: `Cannot read properties of
undefined (reading 'def')`). So the wire contract cannot be generated from the
existing domain schemas for free. The options:

| Option                                                        | Cost                                                        | Risk                                                       |
| ------------------------------------------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------- |
| Author the envelope in `zod/v4` and derive JSON Schema        | One schema, three users (TS type, runtime validation, wire) | Two Zod APIs in one package; team must know which is which |
| Hand-write the JSON Schema beside the Zod schema              | Duplication; drift is the failure mode                      | A schema change in one place silently diverges             |
| Upgrade `packages/types` to Zod 4 wholesale                   | Large, touches existing tested schemas                      | Out of scope for this phase; possible later                |
| Generate from the v3 schema with a converter (e.g. a library) | New dependency                                              | Justification needed; see ADR-0025                         |

**Recommendation:** author the envelope schemas in `zod/v4` inside the contract
package, and keep a CI test that asserts the derived JSON Schema still validates
a fixture set of known-good and known-bad envelopes. That keeps one source of
truth and makes drift a test failure. The alternative — hand-writing both — is
acceptable if the team rejects a second Zod import path. **This needs an
approval decision**; it is the largest unresolved technical question in the
design, because it decides whether the wire contract can be derived or must be
maintained.

## 6. Retry and resilience decorator

Retry is a decorator over the port, so adapters stay single-attempt and the
policy is testable once.

```ts
function withResilience(
  adapter: ProviderAdapter,
  policy: ResiliencePolicy,
): ProviderAdapter

interface ResiliencePolicy {
  readonly maxAttempts: number // default 3
  readonly baseDelayMs: number // default 250
  readonly maxDelayMs: number // default 8_000
  readonly totalBudgetMs: number // default 60_000
}
```

Invariants the decorator must hold, each a test:

1. **Retry only before the first delta is delivered.** Once a caller has seen
   text, a retry would duplicate output. The decorator buffers the first event
   to detect this and stops retrying after it.
2. **Retry only `rate-limited`, `timeout`, `unavailable`.**
   Never `auth`, `invalid-request`, `content-filter`, `unknown`.
3. **`retry-after` is honoured** when the provider supplies it, and it can
   exceed the backoff, in which case the budget decides.
4. **The budget is total, not per attempt.** Three attempts of 60 s is not a
   60 s budget.
5. **No jitter-free storms.** Exponential backoff with full jitter.

`classifyError` is what makes this possible without the decorator knowing any
provider. That is the member's justification.

## 7. Registry and model metadata

Not part of the port; the layer that resolves a task to an adapter.

```ts
interface ProviderDefinition {
  readonly id: ProviderId
  readonly label: string
  readonly wire: WireProtocol
  readonly defaultBaseUrl: URL
  readonly credential: 'required' | 'none'
  /** Env var names checked in environment mode, in order. */
  readonly envVars: readonly string[]
  /** Absent for local providers. */
  readonly pricing?: Readonly<Record<string, ModelPrice>>
  readonly catalogue: readonly ModelDefinition[]
}

interface ModelDefinition {
  readonly id: string // exact identifier sent on the wire
  readonly label: string
  readonly contextWindow: number
  readonly maxOutputTokens: number
  readonly structuredOutput: boolean
  /** Per-model, because OpenRouter varies by upstream and Groq varies by model. */
  readonly schemaDialect: SchemaDialect
  readonly streaming: boolean
  readonly pricing?: ModelPrice // absent means unknown, not free
}

interface ModelPrice {
  readonly inputPerMillionUsd: number
  readonly outputPerMillionUsd: number
  readonly cachedInputPerMillionUsd?: number
}
```

`pricing` being absent and `pricing` being zero are different facts: a local
model is free, an unknown cloud model is unknown. The UI contract depends on
that distinction (ADR-0027 §Cost).

## 8. Task routing

```ts
type MentorTask =
  | 'discovery.problem-statement'
  | 'requirements.draft'
  | 'architecture.decisions'
  | 'roadmap.tasks'
  | 'explain.term'
  | 'review.code'

interface RouteResolution {
  readonly providerId: ProviderId
  readonly modelId: string
  readonly source: 'explicit' | 'task-default' | 'provider-default'
}
```

Resolution order, first match wins: explicit request override → task default →
provider default → `PROVIDER_NOT_CONFIGURED`. The `source` field is recorded so
the UI can say _why_ that model was used, which is FR-081 done honestly.

There is **no cost-, latency- or quality-based selection** in the MVP. A routing
strategy can be added behind `resolve()` later.

## 9. Conformance suite

Every adapter must pass the same suite, parameterised by fixtures. This is what
makes "adding a provider is an adapter plus tests" true rather than aspirational.

| Test                        | Asserts                                                               |
| --------------------------- | --------------------------------------------------------------------- |
| Success, non-streaming body | `Completion.text`, usage, finish reason                               |
| Success, SSE/NDJSON stream  | Deltas concatenate to the same text as the non-streaming body         |
| 401                         | `classifyError` → `auth`, not retried                                 |
| 429 with `retry-after`      | → `rate-limited`, delay honoured                                      |
| 500                         | → `unavailable`, retried, then surfaced                               |
| Timeout                     | → `timeout` at the deadline, connection aborted                       |
| Truncated stream            | → an error, never a `done` event with partial text                    |
| Schema rejected (400)       | → `invalid-request`, no retry                                         |
| `finishReason: length`      | Surfaced as truncation, not as schema failure                         |
| Header shape                | Correct auth header, no `Bearer` where the provider wants `x-api-key` |
| Credential hygiene          | No test in the suite can observe the key except via `reveal()`        |
| Dialect                     | The projected schema validates against the dialect's fixture rules    |

Fixtures are recorded JSON and recorded byte streams, committed to the repo.
**No network in CI.** An adapter that cannot pass this suite is not mergeable.

## 10. Explicit non-goals

- Model listing is **not** part of the port. Discovery is a registry concern with
  its own thin client per provider, because a local provider's `/api/tags` has
  nothing in common with a cloud `/models`.
- Health is **not** part of the port (§9 of the architecture document).
- Token counting before the call is **not** specified here. Requests are bounded
  by configuration and the provider's own rejection is handled as
  `invalid-request`; a local tokeniser would be a dependency and a
  maintenance burden for an estimate.
- Streaming **to the browser** is not specified. The port supports it; no route
  exposes it in the first increment.
