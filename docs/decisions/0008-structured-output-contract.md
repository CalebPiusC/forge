# 0008 — Schema-validated, citation-checked structured AI output

- **Status:** Proposed
- **Date:** 2026-12-06
- **Related:** ADR-0006, ADR-0007, [AI architecture](../architecture/ai-architecture.md)
- **Product requirements:** FR-070, FR-071, FR-072, FR-075, FR-080, ACC-7

## Context

A mentor that returns prose cannot be made to satisfy the product's
guarantees. To enforce "no invented requirements" and "every recommendation
cites its source", the system must be able to inspect what the model produced
as data, not as text to be trusted.

At the same time, the mentor's value is explanatory prose. A contract that
forces everything into rigid fields would destroy the teaching experience.

## Decision

Every mentor operation returns a **typed envelope** with two distinct parts:

```text
MentorResponse {
  message:       string            // explanatory prose, shown to the developer
  artefacts:     TypedArtefact[]   // structured, schema-validated content
  citations:     Citation[]        // every artefact reference used
  assumptions:   Assumption[]      // anything inferred, explicitly separated
  questions:     Question[]        // at most five, each with a purpose
  confidence:    "stated" | "inferred"
  modelMeta:     { provider, model, promptVersion, tokens }
}
```

Validation runs in four ordered stages, all deterministic:

1. **Schema validation** — the envelope and each artefact validate against a
   Zod schema. Failure rejects the whole response.
2. **Referential validation** — every `citation` resolves to a real artefact
   version ID that exists and is approved. A citation to a draft is rejected.
3. **Traceability validation** — every requirement in `artefacts` must carry
   either a source citation or an entry in `assumptions`. Uncited, unmarked
   content is rejected (this is the mechanism behind FR-071 and ACC-7).
4. **Invariant validation** — the response may not contain approval events,
   may not target an approved version for modification, and may not exceed
   the operation's declared output shape.

Only after all four pass is the content staged as a **draft**. Validation
failure is a structured error with the failing stage, never a silent repair.

## Consequences

**Positive**

- Invented requirements and unsaid assumptions are structurally detectable.
- The same validation pipeline works for every provider (ADR-0007).
- Evaluation fixtures can assert on the structured envelope, which makes
  mentor quality measurable (FR-082).

**Negative**

- Models vary in how reliably they produce structured output; the pipeline
  will reject some otherwise-useful responses. Accepted: correctness over
  throughput, and the retry policy (ADR-0007/0009) gives one bounded retry on
  validation failure.
- Type definitions become a shared contract that must evolve carefully;
  schema versions are stored with each artefact.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| **Free-text output parsed by regex or heuristics** | Fragile, untestable, and cannot distinguish an assumption from a fact. Defeats the product's core guarantee. |
| **Trust the model to follow instructions** | Instruction-following is probabilistic; a security- or trust-critical property cannot rest on a probability. |
| **Validate only at approval, not at generation** | Moves failures to the worst moment and leaves invalid content in the record. |
| **Two separate calls (prose, then JSON)** | Doubles cost and latency and risks divergence between the narrative and the artefact. |

## Revisit when

- A provider offers a validation guarantee strong enough to simplify stages
  1–2 (unlikely to remove 3–4).
