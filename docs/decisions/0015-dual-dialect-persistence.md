# 0015 — SQLite locally, PostgreSQL hosted, behind one repository layer

- **Status:** **Superseded by [ADR-0021](0021-local-first-product-direction.md)** (2026-12-06). Never approved.
  Originally proposed, extending ADR-0004. SQLite is now the only database.
- **Date:** 2026-12-06
- **Related:** ADR-0001, ADR-0004, ADR-0014, [data architecture](../architecture/data-architecture.md)
- **Founder-approved inputs:** SQLite approved for local deployment; local-only
  access not approved.

## Context

ADR-0004 chose SQLite for the MVP and named PostgreSQL as the migration
target. ADR-0014 now requires both a hosted and a local deployment.

SQLite is an excellent fit for a single-user local installation: zero
operations, a real relational model, transactional integrity, trivial backup.

SQLite is **not** an appropriate primary database for a hosted, multi-tenant
service, and this should be stated plainly rather than glossed over:

- **Single writer.** Writes serialise across the whole database file. With
  many accounts writing concurrently, this becomes a throughput ceiling and a
  source of `SQLITE_BUSY` under load.
- **No network protocol.** Hosted deployments need multiple application
  instances and managed storage; a local file does not provide that.
- **Operational immaturity for multi-tenant hosting.** Per-tenant databases
  would mean hundreds of files, per-tenant migrations, and no cross-tenant
  reporting.
- **Backup and restore semantics** are per-file rather than per-instance.

Using SQLite for hosted multi-user deployment would be a decision to
reimplement the operational guarantees a managed relational database already
provides.

## Decision

**Two dialects, one schema, one repository layer.** SQLite for local
installation; PostgreSQL for hosted deployment.

1. **A single schema definition** exists in code; migrations are generated per
   dialect from it.
2. **Repositories are written against a storage interface**, not a driver.
   Domain modules never see a driver, a connection string, or dialect-specific
   SQL.
3. **Dialect-specific SQL is confined to migrations and to a small set of
   documented exceptions**, each justified in a comment and covered by a test
   that runs on both dialects.
4. **The dialect is selected by deployment configuration**, not by code paths
   in the domain. If a deployment is misconfigured, startup fails loudly.
5. **Both dialects run in CI** from the point PostgreSQL support is
   introduced: the migration suite and the repository contract test suite
   execute against SQLite and PostgreSQL on every pull request. The earliest
   practical point is specified in §"When PostgreSQL enters CI" below — it is
   earlier than "when hosting ships", and later than the first commit.
6. **Local remains SQLite permanently** — it is the correct answer for that
   deployment, not a temporary substitute.

### Avoiding a second architecture

The risk is that "support both databases" quietly becomes "support two
applications". The following rules prevent it:

| Rule                                                         | Effect                                     |
| ------------------------------------------------------------ | ------------------------------------------ |
| Repositories are the only place `where`/`how` data is stored | Query shape and schema cannot leak upward  |
| One contract test suite runs against both dialects           | Behavioural parity is tested, not assumed  |
| No feature may exist for one dialect only                    | There is no "PostgreSQL-only feature" path |
| Migrations are generated, not hand-written per dialect       | The schemas cannot drift                   |

The abstraction is deliberately shallow: a repository interface per aggregate
(`projects`, `artefacts`, `versions`, `links`, `events`). It is not a generic
ORM wrapper or a query builder abstraction. Anything beyond that is
unnecessary abstraction for a two-backend problem.

## Consequences

**Positive**

- The local deployment keeps SQLite's operational simplicity; the hosted
  deployment gets a database suited to concurrency and managed operations.
- Both deployments share the domain, so behaviour cannot diverge.
- The dialect decision is a configuration value, not a fork.

**Negative**

- Every repository query must be written to work on both dialects. Drizzle
  covers most of this; the residue is real work and must be tested.
- CI is slower once PostgreSQL is in the matrix.
- Some PostgreSQL capabilities (advanced indexes, partial indexes, JSONB
  operators) will be tempting and are not available locally. Accepted:
  SQLite is the constraint that keeps the schema honest.

## When PostgreSQL enters CI

The contract suite is written once, in M2, and runs against SQLite from the
first pull request. PostgreSQL joins the matrix in **early M2 — in the same
milestone that introduces the repository layer, once the schema covers the
core artefacts**, not when hosting ships.

