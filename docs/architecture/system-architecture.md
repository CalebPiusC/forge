# System architecture

This document describes how FORGE is structured as a system: its components,
their boundaries, how a request flows, and how the whole thing is meant to
grow. It is the architecture for **Milestone 1.2** and is the direct input to
M2 implementation.

**Status:** proposed, pending approval. Every significant decision is
recorded as an ADR in [docs/decisions](../decisions/README.md); this document
explains how those decisions fit together.

**Scope:** the MVP as defined in [mvp-scope.md](../product/mvp-scope.md) —
IDEA through BUILD guidance. Deployed in the two approved modes described in
[deployment-architecture.md](deployment-architecture.md): hosted by default,
local fully supported, one codebase.

## 1. Architectural drivers

The architecture is shaped by these requirements, in priority order. Where
two conflict, the earlier wins.

| Driver | Source | Architectural consequence |
| --- | --- | --- |
| Approved project data is never silently changed | FR-004, NFR-010, FR-011 | Append-only versions; approval as a distinct event |
| The AI cannot invent facts or approve anything | FR-072, ACC-7, M-B4 | AI orchestration isolated; validation pipeline; drafts only |
| Traceability between requirements, decisions and tasks | FR-031, FR-042, FR-051 | Relational links, not prose |
| Provider independence | Brief section E, ADR-0007 | Adapter interface; no SDK types in domain |
| Credentials never reach the browser | NFR-022 | Server-side API is mandatory |
| Recovery from data loss | NFR-010, brief D | Durable local database plus export |
| Solo-developer operability | MVP scope | One process per app, one database, no services in local mode |
| Accessible browser access | Founder-approved | Hosted deployment is a product goal; local is not the only path |
| Accessibility | NFR-030 to NFR-033 | Design tokens and components, tested |

Non-drivers at this stage: horizontal scale, multi-region, real-time
collaboration, and high availability. Designing for them now would violate
the MVP boundary.

## 2. System context

FORGE has one external dependency it cannot avoid — an AI provider — and
external surfaces it deliberately excludes from the MVP.

```mermaid
flowchart LR
    dev["Developer<br/>(browser)"]

    subgraph forge["FORGE installation (operator's machine)"]
        web["apps/web<br/>Next.js"]
        api["apps/api<br/>Fastify"]
        db[("SQLite<br/>project data")]
        fs[["Export archive<br/>(user-chosen)"]]
    end

    provider["AI provider<br/>(configured, swappable)"]

    dev -->|HTTPS localhost| web
    web -->|REST /v1 + SSE| api
    api -->|SQL| db
    api -->|read / write| fs
    api -->|completion requests| provider

    gh["GitHub"]
    agents["Coding agents / editors"]
    gh -.->|post-MVP| api
    agents -.->|post-MVP| api
```

Two things to note. First, the provider is the **only** external call in the
MVP; everything else is local. Second, GitHub and editor agents are drawn
dashed because they are post-MVP per
[mvp-scope.md](../product/mvp-scope.md), and the architecture only guarantees
they can attach later (ADR-0013).

## 3. Container responsibilities

| Container | Responsibility | Explicitly not responsible for |
| --- | --- | --- |
| `apps/web` | Rendering, routing, client state, accessibility, keyboard interaction | Domain rules, validation authority, provider calls, persistence |
| `apps/api` | Domain logic, validation, versioning, approval, context assembly, AI orchestration, persistence | Rendering, presenting unauthorised content |
| `packages/ui` | Design tokens and reusable components | Data fetching, business rules |
| `packages/types` | Shared schemas and inferred types | Runtime behaviour beyond schema parsing |
| `packages/config` | Lint, format, test and build configuration | Application logic |
| SQLite | Durable storage of projects, artefacts, versions, events | Anything the application can compute |

The rule that keeps this honest: **the web application may be wrong, and the
API must not care.** Every rule that protects project integrity is enforced
in the API, because a client is replaceable and the API is the trust
boundary.

## 4. Internal architecture of the API

The API is a modular monolith (ADR-0001). Modules are separated by
responsibility, not by deployment.

```mermaid
flowchart TB
    http["HTTP layer<br/>routes, auth-free session, SSE"]

    subgraph modules["Domain modules"]
        proj["projects<br/>identity, stages, lifecycle"]
        arte["artefacts<br/>versions, approval, history"]
        trace["traceability<br/>links, staleness, coverage"]
        mentor["mentor<br/>context, prompts, orchestration"]
        export["export<br/>markdown + json"]
    end

    subgraph infra["Infrastructure"]
        repo["repositories<br/>SQL via Drizzle"]
        adapters["AI provider adapters"]
        journal["event journal"]
        cfg["configuration & secrets"]
    end

    db[("SQLite")]
    llm["External model"]

    http --> proj & arte & mentor & export & trace
    proj --> trace
    arte --> repo
    trace --> repo
    mentor --> arte
    mentor --> adapters
    mentor --> journal
    export --> repo
    adapters --> llm
    repo --> db
    journal --> db
    cfg --> adapters
```

