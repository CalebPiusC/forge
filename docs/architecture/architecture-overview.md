# Architecture overview

This document describes the intended shape of the FORGE system. FORGE is in
its foundation stage: **no application code, database, or AI integration
exists yet**, and the technology choices below are deliberately not made.
This overview records what is confirmed, what is proposed, and what is still
open, so that future decisions can be made explicitly and recorded in
[docs/decisions](../decisions/README.md).

## Status

| Area | Status |
| --- | --- |
| Top-level repository layout | Confirmed (foundation structure) |
| Separation into applications and shared packages | Proposed structure, pending technology selection |
| Languages, frameworks, and libraries | Proposed — ADR-0002 (TypeScript, Next.js, Fastify) |
| API style | Proposed — ADR-0003 (REST `/v1`, Zod validation) |
| Data store | Proposed — ADR-0004 (SQLite, PostgreSQL path) |
| Authentication | Proposed — ADR-0009 (installation-scoped, no accounts) |
| Deployment | Proposed — ADR-0014 (hybrid: hosted default, local supported) |
| AI provider or model | Abstraction proposed — ADR-0007; default provider still open |
| Visual foundation | Confirmed — monochrome identity with no accent colour, Geist Sans/Mono (see [design reference](../design/brand-ui-reference.md); accent superseded by [ADR-0029](../decisions/0029-brand-monochrome-and-tagline.md)) |
| Delivery sequencing | Confirmed — milestones M0–M6 in the [roadmap](../roadmap.md) |

## Detailed architecture documents

Milestone 1.2 replaces intent with a specified architecture. Read these
before proposing implementation work:

- [system-architecture.md](system-architecture.md) — components, boundaries,
  request flows, evolution.
- [data-architecture.md](data-architecture.md) — what a project is, versions,
  traceability, persistence and recovery.
- [ai-architecture.md](ai-architecture.md) — orchestration, providers,
  context, validation, cost and failure.
- [security-architecture.md](security-architecture.md) — threat model,
  boundaries, secrets, privacy.
- [deployment-architecture.md](deployment-architecture.md) — hosted, local and
  hybrid compared; the two deployment seams.
- [implementation-readiness.md](implementation-readiness.md) — what M2 can
  build now, what is blocked, and the invariants that must not break.

Decisions are recorded as ADRs 0001–0013 in
[docs/decisions](../decisions/README.md). All are **proposed** pending founder
approval.

## Intended layout

```text
forge/
├── apps/
│   ├── web/            # Planned web application
│   └── api/            # Planned API service
├── packages/
│   ├── ui/             # Planned shared user-interface components
│   ├── config/         # Planned shared configuration
│   └── types/          # Planned shared type definitions
├── docs/               # Product, design, architecture, decisions
└── assets/             # Approved brand and mascot assets
```

Each reserved directory contains a short README describing its intended
responsibility and current (not implemented) status.

## Architectural intent

Subject to confirmation when the stack is chosen:

- **`apps/web`** will present the user interface for the engineering journey
  FORGE supports: discovery, requirements, architecture, roadmaps,
  implementation guidance, and continuous learning.
- **`apps/api`** will expose the application's services to clients, keeping
  business logic and AI integration out of the presentation layer.
- **`packages/ui`** will hold reusable interface components shared by
  applications, built from the
  [Brand & UI Design Reference](../design/brand-ui-reference.md).
- **`packages/config`** will hold shared configuration so applications do
  not drift apart in settings and conventions.
- **`packages/types`** will hold shared type definitions so contracts
  between the web application and the API are stated once, in one place.

The intent behind this shape is separation of concerns: presentation,
services, shared interface, configuration, and contracts evolve
independently but stay consistent.

## Confirmed decisions

- The repository is organised as a monorepo-style layout with `apps/` and
  `packages/` as above, established during project foundation.
- Documentation lives in `docs/`, brand assets in `assets/`, and product
  decisions are recorded as decision records (see
  [decisions/README.md](../decisions/README.md)).
- No technology has been adopted yet; reserving a directory is not adopting
  a stack.

## Proposed

- The application/package split above as the basis for the first
  implementation, once languages and frameworks are selected.
- Shared types and configuration as single sources of truth across apps.

## Decisions proposed in M1.2

| # | Decision | Record |
| --- | --- | --- |
| 1 | Languages and frameworks | ADR-0002 |
| 2 | Workspace tooling | Not yet recorded — see M1.2 report (pnpm + Turborepo recommended) |
| 3 | API style and versioning | ADR-0003 |
| 4 | Data store and modelling | ADR-0004, ADR-0005, ADR-0011 |
| 5 | Authentication and authorisation | ADR-0009 |
| 6 | AI integration, versioning, cost, failure | ADR-0006, ADR-0007, ADR-0008 |
| 7 | Testing and deployment | ADR-0010; testing is M6 scope |
| 8 | Security and privacy | [security-architecture.md](security-architecture.md) |

## Resolved in M1.3

- **Deployment:** hybrid, one codebase (ADR-0014).
- **Persistence:** SQLite local, PostgreSQL hosted (ADR-0015).
- **Identity:** one seam, two modes (ADR-0016).
- **Provider configuration:** per-user BYOK (ADR-0017).
- **BUILD scope:** guidance and review only (ADR-0018).
- **Retention:** user-controlled with a recovery window (ADR-0019).
- **Backup vs export:** distinct mechanisms (ADR-0020).
- **Project granularity and BUILD depth:** founder-approved.

## Still open

- Hosted in the MVP release or immediately after (DEP-1).
- Hosting platform, hosted auth mechanism, key persistence default, free-tier
  limits (DEP-2 to DEP-5).
- Default AI provider.
- Release sequencing (D3), teaching model (D6), final stage naming (D10).
- Workspace tooling record.

## Sequencing

Technology decisions are made in M1 of the [roadmap](../roadmap.md) and
recorded before the implementation milestones (M2 onward) depend on them.
Several architecture questions now depend on product decisions raised in the
M1.1 specification — notably single-user versus accounts, and whether
self-hosting is a first-release promise. See
[requirements.md](../product/requirements.md#112-decisions-still-open)
and [mvp-scope.md](../product/mvp-scope.md).
The architecture document will be updated with the confirmed stack as those
records land; until then, it deliberately describes intent rather than
committed technology.

## Non-goals for now

- No frontend, backend, database, or AI functionality is implemented as part
  of repository foundation.
- No dependency is added before the decision that requires it is recorded.
