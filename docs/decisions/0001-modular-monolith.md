# 0001 — Modular monolith with a dedicated API application

- **Status:** Proposed
- **Date:** 2026-12-06
- **Deciders:** Repository owner (pending), architecture specification (M1.2)
- **Related:** ADR-0002, ADR-0006, [system architecture](../architecture/system-architecture.md)

## Context

FORGE's MVP is single-user and browser-based, with one user and one project
active at a time (see [mvp-scope.md](../product/mvp-scope.md)). The
capabilities are tightly coupled by design: every stage reads the approved
artefacts of the stages before it, and the mentor needs the whole project
context to behave correctly ([user-journeys.md](../product/user-journeys.md#5-how-project-context-is-preserved)).

The forces at play:

- **Domain coupling is real.** Requirements, architecture decisions and
  roadmap items reference each other by identifier; splitting them across
  services would turn in-process calls into distributed transactions for no
  benefit at this scale.
- **Future collaboration and accounts are expected** (post-MVP), so the
  system must not be designed in a way that makes a server impossible or an
  afterthought.
- **AI calls are long-running and failure-prone** relative to normal request
  handling, and must never corrupt approved data.
- **The MVP must stay small enough to build well.** Operational complexity is
  a real cost that competes directly with product quality.

The alternatives considered were a distributed service architecture, a
single-process full-stack framework with no separate API, and a modular
monolith exposed through a separate API application.

## Decision

Adopt a **modular monolith**: one deployable API application (`apps/api`)
containing clearly separated domain modules, plus one web application
(`apps/web`) that talks to it only over HTTP.

Concretely:

1. `apps/web` is a presentation layer. It holds no domain rules and no
   provider credentials.
2. `apps/api` owns the domain: projects, artefacts, versioning, approval,
   traceability, context assembly, and AI orchestration.
3. Domain modules inside the API share one process and one database, but
   communicate through explicit module interfaces rather than reaching into
   each other's internals.
4. The API is the only component permitted to call an AI provider or write to
   the database.

## Consequences

**Positive**

- One deployment, one database, one place to debug. Local setup is a single
  command per application.
- Cross-artefact traceability is a query, not a network call.
- Module boundaries can be extracted into services later if a specific
  pressure appears; the boundary already exists in the code.
- The API being separate from day one means accounts, teams and hosting are
  additive rather than a rewrite.

**Negative**

- A single process is a single failure domain; an unhandled fault in one
  module can affect all. Mitigated by per-request isolation and tests.
- Modular discipline has to be maintained by review; nothing physically
  prevents a module from reaching into another.
- Two applications to run locally rather than one, slightly raising the
  contributor setup cost.

**Neutral**

- This does not commit FORGE to a particular database, ORM, or hosting model.
  Those are separate records (ADR-0004, ADR-0009).

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| **Distributed services** (separate project, requirements, AI services) | Network boundaries, service discovery, independent deployments and distributed tracing for a single-user MVP. Every cross-artefact query becomes an RPC. Premature by at least two product stages. |
| **Single full-stack framework with server actions only** (no separate API) | Fastest to start, but couples domain logic to the rendering framework, makes a future CLI or editor client awkward, and provides no natural place for long-running AI orchestration and background work. It also tends to blur the LLM-orchestration boundary that ADR-0006 insists on. |
| **Pure local-first client with no server** | Ruled out by NFR-022 (provider credentials server-side) and the need for reliable persistence and recovery discussed in ADR-0004. |

## Revisit when

- A single module develops genuinely different scaling or reliability needs.
- Collaboration introduces concurrency pressure that a single writer cannot
  satisfy.
- Deployment costs or cold-start behaviour of the monolith become material.
