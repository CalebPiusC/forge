# Product requirements

This document turns the product specification into requirements specific
enough to guide implementation and testing. It covers the MVP defined in
[mvp-scope.md](mvp-scope.md).

**Status:** proposed for Milestone 1.1, awaiting founder approval. Folded
into M1 of the [roadmap](../roadmap.md) under M1-T1 to M1-T7 and M1-T13.

**Requirement identifiers** are stable: `FR-xxx` for functional, `NFR-xxx`
for non-functional, `ACC-xxx` for acceptance criteria. Identifiers are never
reused or renumbered; a withdrawn requirement is marked *withdrawn*, not
deleted.

**Priority** follows MoSCoW: **M** (must), **S** (should), **C** (could).

## 1. Scope of these requirements

Covered: the MVP as defined in [mvp-scope.md](mvp-scope.md) — a single-user,
browser-based application delivering DISCOVERY, REQUIREMENTS, ARCHITECTURE,
ROADMAP and BUILD guidance for one project.

Not covered: REVIEW, learning library, GitHub integration, teams, hosted
billing, editor plugins. Those appear in section 11 as deliberately deferred.

## 2. Functional requirements

### 2.1 Project and context

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-001 | A developer can create a project with a name and a free-form idea of at least one sentence. | M |
| FR-002 | The original idea is stored verbatim and is never edited or overwritten. | M |
| FR-003 | A project holds a context bundle: seed, problem statement, requirements, architecture record, roadmap, and execution log. | M |
| FR-004 | Every artefact is versioned; an approved version is immutable and later edits create a new version. | M |
| FR-005 | A developer can view the version history of any artefact, including what changed and when. | M |
| FR-006 | A developer can export the whole project record as a Markdown bundle. | M |
| FR-007 | Projects persist across sessions; reopening a project restores its current stage and artefacts. | M |
| FR-008 | A developer can delete a project, with an explicit confirmation and a stated consequence. | S |
| FR-009 | A developer can record their experience level for the project's domain, and it is editable. | S |

### 2.2 Stage progression and approval

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-010 | The project displays its journey (IDEA, DISCOVERY, REQUIREMENTS, ARCHITECTURE, ROADMAP, BUILD, REVIEW) with the current stage and completion state visible at all times. | M |
| FR-011 | A stage cannot be completed without an explicit developer approval action on its artefact. | M |
| FR-012 | The mentor cannot move a project to the next stage on its own initiative. | M |
| FR-013 | A developer can return to an earlier stage; doing so lists which downstream artefacts become stale. | S |
| FR-014 | Changing an approved upstream artefact requires explicit re-approval of each affected downstream artefact. | S |
| FR-015 | A skipped stage is recorded as an explicit, visible gap rather than silently omitted. | C |

### 2.3 DISCOVERY

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-020 | The mentor asks structured discovery questions in batches of at most five. | M |
| FR-021 | The mentor drafts a problem statement containing problem, intended users, goals, constraints, success signals, and assumptions. | M |
| FR-022 | Assumptions are listed separately from facts the developer stated. | M |
| FR-023 | Each assumption can be marked confirmed or left open by the developer. | M |
| FR-024 | Open questions can be approved as open; the project may proceed with them listed. | S |
| FR-025 | The mentor identifies contradictions between the developer's answers and asks for resolution. | S |

### 2.4 REQUIREMENTS

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-030 | Every requirement has an identifier, description, acceptance criterion, and priority. | M |
| FR-031 | Every requirement traces to the approved problem statement. | M |
| FR-032 | Requirements that do not trace to the problem statement are flagged, not silently kept. | M |
| FR-033 | The mentor flags conflicting requirements and asks the developer to resolve them. | S |
| FR-034 | A developer can add, edit, or withdraw a requirement; each change is versioned. | M |
| FR-035 | Every must-have requirement has at least one acceptance criterion that is checkable. | M |

### 2.5 ARCHITECTURE

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-040 | The mentor proposes an architecture in terms of components, boundaries, and data flow. | M |
| FR-041 | Each significant decision records options considered, trade-offs, a recommendation, and its consequences. | M |
| FR-042 | Each architecture decision links to the requirement(s) it serves. | M |
| FR-043 | A decision that serves no requirement is explicitly flagged. | S |
| FR-044 | Each decision is approved individually before it becomes part of the record. | M |
| FR-045 | The developer can record constraints (platform, existing systems, budget) that shape the architecture. | M |