Why not immediately at M2's first commit: there is nothing to preserve before
a schema exists, and a two-dialect job on an empty repository only slows the
feedback loop. Why not later than M2: every query written against one dialect
is a query that has not been proven portable, and discovering incompatibilities
after dozens of repositories exist is the expensive version of this problem.

### Trigger

PostgreSQL enters CI when **all three** are true:

1. the repository interfaces and their SQLite implementations exist;
2. the schema covers project, artefact, artefact version, approval and
   relation tables;
3. the contract suite is green against SQLite.

At that point the PostgreSQL job is added to the same workflow, and **a failure
in either dialect blocks merging** — a dialect that is allowed to fail is a
dialect nobody maintains.

### Additional complexity

| Concern                | Detail                                                                                                                        |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| CI service             | A PostgreSQL service container (`postgres:16`) alongside a SQLite job; no extra runner required                               |
| Migration parity       | The generated migration sets must both apply cleanly from empty and from a populated database                                 |
| Test isolation         | Each PostgreSQL test needs its own schema or transactional rollback; SQLite can use a temporary file                          |
| Faster local iteration | Contributors without Docker still run SQLite only; PostgreSQL is CI-authoritative, with a documented one-command local option |
| Divergent SQL          | Ordinary SQL is fine; anything dialect-specific must be isolated, commented and covered by a test in both dialects            |
| Timeouts and flakiness | Service container startup adds ~10–20 s per job; health check before tests, not a fixed sleep                                 |

### Additional cost

| Item                   | Cost                                                                                                                                                                                                                                     |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GitHub Actions minutes | Public repositories run standard runners **free and unmetered**, so this is **$0** for FORGE while it stays public. A private mirror would draw on the $12/month included compute (~2,000 Linux minutes at $0.006/min, checked Dec 2026) |
| Wall-clock CI time     | Roughly **2–4 minutes** added per pull request for the PostgreSQL job, run in parallel with the SQLite job                                                                                                                               |
| Maintainer effort      | Two test configurations to keep healthy; this is the real cost, and it is continuous                                                                                                                                                     |

A PostgreSQL service container in GitHub Actions needs no managed database
subscription, so the money cost is genuinely zero at FORGE's scale. The
investment is discipline, not budget.

### What the contract suite must assert

The same suite, unmodified, against both dialects:

1. Schema and migrations apply from empty.
2. Every repository method returns identical results for identical fixtures.
3. Approving a version produces an identical event and identical derived state.
4. Staleness computation produces the same answer for the same citation graph.
5. Traceability queries (dependants, uncovered requirements) return the same
   rows.
6. Concurrent-write conflict behaviour matches: optimistic `revision` rejects
   the stale write.
7. Export reads the same record from either backend.

## Open question

Whether hosted deployment is in the **MVP release** or the following one.
This is a founder decision (see the M1.3 report). The architecture supports
either:

- **Hosted in MVP:** PostgreSQL support and accounts enter M2, making M2
  materially larger.
- **Hosted immediately after MVP:** M2 builds against SQLite with the
  repository layer and dialect seam in place; PostgreSQL and accounts land in
  a dedicated milestone. The local deployment is the development
  configuration, so nothing is thrown away.

**Recommendation:** the second. It proves the core loop with one deployment,
keeps M2 small, and the seam is in place from the first commit — so the
hosted path is deferred, not retrofitted.

## Alternatives considered

| Alternative                                                                   | Why not chosen                                                                                                          |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| **SQLite for both deployments**                                               | Fails the hosted multi-tenant requirements above. Would also force per-tenant files or a shared file with contention.   |
| **PostgreSQL for both**                                                       | Imposes a service, credentials and migrations on a local single-user install; worse privacy story and worse onboarding. |
| **An abstraction framework (for example an ORM-agnostic unit-of-work layer)** | More machinery than the problem warrants; the seam is repositories, nothing more.                                       |
| **Rearchitect for hosted only**                                               | Contradicts ADR-0014 and loses self-hosting.                                                                            |

## Revisit when

- PostgreSQL-only features become valuable enough to justify conditional
  capabilities (a significant step; would need its own record).
- Hosted scale suggests partitioning or a different storage engine for
  specific aggregates.
