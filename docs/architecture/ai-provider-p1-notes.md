# P1 implementation notes

Records what P1 actually decided and built, and the two departures from the
written plan. Kept short: the design is in the architecture documents, and this
file only covers what implementation forced.

**Scope:** P1 of [the implementation plan](ai-provider-implementation.md) —
port types, error taxonomy, canonical schema strategy, dialect assertion, tests.
No adapters, no routes, no UI, no schema change, no new dependency.

## 1. The Zod strategy was decided, as P1 required

The plan left one technical question open: whether the wire contract is authored
in `zod/v4` and derived, or hand-written beside the Zod 3 schemas.

**Chosen: author in `zod/v4` and derive** (`packages/types/src/mentor-contract.ts`).

Reasons, in order of weight:

1. **No dependency change.** `zod@3.25.76` is already installed, and `zod/v4` is
   a subpath export of _that same package_. Nothing is upgraded; the constraint
   "do not upgrade Zod to obtain JSON Schema generation" is satisfied literally.
2. **One source of truth.** A TypeScript type, a runtime validator and a wire
   schema cannot drift if two of the three are derived from the first.
3. **The alternative costs more.** Hand-writing the JSON Schema beside the Zod
   one doubles the surface and makes drift the default failure mode.

**Accepted cost:** two Zod APIs in one package. The existing domain schemas
(`project.ts`, `artefact.ts`, `domain.ts`) stay on the v3 API and are untouched;
only the new model-output contract uses v4. The header comment in
`mentor-contract.ts` says which is which so the next contributor is not surprised.

**Verified, not assumed:** `z.toJSONSchema` is absent on the v3 root and present
on `zod/v4`; a v3-authored schema throws when handed to the v4 converter. Both
were executed before the decision was written down.

## 2. Departure from plan: the schema is derived lazily

**What changed.** The plan's P1 speaks of "the canonical schema" as a value. It
was implemented as `getMentorResponseJsonSchema()` / `getMentorResponseCanonicalSchema()`
— functions with a memoised cache — rather than exported constants.

**Why.** `@forge/types` is imported by browser code. A module-level
`z.toJSONSchema(...)` runs on import, so any `'use client'` component that
touched this module would pay the cost and pull the converter into the client
bundle.

This was not theoretical. Adding a probe page that imported the schema from a
client component, and rebuilding, put `toJSONSchema` into **1** client chunk and
grew the page from 24.7 kB to 28.3 kB. After making derivation lazy, the same
probe produced **0** hits at 24.7 kB.

**Guard.** A test in `mentor-contract.test.ts` fails if any export is an object
carrying a `jsonSchema` property — i.e. if someone reintroduces a module-level
constant and silently re-breaks bundle safety.

**Impact on the design:** none. `CanonicalSchema` is unchanged; only how an
adapter obtains one.

## 3. Departure from plan: `PROVIDER_CAPABILITY_UNSUPPORTED` is a code, not a kind

The spec names eight `ProviderErrorKind`s and a ninth `ERROR_CODES` entry,
`PROVIDER_CAPABILITY_UNSUPPORTED`, with no kind. P1 keeps that asymmetry and
makes it explicit with a separate `CapabilityError` class rather than a ninth
kind.

**Why it matters.** A capability refusal happens **before any request exists** —
FORGE declining to call a model that cannot honour a schema. Filing it under
`invalid-request` would claim the provider rejected something, and would make it
retryable-looking to anything that reads the mapping. Keeping it a distinct class
means it never reaches the retry decorator at all.

`classifyError` still maps a stray `CapabilityError` to a non-retryable kind, so
the decorator is safe even if one leaks through.

## 4. The dialect assertion is the seam, and it is proven able to fail

`assertDialectCompatible(schema, dialect)` asserts; it does not rewrite, per
ADR-0027 §3 as amended and review finding F2.

The design's own criterion was that the assertion "must be able to fail, or it is
decorative". Tests therefore include deliberately non-conforming schemas
(`allOf`, missing `additionalProperties`, optional properties) and assert that
each is rejected with a path and a reason. Without those, the fourteen passing
assertions on the canonical schema would prove nothing.

Only four dialects are modelled — `openai-strict`, `ollama-format`,
`anthropic-json`, `gemini-json`. `groq` and `openrouter` are deliberately absent:
both speak the OpenAI-compatible wire, so their schema rules **are**
`openai-strict`. Naming them would imply a distinction that does not exist at the
schema layer.

## 5. Error codes moved to their own module

`ERROR_CODES` moved from `api.ts` to `error-codes.ts` and is re-exported from
`api.ts`, so every existing import is unchanged. The reason is that the taxonomy
grew from 7 to 16 entries and would have tripled a file whose job is the response
envelope. No code changed value; the existing seven are byte-identical.

## 6. What P1 deliberately did not build

- **No adapters.** `ports.ts` is a contract; nothing implements it outside tests.
- **No `CredentialStore`.** `credential-handle.ts` provides the handle and its
  security properties; the env/session store is P8. P1 owes the leak behaviour,
  and it is tested.
- **No HTTP.** `http.ts` is P2. The `reveal()`-in-one-file test already has its
  allowlist ready for it.
- **No projection functions.** See §4.
- **No resilience decorator.** ADR-0027 §6; P2/P5.
- **No `modelMeta` storage decision** (architecture §13 Q2). Unchanged and still
  open; P1 does not touch persistence.

## 7. Known limitations, stated

1. **`classifyError` guesses from shape.** Without an adapter's richer context
   (an HTTP status, a provider error code) it can only recognise abort-like
   errors and `TypeError`. That is why adapters are required to convert known
   conditions themselves and `toProviderError` accepts an override.
2. **The `reveal()`-in-one-file test is source-text based** and breaks under a
   rename. It is paired with the prototype-walking runtime assertions in
   `credential-handle.test.ts`, which are what actually catch a getter or a
   helper method returning the secret.
3. **`gemini-json` rules are provisional.** The capability matrix marks Gemini's
   subset as unconfirmed; only composition keywords are asserted. Expected to
   change in Phase C.
4. **`traceabilityViolations` is the structural half only.** It catches an
   ungrounded response; it cannot check that each individual requirement cites a
   real, approved version. That needs the database and is the orchestrator's job.