Module rules:

1. **Dependencies point inward.** `http` depends on modules; modules depend on
   repositories and adapters; nothing depends on `http`.
2. **Modules do not reach into each other's tables.** A module exposes a
   service interface; cross-module queries go through it.
3. **`mentor` may read artefacts and write drafts. It may not approve, advance
   a stage, or modify an approved version** (ADR-0006). This is enforced by
   the interface it is given, not by discipline.
4. **`traceability` is deterministic and has no AI dependency.** Staleness,
   coverage and citation resolution are pure functions over stored data.
5. **`journal` is append-only and consumed by nothing in the MVP** (ADR-0013).

## 5. Key request flows

### 5.1 Deterministic write — saving a draft

```mermaid
sequenceDiagram
    participant U as Developer
    participant W as apps/web
    participant A as apps/api
    participant R as repository
    participant D as SQLite

    U->>W: edit draft artefact
    W->>A: PUT /v1/projects/:id/artefacts/:aid/draft
    A->>A: validate body against shared schema
    A->>R: load artefact, assert state = draft
    alt artefact is approved
        A-->>W: 409 ARTEFACT_IMMUTABLE
    else draft
        R->>D: insert new version row (draft)
        A-->>W: 200 with version id
    end
```

The branch is the point: an approved artefact cannot be written through the
draft endpoint, and the repository layer enforces it rather than the route.

### 5.2 AI operation — requesting a requirements draft

```mermaid
sequenceDiagram
    participant U as Developer
    participant W as apps/web
    participant M as mentor module
    participant C as context assembler
    participant P as provider adapter
    participant V as validator

    U->>W: "draft requirements"
    W->>M: POST /v1/projects/:id/mentor/requirements
    M->>C: build context pack (approved versions only)
    C-->>M: cited artefact versions + token budget
    M->>P: stream(request)
    P-->>M: text deltas (shown as preview)
    P-->>M: structured envelope
    M->>V: schema → references → traceability → invariants
    alt validation fails
        M-->>W: 422 MENTOR_OUTPUT_INVALID (nothing stored)
    else valid
        M->>M: store as DRAFT only
        M-->>W: 200 draft + citations + assumptions
    end
```

Streaming text is a **preview**. Nothing is persisted until the structured
envelope passes all four validation stages (ADR-0008).

### 5.3 Approval — the only path to approved state

```mermaid
sequenceDiagram
    participant U as Developer
    participant W as apps/web
    participant A as artefacts module
    participant J as event journal

    U->>W: approve version
    W->>A: POST .../versions/:vid/approve
    A->>A: assert version is draft, actor is human session
    A->>J: append artefact.approved event
    A-->>W: 200 approved version
    Note over A: no AI code path can call this endpoint
```

This is the structural guarantee the product promises: approved state is
reachable only through a human-initiated endpoint (ADR-0005, ADR-0006).

## 6. Frontend structure

Two surfaces, one application, deliberately different rendering strategies.

| Surface | Routes | Rendering | Client JS |
| --- | --- | --- | --- |
| Marketing | `/`, `/docs`, `/about` | Static, server components | Minimal |
| Workspace | `/projects/*` | Server-rendered shell, client-rendered workspace | Substantial |

The workspace is organised around the journey, not around CRUD screens:

```text
apps/web/app/
├── (marketing)/           # static surface
│   ├── page.tsx
│   └── layout.tsx
└── (workspace)/
    ├── layout.tsx         # rail navigation from the design reference
    └── projects/[id]/
        ├── discovery/
        ├── requirements/
        ├── architecture/
        ├── roadmap/
        └── build/
```

Component strategy:

- `packages/ui` owns tokens and primitives (button, field, focus ring, panel,
  rail, stage header). No component fetches data.
- Journey-specific components live in the workspace route group.
- Every interactive element is reachable by keyboard and has a visible focus
  ring (NFR-031), using the accent at 2 px with offset per the
  [design reference](../design/brand-ui-reference.md).

## 7. Deployment topology

Two approved deployments, one codebase. Full analysis in
[deployment-architecture.md](deployment-architecture.md).

| Deployment | Shape | Data | Identity |
| --- | --- | --- | --- |
| Hosted (default) | web + api containers behind TLS | PostgreSQL (ADR-0015) | Accounts (ADR-0016) |
| Local | `pnpm start` → web + api on loopback | SQLite file (ADR-0004) | Installation session (ADR-0009) |
| Contributor CI | build, tests, repository contract suite | SQLite + PostgreSQL | local mode |

The only seams are the database driver and the identity provider. Domain
modules, API routes, AI pipeline and export are identical in both.

## 8. How the system evolves

The design accepts change at three levels without rework:

