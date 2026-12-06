# Data architecture

This document defines what a FORGE project is internally, how its data is
structured and versioned, how traceability is represented, and how
persistence, recovery and portability work.

**Status:** proposed, pending approval. Implements ADR-0004 (SQLite for local
deployment), ADR-0005 (append-only versions), ADR-0011 (relational project
intelligence), ADR-0012 (export format), ADR-0015 (dual-dialect persistence)
and ADR-0020 (backup vs export).

## 1. What a FORGE project is

A project is **the durable record of one engineering effort**: an idea, what
was learned about it, what is required, what was decided, what is planned, and
what has been built. It is not a chat log with metadata attached.

In data terms a project is:

- **one identity** (name, seed idea, created timestamp, lifecycle stage);
- **a set of artefacts**, each with an ordered history of versions;
- **a set of entities** derived from those artefacts (requirements,
  decisions, tasks, assumptions, risks, open questions);
- **a set of typed relations** connecting entities across artefacts;
- **an append-only record of events** (approvals, stage changes, deviations).

The organising principle: **content is versioned, relations are explicit, and
history is never destroyed.**

## 2. Requirements the persistence layer must satisfy

| Requirement | Source | Consequence |
| --- | --- | --- |
| Approved versions are immutable and readable | FR-004, FR-005 | Version rows, never updates |
| Only humans approve | FR-011, FR-072 | Approval is an event with an actor |
| Requirements trace to problem and to dependants | FR-031, FR-042, FR-051 | Explicit relation table |
| Stale artefacts are detectable | FR-013, FR-014 | Citations point at specific versions |
| Complete export or clear failure | NFR-012 | Generated from the record, verified by round-trip |
| No partial artefacts | NFR-011 | Validation before write, in a transaction |
| Survives browser clearing | Brief D | No authoritative browser storage |
| Recoverable after device loss | Brief D | Durable file plus documented backup and export |
| Multiple projects | FR-001 | Project-scoped queries everywhere |

## 3. Entity model

```mermaid
erDiagram
    PROJECT ||--o{ ARTEFACT : contains
    PROJECT ||--o{ EVENT : records
    ARTEFACT ||--o{ ARTEFACT_VERSION : has
    ARTEFACT_VERSION ||--o{ REQUIREMENT : defines
    ARTEFACT_VERSION ||--o{ DECISION : defines
    ARTEFACT_VERSION ||--o{ MILESTONE : defines
    MILESTONE ||--o{ TASK : contains
    ARTEFACT ||--o{ APPROVAL : approved_by
    ARTEFACT_VERSION ||--o{ CITATION : cites
    REQUIREMENT ||--o{ RELATION : source
    DECISION ||--o{ RELATION : target
    TASK ||--o{ RELATION : target
    ARTEFACT_VERSION ||--o{ ASSUMPTION : raises
    ARTEFACT_VERSION ||--o{ OPEN_QUESTION : raises

    PROJECT {
        uuid id
        string tenant_id
        string name
        text seed_idea
        string stage
        datetime created_at
        datetime deleted_at
    }
    ARTEFACT {
        uuid id
        uuid project_id
        string kind
        datetime created_at
    }
    ARTEFACT_VERSION {
        uuid id
        uuid artefact_id
        int version_no
        string state
        string schema_version
        json content
        string created_by
        datetime created_at
    }
    APPROVAL {
        uuid id
        uuid artefact_version_id
        string actor
        datetime approved_at
        text note
    }
    EVENT {
        uuid id
        uuid project_id
        string type
        json payload
        datetime created_at
    }
```

### 3.1 Entity responsibilities

