# Provider capability matrix

This document records what each candidate AI provider actually requires to
integrate with FORGE: transport, authentication, structured-output mechanism,
streaming format, model discovery, usage reporting and pricing availability. It
is evidence, not design. The design that consumes it is
[ai-provider-architecture.md](ai-provider-architecture.md).

**Status:** proposed, pending approval. Supports ADR-0025 (provider scope) and
ADR-0027 (adapter contract).

**Verification date:** 2026-12-06. Provider APIs change frequently and model
catalogues change weekly. Every row marked **⚠** was not confirmed in primary
provider documentation at the time of writing and **must be re-verified before
implementation**. Re-verification instructions are in §8.

## 1. How to read this document

Each provider is scored on the six things an adapter has to implement:

| Dimension             | Why it matters to FORGE                                                                     |
| --------------------- | ------------------------------------------------------------------------------------------- |
| **Auth**              | Determines the credential-storage model (ADR-0026)                                          |
| **Structured output** | ADR-0008 requires a machine-validated envelope; this is the hardest per-provider difference |
| **Streaming**         | Required by the interface; the wire format differs per provider                             |
| **Model discovery**   | Drives model registration and health checks                                                 |
| **Usage reporting**   | Needed for cost visibility (NFR-061)                                                        |
| **Schema dialect**    | Determines whether the shared contract survives unchanged                                   |

No provider is "easiest"; the point of the matrix is to show that the
differences are **enumerable and local to adapters**, which is the claim
ADR-0007 makes and this document tests.

## 2. Summary matrix

|                             | OpenAI                 | Anthropic                       | Gemini                    | Groq                            | OpenRouter                 | Ollama                                 |
| --------------------------- | ---------------------- | ------------------------------- | ------------------------- | ------------------------------- | -------------------------- | -------------------------------------- |
| Transport                   | HTTP JSON + SSE        | HTTP JSON + SSE                 | HTTP JSON + SSE           | HTTP JSON + SSE                 | HTTP JSON + SSE            | HTTP JSON + NDJSON                     |
| Wire family                 | OpenAI-style ⚠         | Anthropic-native                | Google-native             | **OpenAI-compatible**           | **OpenAI-compatible**      | Ollama-native (also OpenAI-compatible) |
| Auth                        | `Bearer` header        | `x-api-key` + version header    | `x-goog-api-key` header   | `Bearer` header                 | `Bearer` header            | **None**                               |
| Requires a key              | Yes                    | Yes                             | Yes                       | Yes                             | Yes                        | **No**                                 |
| Native JSON Schema          | Yes (`json_schema`)    | Yes (`output_config.format`)    | Yes (`responseSchema`)    | Yes (via `response_format`)     | Pass-through to upstream ⚠ | Yes (`format`)                         |
| Schema dialect restrictions | Strict subset          | Schema + citations incompatible | JSON Schema subset        | Inherits OpenAI                 | Varies by model ⚠          | Full JSON Schema                       |
| Streaming format            | SSE `data:` + `[DONE]` | SSE named events                | SSE, usage on final chunk | SSE `data:` + `[DONE]`          | SSE `data:` + `[DONE]`     | NDJSON, `done: true`                   |
| Model discovery             | `GET /v1/models`       | `GET /v1/models`                | `GET /v1beta/models`      | `GET /v1/models`                | `GET /api/v1/models`       | `GET /api/tags`                        |
| Context length discoverable | ⚠ Not reliably         | ⚠ Not reliably                  | Via model listing ⚠       | Per model page ⚠                | **Yes** (`context_length`) | **Yes** (`/api/show`)                  |
| Usage in response           | Final chunk (opt-in)   | Split across events             | `usageMetadata`           | Final chunk w/ `stream_options` | Final chunk                | `prompt_eval_count`, `eval_count`      |
| Pricing discoverable        | No                     | No                              | No                        | No                              | **Yes** (per model)        | N/A (free)                             |
| Rate-limit headers          | `x-ratelimit-*`        | ⚠                               | ⚠                         | `x-ratelimit-*`                 | ⚠                          | None                                   |
| Runs offline                | No                     | No                              | No                        | No                              | No                         | **Yes**                                |
| MVP phase (ADR-0025)        | **A**                  | C                               | C                         | B                               | B                          | **A**                                  |

## 3. Per-provider integration notes

### 3.1 OpenAI

