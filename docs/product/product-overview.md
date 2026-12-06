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
| Intended capabilities and audience below | Proposed direction, pending owner approval in detail |
| Product specification (definition, journeys, MVP, requirements) | Drafted in Milestone 1.1 — see [delivered specification](#specification-documents) |
| Implementation | Not started — no features exist yet |

Nothing in this document describes shipped functionality. Every capability
listed is planned.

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

## Intended capabilities

These are the stages of the journey FORGE is intended to support. Each is a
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
