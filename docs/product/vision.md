# Product vision

> From an idea to an engineered product.

## Status

| | |
| --- | --- |
| Tagline and one-line description | Confirmed |
| Long-term vision (below) | Confirmed by the owner — 2026-12-06 |
| MVP boundaries | Unchanged — see [mvp-scope.md](mvp-scope.md) and [ADR-0018](../decisions/0018-build-scope.md) |

## Vision

FORGE exists to help developers turn ideas into properly engineered software.

An idea, on its own, is not yet a product. Between the two lies the real work
of software engineering: discovering what is actually worth building,
expressing it as clear requirements, choosing an architecture that can carry
those requirements, planning the work as a roadmap, and then building,
learning, and adjusting along the way.

FORGE accompanies a developer through that whole journey. It is an AI-powered
software engineering **companion** — a guide and thinking partner for the
engineering process — rather than a tool that only generates code and leaves
the surrounding questions unanswered.

### The central idea

> FORGE helps developers plan software, understand how it is being built,
> evaluate the work being done by humans and AI agents, identify what needs
> attention, and build better software.

### The longer-term direction

The list below describes what FORGE aims to become. **None of it is
implemented unless the [roadmap](../roadmap.md) says so**, and most of it sits
well beyond the MVP. It is recorded here because a vision that stops at
"plan a project" describes a planner, not a companion.

FORGE aims to help developers:

1. turn ideas into structured software projects;
2. define requirements, architecture and implementation roadmaps;
3. understand a project and its repository structure;
4. track progress against the original plan;
5. identify missing functionality, incomplete requirements and implementation
   gaps;
6. recognise unnecessary complexity, questionable decisions and opportunities
   for improvement;
7. review work produced by AI coding agents and give actionable feedback;
8. identify security vulnerabilities and other engineering risks;
9. understand engineering decisions and improve their own practice.

Items 1–2 are the MVP direction. Items 3–9 are **later stages of the same
idea**, not separate products: each depends on the artefacts the earlier stages
produce, which is why FORGE records decisions and requirements as structured
data rather than prose.

### Why this extension is coherent

A tool that knows what a project was *supposed* to be is in a position to judge
what it actually *is*. That is the whole argument for the later capabilities.
Understanding a repository, tracking progress, spotting missing requirements
and reviewing agent-produced work all need the same thing: the plan, kept as
structured data, next to the code.

Most tools generate and move on. FORGE keeps the record — so the comparison
becomes possible, and the developer can see what was built against what was
intended.

## The problem FORGE addresses

- Ideas are often started too quickly: built before the problem, the user,
  and the constraints are understood.
- Requirements are frequently left implicit, so "done" is hard to judge and
  scope drifts.
- Architecture is often an afterthought, discovered painfully after the code
  has hardened around early, unexamined choices.
- Work proceeds without a roadmap, so priorities, dependencies, and progress
  are unclear.
- Code arrives faster than it can be reviewed, and an AI agent can produce a
  pull request whose problems nobody has time to find.
- Developers learn mostly by trial and error, without structured guidance
  that connects each decision to the next.

## What success looks like

A developer using FORGE should be able to take an idea and, with the tool's
guidance:

1. discover and articulate the real problem;
2. state requirements that can be checked;
3. choose an architecture deliberately, with its trade-offs recorded;
4. follow a roadmap from first step to finished product;
5. implement with guidance tied back to those requirements and decisions;
6. see how the implementation compares to the plan — what is missing, what
   drifted, what became more complex than intended;
7. learn from the process and carry those lessons into the next project.

Steps 1–5 are the MVP. Steps 6–7 are the long-term direction.

The outcome FORGE is aiming for is software that is *engineered* — understood,
planned, and maintainable — not merely software that exists.

## What FORGE is not

- FORGE is not a replacement for the developer's judgement. It is a companion
  to it. **The developer decides**; FORGE proposes, records and explains.
- FORGE is not only a code generator. Code is one stage of the journey it
  supports, and not the first.
- FORGE is not an autonomous agent. It does not write to a repository, merge,
  or approve work on the developer's behalf.
- FORGE does not claim capabilities it does not yet have. Planned features are
  labelled as planned until they are implemented and released.

## MVP boundaries remain unchanged

The broader vision does **not** widen the MVP. These are founder-approved and
still in force:

| Constraint | Effect |
| --- | --- |
| Repository integration deferred | No GitHub linking, webhooks or token storage in the MVP ([ADR-0018](../decisions/0018-build-scope.md)) |
| Read-only repository access deferred | Pulling a repository in is post-MVP, even read-only, because it drags authentication, webhooks and token storage into scope |
| No repository modification, ever | FORGE does not write to a user's repository |
| AI-agent supervision is a long-term capability | Not an MVP feature; it needs repository understanding first |
| Deeper repository security analysis is a future capability | The MVP has no static analysis or dependency auditing of user code |
| Local-first, single-user | No accounts, no hosted service ([ADR-0021](../decisions/0021-local-first-product-direction.md)) |
| SQLite only | No hosted database, no second dialect ([ADR-0021](../decisions/0021-local-first-product-direction.md)) |

A vision is not a licence to widen scope. If a later capability needs something
the MVP decided against, that is a decision to revisit explicitly — not a
justification for building it early.

## Open questions

- Which developers and contexts FORGE serves first — analysed in
  [user-journeys.md](user-journeys.md#2-who-forge-serves) with a recommended
  launch segment pending founder approval.
- How each stage of the journey will be supported in practice — specified in
  [user-journeys.md](user-journeys.md) and
  [requirements.md](requirements.md), pending approval.
- What "properly engineered" means as measurable quality criteria —
  proposed as six checkable criteria in
  [requirements.md](requirements.md#9-definition-of-properly-engineered),
  pending approval.
- How repository understanding is obtained without repository integration, and
  whether the later stages require revisiting ADR-0018.