- Base URL `https://api.openai.com/v1`; `Authorization: Bearer <key>`.
- **Two surfaces, one choice to make.** Chat Completions
  (`/chat/completions`) and the Responses API (`/responses`) both support JSON
  Schema output. Responses is the surface OpenAI positions as primary; Chat
  Completions is the shape Groq and OpenRouter also speak.
  - FORGE's recommendation: implement **Chat Completions first**. One
    `openai-compatible` implementation then covers OpenAI, Groq and OpenRouter,
    which is three providers for one adapter. Responses API support becomes a
    second, better adapter later if it earns its place.
  - Cost of the choice: OpenAI-specific improvements (typed streaming events,
    reasoning-token accounting) are not available until the second adapter.
    Recorded in ADR-0027.
- **Structured output:** `response_format: { type: 'json_schema', json_schema: {
name, schema, strict: true } }`.
- **Strict-mode restrictions** are the reason a schema-dialect step exists:
  every property must be required, `additionalProperties: false` is imposed,
  and the documented subset excludes composition keywords such as `allOf`,
  `not` and `if`. There are documented limits on property count and nesting
  depth ⚠ (exact numbers to be confirmed against current documentation).
  Consequences for FORGE: the `MentorResponse` envelope must avoid
  composition keywords, and "optional" fields must be modelled as
  required-but-nullable.
- **Model discovery:** `GET /v1/models` returns identifiers and ownership. It
  does **not** reliably return context window or pricing ⚠, so those stay in
  static capability metadata for this provider.
- **Usage:** omitted from streaming responses unless the request opts in
  (`stream_options.include_usage`).

### 3.2 Anthropic

- `POST https://api.anthropic.com/v1/messages`; `x-api-key: <key>` and an
  `anthropic-version` header ⚠ (confirm current version string).
- **Shape differences that the adapter must absorb:**
  - `max_tokens` is **required**, not optional — the adapter must always supply
    it, and FORGE's configured output ceiling therefore becomes a hard request
    parameter rather than a hint.
  - The system prompt is a **top-level parameter**, not a message with
    `role: 'system'`. This is the clearest example of why `ProviderRequest`
    keeps `systemPrompt` separate rather than pre-flattening it into messages.
  - `temperature` range and defaults differ ⚠.
- **Structured output:** JSON schema via `output_config.format` (generally
  available; field names to be confirmed at implementation ⚠). Citations and
  schema-constrained output are not compatible with each other — irrelevant to
  FORGE in the MVP because citations are FORGE-side identifiers resolved after
  validation, not provider-native citations. Worth recording: this is a case
  where FORGE's own citation model (ADR-0008) avoids a provider limitation.
- **Streaming:** SSE with named events; text arrives as `content_block_delta`.
  Usage is split: input tokens on `message_start`, output tokens on
  `message_delta`.
- **Prompt caching** (`cache_control` breakpoints) is the most valuable
  provider-specific cost lever for FORGE, because every mentor operation sends
  a large stable system prompt plus a mostly-stable approved-context prefix.
  It is an adapter-internal optimisation and **must not** enter the shared
  interface. Not in the MVP scope for this provider.

### 3.3 Google Gemini

- `POST https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent`;
  `x-goog-api-key: <key>`.
- **Shape differences:** roles are `user` and `model` (not `assistant`); the
  system prompt is `systemInstruction`; generation parameters live under
  `generationConfig`.
- **Structured output:** `generationConfig.responseMimeType:
'application/json'` **and** `responseSchema` must both be set; a newer
  `responseJsonSchema` field accepts a fuller JSON Schema ⚠ (confirm which is
  current). The schema subset is narrower than JSON Schema and differs from
  OpenAI's strict subset, which is why the dialect step is per-provider rather
  than global.
- **Streaming:** `:streamGenerateContent`, with usage metadata delivered on the
  final chunk of the stream rather than incrementally.
- **Discovery:** `GET /v1beta/models` returns model names and supported
  generation methods, which is enough to register models but not enough to
  drive pricing.
- A free tier exists, which matters for an open-source tool used by developers
  without a card on file. It is the main argument for promoting Gemini ahead of
  its integration cost (see ADR-0025 §Alternatives).

### 3.4 Groq

- `https://api.groq.com/openai/v1`; `Authorization: Bearer <key>`. Speaks the
  OpenAI Chat Completions shape, so it is served by the shared
  `openai-compatible` adapter with a different base URL and registry entry.
