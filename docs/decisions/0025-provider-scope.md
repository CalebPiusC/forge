# 0025 — Provider scope: Ollama and OpenAI first, two more behind configuration

- **Status:** Proposed
- **Date:** 2026-12-06
- **Related:** ADR-0007, ADR-0017, ADR-0021, ADR-0026, ADR-0027
- **Supersedes in part:** the provider roadmap in
  [ai-architecture.md](../architecture/ai-architecture.md#42-provider-roadmap)
- **Founder-approved inputs:** multiple configurable providers; local-first
  product; no lock-in to one provider

## Context

FORGE's approved direction is multiple configurable providers with
bring-your-own-key (ADR-0017), in a local-first, single-user product with no
accounts or hosted service (ADR-0021).

Nothing in the existing record says **which** providers ship first. The AI
architecture defers the decision to "one initial cloud provider, chosen by
configuration" and places local models post-MVP. That second placement now
contradicts ADR-0021: a product whose defining property is that it works without
a cloud dependency should not make its only working configuration require a
cloud account and a credit card.

Six providers were evaluated against their integration requirements
([capability matrix](../architecture/provider-capability-matrix.md)). The
relevant finding is that **the integration cost is not evenly distributed**:

- Three providers speak one wire protocol. OpenAI, Groq and OpenRouter share the
  OpenAI Chat Completions shape, so one adapter serves all three.
- Ollama speaks a fourth protocol and needs no credential at all.
- Anthropic and Gemini each speak a distinct protocol with their own message
  shapes, schema subsets and streaming events.

So the choice is not "four adapters or six" but "how many **protocols**, and in
what order".

## Decision

**The first increment ships two adapters: Ollama and OpenAI. Groq and OpenRouter
follow as configuration entries on the OpenAI adapter. Anthropic and Gemini are
scheduled after the contract is stable.**

### Phasing

| Phase                      | Providers              | Why this order                                                                                                             |
| -------------------------- | ---------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| **A — first increment**    | **Ollama**, **OpenAI** | Two protocols, two credential modes, and the zero-key path proven first                                                    |
| **B — cheap additions**    | Groq, OpenRouter       | Same adapter as OpenAI: a registry entry, a base URL, fixtures. OpenRouter also supplies the only machine-readable pricing |
| **C — distinct protocols** | Anthropic, Gemini      | Each needs its own adapter; both add real value, neither is required to prove the architecture                             |

### Why Ollama is in the first increment, not post-MVP

1. **It is the only configuration that proves the product's central claim.** A
   local-first tool whose AI requires a cloud key is local-first in storage only.
   Ollama is the proof that the mentor works with no account, no key, no egress.
2. **It is the best test of the abstraction.** A provider with no auth, a
   different stream framing (NDJSON vs SSE), a different schema field and no cost
   model exercises every part of the port that a second cloud provider would not.
   Designing against two protocols from day one is what prevents an
   OpenAI-shaped abstraction that quietly assumes a `Bearer` token.
3. **It is a credential-free test surface.** CI cannot call a paid API but can
   run the full adapter against a recorded NDJSON fixture, which means the
   first increment can be tested end to end without a secret.
4. **It is the honest first-run experience.** ADR-0017 forbids a hidden default
   that spends money. The first-run state is therefore "not configured", and
   without Ollama that state has no working option.

The cost is accepted: Ollama's quality is lower than a frontier cloud model, and
its cold-start latency makes timeout configuration mandatory rather than
optional. Both are adapter-local concerns, which is the test of whether the
abstraction is doing its job.

### Why OpenAI is the first cloud provider

Not because it is the best model, but because it is the **cheapest protocol
decision**: the same adapter covers Groq and OpenRouter, so the second and third
cloud providers cost configuration rather than code. Choosing Anthropic or Gemini
first would leave the OpenAI-compatible family unserved and require a second
adapter before the third provider works.

It also has the most predictable structured-output mode (`json_schema` with
`strict: true`), which makes it the right first exercise of the schema-projection
path.

### Why Anthropic and Gemini are not first

Both are strong providers and both are in scope. They are deferred because each
requires a distinct adapter, and the marginal value of a third protocol in the
first increment is lower than the marginal value of making two work well. Their
specific differences — `max_tokens` mandatory, system prompt as a top-level
parameter, `user`/`model` roles, a narrower schema subset — are documented now so
the port does not accidentally preclude them.

### What "supported" means at each phase

A provider is supported when:

1. Its adapter passes the shared conformance suite
   ([interface spec §9](../architecture/provider-interface-spec.md#9-conformance-suite)).
2. Its models are in the registry with capability metadata.
3. It appears in the configuration surface with a documented env var name.
4. Its failure modes are documented in the user-facing failure guide (M3-T10).

A registry entry without a passing suite is not support; it is an untested claim.

## Consequences

**Positive**

- The first increment can be tested with no credential and no network, so it can
  be reviewed and merged before any key exists.
- Two protocols from the start prevents an abstraction that assumes a cloud
  bearer token.
- Adding the second and third cloud providers is near-free.
- Local-first is true in the AI layer, not only in the storage layer.

**Negative**

- Two adapters in the first increment is more work than one, and Ollama's
  streaming format has no shared code with SSE.
- Local models will produce weaker structured output, so a developer who starts
  with Ollama may form a poor first impression of mentor quality. Mitigated by
  the first-run copy naming the trade-off rather than hiding it.
- Provider scope is now a decision with a schedule, which means the schedule will
  be questioned. That is preferable to an open question that blocks planning.

## Alternatives considered

| Alternative                                                                                 | Why not chosen                                                                                                                                                     |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **One cloud provider only, local models later** (the current ai-architecture §4.2 position) | Contradicts ADR-0021's local-first premise; makes the product's central claim untestable until after launch                                                        |
| **All six at once**                                                                         | Six protocols and six conformance suites before one mentor operation works. The abstraction would be designed against imagined needs rather than two real ones     |
| **Ollama only, cloud later**                                                                | Proves the zero-key path but never exercises auth, rate limits or cost — the parts most likely to be wrong                                                         |
| **OpenAI-compatible only (OpenAI, Groq, OpenRouter)**                                       | Cheapest path, but three providers behind one protocol look like multi-provider support while sharing one protocol's assumptions. That is lock-in with extra steps |
| **Anthropic first**                                                                         | Requires a distinct adapter before any provider-compatible family works; delays the third provider by a whole adapter                                              |
| **A router library instead of adapters**                                                    | Owns the interface, hides failure semantics, and maps poorly onto FORGE's citation and validation pipeline (already rejected in ADR-0007)                          |

## Revisit when

- The contract has been stable across two adapters and a third protocol is cheap
  to add — then reconsider the phasing for Anthropic and Gemini.
- A provider introduces a capability FORGE needs that the port cannot express
  (server-side tool use, native citation with validation, batch APIs).
- FORGE ships a packaged desktop app, which would make an OS-keychain-backed
  provider setup viable (ADR-0026).
