# 0006 — AI orchestration inside the API, strictly separated from deterministic logic

- **Status:** Proposed
- **Date:** 2026-12-06
- **Related:** ADR-0001, ADR-0007, ADR-0008, [AI architecture](../architecture/ai-architecture.md)
- **Product requirements:** FR-070 to FR-083, NFR-011, NFR-020, NFR-022, NFR-060 to NFR-062

## Context

The mentor is the differentiator, and also the largest source of risk. LLM
output is non-deterministic, can hallucinate, can contradict approved
decisions, and can fail or time out mid-operation. The product specification
requires that:

- the AI never invents requirements (M-B4, ACC-7);
- the AI never approves anything (FR-072);
- a failed model call leaves the project in its previous consistent state
  (NFR-011);
- every recommendation cites the artefact it derives from (FR-070);
- generated artefacts record provider, model and prompt version (FR-080).

If AI calls were interleaved with domain writes, any of these could be
violated by a single unhandled failure.

## Decision

**All AI calls live behind one orchestration boundary inside `apps/api`, and
no deterministic domain logic may depend on an LLM response to be correct.**

The pipeline for every mentor operation is fixed:

```text
1. Assemble context      deterministic read of approved artefacts only
2. Build request         prompt template + context + developer input
3. Call provider         through the provider adapter (ADR-0007)
4. Validate output       schema validation + citation check (ADR-0008)
5. Reject if invalid     no partial write; return a structured failure
6. Stage as a DRAFT      write only a draft artefact, never an approved one
7. Await developer       approval is a separate endpoint and a separate event
```

Rules enforced by the boundary:

1. **The orchestrator may only write drafts.** It has no code path that
   approves, advances a stage, or edits an approved version.
2. **Context assembly reads approved artefacts only**, with explicit version
   IDs, so a prompt cannot silently absorb an unapproved draft.
3. **Deterministic logic never calls a model.** Traceability checks, export,
   staleness detection and approval are pure functions over stored data and
   are testable without a provider.
4. **AI failures are recoverable, not partial.** A failed or invalid
   generation is discarded; the project record is untouched (NFR-011).
5. **Every request is recorded** with provider, model, prompt template
   version, token usage and outcome — enough to reproduce or audit later
   (FR-080), without storing secrets (NFR-024).
6. **Prompt templates are versioned files in the repository**, reviewed like
   code (NFR-052), and referenced by version in each generated artefact.

This boundary, not the model's goodwill, is what prevents invented facts and
silent changes: the model's output cannot reach approved project state except
through a human approval event (ADR-0005).

## Consequences

**Positive**

- The invariant "approved data is only changed by an explicit human action"
  is structural and testable.
- Deterministic behaviour (traceability, export, staleness) is testable
  without a model, making CI fast and reliable.
- Provider changes, prompt changes and model changes are isolated to one
  module.

**Negative**

- Slightly more code than calling a provider inline from a route handler.
- Streaming requires care: partial text is shown to the developer as a
  preview only and is not persisted until validated.
- The orchestrator becomes a central dependency; its interfaces must be kept
  narrow.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| **Direct provider calls from route handlers** | Fast to write, but scatters approval risk, makes failure handling inconsistent, and makes evaluation and versioning of prompts impossible to centralise. |
| **Client-side AI calls with user keys** | Rejected by NFR-022 and by the need for server-side validation and citation checking. |
| **Agent framework that plans and executes multi-step changes** | Introduces autonomous write paths, which the product explicitly excludes. The MVP needs orchestrated single-purpose operations, not an agent runtime. |
| **LLM-driven traceability checks** | Deterministic logic can verify references exactly; asking a model to do so adds cost, latency and a new failure mode. |

## Revisit when

- A capability genuinely requires multi-step tool use (for example reading a
  repository). Even then, writes remain behind explicit approval.