- **Rate limits are the dominant integration fact.** The free tier is
  organisation-wide and enforced on requests per minute, requests per day,
  tokens per minute and tokens per day (reported at the time of writing as
  30 RPM, 1 000 RPD, 8 000 TPM, 200 000 TPD ⚠). An 8k tokens-per-minute ceiling
  is **smaller than a typical FORGE context pack**, which means Groq cannot
  carry the main mentor operations on a free tier even though it can run them.
  This is not a reason to exclude Groq; it is the concrete justification for
  task-based routing (ADR-0027 §Routing) — small operations (explain a term,
  summarise a decision) fit, large ones do not.
- Responses carry `x-ratelimit-*` headers and `retry-after` on 429, which the
  resilience layer consumes directly.
- Model identifiers change frequently (older Llama models were retired during
  2026 ⚠). Discovery is advisory; the pinned identifier is what gets recorded.

### 3.5 OpenRouter

- `https://openrouter.ai/api/v1`; `Authorization: Bearer <key>`. OpenAI-compatible
  surface in front of several hundred models from many upstream hosts.
- **The best discovery metadata of any provider:** `GET /api/v1/models` returns
  pricing, context length, modalities and supported parameters per model. This
  is the one provider where cost estimation can be derived rather than
  configured.
- **Two behaviours must be switched off or narrowed for FORGE's guarantees:**
  1. **Automatic provider fallback.** OpenRouter can re-route a request to a
     different upstream host for the same model identifier. FORGE's rule is
     "no silent substitution" (ADR-0007 rule 4); while this is not a model
     substitution, it silently changes who sees the project content, which
     contradicts the disclosure in NFR-020. Set `allow_fallbacks: false`.
  2. **Price/speed-steering variants** (`:nitro`, `:floor`) and `:free`
     suffixes change routing or limits. FORGE pins the exact identifier and
     rejects modifiers it does not model ⚠.
- Also set `data_collection: 'deny'` and consider `require_parameters: true`
  so a model that cannot honour `response_format` is rejected by OpenRouter
  rather than silently answered without it.
- **Structured output is pass-through**: quality depends on the upstream model.
  The matrix therefore marks it "varies by model" — a capability that must be
  represented per model, not per provider.

### 3.6 Ollama

- Default `http://127.0.0.1:11434`; **no authentication**. This is the only
  provider that works with no account, no key and no network egress.
- **Prefer the native `/api/chat` over the OpenAI-compatible `/v1` endpoint.**
  The compatibility endpoint does not expose `num_ctx`, so a request that
  exceeds the model's default context is **silently truncated** rather than
  rejected. For a tool whose correctness depends on the model seeing the whole
  approved context, silent truncation is a correctness hazard, not a
  performance detail. The native endpoint accepts `options.num_ctx` and
  `format` (a JSON Schema).
- Discovery: `GET /api/tags` (installed models). Per-model detail, including
  context length, from `POST /api/show` ⚠ (field path to be confirmed).
- Streaming: newline-delimited JSON, terminated by an object with `done: true`;
  that object also carries `done_reason`, `prompt_eval_count` and `eval_count`,
  which is the cleanest usage reporting of any provider here.
- **Cost is zero and that is metadata, not a number.** The UI must show "local
  model" rather than an estimate, per ADR-0017's rule against inventing prices.
- Cold start and model load time are real: a request that has to load a model
  can take tens of seconds. This makes the Ollama adapter the best argument for
  having a per-attempt timeout that is longer than the default, and it is why
  timeout must be configuration rather than a constant.

## 4. What the matrix proves

Three claims, each testable:

1. **The interface can stay small.** Every difference above is absorbed inside
   an adapter: header shape, message role names, system-prompt placement,
   schema dialect, stream framing, usage location. None of it requires the
   domain to know which provider is configured.
2. **A single wire implementation covers three providers.** Groq and OpenRouter
   are OpenAI-compatible, so the marginal cost of the second and third cloud
   providers is configuration plus fixtures, not a new adapter.
3. **Capability must be modelled at model level, not provider level.** Groq's
   token ceiling, OpenRouter's per-upstream schema support and Ollama's
   per-model context length are all properties of _the model you pinned_, not
   the company. A provider-level capability flag would be wrong on all three.

## 5. Structured-output dialects

The same `MentorResponse` envelope must be expressible in each dialect. This is
the single highest-risk area of the design and deserves its own table.

