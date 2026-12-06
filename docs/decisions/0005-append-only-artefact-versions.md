# 0005 — Append-only artefact versions with explicit approval events

- **Status:** Proposed
- **Date:** 2026-12-06
- **Related:** ADR-0004, [data architecture](../architecture/data-architecture.md)
- **Product requirements:** FR-004, FR-005, FR-011, FR-012, FR-014, NFR-010, NFR-013

## Context

The product's trust model rests on three claims:

1. Approved artefacts are immutable; changes create new versions
   ([user journeys](../product/user-journeys.md#5-how-project-context-is-preserved)).
2. Only the developer can approve; the mentor cannot (FR-072).
3. Every downstream artefact can be traced to the upstream artefact version
   it was built from.

A conventional `UPDATE`-in-place schema with a `status` column cannot satisfy
these claims: it destroys the evidence that an approval happened, and it makes
"what did this decision look like when it was approved?" unanswerable.

## Decision

Model project state as **append-only version rows plus append-only events**,
never as mutable current-state rows.

1. Every artefact (problem statement, requirements set, architecture record,
   roadmap, and each architecture decision) is a stable **artefact** identity
   with an ordered series of **versions**.
2. A version's content is stored as a validated JSON document plus a schema
   version, and is **never modified after write**.
3. Exactly one version per artefact may be in `draft` state at a time;
   drafts may be edited in place or superseded, but never after approval.
4. **Approval is an event**, recorded with actor, timestamp, and the version
   ID it approves. Current status is derived from the latest event, never
   stored as a mutable flag that could drift.
5. Downstream artefacts record the **specific version IDs** they were derived
   from, giving a resolvable citation graph rather than a vague reference.
6. Deletion is soft at the project level only (a project may be deleted whole,
   per NFR-023); individual approved artefacts are never deleted.

## Consequences

**Positive**

- The audit trail is the data model rather than a logging afterthought.
- "Why does this look like this?" is answerable by replaying versions.
- Staleness is computable: if a cited version is no longer the approved head,
  the dependent artefact is stale by definition (FR-013, FR-014).
- Approval cannot be forged by the AI because approval is a distinct event
  written by a distinct code path (ADR-0006).

**Negative**

- Storage grows with edit history. Acceptable: project content is small text.
- Queries must join through versions and events; the "current state" view
  needs a read model or view. Worth the cost for correctness.
- Requires discipline: any code path that mutates an approved version must be
  prevented at the repository layer, not just by convention.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| **Mutable rows with a status column** | Cheapest to build, but cannot answer historical questions and loses the approval trail. Directly contradicts FR-004. |
| **Event sourcing the entire domain** | Correct in spirit, but full event sourcing (replaying all state from events) imposes projection and versioning costs across the whole system for a benefit already obtained by versioned artefacts plus events. |
| **Git as the storage engine** (commit each approval) | Elegant audit trail, but couples the application to Git semantics, complicates transactional integrity with relational links, and makes a hosted multi-user future harder. |
| **Append-only JSON files on disk** | Simple, but loses relational traceability queries and transactional guarantees. |

## Revisit when

- Collaboration introduces concurrent drafts on one artefact, requiring
  locking or merge semantics.
- Content size grows enough that per-version JSON storage needs compaction.
