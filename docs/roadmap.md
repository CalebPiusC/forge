# FORGE development roadmap

This roadmap organises FORGE's development into milestones, from repository
foundation to public release. It is a planning document: it states intent and
acceptance criteria, not commitments to dates. A milestone is not complete
until its acceptance criteria are met and reviewed.

**Status vocabulary:** `Not started` · `In progress` · `Complete`

**Guiding constraints**

- No milestone may begin implementation work that depends on an undecided
  question. Decisions are recorded in
  [docs/decisions](decisions/README.md) before code relies on them.
- Each milestone delivers something verifiable. Work is shipped in small,
  focused pull requests rather than long-lived branches.
- Nothing is described as available until it is implemented, tested, and
  released.

## Milestone summary

| Milestone | Theme | Status | Depends on |
| --- | --- | --- | --- |
| M0 | Repository foundation | Complete — merged into `main` | — |
| M1 | Product specification and architecture | Complete in substance — M1.1, M1.2 and M1.3 delivered; ADR approval outstanding | M0 |
| M2 | Core application foundation | Not started | M1 |
| M3 | AI engineering engine | Not started | M1, M2 |
| M4 | Project execution and GitHub integration | Not started | M2, M3 |
| M5 | Learning and engineering review | Not started | M3, M4 |
| M6 | Testing, deployment and public release | Not started | M2–M5 |

---

## M0 — Repository foundation

**Status:** Complete — merged into `main`.

### Objectives

- Establish a professional, independent repository that any contributor can
  understand without prior context.
- Record the product direction, brand direction, and decision process without
  inventing approved decisions.
- Reserve the structure for future applications and packages without
  implementing them.

### Deliverables

- Top-level structure: `apps/`, `packages/`, `docs/`, `assets/`, `.github/`.
- `README.md`, `CONTRIBUTING.md`, `.gitignore`, and the proposed `LICENSE`.
- Product documentation: vision, product overview, principles.
- Design documentation incorporating the approved Brand & UI Reference v1.0.
- Architecture overview and decision-record process.
- This roadmap.
- Issue and pull request templates.
- Reserved-directory READMEs stating "not implemented".

### Tasks

| ID | Task | Status |
| --- | --- | --- |
| M0-T1 | Create repository structure and reserved directories | Complete |
| M0-T2 | Write README with honest project and technology status | Complete |
| M0-T3 | Write CONTRIBUTING with branch, commit, review, and testing conventions | Complete |
| M0-T4 | Write product documentation (vision, overview, principles) | Complete |
| M0-T5 | Incorporate Brand & UI Reference v1.0 into `docs/design` | Complete |
| M0-T6 | Write architecture overview with open technology questions | Complete |
| M0-T7 | Establish decision-record process | Complete |
| M0-T8 | Add issue and pull request templates | Complete |
| M0-T9 | Add roadmap with milestones M0–M6 | Complete |
| M0-T10 | Review foundation in a focused pull request | In progress |
| M0-T11 | Record the repository structure as decision record `0001` | Open — owner decision |

### Dependencies

None. M0 is the first milestone.

### Acceptance criteria

- [ ] The repository structure matches the agreed foundation layout.
- [ ] Every relative documentation link resolves.
- [ ] No application code, database, or AI functionality is present.
- [ ] No environment-specific references, attribution, or secrets are present.
- [ ] Documentation distinguishes confirmed, proposed, and open items.
- [ ] The MIT licence copyright line is flagged for owner confirmation.
- [x] The foundation pull request is reviewed and merged.

---

## M1 — Product specification and architecture

**Status:** Complete in substance. M1.1 (product requirements), M1.2
(architecture) and M1.3 (architecture finalisation) are delivered. Founder
product decisions are approved; the technical ADRs 0001–0020 remain proposed
except ADR-0012, ADR-0013 and ADR-0018, which are accepted.

### M1.3 — Architecture finalisation

Delivered: [deployment-architecture.md](architecture/deployment-architecture.md),
[implementation-readiness.md](architecture/implementation-readiness.md), and
ADR-0014 to ADR-0020. This milestone replaced the local-only deployment
recommendation with a hybrid model and finalised the provider, BUILD, build
scope and retention decisions.

### M1.1 — Product requirements and user journeys

Delivered as documentation under [`docs/product/`](product/):

