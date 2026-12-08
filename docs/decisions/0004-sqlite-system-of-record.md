# 0004 — SQLite as the system of record for local deployment

- **Status:** Accepted (amended by ADR-0014 and ADR-0015, then by ADR-0021)
- **Date:** 2026-12-06
- **Amendment note:** the original recommendation had SQLite serve the MVP
  while PostgreSQL was deferred. Hybrid deployment (ADR-0014) scopes SQLite
  explicitly to **local** deployment and assigns PostgreSQL to **hosted**
  deployment (ADR-0015). The reasoning below is preserved as written; read it
  with that scope in mind.
- **Amendment note (ADR-0021):** the hosted deployment is withdrawn, so the
  PostgreSQL half of the 0014/0015 amendment is void. SQLite is the only store
  for the whole product, and no second dialect exists. The original
  recommendation is therefore restored in effect; read the 0014/0015 note as
  historical.
- **Related:** ADR-0005 (project data model), [data architecture](../architecture/data-architecture.md)
- **Product decisions:** resolves the persistence half of D2; D8 (retention) remains open

## Context

The MVP is single-user, but the product specification is explicit that
project data must not be disposable: a FORGE project is months of accumulated
engineering decisions, and losing it is a product failure, not an
inconvenience ([data architecture](../architecture/data-architecture.md#2-requirements-the-persistence-layer-must-satisfy)).

The persistence layer must satisfy:

- FR-004/FR-005 — immutable approved versions with readable history.
- FR-006 — complete Markdown export.
- FR-007 — projects survive reload and return visits.
- NFR-010/011/012 — no loss of approved data, no partial artefacts, complete
  export or a clear failure.
- NFR-022 — provider credentials server-side, never in the browser.
- A credible path to accounts, collaboration and hosted deployment without a
  rewrite.

The serious candidates were browser storage (IndexedDB), SQLite, PostgreSQL,
and a hosted backend-as-a-service.

## Decision

Use **SQLite as the system of record for local deployment**, accessed through
Drizzle ORM with explicit, versioned SQL migrations. The database file lives on
the operator's machine, never in the browser. **PostgreSQL serves hosted
deployment** (ADR-0015), behind the same repository layer.

Supporting decisions:

1. **The browser holds no authoritative data.** `localStorage` is used only
   for non-critical UI preferences. There is no IndexedDB persistence in the
   MVP.
2. **The database is a single file by default**, in a documented location,
   with an explicit backup operation and documented recovery.
3. **All access goes through a repository layer** whose interfaces do not
   assume SQLite. Dialect-specific SQL is confined to migrations.
4. **Migrations are forward-only and tested** against a populated database in
   CI, with an export taken before any destructive change.
5. **Export is a first-class product feature, not a backup strategy.** The
   Markdown bundle (with a structured JSON sidecar) is the portability
   guarantee; the database is an implementation detail.

## Consequences

**Positive**

- Zero operational dependency for the MVP: no server to provision, no
  connection pooling, no network latency, trivially backed up as a file.
- Real relational integrity, transactions and foreign keys for a domain that
  is fundamentally relational (artefacts, versions, links, approvals).
- Cheap local development and cheap CI.
- A well-understood migration path: Drizzle supports both SQLite and
  PostgreSQL, and the schema is intentionally written to be portable.

**Negative**

- Single-writer concurrency. Acceptable for one user; a hard ceiling once
  collaboration arrives — which is exactly when PostgreSQL is adopted.
- Hosted multi-tenant deployment on SQLite is possible but operationally
  awkward; it is not the plan.
- Requires discipline to keep SQL portable. Enforced by the repository layer
  and by a CI job that runs the migration suite against both dialects once
  PostgreSQL is introduced.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| **IndexedDB in the browser** | Fails NFR-022 by requiring provider keys in the client, is subject to silent eviction, is tied to one browser profile, and offers no recovery story when storage is cleared. Explicitly rejected by the product brief. |
| **PostgreSQL from day one** | The right answer for the hosted product, but adds a service, migrations infrastructure and CI database to the MVP for no functional gain at one user. Slower local setup for contributors. |
| **Hosted BaaS (for example a managed Postgres + auth provider)** | Introduces vendor coupling and cost before there is a hosted product, and brings multi-tenancy concepts the MVP does not need. |
| **Files on disk as JSON documents** | Simple to start, but versioning, traceability queries and integrity constraints would be reimplemented badly in application code. |

## Consequences for the recovery questions

- **Browser storage cleared:** no impact. No authoritative data lives there.
- **Device replaced:** the project lives with the installation; the export
  bundle is the transfer mechanism, and a documented database backup is the
  recovery mechanism.
- **Server lost:** the database file plus its backup, or the export bundle.
  Both are documented in M2.

## Revisit when

- Accounts and collaboration begin (adopt PostgreSQL — the plan, not a risk).
- A hosted offering is approved.
- Concurrency requirements exceed a single writer.