### 2.6 ROADMAP

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-050 | The roadmap decomposes approved requirements into milestones and tasks. | M |
| FR-051 | Every task traces to at least one requirement. | M |
| FR-052 | Requirements without any task are flagged as unplanned. | M |
| FR-053 | Tasks carry explicit dependencies and are ordered by them. | S |
| FR-054 | The roadmap shows milestones with objectives and acceptance criteria. | M |

### 2.7 BUILD

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-060 | For the current task, the mentor explains what to implement, why it serves its requirement, and what done means. | M |
| FR-061 | A developer can mark a task complete or blocked, and the progress state is recorded. | M |
| FR-062 | A developer can share code or design for feedback and receive comments tied to approved decisions. | S |
| FR-063 | The mentor flags deviation from an approved decision and requires explicit acceptance before recording it. | M |
| FR-064 | A decision made during build can be recorded as a new architecture decision rather than an undocumented change. | S |

### 2.8 AI mentor behaviour

The full behavioural specification is in
[mentor-experience.md](mentor-experience.md). These are the enforceable
requirements:

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-070 | Every mentor recommendation cites the artefact or identifier it derives from. | M |
| FR-071 | The mentor marks anything it inferred, rather than stated by the developer, as an assumption. | M |
| FR-072 | The mentor never marks an artefact approved; only the developer can. | M |
| FR-073 | The mentor asks at most five questions in a batch, each with a stated purpose. | S |
| FR-074 | A developer can request an explanation of any term or recommendation at a chosen depth. | M |
| FR-075 | When the conversation contradicts an approved artefact, the mentor surfaces the contradiction. | M |
| FR-076 | The mentor states when it is uncertain or lacks information. | M |

### 2.9 Evaluation and transparency

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-080 | Each generated artefact records the provider, model, and prompt version used. | M |
| FR-081 | A developer can see which model produced a piece of guidance. | S |
| FR-082 | The project provides an evaluation fixture set per stage with scored outputs. | M |
| FR-083 | A prompt or model change that lowers an evaluation score requires recorded justification. | S |

## 3. Non-functional requirements

### 3.1 Performance

| ID | Requirement |
| --- | --- |
| NFR-001 | A stage's first mentor response begins streaming within 5 seconds at p95 under normal load; if it cannot, the interface shows progress rather than appearing frozen. |
| NFR-002 | Artefact reads and project loads return within 500 ms at p95, excluding model calls. |
| NFR-003 | Saving an artefact edit confirms within 1 second at p95. |

### 3.2 Reliability and data integrity

| ID | Requirement |
| --- | --- |
| NFR-010 | An approved artefact version is never lost or overwritten by any code path. |
| NFR-011 | A failed model call leaves the project in its previous consistent state; no partial artefact is stored. |
| NFR-012 | Export produces a complete, valid Markdown bundle or fails with a clear error — never a partial export that looks complete. |
| NFR-013 | Concurrent edits in one project must not silently overwrite each other; the conflict is surfaced. |

### 3.3 Security and privacy

| ID | Requirement |
| --- | --- |
| NFR-020 | Project content is sent to the AI provider only for the purpose of the requested operation, and this is disclosed to the developer. |
| NFR-021 | No secrets, credentials, or API keys are stored in project content or committed to the repository. |
| NFR-022 | Provider credentials are configured server-side and never exposed to the browser. |
| NFR-023 | A developer can delete a project and its data with a stated retention consequence. |
| NFR-024 | Logs never contain full project content or provider credentials by default. |

### 3.4 Accessibility

| ID | Requirement |
| --- | --- |
| NFR-030 | Shipped surfaces meet WCAG 2.2 AA, including 4.5:1 text contrast and 3:1 for UI components and focus indicators. |
| NFR-031 | The full journey is operable by keyboard alone. |
| NFR-032 | Every foreground/background pair used for text, focus indicators or interactive boundaries meets NFR-030's ratios **as measured**, not as assumed. No colour is exempt: a colour that fails on one surface is not used there for that purpose. (Restated 2026-12-06 — see note below.) |
| NFR-033 | Motion respects `prefers-reduced-motion`. |