| Document | Covers |
| --- | --- |
| [product-definition.md](product/product-definition.md) | What FORGE is, the problem, audience, differentiation, value proposition, and non-goals |
| [user-journeys.md](product/user-journeys.md) | Audience groups, the IDEA → REVIEW journey, stage behaviour, and context preservation |
| [mvp-scope.md](product/mvp-scope.md) | MVP, post-MVP, and long-term scope with guardrails |
| [mentor-experience.md](product/mentor-experience.md) | Testable AI mentor behaviour and evaluation approach |
| [requirements.md](product/requirements.md) | Functional and non-functional requirements, acceptance criteria, and unresolved decisions |

### M1.2 — Architecture and technical decisions

Delivered as documentation under [`docs/architecture/`](architecture/) and
[`docs/decisions/`](decisions/):

| Document | Covers |
| --- | --- |
| [system-architecture.md](architecture/system-architecture.md) | Components, boundaries, request flows, evolution |
| [data-architecture.md](architecture/data-architecture.md) | Project model, versions, traceability, persistence, recovery |
| [ai-architecture.md](architecture/ai-architecture.md) | Orchestration, providers, context, validation, cost, failure |
| [security-architecture.md](architecture/security-architecture.md) | Threat model, boundaries, secrets, privacy |
| [technology-stack.md](architecture/technology-stack.md) | Concrete stack recommendation with trade-offs |
| ADR-0001 to ADR-0013 | Each major decision with alternatives and consequences |

