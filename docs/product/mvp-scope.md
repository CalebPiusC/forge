# MVP scope

This document draws a hard line around FORGE's first usable release. Its
purpose is to prevent the platform from growing faster than it can be made
good. Anything not listed as MVP is deliberately deferred, even where it is
clearly valuable.

**Status:** proposed for Milestone 1.1, awaiting founder approval. The
recommended scope below is narrower than the full journey described in
[user-journeys.md](user-journeys.md); that is intentional.

## 1. What the MVP is

**Proposed definition:** a **single-user, browser-based, open-source
application** in which a developer can take one project from an idea to an
approved, exportable engineering plan — discovery, requirements, architecture
and roadmap — with an AI mentor that explains, questions, and records
decisions, and requires approval before anything becomes part of the project
record.

### MVP success test

The MVP is successful when a developer can, in one session and without
assistance:

1. describe an idea and be asked useful questions about it;
2. approve a problem statement that contains their own answers, not invented
   ones;
3. reach a requirements set where every requirement has an acceptance
   criterion and traces to the problem;
4. approve an architecture with recorded trade-offs, having been shown at
   least one alternative for each significant decision;
5. receive an ordered roadmap whose every task traces to a requirement;
6. export the whole thing as readable Markdown and return later to find it
   intact.

### MVP boundary statement

> If a capability is not required for the success test above, it is not in the
> MVP.

## 2. Why this definition

- **The first five stages are the product's reason to exist.** A tool that
  only generates code has no defensible difference from an assistant. The
  plan is the differentiator, so the MVP must produce an excellent plan.
- **BUILD is included only as guidance, not as an execution platform.**
  Integrating with repositories, pull requests and issue trackers is where
  scope explodes. The MVP proves that guidance tied to approved decisions is
  useful; execution tooling follows.
- **REVIEW and learning are deferred.** They depend on real build history to
  be meaningful. Shipping them before BUILD exists would produce a review of
  nothing.
- **One user, one project type.** Multi-user accounts, teams, and importing
  existing codebases each add their own architecture. None is needed to prove
  the core loop.

## 3. In scope for MVP

### 3.1 Project and context

| Capability | Description | Why it is essential |
| --- | --- | --- |
| Create a project | Name, free-form idea, optional constraints | The entry point |
| Project context bundle | Seed, problem statement, requirements, architecture, roadmap, all versioned | The product's core value |
| Stage navigation | Visible journey with current stage and completion | Navigation is the mental model |
| Artefact versioning | Approval creates a version; history is readable | Trust in the record |
| Export | Download the project record as Markdown | Portability and trust |
| Persistence | Projects survive reload and return visits | Table stakes |

### 3.2 AI mentor behaviour

One mentor capability, applied consistently at every stage:

- asks a small number of questions at a time, never a wall of them;
- drafts from what the developer said and marks anything unconfirmed as an
  assumption;
- explains recommendations in terms of the project's own requirements;
- challenges weak assumptions with a specific question rather than a verdict;
- teaches a concept on request, at the developer's chosen depth;
- never adopts a requirement, technology, or decision without approval;
- cites the artefact and identifier it is working from.

### 3.3 Journey stages

| Stage | MVP behaviour | Explicitly excluded from MVP |
| --- | --- | --- |
| DISCOVERY | Structured questioning; drafted problem statement with separate assumptions and open questions; approval | Multi-person discovery; interviewing support |
| REQUIREMENTS | Drafted requirements with acceptance criteria, priorities, and traceability; conflict and orphan detection; approval | Requirement import; test-case generation |
| ARCHITECTURE | Proposed structure plus decision records with options and trade-offs; approval per decision | Diagram rendering beyond a simple structure description; code scaffolding |
| ROADMAP | Milestones and tasks ordered by dependency, each tracing to requirements; approval | Calendar scheduling; effort estimation in hours; integration with issue trackers |
| BUILD | Task-level guidance and feedback on shared code or design; deviation recording | Repository connection; autonomous edits; pull request automation |