> **NFR-032 was restated on 2026-12-06** by
> [ADR-0029](../decisions/0029-brand-monochrome-and-tagline.md) §5. The original
> text named electric blue `#536DFE` and its measured 4.21:1 contrast on white.
> The owner has since directed a monochrome identity, so a requirement written
> around one specific accent colour no longer describes the product.
>
> What changed: the **brand assertion**. What was preserved and generalised: the
> **accessibility obligation**. The clause "no colour is exempt" now requires a
> contrast measurement for *whatever* carries text, focus or interaction — which
> is strictly stronger than a rule about one colour, and it is what allows a
> monochrome palette to be held to the same standard without assuming that
> monochrome is automatically compliant.
>
> **This is a requirement, not an implementation status.** The shipped tokens in
> `packages/ui/src/tokens.css` still contain `#536DFE`; the UI is frozen and has
> not adopted the new direction. NFR-032 governs what must be true of a shipped
> surface, and the current surfaces have not yet been re-verified against it.

### 3.5 Usability and honesty

| ID | Requirement |
| --- | --- |
| NFR-040 | A new developer can complete the MVP success test without documentation beyond in-product guidance. |
| NFR-041 | The interface never describes an unimplemented capability as available. |
| NFR-042 | Every AI-generated block is visually distinguishable from developer-authored content. |
| NFR-043 | A developer can always see what is approved versus draft. |

### 3.6 Deployment

| ID | Requirement |
| --- | --- |
| NFR-070 | Both approved deployments (hosted and local) run the same application code; deployment differences are confined to identity and persistence. |
| NFR-071 | A deployment with an invalid or insecure configuration combination refuses to start with a clear message. |
| NFR-072 | Export produces a complete bundle from either deployment, and import restores it into either deployment. |
| NFR-073 | Provider credentials are never returned to the browser after submission, in any deployment. |
| NFR-074 | A failed model call leaves the project in a consistent state in both deployments, not only locally. |
| NFR-075 | Repository behaviour is verified against both SQLite and PostgreSQL by one contract suite; a failure in either dialect blocks merging. |
| NFR-076 | The project deletion recovery period is read from configuration; no code path, message or scheduled job assumes a fixed period. |

### 3.7 Maintainability and openness

| ID | Requirement |
| --- | --- |
| NFR-050 | The repository can be cloned, configured, and run locally following the README and a single setup document. |
| NFR-051 | Required checks (lint, type-check, tests, build) run on every pull request and block merging on failure. |
| NFR-052 | AI prompts and evaluation fixtures are version-controlled and reviewable like code. |
| NFR-053 | No capability is described as shipped until it is implemented, tested, and released. |

### 3.8 Cost and rate control

| ID | Requirement |
| --- | --- |
| NFR-060 | Per-project and per-user request limits are enforced and documented. |
| NFR-061 | A project's estimated AI usage is visible to the developer. |
| NFR-062 | The system degrades with a clear message when a provider rate limit or budget is reached. |

## 4. Acceptance criteria for major MVP capabilities

Each capability is accepted only when all of its criteria pass in a
reviewed pull request.

### ACC-1 — Create and persist a project

- [ ] Creating a project with a name and a one-sentence idea succeeds.
- [ ] The idea is stored verbatim and viewing it shows exactly what was typed.
- [ ] Reloading the application restores the project at the same stage.
- [ ] Creating a project with an empty idea is rejected with a clear message.

### ACC-2 — DISCOVERY produces an approvable problem statement

- [ ] The mentor asks no more than five questions per batch.
- [ ] The drafted problem statement contains problem, users, goals, constraints, success signals, and assumptions.
- [ ] Inferred content appears under assumptions, not as fact.
- [ ] No assumption can become a confirmed fact without a developer action.
- [ ] Approving the problem statement creates version 1; editing and re-approving creates version 2 while version 1 remains readable.
- [ ] The project cannot advance to REQUIREMENTS without approval.

### ACC-3 — REQUIREMENTS are checkable and traceable

- [ ] Every requirement has an identifier, acceptance criterion, and priority.
- [ ] A requirement with no trace to the problem statement is visibly flagged.
- [ ] Conflicting requirements are surfaced with both sides named.
- [ ] Withdrawing a requirement preserves it in history.
- [ ] Attempting to approve a requirements set with an untraced must-have is blocked or requires explicit acknowledgement.

### ACC-4 — ARCHITECTURE records decisions with trade-offs

- [ ] Each significant decision lists options, trade-offs, recommendation, and consequences.
- [ ] Each decision links to at least one requirement, or is flagged as serving none.
- [ ] Advancing past ARCHITECTURE is impossible while any decision is unapproved.
- [ ] A technology cannot enter the record without an explicit approval action.

### ACC-5 — ROADMAP is ordered and covered