Its output is **proposed** pending founder approval. The decisions it raises
(D1–D10 in [requirements.md](product/requirements.md#112-decisions-still-open))
must be resolved before the M1 technology decisions are recorded.

### Objectives

- Turn the product direction into specifications detailed enough to build
  from.
- Make the technology decisions that M2–M3 depend on, and record each as a
  decision record.
- Define what "properly engineered" means in assessable terms.

### Deliverables

- Product specification for each capability: discovery, requirements,
  architecture, roadmaps, implementation guidance, continuous learning —
  each with user outcomes, flows, inputs/outputs, and failure behaviour.
- Confirmed audience decision: first segment, first project types.
- Architecture decision records, at minimum: stack and languages; monorepo
  tooling; API style; data store and modelling; authentication and
  authorisation; AI provider and integration approach; deployment target.
- Security, privacy, and data-retention requirements.
- Quality bar definition: what FORGE checks in a user's project and what it
  only advises on.
- Design token decisions closing the open questions in the
  [design reference](design/brand-ui-reference.md).

### Tasks

| ID | Task |
| --- | --- |
| M1-T1 | Specify the discovery capability end to end — drafted in M1.1, pending approval |
| M1-T2 | Specify requirements capability — drafted in M1.1, pending approval |
| M1-T3 | Specify architecture capability — drafted in M1.1, pending approval |
| M1-T4 | Specify roadmap capability — drafted in M1.1, pending approval |
| M1-T5 | Specify implementation guidance — drafted in M1.1 (BUILD stage), pending approval |
| M1-T6 | Specify continuous learning and engineering review outputs — deferred; post-MVP per M1.1 recommendation |
| M1-T7 | Confirm audience and first project types — recommendation in M1.1, needs founder decision (D1) |
| M1-T8 | Decide and record the application stack — ADR-0002 proposed |
| M1-T9 | Decide and record data store, modelling, and migration approach — ADR-0004, ADR-0005, ADR-0011 proposed |
| M1-T10 | Decide and record authentication and authorisation — ADR-0009 proposed |
| M1-T11 | Decide and record AI provider strategy, model versioning, and cost controls — ADR-0006 to ADR-0008 proposed; default provider open |
| M1-T12 | Decide and record deployment target and environments — ADR-0010 proposed |
| M1-T13 | Define privacy, data retention, and secret-handling requirements — privacy and secrets specified; retention open (D8) |
| M1-T14 | Resolve design open questions (spacing scale, radii, status colour, dark mode, fonts) |

### Dependencies

- M0 complete.
- Owner availability to approve the decisions M1 produces; M1 cannot close
  with open decisions that M2 needs.

### Acceptance criteria

- Every capability has a specification reviewed and accepted by the owner.
- Every technology decision has a decision record with status Confirmed.
- The quality bar is written as checkable criteria, not adjectives.
- Design open questions are closed or explicitly deferred with consequences
  stated.

---

## M2 — Core application foundation

**Status:** Not started

### Objectives

- Stand up the workspace tooling and the two applications defined in M1.
- Deliver one thin vertical slice proving the architecture end to end,
  without AI functionality.
- Establish automated checks that every later change must pass.

### Deliverables

- Workspace tooling: package manager, build orchestration, shared lint,
  format, and test configuration in `packages/config`.
- `apps/web` shell: routing, layout, navigation rail, and design tokens from
  `packages/ui`.
- `apps/api` skeleton: health endpoint, error contract, versioning strategy,
  configuration loading, and logging.
- Shared contracts in `packages/types`.
- First vertical slice: create a project, persist it, read it back through
  the API, and render it in the web application.
- Continuous integration: install, lint, type-check, test, and build on every
  pull request.
- Local development documentation and `.env.example` files with placeholders
  only.

### Tasks

| ID | Task |
| --- | --- |
| M2-T1 | Initialise workspace tooling and shared configuration |
| M2-T2 | Implement design tokens and base components in `packages/ui` |
| M2-T3 | Implement the web application shell and navigation |
| M2-T4 | Implement the API skeleton, error contract, and configuration |
| M2-T5 | Define shared domain types in `packages/types` |
| M2-T6 | Implement the create/read project vertical slice |
| M2-T7 | Add database migrations for the slice (per M1 decision) |
| M2-T8 | Add CI pipeline with required checks |
| M2-T9 | Document local setup; add `.env.example` |
| M2-T11 | Implement repository interfaces with SQLite and PostgreSQL implementations |
| M2-T12 | Add repository contract test suite running against both dialects |
| M2-T13 | Implement the identity seam with the local installation implementation |
| M2-T14 | Implement project deletion and permanent removal behind one configurable recovery period (period pending D8a) |
| M2-T15 | Implement Markdown + JSON export and validated import |
| M2-T10 | Add tests for the slice: unit, API integration, and one UI test |

### Dependencies

- M1 decisions: stack, data store, API style, deployment environments.
- Design tokens from M1-T14.

### Acceptance criteria

- Full criteria are recorded in
  [implementation-readiness.md](architecture/implementation-readiness.md#7-m2-acceptance-criteria-proposed).
- A new contributor can clone the repository, follow the setup docs, and run
  the applications locally without undocumented steps.
- The vertical slice works end to end and is covered by tests.
- CI is required and green on the branch; a failing check blocks merging.
- No AI functionality is introduced in this milestone.
- No secrets or local environment files are committed.

---

## M3 — AI engineering engine

**Status:** Not started

### Objectives

- Implement the AI layer that supports the engineering journey, behind a
  provider abstraction chosen in M1.
- Make AI behaviour testable, observable, and cost-controlled.

### Deliverables

- Provider abstraction with at least one implementation; model and prompt
  versions recorded with every generated artefact.
- Discovery flow that turns an idea into a structured problem statement.
- Requirements generation with validation and a review step for the user.
- Architecture assistance that produces decisions with recorded trade-offs.
- Roadmap generation that decomposes work into ordered, actionable tasks.
- Evaluation harness: fixtures and scored runs for each capability.
- Cost, rate, and timeout controls; graceful degradation when the provider
  fails.
- Privacy controls: what is sent to the provider, redaction, and retention.

### Tasks

| ID | Task |
| --- | --- |
| M3-T1 | Implement the AI provider abstraction and configuration |
| M3-T2 | Implement prompt and model versioning with stored artefacts |
| M3-T3 | Implement discovery flow and structured output schema |
| M3-T4 | Implement requirements generation and validation |
| M3-T5 | Implement architecture assistance and decision capture |
| M3-T6 | Implement roadmap generation and task decomposition |
| M3-T7 | Build the evaluation harness with baseline fixtures |
| M3-T8 | Implement cost, rate, and timeout controls |
| M3-T9 | Implement redaction and privacy controls |
| M3-T10 | Document AI failure modes and user-facing behaviour |

### Dependencies

- M1-T11 (AI strategy) confirmed.
- M2 API skeleton, shared types, and CI in place.

### Acceptance criteria

- Every generated artefact records its provider, model, and prompt version.
- Each capability has an evaluation suite with a recorded baseline, and
  regressions are visible in pull requests.
- Provider failure produces a clear, recoverable user-facing state.
- No prompt, response, or key is logged in a way that exposes user data.
- Cost limits are enforced and documented.

---

## M4 — Project execution and GitHub integration

**Status:** Not started

### Objectives

- Connect FORGE projects to real repositories so a roadmap becomes tracked
  work.
- Keep integration permissions minimal and transparent.

### Deliverables

- GitHub authentication and repository linking flow.
- Roadmap-to-issue synchronisation with stable mapping.
- Pull request and branch status reflected in the FORGE project.
- Webhook processing with verification, idempotency, and retries.
- Permission model: the minimum scopes required, documented per action.
- Execution view: tasks in progress against the roadmap.

### Tasks

| ID | Task |
| --- | --- |
| M4-T1 | Implement GitHub authentication and repository linking |
| M4-T2 | Implement roadmap-to-issue synchronisation |
| M4-T3 | Implement webhook ingestion with verification and idempotency |
| M4-T4 | Surface pull request and check status in the project view |
| M4-T5 | Implement the execution view and task state tracking |
| M4-T6 | Document permission scopes and revocation behaviour |
| M4-T7 | Add integration tests against a disposable test repository |

### Dependencies

- M2 application foundation.
- M3 roadmap generation, to have tasks to synchronise.
- Confirmed decision on GitHub integration model (permissions, self-hosted
  versus hosted).

### Acceptance criteria

- A user can link a repository and see roadmap tasks created as issues.
- Webhooks are verified, idempotent, and retried on failure.
- Permissions are documented and limited to what each action needs.
- Disconnecting a repository leaves user data in a clean, stated state.

---

## M5 — Learning and engineering review

**Status:** Not started

### Objectives

- Close the loop from building to learning, the capability that makes FORGE
  a companion rather than a generator.
- Provide an engineering review of a completed project against its own
  requirements and decisions.

### Deliverables

- Per-stage learning capture linked to the decisions that produced it.
- Engineering review report: requirement coverage, architecture drift,
  open decisions, and recommended follow-ups.
- Project retrospective output.
- Knowledge base per project, searchable across stages.
- Progress insights that remain honest about what was and was not verified.

### Tasks

| ID | Task |
| --- | --- |
| M5-T1 | Implement learning capture at each stage |
| M5-T2 | Implement requirement-coverage analysis |
| M5-T3 | Implement architecture-drift detection against recorded decisions |
| M5-T4 | Implement the engineering review report |
| M5-T5 | Implement retrospective generation |
| M5-T6 | Implement per-project knowledge base and search |
| M5-T7 | Add evaluation fixtures for review quality |

### Dependencies

- M3 generated artefacts (requirements, architecture, roadmap).
- M4 execution data (what was actually built).

### Acceptance criteria

- A completed project produces a review report referencing concrete
  artefacts, not generic advice.
- Learning items link back to the decisions and requirements they came from.
- Review output is evaluated against fixtures with a recorded baseline.

---

## M6 — Testing, deployment and public release

**Status:** Not started

### Objectives

- Raise quality to a release standard and publish FORGE as an open-source
  release.
- Make operating FORGE reproducible and documented.

### Deliverables

- Complete test suites with coverage targets and a documented test strategy.
- Performance budgets and measured results.
- Security review: dependency audit, secret scanning, and threat-model
  review.
- Accessibility audit against WCAG 2.2 AA for application and marketing
  surfaces.
- Deployment pipelines and documented environments.
- Documentation site covering product, self-hosting, and contribution.
- Release process: versioning, changelog, and tagged releases.
- Finalised licence with owner-confirmed copyright line.

### Tasks

| ID | Task |
| --- | --- |
| M6-T1 | Complete test strategy and coverage targets |
| M6-T2 | Implement end-to-end test suite for critical journeys |
| M6-T3 | Define and measure performance budgets |
| M6-T4 | Run security review and dependency audit |
| M6-T5 | Run accessibility audit and fix findings |
| M6-T6 | Implement deployment pipelines and environment docs |
| M6-T7 | Publish documentation site |
| M6-T8 | Define release process, changelog, and versioning |
| M6-T9 | Confirm licence copyright line and finalise `LICENSE` |
| M6-T10 | Complete the public release checklist |

### Dependencies

- M2–M5 complete: there must be a product to release.

### Acceptance criteria

- All required checks pass on the release commit.
- Accessibility and security findings are closed or explicitly accepted
  with rationale.
- A tagged release exists with notes describing only shipped capabilities.
- Self-hosting is possible from the documentation alone.
- The licence is final and owner-approved.

---

## How work flows

Every milestone follows the same workflow, so progress does not accumulate
unreviewed work:

1. **Branch** — short-lived, named for the task (`feat/`, `fix/`, `docs/`,
   `chore/`).
2. **Change** — focused, with tests and documentation updated.
3. **Verify** — run the checks relevant to the change and state the result
   honestly.
4. **Pull request** — describe the change, the verification, and the
   milestone task it completes.
5. **Review** — acceptance criteria for the task are checked.
6. **Merge** — promptly once criteria pass and the owner authorises; delete
   the branch.

A milestone closes when every acceptance criterion above is met and reviewed,
not when its tasks are merely started.

## Related documents

- [Product vision](product/vision.md)
- [Product overview](product/product-overview.md)
- [Principles](product/principles.md)
- [Architecture overview](architecture/architecture-overview.md)
- [Brand & UI design reference](design/brand-ui-reference.md)
- [Decision records](decisions/README.md)