### 3.4 Foundations

- Open-source repository with a documented local setup.
- Automated tests for the core loop and the approval rules.
- An evaluation harness for mentor output quality, so prompt changes are
  measurable rather than vibes.
- Accessibility to WCAG 2.2 AA on the surfaces shipped.
- Honest status in the interface: nothing described as available before it is.

## 4. Out of scope for MVP (post-MVP)

These are valuable and expected, but each is deferred deliberately:

| Capability | Why deferred | Target |
| --- | --- | --- |
| REVIEW stage and lessons | Needs real BUILD history to review | v0.2 |
| Learning library across projects | Depends on REVIEW output | v0.2 |
| GitHub repository connection | Large integration surface; needs auth and webhooks | v0.3 |
| Issue and PR synchronisation | Depends on repository connection | v0.3 |
| Teams, sharing, roles | Requires multi-user model and permissions | v0.4+ |
| Accounts beyond single-user local use | Architecture decision, not an MVP need | v0.4+ |
| Existing codebase import and audit | Different product surface | Later |
| Editor integrations | New client platform | Later |
| Templates for common project types | Optimisation of an unvalidated journey | After MVP validation |
| Billing, hosted offering | Business model undecided | Undecided |

## 5. Long-term vision (explicitly not planned for release)

Recorded so they do not get smuggled into early milestones:

- Team workspaces where an engineering lead reviews a developer's decisions.
- Organisation-level engineering standards enforced through FORGE reviews.
- Mentoring that adapts to a developer's demonstrated skill over time.
- A public library of reviewed, reusable engineering patterns.
- Hosted service with paid tiers, self-hosted distribution, or both.
- Integrations beyond GitHub (GitLab, issue trackers, design tools).
- Mobile or offline-first clients.
- Autonomous implementation agents.

None of these should influence MVP architecture beyond not making them
impossible.

## 6. MVP guardrails

Rules that keep the MVP honest:

1. **No stage ships without its approval flow.** An artefact that cannot be
   rejected is not done.
2. **No integration ships in the MVP.** If a feature requires a third-party
   service beyond the AI provider and the database, it is not MVP.
3. **No feature is added to the MVP to satisfy a hypothetical user.** If the
   launch segment has not asked for it, it waits.
4. **Every MVP capability has acceptance criteria** in
   [requirements.md](requirements.md).
5. **The MVP can be demonstrated end to end** by the success test in
   section 1, not by an inventory of features.

## 7. Mapping to the roadmap

| Roadmap milestone | MVP contribution |
| --- | --- |
| M1 | This specification and the decisions it raises |
| M2 | Project creation, stage navigation, context persistence, export |
| M3 | Mentor behaviour and the DISCOVERY → ROADMAP artefacts |
| M4 | Repository and issue integration — **post-MVP** |
| M5 | REVIEW and learning — **post-MVP** |
| M6 | Testing, accessibility, packaging, and the first public release of the MVP |

The roadmap currently places M4 and M5 before M6. If the MVP is agreed as
defined here, the recommended sequencing is to release after M3 plus the M6
release work, and treat M4 and M5 as v0.2 and v0.3. This changes the roadmap
and therefore requires founder approval; it is listed in
[requirements.md](requirements.md#112-decisions-still-open).

## 8. Open MVP questions

**Resolved by founder approval:** single-user operation for the first release
(no accounts in M2), and hosted browser access as a product goal rather than a
local-only product. Deployment is specified in
[deployment-architecture.md](../architecture/deployment-architecture.md); the
release scope question (hosting in the MVP or immediately after) is DEP-1.

Remaining questions:

1. **Is the roadmap's M4/M5-before-release order to be changed** as
   recommended in section 7?
2. **How much does the MVP need to teach?** Full explanations at every step
   would overwhelm; none would make it a generator. *Recommendation:
   explanation on request plus a one-paragraph rationale per recommendation.*
3. **What is the smallest acceptable evaluation harness?** *Recommendation: a
   fixture set per stage with scored outputs, run on prompt changes.*
