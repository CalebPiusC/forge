# 0027 — The provider adapter contract

- **Status:** Proposed (amended in review: dialect projection deferred; §6 amended by ADR-0030)
- **Date:** 2026-12-06
- **Related:** ADR-0007, ADR-0008, ADR-0017, ADR-0025, ADR-0026
- **Amends:** ADR-0007 (the interface members and the capability descriptor)
- **Specification:** [provider-interface-spec.md](../architecture/provider-interface-spec.md)
- **Evidence:** [provider-capability-matrix.md](../architecture/provider-capability-matrix.md)

## Context

ADR-0007 decided that FORGE has a provider abstraction, that SDK types do not
cross it, and that the domain never depends on a provider. It sketched four
members. It did not specify a request shape precise enough to implement, an error
taxonomy, a retry model, a streaming event format, or how one schema is expressed
in six dialects.

Two providers were then researched in detail
([capability matrix](../architecture/provider-capability-matrix.md)), and three
things became visible that the sketch could not have anticipated:

1. **Usage is part of the completion, not a separate query.** Every provider
   surveyed reports tokens in or beside the final stream chunk.
2. **Context length is a property of the model, not the protocol.** Two models
   behind the same OpenAI-compatible endpoint have different windows; Groq's
   token ceiling differs from OpenAI's.
3. **The schema dialect is the real integration cost.** The same envelope must
   satisfy OpenAI's strict subset, Gemini's narrower subset and Ollama's full
   JSON Schema. This, not message formatting, is what makes an adapter.

This record makes the contract explicit so adapters can be implemented and tested
against it.

## Decision

**One four-member interface, one request shape, one closed error taxonomy, and
retry as a decorator rather than an adapter responsibility.**

### 1. The interface

```text
ProviderAdapter
├── providerId · wire · capabilities     (data, not behaviour)
├── stream(request, context)             → AsyncIterable<ProviderEvent>
└── classifyError(error)                 → ProviderErrorKind   (total)
```

Two amendments to ADR-0007:

- **`usage(completion)` is removed.** It is a field on `Completion`. A method
  that takes the completion as its only argument is a field with extra steps.
- **`capabilities.maxContextTokens` is removed** and replaced by per-model
  metadata in the registry. The protocol does not have a context length; the
  model does.

The adapter also declares `wire` — the protocol it speaks
(`openai-compatible`, `anthropic`, `gemini`, `ollama`) — because there is **one
adapter per protocol, not per brand**. `openai-compatible` serves OpenAI, Groq and
OpenRouter.

### 2. Stream semantics

`stream()` yields `text-delta` events, then exactly one `done` carrying the
`Completion`. It never yields an error event; failure is a typed throw. It never
retries; it performs exactly one network attempt.

`Completion.finishReason` distinguishes `length` from `stop` **because truncated
JSON fails schema validation with a misleading error**, and the honest message is
"the model ran out of output budget".

### 3. One canonical schema, with a dialect seam

The request carries a `CanonicalSchema` (name, version, JSON Schema). The
canonical schema is authored to the strictest rules (all properties required,
`additionalProperties: false`, no composition keywords), so providers that allow
more simply accept it unchanged. Modelling optionality as required-with-`null`
is the price of a single contract.

**Amendment (review F2): projection is deferred; the assertion ships.** Under
the MVP provider set — Ollama, OpenAI, Groq, OpenRouter — a canonical schema
authored to strict rules is accepted **unchanged** by every in-scope provider.
The only dialects that require a rewrite are Gemini's narrower subset at Phase C.
Building rewrite functions now would be an abstraction with no MVP consumer and
no failing test that could prove it correct.

So the adapter call site is `assertDialectCompatible(schema, dialect)`, which
fails loudly when the schema uses a construct the target dialect rejects.
`projectForDialect()` is added behind the same call site when Phase C lands, and
its first version is then written against a real failing fixture. This changes no
guarantee: validation (ADR-0008) is untouched and the schema reaches every
provider.

**Unresolved, and stated as such:** whether the canonical schema is authored in
`zod/v4` and derived with `z.toJSONSchema()`, or hand-written beside the existing
Zod 3 schemas. Verified constraint: `z.toJSONSchema` does not exist on the pinned
Zod 3 `zod` root, exists on `zod/v4`, and **throws on a v3-authored schema**.
This record does not settle it; the interface spec records the options and a
recommendation. No adapter work is blocked by it because projection is a pure
function either way.

