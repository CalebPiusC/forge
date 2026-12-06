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
| Languages, frameworks, and libraries | Open — not selected |
| API style, data store, authentication, deployment | Open — not decided |
| AI provider or model | Open — not selected |
| Visual foundation | Confirmed — monochrome identity, `#536DFE` accent, Geist Sans/Mono (see [design reference](../design/brand-ui-reference.md)) |
| Delivery sequencing | Confirmed — milestones M0–M6 in the [roadmap](../roadmap.md) |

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

## Open questions

These must be answered — and recorded as decision records — before
implementation begins:

1. Which languages and frameworks for `apps/web` and `apps/api`?
2. Which monorepo/build tooling, if any, manages `apps/` and `packages/`?
3. What API style (for example REST, GraphQL, or RPC) and versioning
   approach?
4. What data store(s), and how are they modelled and migrated?
5. How are users authenticated and authorised?
6. Which AI provider or model is integrated, how are prompts/models
   versioned, and how are cost, privacy, and failure handled?
7. How is the system tested (unit, integration, end-to-end) and deployed?
8. What are the security, privacy, and data-retention requirements?

## Sequencing

Technology decisions are made in M1 of the [roadmap](../roadmap.md) and
recorded before the implementation milestones (M2 onward) depend on them.
Several architecture questions now depend on product decisions raised in the
M1.1 specification — notably single-user versus accounts, and whether
self-hosting is a first-release promise. See
[requirements.md](../product/requirements.md#11-unresolved-product-decisions)
and [mvp-scope.md](../product/mvp-scope.md).
The architecture document will be updated with the confirmed stack as those
records land; until then, it deliberately describes intent rather than
committed technology.

## Non-goals for now

- No frontend, backend, database, or AI functionality is implemented as part
  of repository foundation.
- No dependency is added before the decision that requires it is recorded.