| Dialect                  | Keyword subset                                       | Enforced requirement                     | Adapter responsibility                                               |
| ------------------------ | ---------------------------------------------------- | ---------------------------------------- | -------------------------------------------------------------------- |
| `openai-strict`          | No `allOf`/`not`/`if`; `additionalProperties: false` | All properties required                  | Rewrite optional fields as required-nullable; assert subset in CI    |
| `anthropic-json`         | JSON Schema, no citations alongside                  | —                                        | Strip citations from request; validate FORGE citations afterwards    |
| `gemini-json`            | Narrower subset ⚠                                    | `responseMimeType` + schema both present | Downgrade unsupported keywords; verify round-trip                    |
| `groq` (inherits OpenAI) | As OpenAI, model-dependent ⚠                         | —                                        | Same as OpenAI; reject models whose `response_format` is unsupported |
| `openrouter`             | Upstream-dependent                                   | `require_parameters: true`               | Fail fast when the chosen model cannot honour the schema             |
| `ollama-format`          | Full JSON Schema                                     | —                                        | Pass through unchanged; still validate the response                  |

The shared contract therefore cannot be "a JSON Schema". It must be a
**canonical schema plus a dialect projection**, and the projection must be
tested per dialect in CI. See ADR-0027 §Structured output.

## 6. Authentication and credential implications

| Provider   | Credential | Can be absent? | Implication                           |
| ---------- | ---------- | -------------- | ------------------------------------- |
| OpenAI     | API key    | No             | Env or session (ADR-0026)             |
| Anthropic  | API key    | No             | Env or session                        |
| Gemini     | API key    | No             | Env or session                        |
| Groq       | API key    | No             | Env or session                        |
| OpenRouter | API key    | No             | Env or session                        |
| Ollama     | None       | **Yes**        | Nothing to store; the zero-setup path |

One provider requires no secret at all, which is why the credential system must
support "not configured" as a first-class state rather than treating a missing
key as an error.

## 7. Cost and usage metadata availability

| Provider   | Input tokens        | Output tokens | Cached tokens | Price available from API | FORGE posture                                     |
| ---------- | ------------------- | ------------- | ------------- | ------------------------ | ------------------------------------------------- |
| OpenAI     | Yes (opt-in)        | Yes           | Yes ⚠         | No                       | Tokens shown; dollars only from configured prices |
| Anthropic  | Yes                 | Yes           | Yes           | No                       | As above; cache tokens reported separately        |
| Gemini     | Yes                 | Yes           | ⚠             | No                       | As above                                          |
| Groq       | Yes                 | Yes           | No            | No                       | As above                                          |
| OpenRouter | Yes                 | Yes           | ⚠             | **Yes**                  | Can estimate from discovered pricing              |
| Ollama     | `prompt_eval_count` | `eval_count`  | No            | N/A                      | "Local model", no currency                        |

**Rule:** token counts come from the provider and are authoritative. Prices are
configuration (or discovered metadata where a provider supplies it). An estimate
is labelled as an estimate and is omitted entirely when no price is known —
per ADR-0017's rule against inventing prices.

## 8. Re-verification procedure

Before starting adapter work, and whenever an adapter's conformance suite
starts failing for reasons that are not FORGE's, re-check the following. Because
egress from CI is not guaranteed, this is a manual, documented step rather than
an automated one.

| Check                         | How                                                                                                                                 |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Endpoint and auth header      | Provider's current API reference; confirm the version header for Anthropic                                                          |
| Structured-output field names | Provider's structured-output page; confirm `output_config.format` (Anthropic) and `responseJsonSchema` vs `responseSchema` (Gemini) |
| Schema subset                 | Provider's "supported JSON Schema" documentation; record the subset rules in the adapter's fixture                                  |
| Usage location                | Stream one response and inspect the final chunk                                                                                     |
| Model catalogue               | `GET` the listing endpoint with a valid key; record identifiers actually returned                                                   |
| Rate-limit headers            | Inspect response headers on a successful and a rejected request                                                                     |

Record the date of each re-verification in the adapter's pull request, not in
this document, which would then drift.

## 9. Facts not established

Stated so that no reader assumes more certainty than exists:

- Exact numeric limits of OpenAI's strict schema subset (property count, depth).
- Whether Anthropic accepts the same schema subset as plain JSON Schema.
- Whether Gemini's `responseJsonSchema` is the current recommended field and
  whether `responseSchema` remains required alongside it.
- Current model identifiers for every provider. All identifiers in this
  document are examples to be resolved through discovery, never constants.
- Whether every Groq-hosted model supports `response_format: json_schema`
  individually; the API accepts the parameter, per-model support is not
  guaranteed ⚠.
- Whether Ollama's `/api/show` exposes context length under a stable field path.

Each of these is resolved by the re-verification procedure in §8 and none of
them changes the architecture: they are all adapter-internal or configuration.
