# AI provider layer: implementation plan

This document turns the provider design into an ordered set of small tasks. Each
task is independently reviewable, independently testable, and leaves the
repository in a working state. It is sequenced so the **first useful increment
needs no API key, no network and no new dependency**.

**Status:** proposed, pending approval. **No task below has been started.**

**Inputs:** [ai-provider-architecture.md](../architecture/ai-provider-architecture.md),
[provider-interface-spec.md](../architecture/provider-interface-spec.md),
[provider-capability-matrix.md](../architecture/provider-capability-matrix.md),
[provider-security-assessment.md](../architecture/provider-security-assessment.md),
ADR-0025, ADR-0026, ADR-0027.

## 1. How this maps to the existing roadmap

Roadmap M3-T1 is "Implement the AI provider abstraction and configuration". It is
one line that contains roughly three weeks of work. This plan decomposes it into
twelve tasks grouped in four increments. M3-T2 (prompt/model versioning), M3-T7
(evaluation harness), M3-T8 (cost/rate/timeout) and M3-T9 (redaction) overlap;
where a task here delivers part of one, it is noted.

No task here implements a mentor capability (discovery, requirements,
architecture, roadmap). Those are M3-T3…T6 and depend on this layer, not the
reverse. **This plan stops at "a provider can be configured, called, validated
and tested".**

## 2. Increment map

| Increment                     | Tasks   | Ends when                                                                        | Needs a key? |
| ----------------------------- | ------- | -------------------------------------------------------------------------------- | ------------ |
| **0 — Contract**              | P1–P3b  | The port, the HTTP layer and the registry exist and are fully tested with a fake | No           |
| **1 — Local, end to end**     | P4–P5   | A real generation works against Ollama, validated and typed                      | No           |
| **2 — Cloud**                 | P6–P7   | OpenAI works, then Groq/OpenRouter as configuration                              | Yes          |
| **3 — Configuration surface** | P8–P9   | A developer can see and set provider state over HTTP, with leak tests            | Yes          |
| **4 — Operations**            | P10–P11 | Health, usage, disclosure docs, conformance suite complete                       | Optional     |

```mermaid
flowchart LR
    P1["P1 Port types"] --> P2["P2 HTTP client"]
    P1 --> P3["P3 Registry + catalogue"]
    P2 --> P4["P4 Ollama adapter"]
    P3 --> P3b["P3b Config file"]
    P3 --> P4
    P3b --> P4
    P4 --> P5["P5 Orchestrator wiring<br/>(fake provider first)"]
    P2 --> P6["P6 openai-compatible adapter"]
    P3 --> P6
    P5 --> P7["P7 Groq + OpenRouter entries"]
    P6 --> P7
    P5 --> P8["P8 Credential store"]
    P8 --> P9["P9 Config API + leak tests"]
    P9 --> P10["P10 Health + usage surface"]
    P6 --> P11["P11 Conformance suite"]
```

## 3. Tasks

### P1 — Port types and the dialect projection

**Deliverable**

- `apps/api/src/ai/ports.ts`: `ProviderPort` (named `ProviderAdapter` in the
  spec), `ProviderRequest`, `ProviderEvent`, `Completion`, `Usage`,
  `AdapterContext`, `CredentialHandle` interface, `ProviderErrorKind`.
- `apps/api/src/ai/errors.ts`: `ProviderError` class, `classifyError` helpers,
  the kind → HTTP status → `ERROR_CODES` mapping table as data.
- Canonical schema type and one projection function per dialect, as pure
  functions with no network.

**Tests** (no network, no mocks needed)

- Every `ProviderErrorKind` maps to exactly one status and one code; a test
  enumerates the union so adding a kind without a mapping fails.
- Projection: the canonical fixture schema produces a valid OpenAI-strict
  document (all required, `additionalProperties: false`, no unsupported
  keywords), and an unchanged document for Ollama.
- `JSON.stringify` of a `CredentialHandle` stub contains no secret.
- `packages/types` `ERROR_CODES` gains the eight provider codes; the existing
  `apiErrorSchema` still parses an error carrying one of them (**additive
  check**, not a schema change).

**Independent** because it adds types and pure functions and changes no runtime
behaviour. **Depends on:** nothing.

**Size:** small. **Risk:** the Zod decision (interface spec §5) may change where
the canonical schema is authored, not the shape of this task.

