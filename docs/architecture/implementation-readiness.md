# Implementation readiness

This document states precisely what M2 can build now, what it must not build
yet, and what remains blocked on a founder decision. It is the handover from
architecture to implementation.

**Status:** proposed. Derived from the ADRs in
[docs/decisions](../decisions/README.md) and the architecture documents in this
directory.

## 1. Decision status at a glance

| Status | Count | Meaning |
| --- | --- | --- |
| Founder-approved product decisions | 10 | Binding; do not reopen without cause |
| Approved this revision | 3 | Hybrid deployment, hosted-primary experience, dual-dialect direction |
| Accepted ADRs | 3 | ADR-0012 (export), ADR-0013 (integration boundaries), ADR-0018 (BUILD scope) |
| Accepted for a scoped deployment | 2 | ADR-0004 (SQLite local), ADR-0009 (identity local) |
| Proposed, awaiting approval | 15 | Architecture is implementable; approval gates naming, not design |
| Superseded | 1 | ADR-0010 (deployment strategy) |

## 2. Founder-approved product decisions

Binding for all implementation work.

| Area | Approved direction |
| --- | --- |
| Project granularity | One FORGE project per product |
| Initial audience | Intermediate developers and independent builders; beginners welcome |
| BUILD experience | Implementation guidance and feedback on code the developer shares |
| Repository integration | Deferred beyond MVP |
| Export | Markdown + JSON sidecar |
| AI providers | Multiple, configurable by the user |
| Project retention | Users control deletion and retention (recovery period open: D8a) |
| Local persistence | SQLite, with reliable export and recovery |
| Deployment model | Hybrid: hosted browser access is the **primary** experience, local must also be supported |
| Database directions | SQLite locally, PostgreSQL for hosted, both in contract testing |
| Product accessibility | Hosted browser access is a product goal |
| Approval authority | Developers retain authority over consequential decisions |

**What these change from M1.2:** deployment is no longer local-only
(ADR-0014 supersedes ADR-0010); persistence becomes dual-dialect (ADR-0015);
identity gains a seam (ADR-0016); provider configuration becomes per-user
BYOK (ADR-0017); retention is specified (ADR-0019); BUILD scope is explicit
(ADR-0018).

## 3. Safe to implement in M2

Everything below rests on decisions that are either founder-approved or
accepted technical records. No item here depends on an open question.

### 3.1 Workspace and tooling

- pnpm workspace with `apps/*` and `packages/*`; Turborepo task graph.
- TypeScript strict configuration in `packages/config`.
- Lint, format, type-check and test wiring, enforced in CI.
- `packages/types` with shared Zod schemas for the API contract.

### 3.2 Web application shell

- Next.js App Router with `(marketing)` and `(workspace)` route groups.
- Design tokens in `packages/ui`: monochrome scale, 4 px spacing scale, Geist
  Sans/Mono. The committed tokens also carry a `#536DFE` accent that the
  approved direction has since superseded — removing it is a UI change, not part
  of this plan (see [ADR-0029](../decisions/0029-brand-monochrome-and-tagline.md)).
- Navigation rail reflecting the journey stages.
- Accessibility baseline: keyboard reachability, visible focus, contrast rules
  from the design reference.

### 3.3 API foundation

- Fastify application with `/v1` prefix, shared schema validation, one error
  envelope with stable codes and request IDs.
- Startup configuration validation that refuses invalid or insecure
  combinations.
- Structured logging that never contains project content or secrets.

### 3.4 Persistence, both dialects

- Schema for project, artefact, artefact version, approval, event, and the
  traceability entities.
- **Repository interfaces** for each aggregate, with SQLite and PostgreSQL
  implementations.
- Migration generation per dialect and a **repository contract test suite**,
  written once and parametrised by dialect.
- The suite runs against **SQLite from the first pull request**; **PostgreSQL
  joins the CI matrix early in M2**, once the core schema exists, per ADR-0015.
  A failure in either dialect blocks merging.
- PostgreSQL in CI uses a service container and costs **$0 in Actions minutes**
  on a public repository; the cost is ~2–4 minutes of wall-clock time and
  ongoing maintenance.
- WAL configuration, foreign keys and busy timeout for SQLite.
- Optimistic `revision` checks with conflict responses.

This is the highest-value M2 work: the seam is cheap now and expensive later.

### 3.5 Versioning and approval

- Append-only artefact versions; approval as an event, never a flag.
- Staleness computation from citations.
- Named transition endpoints for approval and stage advance.
- Project deletion and permanent removal, implemented behind **one
  configurable retention value**. The recovery period itself is an open founder
  decision (D8a) and must not be hardcoded, stated in UI copy, or assumed in a
  purge job.

### 3.6 Export and import