| Level | Change | Mechanism that keeps it cheap |
| --- | --- | --- |
| Provider | New AI provider or local model | Adapter interface (ADR-0007) |
| Deployment | Local ↔ hosted | Two configurations of one application (ADR-0014, ADR-0015, ADR-0016) |
| Client | Web → CLI or editor | Versioned REST API (ADR-0003) |
| Integration | GitHub, agents | Event journal plus API surface (ADR-0013) |
| Scale | One module needs independence | Module boundary already exists (ADR-0001) |

What is explicitly **not** designed for: real-time multi-user editing,
offline-first sync with conflict resolution, and autonomous agents. Each
would need its own decision record.

## 9. Cross-cutting concerns

- **Errors:** one envelope, stable codes, request IDs (ADR-0003). Domain
  errors are typed; unexpected errors are logged without project content
  (NFR-024).
- **Logging:** structured, with request ID and stage; never artefact bodies or
  credentials.
- **Configuration:** environment variables with startup validation; the
  application refuses to start with an invalid configuration rather than
  failing mid-operation.
- **Testing seams:** repositories, provider adapters, and the clock are
  injected, so every module is testable without network or filesystem.
- **Accessibility:** enforced in components and in CI (NFR-030 to NFR-033).
- **Honesty:** the UI has no path to describe an unimplemented capability as
  available (NFR-041); this is a review criterion, not a component.

## 10. Open architecture questions

Resolved in this milestone and awaiting approval: ADR-0001 to ADR-0013.

Still genuinely open, and listed with options in the
[decisions index](../decisions/README.md) and section 8 of the final report:
project granularity, BUILD guidance depth, AI provider configuration model,
and data retention. None blocks M2 scaffolding; the first two affect the data
model, so they should be decided before artefact tables are created.

## 11. Requirement coverage

Every MVP requirement in [requirements.md](../product/requirements.md) must
have an architectural home. The table maps the requirements not already
covered inline above; the remainder are addressed earlier in this document or
in the ADRs named in section 10.

| Requirement | Where the architecture addresses it |
| --- | --- |
| FR-003 project context bundle | [data architecture §3](data-architecture.md#3-entity-model) — project, artefacts, versions, relations |
| FR-008 delete project | [data architecture §6.2](data-architecture.md#62-backup-and-recovery) — project-level soft delete |
| FR-009 experience level | `PROJECT` metadata; asked at creation, editable |
| FR-015 skipped stage recorded | Stage state on `PROJECT`, plus `stage.skipped` event |
| FR-025 contradiction detection | [AI architecture §5](ai-architecture.md#5-context-assembly) — approved artefacts outrank conversation |
| FR-032 untraced requirement flagged | ADR-0008 validation stage 3 (traceability) |
| FR-034 versioned requirement edits | ADR-0005 — approval creates a new version |
| FR-035 mandatory acceptance criterion | ADR-0008 schema contract; enforced at approval |
| FR-040 proposed architecture | `mentor` module output; §4 module rules |
| FR-043 decision serving no requirement flagged | `traceability` module — anti-join over relations |
| FR-044 per-decision approval | ADR-0005 approval events; ADR-0006 draft-only writes |
| FR-045 constraints recorded | `PROJECT` and discovery artefact fields |
| FR-050 roadmap decomposition | `mentor` module, roadmap operation; staged as draft |
| FR-053 task dependencies | `RELATION` type `depends_on` |
| FR-054 milestone objectives | `MILESTONE` entity |
| FR-063 deviation flagged | `mentor` module plus `deviation.recorded` event |
| FR-064 build-time decisions recorded | New `DECISION` under the architecture artefact |
| FR-073 question batch limit | ADR-0008 envelope `questions[]`, max 5 validated |
| FR-074 explanation on request | ADR-0007 adapter call with `intent=explain`; no artefacts required |
| FR-076 uncertainty stated | ADR-0008 `confidence` field, validated as required |
| NFR-003 save confirmation | ADR-0004 — local SQLite write, no network round trip |
| NFR-032 measured contrast | [design reference](../design/brand-ui-reference.md); §6 component rules; restated by [ADR-0029](../decisions/0029-brand-monochrome-and-tagline.md) §5 |
| NFR-040 usable without external docs | §9 cross-cutting concerns; in-product guidance is an M2 deliverable |
| NFR-042 AI content distinguishable | ADR-0008 `created_by = mentor` on every version |
| NFR-043 approved vs draft visible | ADR-0005 — state derived from approval events, never a mutable flag |
| NFR-050 clone and run locally | ADR-0010; [technology stack](technology-stack.md) §2 |
| NFR-051 required checks block merging | [technology stack](technology-stack.md) — Vitest and Playwright in CI (M2) |
| NFR-053 honest ship status | §9 — review criterion, not a component |

**Not addressed by architecture, by design:** requirements belonging to
post-MVP stages (REVIEW, integrations) are deliberately absent from these
documents and remain specified only in the product documentation.