| Entity | Holds | Notes |
| --- | --- | --- |
| `PROJECT` | Identity, seed idea (verbatim), current stage | Stage is derived from events and cached for read speed |
| `ARTEFACT` | Stable identity of a document such as "the requirements set" | One per kind per project |
| `ARTEFACT_VERSION` | One immutable snapshot: `draft` or `approved` | Content is validated JSON with a `schema_version` |
| `APPROVAL` | Who approved which version, when | Append-only; the only source of "approved" truth |
| `REQUIREMENT` | ID, statement, acceptance criterion, priority | Rows derived from a requirements version, so they can be linked |
| `DECISION` | ID, context, options, choice, consequences | One per architecture decision; support `supersedes` |
| `MILESTONE` / `TASK` | Plan structure with ordering and dependencies | Tasks carry requirement links |
| `ASSUMPTION` / `RISK` / `OPEN_QUESTION` | First-class entities, not prose | Because the mentor must not hide them in text |
| `CITATION` | `from_version` → `to_version` with a reason | Resolvable, not a string reference |
| `RELATION` | Typed edge between entities | `derives_from`, `depends_on`, `satisfies`, `supersedes`, `blocks` |
| `EVENT` | Domain event journal | Consumed by integrations later (ADR-0013) |

### 3.2 Why requirements and decisions are rows, not JSON only

Requirement text lives inside a version's JSON **and** is projected into rows.
The JSON is the immutable historical record; the rows exist because
traceability requires joining — a requirement must be findable from the
decisions and tasks that depend on it without parsing documents.

The projection is transactional: a version is written and its entities
projected in one transaction, so rows can never disagree with the version
they came from. Projection can always be rebuilt from JSON, which makes it a
cache with integrity rather than a second source of truth.

## 4. Versioning and approval

### 4.1 Version lifecycle

```mermaid
stateDiagram-v2
    [*] --> draft: created (human or mentor)
    draft --> draft: edited in place
    draft --> approved: human approval event
    draft --> superseded: discarded
    approved --> [*]: immutable
    approved --> revision: new draft of same artefact
    revision --> approved: approval event (version n+1)
```

Rules:

1. **At most one draft per artefact** at a time.
2. **Approval is an append-only event**; `state` on the version row is a
   denormalised cache validated against the event log in tests.
3. **Approved versions are never updated or deleted.** A change creates a new
   version with an incremented `version_no`.
4. **`created_by` records `human` or `mentor`.** A mentor-created version that
   lacks a human approval event is, by definition, a draft.

### 4.2 Detecting staleness

A version records the exact version IDs it was derived from
(`CITATION`). An artefact is **stale** when any cited version is no longer the
approved head of its artefact. This is computed, not stored, so it cannot
drift.

```text
stale(a) := ∃ c ∈ citations(a) where c.to_version ≠ approved_head(c.to_artefact)
```

This directly implements FR-013 and FR-014: returning upstream makes the
downstream list visible, and re-approval is required per affected artefact.

## 5. Traceability

The explicit requirement from the brief: *a requirement should be traceable to
the decisions and roadmap items that depend on it.*

```mermaid
flowchart LR
    PS["Problem statement<br/>(version 2)"]
    R1["Requirement R-004"]
    D2["Decision AD-002<br/>use SQLite"]
    T7["Task T-07<br/>implement repository layer"]
    DEV["Deviation<br/>(BUILD)"]

    PS -->|derives_from| R1
    R1 -->|satisfies| D2
    D2 -->|depends_on| T7
    R1 -->|satisfies| T7
    T7 -->|blocked_by / deviates| DEV
```

Queries the schema must answer cheaply:

| Question | Query shape |
| --- | --- |
| What does this requirement derive from? | relation where target = requirement |
| What depends on this requirement? | relation where source = requirement |
| Which requirements have no decision or task covering them? | anti-join on relations |
| Which artefacts are stale? | citation vs approved head |
| What changed since version n? | version diff by `version_no` |

All five are plain SQL. This is the argument for ADR-0011's relational model:
traceability is not a semantic search problem at this scale, it is a join.

## 5.5 Persistence backends

One schema, two dialects, selected by deployment (ADR-0015):

| Deployment | Engine | Why |
| --- | --- | --- |
| Local | SQLite (WAL, foreign keys, busy timeout) | Zero operations, single writer is correct for one user |
| Hosted | PostgreSQL | Concurrent writers, managed backup, multi-tenant isolation |