- Markdown generator plus `project.json` sidecar with `schemaVersion`.
- Round-trip test: export → import → compare structured records.
- Identifier preservation asserted.
- Import validation: schema, referential integrity, collisions.

### 3.7 BUILD (guidance only)

- Task-level guidance tied to roadmap tasks and requirement IDs.
- Review of explicitly shared code snippets, rendered as text.
- Deviation flagging with developer acceptance.
- No repository access, no execution, no autonomous loop (ADR-0018).

### 3.8 Identity seam

- `IdentityProvider` interface with the **local installation implementation**
  only.
- Tenant predicate on every query from the first commit, even though there is
  one tenant.
- No accounts until that milestone is approved.

## 4. Explicitly not in M2

| Item | Why |
| --- | --- |
| Accounts, sign-in, password reset | Blocked on DEP-1 sequencing; needs its own milestone |
| Hosted infrastructure | Blocked on DEP-2; the seam is built, not the deployment |
| ~~PostgreSQL in CI~~ | **No longer excluded** — enters early M2 once the core schema exists (ADR-0015). Only *hosted deployment* waits for DEP-1 |
| Repository or issue integration | Founder-deferred beyond MVP (ADR-0018, ADR-0013) |
| Code execution sandbox | Prohibited by BUILD scope (ADR-0018) |
| Vector or graph storage | No measured failure; ADR-0011 |
| Multi-user collaboration | Post-MVP |
| Real provider adapters beyond one | Interface and one adapter in M2/M3; more adapters later |
| Billing or metering | No commercial model approved |

## 5. Blocked on founder decisions

| Decision | Blocks | Workaround if deferred |
| --- | --- | --- |
| **DEP-1** hosted in MVP or the milestone after | Milestone planning only | Build seams; hosting follows either way — infrastructure ≈$9–14/mo at assumed sizing, so the constraint is maintainer capacity, not cost |
| **DEP-2** hosting platform | Deployment config | Evidence in [deployment §7](deployment-architecture.md#7-hosting-cost-and-operational-analysis); **Fly.io + Neon is a candidate, not a selection** |
| **DEP-3** hosted auth mechanism | Accounts milestone | None needed until accounts |
| **DEP-4** hosted key persistence | Hosted key encryption | Session-only keys work in both modes |
| **DEP-5** free-tier limits | Hosted policy | Launch unlimited; add limits on evidence |
| Default AI provider | First-run experience | Any adapter satisfies the interface; pick in M3 |

None of these blocks the M2 work in section 3.

## 6. Architectural invariants M2 must not break

These are the load-bearing properties. A pull request that violates one of
them needs an ADR, not a review comment.

1. **Approved artefacts are immutable.** Approval is an event; changes create
   new versions.
2. **Only a human session can approve or advance a stage.** The mentor
   interface has no such capability.
3. **AI output is always a draft** and must pass schema, citation and
   traceability validation before storage.
4. **Every citation resolves to a specific approved version**, never to a
   "latest" pointer.
5. **No domain module branches on deployment mode.** Differences live in the
   identity and repository seams.
6. **Tenant predicate on every query**, including local.
7. **Export is complete or fails loudly** — never partial and silent.
8. **No secret reaches the browser**, any log line, or any export.

## 7. M2 acceptance criteria (proposed)

M2 is complete when a developer can, in the local deployment:

- [ ] Create a project, write an idea, and see it persisted after reload.
- [ ] Move through DISCOVERY and REQUIREMENTS with an approval gate that
      cannot be bypassed.
- [ ] See version history and restore a previous draft.
- [ ] Export a project and re-import it with identifiers intact.
- [ ] Delete a project; the behaviour shown matches whatever retention policy
      D8a settles, driven by configuration rather than a hardcoded period.
- [ ] Run the full suite locally with one command; CI runs lint, type-check,
      tests and build, and runs the repository contract suite against SQLite.
- [ ] Complete a keyboard-only pass of the primary journey.
- [ ] Start the application with an invalid configuration and see it refuse to
      start with a clear message.

## 8. Risk notes for M2

| Risk | Mitigation |
| --- | --- |
| Dual-dialect queries diverge | Contract test suite against both dialects from the first commit |
| Identity seam deferred, then expensive | Interface and tenant predicate land in M2 even though only local is implemented |
| Scope creep from hosting | Hosting is a separate milestone with its own entry criteria |
| Schema churn after migrations exist | Settle the artefact and traceability schema before the first migration ships |
| Dialect divergence discovered late | PostgreSQL joins CI early in M2, not when hosting ships (ADR-0015) |
| Retention period chosen implicitly | One configurable value; no constant, copy or purge job assumes a period (ADR-0019) |
| AI pipeline built before validation exists | Build validation and the fake adapter first; real provider in M3 |