---

### P2 — The outbound HTTP client

**Deliverable**

- `apps/api/src/ai/http.ts`: one function that performs a `fetch`, applies an
  `AbortSignal.timeout` deadline, redacts `authorization`, `x-api-key` and
  `x-goog-api-key` before any log call, and returns either a parsed JSON body or
  an async iterable of decoded SSE/NDJSON frames — selected by a flag, not by
  provider.
- Two frame decoders: SSE (`data:` lines, `[DONE]`), NDJSON (one object per
  line). Both are pure functions over a byte stream.

**Tests**

- Timeout fires, the signal aborts, a `timeout` error is produced.
- A 401 response throws with `auth` and the body is not included in the error.
- The log call for a failure contains no header value from the request.
- SSE decoder: multi-line `data:` events, `[DONE]` termination, an event split
  across two chunks, and a truncated final event.
- NDJSON decoder: multiple objects in one chunk, an object split across chunks,
  and a blank final line.

**Independent** because nothing calls it yet; fully tested against a fake
`fetch`. **Depends on:** P1 (error kinds).

**Size:** medium — this is the highest-value task in the plan, because every
provider bug that is not a schema bug is a framing bug here.

---

### P3 — Registry, model catalogue and routing

**Deliverable**

- `apps/api/src/ai/registry.ts`: `ProviderDefinition` and `ModelDefinition` for
  Ollama and OpenAI with real capability metadata (context window, output
  ceiling, dialect, streaming, pricing or none). Ollama's `credential: 'none'`.
- `apps/api/src/ai/routing.ts`: `resolve(task, override?) → RouteResolution`
  with `source` recorded.

**Tests**

- Resolution order: explicit beats task default beats provider default; no
  configuration produces a `not-configured` result, not a throw.
- Every model entry has a non-empty context window and a dialect from the known
  set; a table-driven test fails if a future entry omits one.
- Ollama's definition has `credential: 'none'` and no `envVars`; OpenAI's has
  both. This encodes the "absence is a normal state" rule.
- A pricing-less model is distinguishable from a free one.

**Independent** because it is data plus a pure resolver. **Depends on:** P1.

**Note:** adding a provider after this task should be a registry entry plus an
adapter. If it ever requires touching `routing.ts`, the abstraction has failed.

---

### P3b — Provider configuration file

**Deliverable**

- A validated `provider-config.json` under `FORGE_DATA_DIR` holding **selection
  only**: default provider/model, per-task routes, and the Ollama base URL
  (architecture §7.1). Nothing secret.
- A Zod schema with a `version` field, loaded once at start, refusing to start
  with `CONFIGURATION_INVALID` on a bad file (NFR-071), and renaming rather than
  deleting an unparseable file.
- A write path that rejects any field name matching `/key|secret|token|password/i`
  at any nesting depth.

**Tests**

- Valid file → parsed selection, task routes preserved.
- Invalid JSON → startup error naming the file; original preserved as
  `.invalid.json`.
- Unknown `version` → explicit error, not a silent upgrade.
- A file containing `"apiKey"` at any depth is refused at load and at write —
  the test that stops a credential being persisted by accident.
- Absent file → defaults with no provider configured (the first-run state).

**Independent** because it is load/save plus a schema; it makes no network call
and touches no provider. **Depends on:** P3.

**Size:** small. **Note:** this is design item 6, "provider configuration
persistence", answered for everything that is not a credential. The credential
is answered by ADR-0026, and the answer is "never persisted".

---

### P4 — Ollama adapter, end to end

**Deliverable**

- `apps/api/src/ai/adapters/ollama.ts` using native `/api/chat` with
  `options.num_ctx` from the model's context window, `format` for the schema,
  and `prompt_eval_count` / `eval_count` as usage. Prefers native over `/v1`
  because the compatibility endpoint silently truncates at the default context.
- Recorded NDJSON fixtures.

**Tests** (conformance subset, all offline)

- Success stream → `Completion` text, usage, `finishReason`.
- `done_reason: 'length'` → `finishReason: 'length'`.
- Connection refused → `unavailable`.
- Schema passed through unchanged (full JSON Schema dialect).

**Integration test (optional, skipped when no daemon is running):** one real
generation against `127.0.0.1:11434`, guarded by a probe of `/api/tags`, so CI
without Ollama stays green. This is the only test in the plan that can touch a
socket, and it must not be required.

