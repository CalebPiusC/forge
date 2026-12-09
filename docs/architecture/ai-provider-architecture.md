# AI provider architecture

This document specifies how FORGE integrates AI providers: the components, their
responsibilities, the boundaries between them, and the rules that keep a
provider change from becoming an application change. It **extends** the existing
[AI architecture](ai-architecture.md) — orchestration, context assembly, output
validation, prompt management and evaluation are specified there and are not
repeated here.

**Status:** proposed, pending approval. Implements ADR-0007 (provider
abstraction) as narrowed by ADR-0021 (local-first), and is specified in detail
by ADR-0025 (provider scope), ADR-0026 (credential storage) and ADR-0027
(adapter contract).

**What is new here and what is not.** ADR-0006, ADR-0007 and ADR-0008 were
written before the local-first decision and before any provider research. This
document keeps their decisions intact and adds the four things they did not
cover: the package and module layout, model registration and capability
metadata, the resilience (timeout/retry/rate-limit) layer, and the concrete
per-provider conformance strategy. Where an earlier document is contradicted,
the contradiction is called out explicitly with a link — see §12.

## 1. Design constraints, restated as tests

Every design choice below is answerable to one of these. They are the brief,
compressed.

| #   | Constraint                                | Source              | How the design satisfies it                                                            |
| --- | ----------------------------------------- | ------------------- | -------------------------------------------------------------------------------------- |
| C1  | No lock-in to one provider                | ADR-0007            | Domain depends on a `ProviderPort`, never a provider name                              |
| C2  | Multiple providers, user-configurable     | ADR-0017, ADR-0021  | Registry + config, no code path per provider in the domain                             |
| C3  | Bring your own key                        | ADR-0017            | Credential store, env and session modes only                                           |
| C4  | Local models are first-class              | ADR-0021, ADR-0025  | Ollama in the first increment, not "post-MVP"                                          |
| C5  | User chooses provider and model, per task | ADR-0017, ADR-0027  | Explicit selection + task routing map                                                  |
| C6  | Graceful, visible failure                 | ADR-0017            | Typed errors, no silent fallback, no partial write                                     |
| C7  | Local-first, SQLite only, no cloud        | ADR-0021            | No new service, no new store; keys never persisted at rest                             |
| C8  | Keys never leak                           | NFR-021/022/024/073 | Three boundaries: process, response, log (§9)                                          |
| C9  | Adding a provider is an adapter           | ADR-0007            | One file plus one registry entry plus fixtures                                         |
| C10 | No unnecessary abstraction                | Brief               | One port, one HTTP client, one registry — no router framework, no DI container, no SDK |

## 2. Where the code lives

The repository is a pnpm workspace with a modular-monolith API (ADR-0001).
The AI layer is **new code inside that structure**, not a new application.

```text
packages/
  types/                    ← RECOMMENDED HOME (see §13 Q1). Wire-contract Zod
                              schemas + dialect projection. No network, no keys,
                              no Fastify, no provider names.
  security/                 ← unchanged
apps/
  api/
    src/ai/
      ports.ts              ← ProviderPort interface + request/response types
      registry.ts           ← provider definitions, capability metadata, model catalogue
      credentials.ts        ← CredentialStore: env mode, session mode, "none"
      http.ts               ← one fetch wrapper: timeout, abort, redaction
                              (no retry — ADR-0027 §5 puts it in a decorator)
      errors.ts             ← provider error taxonomy → AppError codes
      routing.ts            ← task → (provider, model) resolution
      adapters/
        openai-compatible.ts
        anthropic.ts
        gemini.ts
        ollama.ts
      adapters/index.ts     ← the only place provider names appear in code
    src/routes/             ← provider config + model catalog endpoints (Phase 3)
```

**Where the wire contract lives is open (Q1).** The Zod envelope schemas are
needed by the API (to validate model output), later by the web app (to render
typed drafts) and by the evaluation harness, so they belong in a shared package.
Two candidates: `packages/types`, which is already the shared-schema home, and a
new `packages/provider-contract`, which would let the wire contract be versioned
independently of `artefactVersionSchema` (ADR-0008 requires a `schemaVersion` on
every generated artefact). **The recommendation is `packages/types` for the
first increment** — a new workspace package for one file is not yet earned — and
the reasoning is in §13 Q1. This is an open question, not a settled decision;
nothing in the design changes if the answer is the other way, only a path.