### 4. Error taxonomy is closed and mapped

Eight kinds: `auth`, `rate-limited`, `timeout`, `unavailable`,
`invalid-request`, `content-filter`, `not-configured`, `unknown`. Each maps to a
retry decision, an HTTP status and an additive `ERROR_CODES` entry.

**`classifyError` must be total** — it returns a kind for any input, never
throws. That totality is what lets the retry decorator work without knowing any
provider.

**Auth failures are never retried**, and the browser never receives a provider's
raw error text, because error bodies can echo the request (NFR-020, NFR-024).

### 5. Resilience is a decorator

`withResilience(adapter, policy)` wraps the port. Retry applies only to
`rate-limited`, `timeout` and `unavailable`; only before the first text delta is
delivered (a retry after output has been seen would duplicate text); honours
`retry-after`; and is bounded by **total elapsed time**, not per attempt.

### 6. Routing is explicit, with a recorded reason

> **Amended by [ADR-0030](0030-no-provider-default-routing.md).** The
> provider-default tier described below is **removed**. Resolution is now
> explicit override → task default → `PROVIDER_NOT_CONFIGURED`, and `source` is
> `explicit` or `task-default` only. The original text is preserved because the
> reasoning that produced the tier is worth keeping; the decision it reached is
> not. ADR-0028 §1 (no default model) takes precedence over this section.

Resolution: explicit override → task default → provider default → error. The
resolved route records `source` (`explicit` / `task-default` /
`provider-default`) so the UI can say why a model was used (FR-081). **No
capability, cost or latency-based selection in the MVP.** No silent fallback
(ADR-0007 rule 4).

### 7. No SDK, and no new dependency

Adapters use the global `fetch` (Node 22, verified), `AbortSignal.timeout` and
`ReadableStream`. No provider SDK, no HTTP client library, no schema-projection
library, no router.

## Consequences

**Positive**

- An adapter is a translation plus a conformance suite, reviewable in isolation.
- Two protocol implementations cover four of the six providers.
- Retry, timeout and rate-limit behaviour is written and tested once.
- The port has no HTTP, config, credential or database knowledge, so it is
  trivial to fake in tests, which is what makes the pipeline testable without a
  provider.

**Negative**

- The lowest-common-denominator request shape means provider-specific features
  (prompt caching, reasoning budgets, native citations) are adapter internals
  and cannot be used by the domain.
- The strict canonical schema rejects some schema shapes a single provider would
  accept.
- Retry-before-first-delta requires buffering one event, which is a small cost
  paid on every streaming call.
- `classifyError` is per adapter and is the most likely place for a subtle bug;
  the conformance suite has one test per kind for that reason.

## Alternatives considered

| Alternative                                            | Why not chosen                                                                                                                                       |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Keep ADR-0007's four members unchanged**             | `usage(completion)` is dead weight and `maxContextTokens` on the protocol is factually wrong; leaving them would encode a known error                |
| **Adapters own their retry logic**                     | Duplicated across six adapters, untestable in isolation, and each would get backoff subtly wrong                                                     |
| **A shared `BaseAdapter` class**                       | Inheritance for shared translation logic where the protocols share almost nothing; composition of `http.ts` gives the same reuse without a hierarchy |
| **Return `{ ok, error }` instead of throwing**         | Callers can forget to check; a typed throw cannot be ignored                                                                                         |
| **A generic `request(url, body)` on the port**         | Moves wire knowledge into the caller, which is the lock-in the port exists to prevent                                                                |
| **A schema library that converts Zod to all dialects** | New dependency for a projection of one schema; the dialects are enumerable and the tests are more valuable than the library                          |
| **Model-level adapters (one per model)**               | Combinatorial explosion; models change weekly, protocols do not                                                                                      |

## Revisit when

- A third protocol is added and the canonical schema needs a second projection
  path (Anthropic or Gemini, Phase C).
- A provider capability is required that the port cannot express.
- The Zod strategy is settled (interface spec §5), which may remove the
  hand-written schema entirely.