**Independent**: this is the first task that makes a real call, and it does so
without a credential. **Depends on:** P1, P2, P3.

**Size:** medium. **Risk:** model availability on the developer's machine; the
integration test is therefore optional by design.

---

### P5 — Orchestrator wiring with a fake provider

**Deliverable**

- A `FakeProvider` implementing the port from a fixture.
- The thinnest real route: `POST /v1/projects/:id/mentor/echo` **or** a CLI
  entry point — whichever the founder prefers for the first end-to-end
  demonstration. It runs assemble → resolve → call → validate → return, and
  stages nothing.
- Retry decorator applied.

**Tests**

- End-to-end through `buildApp`: a valid fixture produces a validated envelope;
  an invalid one produces `MENTOR_OUTPUT_INVALID` and writes nothing.
- Retry: a first-attempt `unavailable` then a success yields one result and one
  retry log; an `auth` failure retries zero times.
- Retry stops after the first delta is delivered.
- Total budget is respected across attempts.

**Independent** because it proves the pipeline without any provider. **Depends
on:** P1, P2 (for the decorator), P3.

**Why before a cloud adapter:** it is the cheapest place to discover that the
orchestration seam is wrong, and it can be reviewed without a key.

---

### P6 — `openai-compatible` adapter (OpenAI)

**Deliverable**

- `apps/api/src/ai/adapters/openai-compatible.ts`: `response_format` with
  `json_schema` and `strict: true`, `stream_options.include_usage`, Bearer auth,
  `x-ratelimit-*` / `retry-after` extraction.
- Recorded SSE fixtures.

**Tests**

- The conformance suite (§4) passes for `wire: 'openai-compatible'`.
- The strict-schema projection used here is the one tested in P1 — the same
  function, not a copy.
- `finish_reason: 'length'` surfaces as truncation.
- 429 with `retry-after: 3` produces a 3 s delay (fake timers).

**Independent.** **Depends on:** P1, P2, P3.

**Size:** medium. **Risk:** the strict-mode subset is stricter than documented
for edge schemas; the projection test catches it in P1 rather than here.

---

### P7 — Groq and OpenRouter as configuration

**Deliverable**

- Two registry entries using the existing adapter, with distinct base URLs,
  `envVars` and model catalogues.
- OpenRouter request options: `allow_fallbacks: false`, `data_collection:
'deny'`, `require_parameters: true`.

**Tests**

- No new adapter file exists; a test asserts that both providers resolve to the
  `openai-compatible` adapter — the "adding a provider is configuration" claim,
  made executable.
- OpenRouter's request body contains `allow_fallbacks: false`. This is a
  guarantee, not a preference: silent re-routing changes who sees project
  content (NFR-020).
- Groq's model entries carry the token ceiling, so a context that cannot fit is
  rejected before the call rather than after the 429.

**Independent**, small, and the cheapest proof that the design generalises.

---

### P8 — Credential store

**Deliverable**

- `apps/api/src/ai/credentials.ts`: `CredentialStore` with `environment` and
  `session` modes, precedence environment > session, `set()` returning a
  fingerprint, `clear()`, `status(providerId)` without a secret field.
- `CredentialHandle` implementation with a non-enumerable secret and a
  `toJSON()` that yields the fingerprint only.

**Tests**

- Precedence: env set and session set → env wins, and `mode` reports
  `environment`.
- `JSON.stringify(store.status(...))` contains no secret material.
- `reveal()` appears in exactly one source file (a source-level test).
- Setting a session key and restarting (re-instantiating the store) loses it;
  an env key does not.
- A `none` provider returns `configured: true` with `mode: 'none'`.

**Independent**, fully testable with no network. **Depends on:** P1 (handle type).

**Size:** small — deliberately, because the structural controls are more
valuable than the code.

---

### P9 — Configuration endpoints with leak tests

**Deliverable**

- `GET /v1/providers` → configured providers with mode, fingerprint, whether a
  key is present, model catalogue summary. No secret.
- `PUT /v1/providers/:id/credential` → accepts a key, stores it in session,
  returns `{ fingerprint, mode }`. Never echoes the key.
- `DELETE /v1/providers/:id/credential`.
- All requests inherit the existing local security policy automatically; no new
  security code.

**Tests**