**No new runtime dependency is required.** Verified on 2026-12-06 against the
pinned Node 22.22.3:

- `fetch` is global and stable → all provider HTTP calls.
- `AbortSignal.timeout()` exists → per-attempt deadlines.
- `ReadableStream` exists → SSE and NDJSON parsing over `response.body`.
- Zod is already a dependency of `packages/types`.
- Fastify exposes `reply.raw`, so an SSE response needs no streaming plugin
  (**verified**: `reply.raw.writeHead(...)` returns a 200 with the written body
  through the app's own `inject` pipeline). Full streaming behaviour to the
  browser is out of scope this increment (§8).

The one place a dependency _might_ be justified later is OpenTelemetry-style
tracing, and it is explicitly **not** proposed.

## 3. Component responsibilities

The rule is ADR-0006 rule 3: **deterministic logic never calls a model.** So
nothing below may leak into `projects`, `artefacts`, `traceability` or `export`.

```mermaid
flowchart TB
    subgraph http["HTTP layer (Fastify, apps/api)"]
        cfgRoute["/v1/providers<br/>config + health"]
        mentorRoute["/v1/projects/:id/mentor/*<br/>(Phase 4)"]
    end

    subgraph ai["AI provider layer (apps/api/src/ai)"]
        orch["Orchestrator<br/>(ADR-0006 pipeline — already specified)"]
        route["Task router<br/>task → provider+model"]
        reg["Provider registry<br/>definitions + capability metadata"]
        cred["Credential store<br/>env / session / none"]
        httpc["HTTP client<br/>timeout · retry · redaction"]
        port["ProviderPort<br/>(the only interface the domain sees)"]
        subgraph ad["Adapters"]
            oai["openai-compatible"]
            ant["anthropic"]
            gem["gemini"]
            oll["ollama"]
        end
    end

    contract["@forge/provider-contract<br/>envelope schemas + dialect projection"]
    store[("SQLite<br/>NO keys, NO provider rows")]
    net["Provider APIs<br/>(or localhost)"]

    mentorRoute --> orch
    cfgRoute --> reg
    cfgRoute --> cred
    orch --> route
    route --> reg
    orch --> port
    orch --> contract
    port -.implemented by.-> ad
    ad --> httpc
    cred -.resolves key at call time.-> httpc
    httpc --> net
    reg --> store
```

| Component            | Single responsibility                                                                                                            | Deliberately does **not**                        |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| **ProviderPort**     | Define the one interface adapters implement                                                                                      | Know about HTTP, JSON Schema dialects, or keys   |
| **Adapters**         | Translate `ProviderRequest` → one provider's wire format and back                                                                | Validate domain semantics, retry, or read config |
| **HTTP client**      | One place where a socket is opened: deadlines, abort, bounded retry, header redaction                                            | Know which provider it is calling                |
| **Registry**         | Static definitions: id, display name, auth kind, base URL, capability flags, model catalogue, schema dialect, pricing (optional) | Hold credentials or make network calls           |
| **Credential store** | Resolve a key for a provider id; report whether one exists                                                                       | Log, return, or serialise a key (§9)             |
| **Task router**      | Map an operation to a configured provider+model, or explain why it cannot                                                        | Fall back silently                               |
| **Orchestrator**     | Run the ADR-0006 pipeline: assemble → build → call → validate → stage draft                                                      | Approve, advance stage, or write on failure      |

The registry holding a _model catalogue_ is the one place this design goes
beyond ADR-0007's four-member interface. ADR-0007 anticipated this by saying
capability negotiation must be explicit and revisiting is expected when "local
models require capability negotiation the interface does not express". §6 is
that negotiation.

## 4. The request lifecycle

One mentor operation, end to end, with the provider layer highlighted. Steps 1,
2, 7 and 8 are already specified by ADR-0006 and ADR-0008; the provider layer
owns 3–6.

```mermaid
sequenceDiagram
    participant W as Web app
    participant A as API route
    participant O as Orchestrator
    participant R as Task router
    participant C as Credential store
    participant P as ProviderPort
    participant X as Provider

    W->>A: POST /mentor/requirements
    A->>O: operation + project id
    O->>O: assemble context (approved only)
    O->>R: resolve(operation, overrides)
    R-->>O: { providerId, modelId }
    O->>C: key(providerId)
    alt no key and provider needs one
        C-->>O: absent
        O-->>W: 409 PROVIDER_NOT_CONFIGURED
    else key present
        C-->>O: secret handle
        O->>P: generate(req)
        P->>X: HTTP (stream)
        X-->>P: deltas + usage
        P-->>O: Completion
        O->>O: validate (4 stages, ADR-0008)
        O-->>W: draft + modelMeta
    end
```

Two properties are load-bearing:

- **Everything before the provider call is deterministic and testable without a
  network.** Resolution, credential presence and context assembly can be
  asserted in a unit test.
- **The provider call is the only non-deterministic step** (ai-architecture §2).
  It is therefore the only step that is faked in tests, through the port.

## 5. The port, the adapter, and the boundary

The interface itself is specified in
[ADR-0027](../decisions/0027-provider-adapter-contract.md) and
[the interface spec](provider-interface-spec.md). The architectural rules that
govern it:

1. **SDK types never cross the port** (ADR-0007 rule 1). This design goes
   further: there are no SDKs, only `fetch`, so the rule is enforced by the type
   signatures rather than by discipline. A provider SDK may later be used
   _inside_ an adapter if it earns its place; the port is unaffected.
2. **The port is imperative, not declarative.** `generate()` returns a
   completion; the caller decides what to do with events. There is no
   provider-owned pipeline, callback registry or plugin system.
3. **Capabilities are data on the adapter, not methods.** An adapter exposes a
   `capabilities` object and a `supportsModel()` check; the orchestrator reads
   it and fails fast with `PROVIDER_CAPABILITY_UNSUPPORTED` rather than letting
   a request fail at the provider.
4. **One adapter per wire protocol, not per brand.** `openai-compatible` serves
   OpenAI, Groq and OpenRouter. This is the single biggest reduction in
   surface area and the reason the third provider is nearly free.
5. **Adapters are pure translators.** They receive a resolved key and a
   resolved model. They do not read environment variables, open the database or
   log. That makes each adapter testable with a fake `fetch`.

## 6. Model registration and capability metadata

ADR-0007 records `provider`, `model` and `promptVersion` per artefact (FR-080).
That requires a stable model identity, which requires deciding where models come
from.

**Three sources, one precedence rule.**

| Source                                      | Used for                                                    | Trust                         |
| ------------------------------------------- | ----------------------------------------------------------- | ----------------------------- |
| Static registry catalogue                   | Curated models, context windows, pricing, schema dialect    | Explicit, reviewable, offline |
| Provider discovery (`/models`, `/api/tags`) | "What does this key actually have access to", health checks | Advisory, network-dependent   |
| User override                               | A model identifier typed by the developer                   | Accepted, recorded verbatim   |

**Precedence:** the developer's explicit selection wins; else the task's
configured model; else the registry default for that provider. Discovery never
silently _selects_ a model — it only annotates what exists. This is the model
equivalent of "no silent fallback".

**Capability metadata fields** (per model, at model granularity — §4 of the
capability matrix proves provider granularity is wrong):

| Field                 | Why                                | Example failure if absent           |
| --------------------- | ---------------------------------- | ----------------------------------- |
| `contextWindow`       | Context packing must not exceed it | Ollama silently truncates           |
| `maxOutputTokens`     | Required parameter for Anthropic   | Request rejected                    |
| `structuredOutput`    | Whether native schema is available | Graceful degradation path not taken |
| `schemaDialect`       | Which projection to apply          | Schema rejected by provider         |
| `streaming`           | Whether to use the streaming path  | Timeout on long generations         |
| `pricing`             | Cost estimate or "unknown"         | Invented price shown                |
| `supportsVision` etc. | Future; **omitted today**          | Unnecessary abstraction             |

`pricing` and the vision-style flags are the line between "metadata we need"
and "metadata we might want". Only the first six are populated; the last row
exists to show where the line is drawn.

**Where the catalogue lives.** A typed constant in `registry.ts`, not the
database. Reasons: it is code-reviewed data that changes with the release, it
must be readable without a database handle, and adding a row is not a migration.
Provider registry and model catalogue are **configuration, not user data**.
This is what makes ADR-0025's "no schema change in this phase" hold.

## 7. Credentials

Specified in ADR-0026; the architectural summary:

| Mode          | Storage           | Set by                 | Survives restart       | In scope (ADR-0021)             |
| ------------- | ----------------- | ---------------------- | ---------------------- | ------------------------------- |
| `environment` | Process env var   | Operator, before start | Yes (re-read at start) | **Yes**                         |
| `session`     | Process memory    | Developer, via API     | No                     | **Yes**                         |
| `none`        | Nothing           | —                      | —                      | **Yes** (Ollama)                |
| `persisted`   | Encrypted on disk | —                      | —                      | **No** — superseded by ADR-0021 |

The store returns an **opaque handle**, and the secret is read at the moment of
the request. `toJSON()` is overridden to return metadata only, which makes
accidental serialisation into a response or a log a type-visible mistake rather
than a discipline problem. There is no getter that returns a bare string on the
public surface.

## 7.1 Where configuration lives (and where it does not)

"Provider configuration" is three different things and they have different
lifetimes. Conflating them is how a key ends up in a `.json` file.

| Fact              | Example                                         | Storage                       | Persisted                 |
| ----------------- | ----------------------------------------------- | ----------------------------- | ------------------------- |
| **Selection**     | "requirements drafts use `ollama` / `qwen3:8b`" | JSON file in `FORGE_DATA_DIR` | **Yes**, on explicit save |
| **Credential**    | the provider key                                | Env or process memory         | **Never** (ADR-0026)      |
| **Runtime state** | health result, rate-limit window                | Process memory                | Never; rebuilt on start   |

**Why a file and not a table.** A settings row would need a migration, and the
brief forbids schema changes this phase. A JSON file under the data directory is
already where this installation's state belongs (ADR-0010), is
export-inspectable, and needs no migration to add a field.

**Why not environment variables for selection.** An env var cannot express
per-task routing (ADR-0027 §6), and forcing a restart to change a model is a
worse experience than a save. Environment variables are used for _credentials
only_, where "set before start" is the right semantic.

**The file is validated, not trusted.** It is parsed with a Zod schema on load;
an invalid file is a `CONFIGURATION_INVALID` startup error (NFR-071) naming the
offending field, never a silent fallback to defaults. A file that fails to parse
is renamed to `provider-config.invalid.json` rather than deleted, so the
developer can inspect it.

**What the file must never contain.** Any field whose name matches
`/key|secret|token|password/i` is refused at load _and_ at write, so a future
contributor cannot persist a credential by adding a field. That is a
schema-level guard, not a review convention, and it is the test that makes
"configuration is persisted, credentials are not" true rather than intended.

**Shape** (indicative, not final — it is an implementation detail of P3):

```json
{
  "version": 1,
  "defaults": { "providerId": "ollama", "modelId": "qwen3:8b" },
  "tasks": { "requirements.draft": { "providerId": "openai", "modelId": "gpt-…" } },
  "baseUrls": { "ollama": { "host": "127.0.0.1", "port": 11434 } }
}
```

`baseUrls` is the one place a developer-supplied endpoint can appear, and only
for Ollama, validated as loopback (§9 of the security assessment).

**Implemented as host plus port, not a URL string** (ADR-0026 §2.8): the shape
above is indicative and was written before `requireLoopbackAddress` was
consulted. That rule takes a bare address, accepts only `127.0.0.1` and `::1`,
and rejects `localhost` — so a full URL cannot be the stored value without
either relaxing the rule or parsing before validating. Storing
`{ "host": "127.0.0.1", "port": 11434 }` means a scheme, path or remote host is
not representable, and the URL is composed at request time with IPv6 literals
bracketed. The port is bounded to 1–65535 and defaults to 11434.

## 8. Streaming

Streaming is a port capability, not an application one.

- **In the first increment, streaming is internal.** The API consumes the
  provider stream to enforce timeouts and to collect usage, then returns the
  complete validated envelope. This is correct for the MVP because the envelope
  must be validated _as a whole_ before showing anything as an artefact
  (ADR-0008); partial JSON is not a partial draft.
- **The developer still gets useful feedback**: response headers are sent
  immediately and the request is not idle-timed-out, because the HTTP client's
  deadline is per-attempt-with-activity rather than fixed.
- **Server-sent events to the browser are a later increment**, and the design
  leaves room: `ProviderEvent` deltas already exist inside the port, so exposing
  them later is a route change plus a renderer, not a redesign.
- **What streaming must not do:** bypass validation, write partial content, or
  produce a draft that was never fully validated.

This is a deliberate "support streaming, do not ship a streaming UI yet"
position, and it is recorded as a decision so nobody re-litigates it silently.

## 9. Failure, resilience and the three security boundaries

**Error normalisation.** Every provider failure becomes one of a small closed
set of kinds (auth, rate-limited, timeout, unavailable, content-policy,
invalid-request, unknown), each with a mapping to an HTTP status and a stable
`ERROR_CODES` entry. The taxonomy and its mapping table live in ADR-0027; the
requirement is that the browser never sees a provider's raw error text, because
it can echo the request.

**Timeouts, retries, rate limits.**

- One deadline per attempt, configured per provider class (local models load
  slowly; cloud models do not).
- Retries only on transport failures and 429/5xx, only where the request is
  idempotent — a generation is safe to retry because nothing is written until
  validation passes.
- **No retry on 4xx** other than 429. An invalid request will be invalid again.
- Exponential backoff with jitter, honouring `retry-after` when present, bounded
  by total attempt count _and_ total elapsed time.
- Rate limiting is per-provider sliding window, in-process. It is not a shared
  queue; there is one user (ADR-0021).

**Health.** Three distinct checks, deliberately not conflated:

| Check      | Cost                                 | Meaning                                   |
| ---------- | ------------------------------------ | ----------------------------------------- |
| Configured | Free                                 | A key or a local endpoint exists          |
| Reachable  | Cheap (`/models` or `/api/tags`)     | Network path and auth work                |
| Capable    | One tiny generation, on request only | The pinned model can produce the envelope |

Health results are cached in memory with a short TTL and are **never** persisted.
A health check must never print a key, and must never be triggered
automatically on every page load.

**The three boundaries that keep keys out of sight** (NFR-021, 022, 024, 073):

1. **Process boundary** — the secret is a closure-captured value inside the
   credential store and is only ever handed to the HTTP client's header
   constructor. No domain type has a `apiKey` field.
2. **Response boundary** — a provider configuration response is built by an
   explicit `toPublicView()` that cannot include the secret, and tests assert
   the response never contains a substring of it. Enforced by test, not by
   review.
3. **Log boundary** — the HTTP client redacts `authorization`, `x-api-key` and
   `x-goog-api-key` before any log call, and request/response bodies are never
   logged (NFR-024). Fastify is already configured to redact these paths; the
   AI layer adds the outbound equivalent.

## 10. Testing without a provider

The design is testable at three levels, and the layers exist to make that true:

| Level   | Fake                                               | Asserts                                                      |
| ------- | -------------------------------------------------- | ------------------------------------------------------------ |
| Adapter | Injected `fetch` returning recorded bytes          | Wire format, header shape, schema projection, stream parsing |
| Port    | `FakeProvider` (a real implementation of the port) | Orchestration, routing, validation, retry, error mapping     |
| Route   | `FakeProvider` via app factory                     | Status codes, error envelope, no-key-leak assertions         |

**Recorded fixtures, not live calls, in CI.** Each adapter gets a fixture per
behaviour: success, schema rejection, 429 with `retry-after`, 401, truncated
stream, malformed NDJSON. Because the HTTP client is the only socket, adapters
are tested by passing a `fetch` stub — no `nock`, no `msw`, no new dependency.

**Determinism.** `FakeProvider` yields a fixed envelope from a fixture, so the
four validation stages in ADR-0008 are tested exactly. The evaluation harness
from ai-architecture §11 is a separate, opt-in, key-requiring run and is not
part of CI's default job.

## 11. What is intentionally not abstracted

Stated so the design is judged on its actual scope:

- **No model-router framework.** No dynamic selection by cost, latency or
  quality. Selection is explicit configuration. A router can be added as a
  routing _strategy_ later without touching adapters.
- **No plugin discovery.** Adapters are registered in one file at build time.
  There is no `require`-by-convention, no manifest scanning.
- **No provider-specific feature flags in the domain.** Prompt caching,
  reasoning effort, thinking budgets and tool use are adapter internals or
  future work.
- **No abstraction over embeddings or reranking.** Not needed; ADR-0011
  explicitly rejects vectors.
- **No generic "AI service" façade.** The orchestrator is the façade.
- **No streaming UI.** §8.
- **No persistence of provider configuration or usage.** Deferred until a
  concrete requirement needs it; see §13.

## 12. Contradictions with earlier documents, resolved

The brief forbids contradicting settled decisions and forbids silently assuming.
Both older documents that conflict are listed here with the resolution. Each
resolution is a decision record, not an edit to a superseded document.

| Earlier statement                                                                  | Conflict                                                                                              | Resolution                                                                                                                         |
| ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `ai-architecture.md` §4.2: "Local model (Ollama) — Post-MVP"                       | ADR-0021 makes local-first the product; a cloud-only MVP contradicts it                               | **ADR-0025** promotes Ollama into the first increment. §4.2 is corrected by an amendment note.                                     |
| ADR-0017: four storage modes incl. hosted encrypted-at-rest                        | ADR-0021 §3.4 retires hosted keys and at-rest encryption                                              | **ADR-0026** supersedes ADR-0017's storage table with two modes. ADR-0017's provider/BYOK decisions remain in force.               |
| ADR-0007 rule 3: "stored encrypted at rest if persisted at all"                    | Same                                                                                                  | **ADR-0026** restates it as: never persisted at rest in this architecture.                                                         |
| `ai-architecture.md` §4.1 table incl. hosted modes                                 | Same                                                                                                  | Amendment note pointing at ADR-0026.                                                                                               |
| `ai-architecture.md` §6: draft gets `modelMeta` attached                           | `artefactVersionSchema` has no `modelMeta` field; adding one is a schema change, forbidden this phase | **Open** — §13 Q2. Design must not depend on the answer.                                                                           |
| ADR-0007 interface: `usage(completion)` as a separate method                       | Usage is delivered with the completion; a separate method is dead weight                              | **ADR-0027** amends the port: usage is a field on `Completion`. Amendment note on ADR-0007.                                        |
| `technology-stack.md` §M3: "provider adapter SDK for the chosen provider"          | This design uses no SDK                                                                               | Not a contradiction of a decision (stack doc is recommendation); the SDK line is superseded by ADR-0027's no-SDK rationale.        |
| `system-architecture.md` §4 diagram: "repositories · SQL via Drizzle"              | No Drizzle in the codebase; persistence is `node:sqlite` with hand-written SQL                        | Pre-existing drift, unrelated to this phase. **Reported, not fixed** (fixing it is out of scope here).                             |
| `security-architecture.md` header: implements ADR-0014/0016, claims hosted posture | ADR-0021 supersedes both                                                                              | Pre-existing drift. The AI-specific sections (§5 secrets, §8 AI security) remain correct for local-first. **Reported, not fixed.** |

Naming correction worth stating: ADR-0008 refers to "the retry policy
(ADR-0007/0009)" — 0009 is the identity record. The retry policy is actually in
ai-architecture §9 and now ADR-0027. Cosmetic, recorded so a reader does not
chase a wrong reference.

## 13. Open questions

Each has a recommendation; none is decided in this document. The one-page
summary of what needs approval is
[MVP recommendation](ai-provider-mvp-recommendation.md),
and the issues found during review are in
[review findings](provider-design-review-findings.md).

**Q1 — Where does the wire contract live?** (`packages/provider-contract` vs
`packages/types`). _Recommendation:_ `packages/types` for the first increment,
because it is already the shared-schema home and a new package is a workspace
change for one file. Revisit when the evaluation harness needs it too. Impact of
either choice: a path.

**Q2 — How is `modelMeta` recorded without a schema migration?** The brief
forbids schema changes this phase, and FR-080 requires provider/model/prompt
version per generated artefact. _Options:_ (a) store it inside the existing
`content` JSON document under a reserved key; (b) add `model_meta` columns in
the migration that Phase 4 needs anyway; (c) defer until drafts are actually
written. _Recommendation:_ (a) now, (b) when the artefacts table lands in
Phase 4, because a JSON field is queryable in SQLite and requires no migration,
while a column is the honest long-term shape. This is a product-visible
decision only in that a later migration moves data; it is not user-visible.

**Q3 — Do dollar estimates ship in the MVP?** NFR-061 says usage is visible;
ADR-0017 says show dollars only when the user supplies prices; only OpenRouter
publishes prices. _Recommendation:_ tokens always, dollars only when a price is
known, always labelled "estimate". Never a price invented from a stale constant.

**Q4 — Is the default provider cloud or local?** ADR-0017 says no hidden
default that spends the developer's money. _Recommendation:_ first run is
unconfigured, and the workspace states "no provider configured" with a local
model as the suggested zero-cost path plus a cloud key as the alternative. No
model is ever used that the developer did not choose.

**Q5 — Session-key memory: is process memory an acceptable default?** It is the
only at-rest-free option short of env-only. _Recommendation:_ yes, and it is
already what `security-architecture.md` §5 states. Env mode is what an operator
who wants a key available immediately on every start should use.

**Q6 — Does streaming to the browser belong in M3?** §8 argues no.
_Recommendation:_ no. Revisit when mentor operations reliably exceed a
comfortable wait.

## 14. Requirements coverage

| Requirement                                    | Where satisfied                                                                                                                |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| FR-080 record provider/model/promptVersion     | §6, ADR-0027 §Usage and metadata                                                                                               |
| FR-081 developer sees which model              | §9 (`toPublicView`), ADR-0026                                                                                                  |
| FR-082 evaluation fixture set                  | §10, ai-architecture §11                                                                                                       |
| FR-083 prompt/model change needs justification | ai-architecture §10 (unchanged)                                                                                                |
| NFR-020 disclose what is sent                  | §9, ADR-0028 §5 disclosure text                                                                                                |
| NFR-021 no secrets in project content          | §9 boundary 1                                                                                                                  |
| NFR-022 keys configured server-side            | §7, ADR-0026                                                                                                                   |
| NFR-024 logs never contain keys/content        | §9 boundary 3                                                                                                                  |
| NFR-060 per-project and per-user limits        | **Partly.** Per-provider rate limiting in §9; per-_project_ accumulation is M3-T8 (needs persistence — see review findings F1) |
| NFR-061 project usage visible                  | **Partly.** Per-call tokens in ADR-0027 §Usage; per-project rolling total is M3-T8 (same reason)                               |
| NFR-062 graceful degradation                   | §9, ADR-0027 §Error taxonomy                                                                                                   |
| NFR-073 never returned to browser              | §9 boundary 2, tested                                                                                                          |

## 15. What this document does not do

It does not implement anything, does not change the database, does not touch
the web application, and does not settle the six questions in §13. It is the
input to the implementation roadmap in
[the implementation plan](ai-provider-implementation.md),
which is sequenced so that the smallest useful increment (Ollama, zero keys) is
independently testable before any cloud provider is wired.