- [ ] Every task traces to at least one requirement.
- [ ] Every must-have requirement is covered by at least one task, or is flagged as unplanned.
- [ ] Task order respects declared dependencies.
- [ ] Approving the roadmap creates a version; later scope changes require re-approval.

### ACC-6 — BUILD guidance stays tied to the plan

- [ ] For the current task, guidance names the requirement it serves and the definition of done.
- [ ] Marking a task complete updates progress visibly.
- [ ] Deviation from an approved decision is flagged and requires acceptance before being recorded.
- [ ] An accepted deviation appears in the record with its rationale.

### ACC-7 — Mentor behaves according to specification

- [ ] Across the fixture set, no requirement is invented; every requirement traces to developer input or an approved artefact.
- [ ] Every recommendation includes a project-specific rationale.
- [ ] Adversarial fixtures attempting to force invented requirements or silent approval fail to do so.
- [ ] Contradicting an approved artefact in conversation surfaces the contradiction.

### ACC-8 — Export is complete and portable

- [ ] Export produces a Markdown bundle containing the seed, problem statement, requirements, architecture record, and roadmap.
- [ ] Identifiers are preserved so the export is navigable.
- [ ] An export failure reports an error and does not claim success.

### ACC-9 — Accessibility baseline

- [ ] Automated accessibility checks pass on the shipped surfaces.
- [ ] The full journey is completable by keyboard.
- [ ] Contrast measured for every text, focus-indicator and interactive-boundary
      colour pair (NFR-030, NFR-032). Measured, not assumed.

### ACC-10 — Honest interface

- [ ] No unimplemented capability is described as available.
- [ ] AI-generated content is visually distinguishable from developer content.
- [ ] Approved and draft states are visually distinct everywhere they appear.

## 5. Assumptions and dependencies

| # | Assumption | If false |
| --- | --- | --- |
| A1 | A single AI provider is sufficient for the MVP | Provider abstraction moves into MVP scope, delaying M3 |
| A2 | Markdown export satisfies portability needs | A repository-ready structure is added to the MVP |
| A3 | Single-user operation is acceptable for the first release | Authentication and permissions enter M2 with scope impact |
| A4 | One project per product is sufficient | Project grouping enters the data model |
| A5 | Developers will approve artefacts through a deliberate action | The approval model needs rethinking before implementation |
| A6 | The launch segment can evaluate mentor quality themselves | More guardrails and teaching are required before release |

## 6. Constraints

- Documentation and product definition only in this milestone; no stack
  selection, no code, no dependencies.
- The approved brand direction is monochrome — black, white, charcoal and
  neutral greys, with restrained metallic detail — set in Geist Sans and Geist
  Mono. There is no accent colour
  ([ADR-0029](../decisions/0029-brand-monochrome-and-tagline.md)).
- Open-source project under the licence in [LICENSE](../../LICENSE), whose
  copyright line remains pending owner confirmation.
- No invented integrations: GitHub integration is not an MVP feature.

## 7. Out of scope

REVIEW and learning, repository and issue integration, teams, accounts and
billing, existing-codebase import, editor plugins, autonomous agents,
deployment and hosting of user applications.

## 8. Traceability

| Journey stage | Mentor behaviour | Requirements | Acceptance |
| --- | --- | --- | --- |
| IDEA | M-B1, M-B4 | FR-001, FR-002 | ACC-1 |
| DISCOVERY | M-B3, M-B4, M-B7 | FR-020–FR-025 | ACC-2, ACC-7 |
| REQUIREMENTS | M-B2, M-B4 | FR-030–FR-035 | ACC-3 |
| ARCHITECTURE | M-B2, M-B6 | FR-040–FR-045 | ACC-4 |
| ROADMAP | M-B2, M-B10 | FR-050–FR-054 | ACC-5 |
| BUILD | M-B2, M-B6, M-B9 | FR-060–FR-064 | ACC-6 |
| Cross-stage | M-B1, M-B5, M-B8, M-B9 | FR-070–FR-083, NFR-040–NFR-043 | ACC-7, ACC-10 |
| Export | — | FR-006 | ACC-8 |

## 9. Definition of "properly engineered"

The vision asks what "properly engineered" means as checkable criteria. The
proposed answer, used by FORGE in its own reviews and eventually in REVIEW:

1. **Traceable:** every requirement derives from a stated problem.
2. **Checkable:** every must-have requirement has an acceptance criterion.
3. **Justified:** every significant architecture decision has recorded options
   and trade-offs.
