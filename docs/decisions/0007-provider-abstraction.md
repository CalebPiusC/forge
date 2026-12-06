# 0007 — Model-agnostic provider abstraction with server-side configuration

- **Status:** Proposed (amended by ADR-0026 and ADR-0027)
- **Date:** 2026-12-06
- **Amendment note:** two parts of this record are narrowed by later decisions.
  Rule 3 ("stored encrypted at rest if persisted at all") is superseded by
  [ADR-0026](0026-provider-credential-storage.md), which establishes that keys
  are never persisted at rest because [ADR-0021](0021-local-first-product-direction.md)
  removed the threat that encryption existed to defend against. The interface
  sketch is made precise by [ADR-0027](0027-provider-adapter-contract.md):
  `usage(completion)` is removed in favour of a field on the completion, and
  `maxContextTokens` moves from the protocol-level capability descriptor to
  per-model registry metadata, because it is a property of the model. The
  reasoning below is unchanged and still binding; read the interface sketch as
  refined by ADR-0027.
- **Related:** ADR-0006, ADR-0008, ADR-0025, ADR-0026, ADR-0027, [AI architecture](../architecture/ai-architecture.md)
- **Product requirements:** FR-080, FR-081, NFR-022, NFR-060 to NFR-062

## Context

FORGE must not be locked to one AI company. The brief explicitly requires
multiple providers, user-provided keys, and a future path to local models.
Providers differ in streaming protocol, tool-calling format, structured-output
support, token accounting, and error taxonomy, and each changes frequently.

The MVP needs to ship with one working provider without designing an
integration framework for a dozen.

## Decision

Define a **minimal provider interface** that every adapter implements, and
treat providers as configuration rather than code paths in the domain.

The interface covers only what FORGE actually needs:

```text
ProviderAdapter
├── capability descriptor   (streaming, structured output, max context)
├── stream(request)         → async stream of text deltas + completion metadata
├── usage(completion)       → input/output tokens and cost estimate
└── classifyError(error)    → Retryable | RateLimited | AuthFailed | Fatal
```

Supporting decisions:

1. **The domain depends on the interface, never on a provider SDK.** SDK
   types do not cross the adapter boundary.
2. **Configuration is server-side** (NFR-022): an operator or self-hoster sets
   provider and credentials via environment configuration; the browser never
   receives a key.
3. **User-provided keys are supported per installation** in the MVP, stored
   encrypted at rest if persisted at all; a "session-only key" mode that is
   never written to disk is the default posture.
4. **Local models (Ollama and similar) are treated as one more adapter**, not
   a special case. They are a post-MVP adapter, but the interface must not
   assume a cloud API.
5. **Model selection is explicit metadata**, recorded on every artefact
   (FR-080) and displayed to the developer (FR-081). There is no silent
   fallback to a different model; if the configured model is unavailable, the
   operation fails visibly.
6. **Structured output is a first-class request option.** Where a provider
   supports native JSON schemas, the adapter uses them; where it does not, the
   adapter is responsible for extraction and the same validation pipeline
   applies (ADR-0008). The domain never parses free text.

## Consequences

**Positive**

- Adding a provider is an adapter plus tests, not a domain change.
- Self-hosters can run against a local model without FORGE changing shape.
- Recorded model metadata makes output accountable and reproducible.

**Negative**

- The lowest common denominator shapes the interface; provider-specific
  features cannot be used directly without extending it.
- Every adapter needs its own error mapping and evaluation runs, which is
  real maintenance cost and argues for a deliberately small initial set.
- Testing without network access requires recorded fixtures per adapter.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| **One integrated provider, abstract later** | The abstraction is cheap now and expensive after domain code has absorbed SDK types. Rejected. |
| **Use an existing model-router library** | Convenient, but it owns the interface and its evolution, and rarely maps cleanly onto FORGE's citation and validation pipeline. Acceptable later as an adapter implementation detail. |
| **Client-side calls with user keys** | Violates NFR-022, and loses server-side schema validation. |
| **Provider-specific code paths in the domain** | Guarantees lock-in and duplicates validation and failure handling per provider. |

## Revisit when

- A second and third adapter exist and their common needs justify enriching
  the interface.
- Local models require capability negotiation the interface does not express.
