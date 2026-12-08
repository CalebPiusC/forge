# Product overview

FORGE is an open-source, AI-powered software engineering companion that helps
developers transform ideas into properly engineered software through
discovery, requirements, architecture, roadmaps, implementation guidance, and
continuous learning.

> From an idea to an engineered product.

## Status

| | |
| --- | --- |
| Product name, tagline, and one-line description | Confirmed |
| Capability direction below | Confirmed in direction; MVP scope still per [mvp-scope.md](mvp-scope.md) |
| Product specification (definition, journeys, MVP, requirements) | Drafted in Milestone 1.1 — see [delivered specification](#specification-documents) |
| Implementation | **Partial** — a runnable foundation exists; no AI capability yet. See [current state](#what-exists-today) |

Nothing in this document describes an AI capability as shipped: none is. Where
something exists in the repository it is named as such, and where it is only
specified or planned it says so. The authoritative account of progress is the
[roadmap](../roadmap.md), not this document.

## Problem

Software ideas fail or stall for reasons that usually appear long before
code quality becomes the issue: the problem was not understood, the
requirements were never made explicit, the architecture was never chosen
deliberately, and there was no plan connecting the first step to a finished,
maintainable product. Developers need companionship and structure across the
whole engineering process, not only at the moment of writing code.

## Intended audience

**Confirmed:** software developers.

**Proposed, to be confirmed:** the specific segments FORGE serves first —
for example individual developers, small teams, or developers learning
software engineering practice — and the kinds of projects (new products,
existing codebases, learning projects) it is designed for. No segment should
be treated as decided until it is recorded in
[docs/decisions](../decisions/README.md).

## What exists today

A short, checkable statement of the current state. The
[roadmap](../roadmap.md) is authoritative; this is a summary.

| Exists | Does not exist |
| --- | --- |
| A workspace with two applications (web, API) and two marketing/public surfaces | Any AI capability — no discovery, requirements, architecture or roadmap generation |
| Creating, listing, reading, renaming and deleting a local project | Repository integration, progress tracking, or repository understanding |
| A local SQLite database with versioned migrations | AI-agent supervision or review of agent-produced work |
| Loopback-only binding, host allowlisting and required-origin enforcement | Security analysis of user code |
| Continuous integration: format, typecheck, build, tests, site export | Accounts, authentication, or a hosted service |
| A provider port, error taxonomy and schema-dialect assertion (design + contract, no adapter) | Any release or versioned tag |

Note the last row carefully: a **provider abstraction** exists as a contract.
That is not an AI feature and must not be described as one.

## Vision-level capabilities and their stage

The journey has grown beyond the original five stages. The list below places
every capability against its stage, so no reader can mistake a long-term
ambition for a shipped feature.

| Capability | Stage | Notes |
| --- | --- | --- |
| Discovery, requirements, architecture, roadmap generation | **MVP** | Specified; not implemented |
| Implementation guidance | **MVP** | Specified; not implemented |
| Continuous learning | Post-MVP | Deferred by the MVP scope |
| Project context and structural understanding | Post-MVP | Needs the generated artefacts first |
| Repository integration and progress tracking | Post-MVP | Deferred by [ADR-0018](../decisions/0018-build-scope.md) |
| AI-agent supervision and review | Long-term | Needs repository understanding |
| Security and quality intelligence | Long-term | Deeper analysis deferred beyond MVP |
| Engineering review against requirements and architecture | Long-term | Extends continuous learning |

The categories are described in the [roadmap](../roadmap.md#product-direction-beyond-the-milestones),
which also states which milestone each depends on. They are product-direction
categories, **not** additional milestones.

## Intended capabilities (MVP journey)

These are the stages of the journey the MVP is intended to support. Each is a
product intention, not an existing feature.

### Discovery

Helping a developer explore an idea before committing to it: clarifying the
problem, the intended users, goals, constraints, and what success would look
like.

### Requirements

Turning a clarified idea into requirements that are explicit and checkable,
so that later work can be judged against them.

### Architecture

Supporting deliberate structural decisions — components, boundaries, data,
and major trade-offs — and recording why they were made.

### Roadmaps

Breaking the work into an ordered plan: milestones, dependencies, and a
realistic sequence from first version to finished product.

### Implementation guidance

Guiding the build step by step, tied back to the requirements, architecture,
and roadmap rather than starting from a blank page.

### Continuous learning

Helping the developer learn from each stage — what was decided, what was
assumed, and what to carry into the next decision or project.

## Boundaries

- FORGE supports the developer's judgement; it does not replace it.
- FORGE's scope is the engineering journey from idea to engineered product.
  Anything beyond that — for example hosting, billing, or team management —
  is out of scope unless a future decision record says otherwise.
- Planned capabilities must not be presented as available until they are
  implemented, tested, and released.
- The broader long-term vision does not widen the MVP. The binding constraints
  — deferred repository integration, no repository modification, local-first,
  SQLite only — are listed in [vision.md](vision.md#mvp-boundaries-remain-unchanged)
  and are not restated here.

## Open questions

- Who is the first audience segment, and what project types are in scope?
- What form does FORGE take (web application, API, editor integration, or
  some combination)? The reserved `apps/web` and `apps/api` directories are a
  structural intention, not a decided answer.
- Which AI provider or model, if any specific one, FORGE integrates with.
- How quality ("properly engineered") will be defined and assessed.
- Whether and how FORGE will be offered beyond the open-source repository
  itself.

## Specification documents

Milestone 1.1 turns the direction above into an actionable specification:

- [product-definition.md](product-definition.md) — what FORGE is, who it is
  for, and why it is not a generic assistant.
- [user-journeys.md](user-journeys.md) — the IDEA → REVIEW lifecycle and how
  project context is preserved.
- [mvp-scope.md](mvp-scope.md) — what the first release includes and
  deliberately excludes.
- [mentor-experience.md](mentor-experience.md) — how the AI mentor behaves.
- [requirements.md](requirements.md) — testable functional and
  non-functional requirements, acceptance criteria, and open decisions.

Status of these documents: **proposed**, pending founder approval. They do
not override confirmed decisions.

See also: [vision.md](vision.md) · [principles.md](principles.md) ·
[architecture-overview.md](../architecture/architecture-overview.md)