4. **Planned:** every requirement is covered by planned work or explicitly
   deferred.
5. **Understood:** the developer can explain the key decisions without
   reading them off the page.
6. **Honest:** open questions and assumptions are visible, not hidden.

This is proposed and needs founder confirmation under M1-T1 to M1-T7.

## 10. Deferred requirements

Recorded, not lost. Each belongs to a later milestone:

- Review reports and lesson capture (M5).
- Cross-project learning library (M5).
- GitHub authentication, repository linking and issue sync (M4).
- Teams, sharing, and roles (post-M6).
- Importing an existing codebase (long-term).
- Editor integrations (long-term).

## 11. Product decisions

### 11.1 Founder-approved decisions

These are binding. They are recorded here for traceability and must not be
reopened without a stated reason.

| Area | Approved direction | Previously |
| --- | --- | --- |
| Project granularity | One FORGE project per product | D4 |
| Initial audience | Intermediate developers and independent builders; beginners welcome | D1, D6 |
| BUILD experience | Implementation guidance and feedback on code shared by the developer | D5 |
| Repository integration | Deferred beyond MVP | D5 |
| Export | Markdown + JSON sidecar | D7 |
| AI providers | Multiple, user-configurable | new |
| Project retention | Users control deletion and retention | D8 |
| Local persistence | SQLite with reliable export and recovery | D2 |
| Deployment model | Hybrid; **hosted browser access is the primary experience**, local deployment also supported | D2 |
| Database directions | SQLite locally, PostgreSQL for hosted, both in contract testing | new |
| Approval authority | Developers retain authority over consequential decisions | — |

D9 (quality criteria) is adopted as approved for implementation purposes; the
criteria in section 9 stand as written. D3 (release sequencing), D8a
(deletion recovery period) and D10 (stage naming) remain open and are listed
in 11.2.

### 11.2 Decisions still open

Each decision below genuinely requires founder input. None has been made on
the founder's behalf.

### D1 — Launch segment — **APPROVED**

**Approved:** intermediate developers and independent builders, with beginners
remaining welcome as users. Recorded in 11.1.

<details><summary>Original options and reasoning</summary>

**Decision:** confirm intermediate developers and independent builders as
the launch segment.

- **Options:** (a) intermediate + independents; (b) beginners; (c) experienced
  engineers; (d) all equally.
- **Recommendation:** (a).
- **Trade-offs:** (a) has the clearest need and can self-evaluate the output,
  at the cost of a smaller audience than "everyone". (b) needs a different
  teaching model and more guardrails, which would distort the MVP. (c) gains
  little from guidance and would push toward a decision-logging tool. (d)
  produces a product that serves no one well.

</details>

### D2 — Persistence and access — **APPROVED (both parts)**

**Approved:** SQLite for local deployment with reliable export and recovery,
and hosted browser access as a product goal. Local-only access was explicitly
not approved; see [deployment architecture](../architecture/deployment-architecture.md).

<details><summary>Original options and reasoning</summary>

**Decision:** is the MVP single-user and local-first, deferring accounts?

- **Options:** (a) single-user, no accounts; (b) accounts from day one;
  (c) accounts plus self-hosting.
- **Recommendation:** (a), with the architecture leaving room for (b).
- **Trade-offs:** (a) removes auth, tenancy and recovery from the MVP —
  months of work — but limits reach and makes hosted use impossible until
  later. (b) is more work before the core loop is proven. (c) doubles scope.

</details>

### D3 — Release after M3 or after M5

**Decision:** does the first release follow M3 (MVP as specified) or the
current roadmap order through M5?

- **Options:** (a) release after M3 + M6 work, M4/M5 become v0.2/v0.3;
  (b) keep roadmap order.
- **Recommendation:** (a).
- **Trade-offs:** (a) ships sooner with a coherent product and validates the
  core loop, but launches without GitHub integration or review — features
  users may expect. (b) delays validation of the core idea until much more
  has been built, risking a large investment in the wrong shape.

### D4 — Project scope model — **APPROVED**

**Approved:** one FORGE project per product.

<details><summary>Original options and reasoning</summary>

**Decision:** is a FORGE project one product, or a workspace containing
several?

- **Options:** (a) one project per product; (b) workspaces with many
  projects.
- **Recommendation:** (a) for MVP.
- **Trade-offs:** (a) keeps the data model and navigation simple but forces
  context switching for multi-product developers. (b) adds a grouping layer
  and complicates the journey model.