Rules that keep this one design rather than two:

1. Repositories are the only code that knows a dialect exists.
2. The schema is defined once; migrations are generated per dialect.
3. **A repository contract test suite runs against both dialects in CI** —
   SQLite from the first pull request, PostgreSQL from early M2 once the core
   schema exists (ADR-0015). A failing dialect blocks merging.
4. Dialect-specific SQL exists only in migrations and documented exceptions.
5. No feature is available in one dialect only.

### 5.6 What the contract suite covers

| Assertion | Why it prevents divergence |
| --- | --- |
| Migrations apply from empty on both | Schema drift is caught at PR time |
| Identical results for identical fixtures | Query semantics, ordering and null handling match |
| Approval produces identical events and derived state | The trust model is dialect-independent |
| Staleness resolves identically | Citation logic does not depend on the engine |
| Traceability queries return the same rows | The product's core value is portable |
| Optimistic `revision` rejects stale writes on both | Concurrency behaviour is honest in both deployments |
| Export reads an identical record | Portability survives the database choice |

The suite lives with the repositories, is parametrised by dialect, and is not
duplicated per backend — one suite, two runs.

## 6. Persistence, save and recovery

### 6.1 Save semantics

- Drafts save on an explicit action and on a debounce; the UI shows saved or
  unsaved state honestly.
- Every write is a transaction: version row, projected entities, citations,
  and event are committed together or not at all (NFR-011).
- Concurrent edits in one project are guarded by an optimistic `revision`
  check; a conflict returns `409` and is surfaced, never silently resolved
  (NFR-013).
- SQLite runs in WAL mode with foreign keys enabled and a busy timeout, which
  is correct for a single-writer, read-mostly workload.

### 6.2 Backup and recovery

| Scenario | Mechanism |
| --- | --- |
| Browser storage cleared | No impact — no authoritative browser data (ADR-0010) |
| Device replaced | Export bundle (ADR-0012), or copy of the data directory |
| Backup | Documented `forge backup` producing a consistent SQLite snapshot |
| Corruption | Restore from snapshot; export remains readable independently |
| Migration | Forward-only migrations, tested against a populated database, export taken first |
| Accidental deletion | Soft delete of project with a stated retention window (D8 pending) |

The export bundle is the portability guarantee; the database is an
implementation detail. This ordering is deliberate: it means a user can leave
FORGE at any time with their work intact.

## 7. Export and import

Defined in ADR-0012. Data-architecture obligations:

1. Markdown is **generated** from the structured record, so it cannot diverge.
2. `project.json` carries the full model with a `schemaVersion`.
3. Import validates schema, referential integrity, and identifier collisions
   before writing anything.
4. Round-trip is a test, not a hope: export → import → compare structured
   records.

## 8. Growth without rework

| Pressure | Response now encoded | Cost later |
| --- | --- | --- |
| Many projects | Project-scoped queries from day one | None |
| Accounts | `tenant_id` on every row (ADR-0009) | Backfill one tenant |
| PostgreSQL | Repository layer, portable schema (ADR-0004) | Dialect migration |
| Larger projects | FTS5 search, bounded context packs (ADR-0011) | Index tuning |
| Collaboration | `revision` optimistic checks already present | Merge semantics needed |

Not designed for: offline multi-device sync, CRDT document editing, and
cross-project knowledge graphs. Each requires its own record.

## 9. Data retention

**Open (D8).** The schema supports deletion at project level and event-level
retention policies, but the policy itself — how long deleted projects remain
recoverable, whether audit events expire, and what is disclosed about provider
transmission — requires a product decision. Nothing in the architecture
prevents any of the options.

## 10. Schema change policy

- Every schema change is a migration file, reviewed, and reversible in
  practice by restoring the pre-migration export.
- `schema_version` is stored on artefact content so old content remains
  readable after a shape change.
- Export/import must support the previous schema version for at least one
  release, so users can upgrade without losing the ability to move.