- Every response body is asserted not to contain any 8-character substring of
  the test key (NFR-073), on all three routes, success and error paths.
- A body containing a key is redacted from logs (NFR-024).
- `PUT` with an empty or whitespace key → `VALIDATION_FAILED`, nothing stored.
- `GET` on a `none` provider reports `mode: 'none'`, `configured: true`.
- Requests without the browser Origin header are refused by the existing policy
  — a regression test that the new routes did not bypass it.

**Independent** given P8. **Depends on:** P8.

**Explicitly not in this task:** any UI. The UI is frozen; this is the API seam.

---

### P10 — Health and usage surface

**Deliverable**

- `GET /v1/providers/:id/health` → `configured | reachable | capable` with the
  checks defined in the architecture document §9. Cached in memory, short TTL,
  never persisted.
- Usage attached to the completion in the response envelope: tokens, and cost
  only when the model has a price.

**Tests**

- Health never transmits project content (assert the outbound URL against an
  allowlist of listing endpoints).
- A health check for a provider with no key returns `configured: false` without
  a network call.
- Usage reports `estimatedCostUsd: undefined` for Ollama and for a price-less
  model — absent, not zero.

**Independent.** **Depends on:** P3, P8, P9.

---

### P11 — Conformance suite as a reusable harness

**Deliverable**

- One table-driven suite in `apps/api/src/ai/__tests__/conformance/` that every
  adapter must be registered against. Adding an adapter without registering it
  fails a test.

**Tests**

- The suite itself is tested: a deliberately broken fake adapter fails every
  check it should, so the harness cannot silently pass everything.

**Independent**, and it retires a whole class of "the new adapter works but
forgot the 429 case" bugs.

## 4. Definition of done for the increment

The provider layer is "done enough" for M3-T3 onward when:

1. `pnpm test` covers all twelve tasks' assertions with **no network and no
   key**, and the optional Ollama integration test is skipped cleanly.
2. `pnpm typecheck` and `pnpm build` are clean; **no new dependency** appears in
   any `package.json`.
3. A new provider can be added by writing one adapter file and one registry
   entry, and a test asserts this (P7).
4. No route, log line or type exposes a credential, proven by the tests in P8
   and P9.
5. A generation against Ollama produces a validated envelope with recorded
   `provider`, `model` and token counts, and the answer to Q2
   (architecture §13) determines where those are stored.

## 5. Explicitly out of scope for this plan

- Any mentor capability (discovery, requirements, architecture, roadmap) —
  M3-T3…T6.
- Prompt templates and their versioning — M3-T2.
- The evaluation harness with baselines — M3-T7 (P11 is a conformance harness
  for adapters, not a quality harness for prompts).
- Streaming to the browser.
- Anthropic and Gemini adapters — Phase C, after the contract is stable across
  two protocols.
- Any UI.
- Any schema change (the one open question, Q2, is about where metadata lives,
  not about adding a table now).

## 6. Risks and mitigations

| Risk                                                                              | Likelihood | Mitigation                                                                                                                           |
| --------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Ollama's structured output is poor on small models, giving a bad first impression | High       | Document the trade-off in first-run copy; make OpenAI the recommended path for quality and Ollama the recommended path for zero-cost |
| The Zod split forces rework of the schema layer                                   | Medium     | Isolated to P1's projection functions and decided before P4/P6                                                                       |
| An adapter's `classifyError` misclassifies, causing a retry loop                  | Medium     | Conformance suite has one case per kind; the decorator's total budget caps damage                                                    |
| Provider API drift between now and implementation                                 | **High**   | Capability matrix §8 re-verification procedure, per adapter PR                                                                       |
| Scope creep into mentor capabilities                                              | Medium     | This document's out-of-scope list is the contract                                                                                    |
| A key leaks through a route added later                                           | Low        | `reveal()`-in-one-file test plus the response-substring test, both cheap to extend                                                   |

## 7. Suggested order of review

If the founder approves the design but wants to sequence approvals separately:

1. **P1–P3 as one PR** ("the contract, with no provider"). Reviewable without
   any provider knowledge.
2. **P4 as its own PR** ("the zero-key path"). This is the one worth running on
   a real machine before anything else.
3. **P5, then P6, then P7.** Each is small and independently revertible.
4. **P8–P9** together, because the store without the endpoints is dead code.

P10 and P11 can land whenever.