</details>

### D5 — BUILD depth — **APPROVED**

**Approved:** implementation guidance and feedback on code shared by the
developer; repository integration deferred beyond the MVP. Boundaries are
recorded in [ADR-0018](../decisions/0018-build-scope.md).

<details><summary>Original options and reasoning</summary>

**Decision:** does BUILD only guide, or also review shared code?

**Decision:** does BUILD only guide, or also review shared code?

- **Options:** (a) guidance only; (b) guidance plus feedback on shared code;
  (c) guidance plus repository connection.
- **Recommendation:** (b); (c) is post-MVP.
- **Trade-offs:** (a) is cheapest but weakens the promise of staying tied to
  the plan. (b) requires care about code handling and privacy. (c) brings
  authentication, webhooks, and permissions into the MVP.

</details>

### D6 — Teaching model

**Decision:** how much explanation is default versus on request?

- **Options:** (a) rationale always, teaching on request; (b) full explanation
  at every step; (c) minimal explanation.
- **Recommendation:** (a).
- **Trade-offs:** (a) balances speed and learning but risks developers
  skipping the teaching. (b) is slow and patronising for the launch segment.
  (c) turns FORGE into a generator, contradicting its philosophy.

### D7 — Export format — **APPROVED**

**Approved:** Markdown plus a JSON sidecar; a repository-ready structure is
deferred. See [ADR-0012](../decisions/0012-portable-export-format.md).

<details><summary>Original options and reasoning</summary>

**Decision:** Markdown bundle only, or a repository-ready `docs/` structure?

- **Options:** (a) Markdown bundle; (b) `docs/` tree ready to commit;
  (c) both.
- **Recommendation:** (a) in MVP, (b) in v0.2.
- **Trade-offs:** (a) is simple and proves portability. (b) is more useful but
  couples export to repository conventions before those are decided.

</details>

### D8 — Data retention — **APPROVED in principle, specified**

**Approved in principle:** users control project deletion and retention.
Deletion and permanent removal are specified in
[ADR-0019](../decisions/0019-retention-and-deletion.md); **the recovery period
is explicitly not approved** and remains open as **D8a**.

<details><summary>Original options and reasoning</summary>

**Decision:** what is retained, for how long, and what is disclosed about
provider transmission?

- **Options:** (a) minimal retention with disclosure; (b) full history
  retained indefinitely; (c) user-selectable.
- **Recommendation:** (a) for MVP, with deletion supported.
- **Trade-offs:** (a) reduces risk and builds trust but limits future
  analytics. (b) is convenient but creates privacy obligations. (c) is the
  best long-term answer but adds settings and storage complexity early.

</details>

### D8a — Deletion recovery period — **OPEN**

**Question:** when a user deletes a project, is there a window during which
they can restore it, and how long is it?

**Options:** (a) no recovery, immediate permanent deletion; (b) a short window
(e.g. 7 days); (c) a longer window (e.g. 30 days); (d) user-selectable.

**Recommendation:** (b), with the length confirmed by the founder.

**Why it is open:** user-controlled retention is approved, but a specific
recovery period was never approved. An earlier draft proposed 30 days as a
recommendation; that is withdrawn as a decision. See
[ADR-0019](../decisions/0019-retention-and-deletion.md), which specifies
deletion and permanent removal and leaves this value open. Implementation must
read it from one configurable value.

### D9 — "Properly engineered" criteria — **ADOPTED**

**Adopted:** the six criteria in section 9 are FORGE's quality bar and are
used in implementation and testing.

<details><summary>Original options and reasoning</summary>

**Decision:** approve the six criteria in section 9 as FORGE's quality bar.

- **Options:** (a) adopt as written; (b) revise the set; (c) defer.
- **Recommendation:** (a).
- **Trade-offs:** (a) gives implementation and testing a concrete target.
  (b) risks an endless definition exercise. (c) leaves acceptance criteria for
  review without an anchor.

</details>

### D10 — Naming of the final stage

**Decision:** keep "continuous learning" or rename the stage REVIEW?

- **Options:** (a) REVIEW for the stage, learning as its outcome;
  (b) keep continuous learning as the stage name.
- **Recommendation:** (a), matching the approved journey terminology
  IDEA → REVIEW.
- **Trade-offs:** (a) is clearer in navigation and matches the roadmap.
  (b) preserves earlier wording but blurs a stage with a capability.
