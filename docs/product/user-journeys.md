# User journeys

This document defines who FORGE serves, the complete lifecycle a project
travels through FORGE, and how project context is preserved across that
lifecycle. It is the behavioural specification that
[requirements.md](requirements.md) turns into checkable requirements.

**Status:** proposed product specification for Milestone 1.1, awaiting
founder review. The launch segment in section 2 and the stage model in
sections 3–5 are recommendations, not confirmed decisions.

- [1. How to read this document](#1-how-to-read-this-document)
- [2. Who FORGE serves](#2-who-forge-serves)
- [3. The core journey](#3-the-core-journey)
- [4. Stage specifications](#4-stage-specifications)
- [5. How project context is preserved](#5-how-project-context-is-preserved)
- [6. Journey-level failure and recovery](#6-journey-level-failure-and-recovery)
- [7. Open journey questions](#7-open-journey-questions)

## 1. How to read this document

| Marker | Meaning |
| --- | --- |
| **Confirmed** | Already agreed elsewhere in the repository |
| **Proposed** | A product decision recommended in this specification, awaiting founder approval |
| **Open** | Not decided; must not be implemented as if settled |

Stage terminology follows the roadmap: IDEA → DISCOVERY → REQUIREMENTS →
ARCHITECTURE → ROADMAP → BUILD → REVIEW. The existing product documents call
the final stage "continuous learning"; REVIEW is the same stage renamed for
the journey model, and the rename is proposed below.

## 2. Who FORGE serves

**Confirmed:** software developers. Everything more specific is proposed.

### 2.1 Groups considered

| Group | What they need | What they fear | What FORGE must not do for them |
| --- | --- | --- | --- |
| **Beginners and learners** | Structure that substitutes for experience; explanations in plain language; visible progress | Building the wrong thing; not understanding their own codebase | Overwhelm with enterprise ceremony; auto-answer questions in a way that prevents learning |
| **Intermediate developers** | Confidence that their process is sound; a way to avoid design and scope mistakes; help seeing trade-offs they would miss | Discovering architecture problems late; scope creep; "I don't know what I don't know" | Talk down to them; impose a single methodology |
| **Experienced engineers** | Fast, rigorous capture of decisions; less ceremony than doing it manually; a second opinion that questions assumptions | Slower throughput; a tool that adds bureaucracy | Force teaching moments; block speed with approvals that have no value |
| **Independent developers and solo builders** | One accountable process; no team to review designs; continuity across sessions and projects | Losing context; drifting through a long build; shipping something unmaintainable | Require collaboration features they do not have a team for |

### 2.2 Recommended launch segment

**Proposed:** launch FORGE for **intermediate developers and independent
builders working on new projects they intend to maintain**.

Why this segment:

- They feel the problem most acutely. Beginners do not yet know the cost of
  skipping discovery; experienced engineers already have process habits.
  Intermediate developers and solo builders routinely attempt work that
  deserves structure and have neither a mentor nor a team to supply it.
- They can evaluate the output. They can judge whether a requirement or an
  architecture recommendation is reasonable, which makes the approval-based
  model safe. Beginners need more protection from a persuasive but wrong
  suggestion.
- They benefit from the breadth of the journey. A beginner may only need
  discovery and a plan; an intermediate developer or builder needs all seven
  stages to reach a maintainable product.
- They are reachable. They are already using AI assistants and open-source
  tooling, and are motivated enough to try a structured alternative.
- Launching here avoids two traps at once: building a teaching product for
  beginners, or a heavyweight decision-logging tool for teams.

Explicitly **deferred**, not excluded:

- **Beginners as a launch cohort.** The beginner journey needs a different
  teaching model, more guardrails, and far more explanation. Keep the product
  understandable to them, but do not size the MVP for their support costs.
- **Teams.** Collaboration, roles, shared workspaces, and review of each
  other's decisions are out of MVP scope. A solo developer's project can be
  shared later.
- **Existing codebases.** FORGE starts from an idea. Importing and auditing
  a large existing system is a different product surface; it is long-term
  vision, not MVP.

## 3. The core journey

```text
  IDEA
    │  capture the problem, the audience, and the constraints
    ▼
DISCOVERY ──────────── problem statement ────────────┐
    │  is this worth building, and what would success mean?
    ▼                                                  │
REQUIREMENTS ─────────── requirements ─────────────────┤
    │  what must be true for this to be done?          │
    ▼                                                  │  project
ARCHITECTURE ─────────── decisions ────────────────────┤  context
    │  how will it be built, and what are the trade-offs? │  carried
    ▼                                                  │  forward
ROADMAP ─────────── milestones and tasks ──────────────┤
    │  in what order, with what dependencies?          │
    ▼                                                  │
BUILD ─────────── implementation guidance ─────────────┤
    │  what do I do next, and why this way?            │
    ▼                                                  │
REVIEW ─────────── findings and lessons ───────────────┘
       did we build the right thing, and what did we learn?
```

Every stage:

- **reads** the accumulated context of all previous stages;
- **writes** one durable artefact that later stages can cite;
- **ends with a developer approval** before the project advances.

## 4. Stage specifications

Each stage below specifies what the developer provides, what FORGE does, what
the developer receives, which decisions require approval, and what must carry
forward. Error-free behaviour is assumed unless a failure mode is stated;
journey-level failures are in [section 6](#6-journey-level-failure-and-recovery).

### 4.1 IDEA

The entry point. Not a stage with its own artefact so much as the raw input
that opens DISCOVERY.

- **Developer provides:** a free-form description of what they want to build,
  in whatever level of detail they have. Optionally: who it is for, problems
  they have noticed, constraints such as time, budget, or platform.
- **FORGE does:** creates a project, stores the idea verbatim as the seed
  input, and opens DISCOVERY. If the input is too thin to work with, FORGE
  asks a small number of opening questions rather than guessing.
- **Developer receives:** a project with its idea recorded, and the first
  discovery questions.
- **Approval required:** none. The idea is the developer's own input.
- **Carries forward:** the verbatim idea; any stated constraints; the
  developer's stated experience level with the domain (asked, not inferred).

### 4.2 DISCOVERY

Turn an idea into an agreed problem definition.

- **Developer provides:** answers to structured questions about who has the
  problem, what they do today instead, why the developer cares, what success
  would look like, and what is out of scope. They may say "I don't know" —
  FORGE treats that as an open item, not a prompt to invent an answer.
- **FORGE does:** asks questions in small batches, challenges unsupported
  claims ("you said everyone needs this — who specifically?"), identifies
  contradictions between answers, and drafts a problem statement with
  explicit assumptions listed separately from facts stated by the developer.
- **Developer receives:** a **problem statement** containing the problem, the
  intended user, goals, constraints, success signals, stated assumptions, and
  open questions. Editable, and versioned on each approval.
- **Approval required:** the problem statement must be explicitly approved
  before REQUIREMENTS opens. Each assumption must be marked as confirmed or
  still an assumption.
- **Carries forward:** the approved problem statement and assumption list.
  Every later stage may cite it; none may silently contradict it.

### 4.3 REQUIREMENTS

Turn the agreed problem into checkable requirements.

- **Developer provides:** confirmation or correction of drafted requirements,
  priorities, and any constraints discovered since discovery.
- **FORGE does:** derives functional and non-functional requirements from the
  problem statement, writes each with a checkable acceptance criterion,
  flags requirements that do not trace to the problem statement, flags
  conflicting requirements, and proposes a priority (must / should / could)
  for the developer to confirm.
- **Developer receives:** a **requirements set** — each requirement with an
  identifier, description, acceptance criterion, priority, and traceability
  to the problem statement.
- **Approval required:** the requirements set as a whole; the priority of
  each must requirement; any requirement the developer adds manually.
- **Carries forward:** the approved requirements with stable identifiers.
  These identifiers are the reference vocabulary for architecture, roadmap,
  build guidance, and review.

### 4.4 ARCHITECTURE

Choose a structure that can carry the requirements, and record why.

- **Developer provides:** constraints FORGE cannot infer — preferred
  languages or platforms, existing systems to integrate with, team skills,
  budget or hosting reality, and any technology mandates.
- **FORGE does:** proposes an architecture in terms of components,
  boundaries, data flow, and the decisions that shape them. For each
  significant decision it states the options considered, the trade-offs, and
  a recommendation. It links every decision to the requirements it serves and
  explicitly flags decisions that serve no requirement.
- **Developer receives:** an **architecture record** — the chosen structure
  plus a set of architecture decision records, each with context, options,
  recommendation, and consequences.
- **Approval required:** every architecture decision individually. FORGE may
  recommend but must not adopt a technology or structure without explicit
  approval.
- **Carries forward:** the approved architecture record and its decisions.
  BUILD guidance must be consistent with them; REVIEW checks against them.

### 4.5 ROADMAP

Order the work by dependency and risk.

- **Developer provides:** any delivery constraints (time available, ordering
  requirements, external deadlines) and a correction of priorities.
- **FORGE does:** decomposes the approved requirements into milestones and
  actionable tasks, orders them by dependency, sequences risk early, and
  estimates relative size. Every task traces to at least one requirement; any
  requirement without a task is flagged as unplanned.
- **Developer receives:** a **roadmap** — milestones with objectives and
  acceptance criteria, and tasks with dependencies and requirement links.
- **Approval required:** the roadmap as a whole; changes that add or drop
  scoped requirements.
- **Carries forward:** the approved roadmap with task identifiers. BUILD
  works through it; REVIEW measures against it.

### 4.6 BUILD

Support implementation without taking it over.

- **Developer provides:** the work they have done, questions about the next
  step, and any deviations from the plan.
- **FORGE does:** for the current roadmap task, explains what to implement,
  why it serves the linked requirement, and what "done" means. It reviews
  code or design the developer shares, flags deviation from approved
  decisions, and records deviations the developer accepts. It does not
  silently change the plan.
- **Developer receives:** task-level implementation guidance, feedback on
  submitted work, and a running record of progress against the roadmap.
- **Approval required:** accepting a deviation from an approved decision;
  marking a task complete; changing scope.
- **Carries forward:** progress state per task, accepted deviations, and any
  decisions made during implementation (which become new architecture
  records rather than undocumented changes).

### 4.7 REVIEW

Establish what was built against what was promised, and what to learn.

- **Developer provides:** the completed work or its description, and answers
  about what was harder or easier than expected.
- **FORGE does:** compares delivered work to the approved requirements and
  roadmap, reports coverage and gaps, identifies drift from the architecture
  record, and produces findings and lessons linked back to the stages that
  caused them.
- **Developer receives:** a **review report** — requirement coverage, unmet
  or changed requirements, architecture drift, and lessons grouped by stage.
  The lessons are the basis of the next project's discovery.
- **Approval required:** accepting findings; deciding which lessons carry
  forward as reusable practice.
- **Carries forward:** the final state of the project, and a reusable lessons
  set that can inform future projects.

## 5. How project context is preserved

Context is the product. A project is not a conversation; it is a record.

**Proposed model — the project context bundle.** Each project holds:

| Element | Contents | Created at | Mutability |
| --- | --- | --- | --- |
| **Seed** | The verbatim original idea and initial constraints | IDEA | Immutable |
| **Problem statement** | Problem, users, goals, constraints, success signals, assumptions | DISCOVERY | Versioned; approval creates a new version |
| **Requirements** | Identified requirements with acceptance criteria and priorities | REQUIREMENTS | Versioned; changes require approval |
| **Architecture record** | Chosen structure plus decision records | ARCHITECTURE | Append-only; decisions are superseded, never deleted |
| **Roadmap** | Milestones and tasks with dependencies and requirement links | ROADMAP | Versioned; scope changes require approval |
| **Execution log** | Task progress, deviations, and decisions made during build | BUILD | Append-only |
| **Review report** | Findings, coverage, and lessons | REVIEW | Append-only |

Rules that make the context trustworthy:

1. **Everything is citation-based.** Any generated guidance or recommendation
   must reference the artefact and identifier it derives from (for example a
   requirement ID, a decision ID, a task ID). Uncited claims are labelled as
   suggestions.
2. **Approved artefacts are immutable.** A change creates a new version and
   preserves the old one, so the project's history explains why it looks the
   way it does today.
3. **The AI reads the bundle, not the chat history.** Each stage begins by
   loading the approved artefacts. Conversation is a working surface, not the
   source of truth. If a conversation contradicts the bundle, the bundle wins
   and the contradiction is surfaced.
4. **Assumptions are first-class.** Anything not confirmed by the developer
   is stored as an assumption with an owner-given answer required before it
   can influence implementation.
5. **Cross-project memory is opt-in.** Reusable lessons can inform future
   projects only when the developer promotes them; projects do not leak into
   each other silently.

## 6. Journey-level failure and recovery

| Failure | Expected behaviour |
| --- | --- |
| Developer abandons the project mid-stage | Progress is persisted per stage; resuming reopens the stage at its last approved artefact. |
| Developer contradicts an approved artefact | FORGE surfaces the contradiction and asks whether to revise the artefact (new version) or adjust the new input. |
| Developer cannot answer a discovery question | Record it as an open question; do not fabricate an answer. The problem statement can be approved with explicit open items. |
| AI output is wrong or low quality | The developer rejects the draft; nothing is recorded as approved. Rejection reasons are kept to improve the next attempt within the project. |
| Requirements change after architecture is approved | Changing requirements triggers a re-check listing affected architecture decisions and roadmap tasks, rather than silently diverging. |
| Developer leaves BUILD for REVIEW early | REVIEW reports coverage against what was approved and marks unfinished scope explicitly, rather than implying completeness. |
| Downstream artefact must change because upstream changed | FORGE lists what becomes stale and requires explicit re-approval of each affected artefact. |
| Model or provider unavailable | The stage reports the failure; approved artefacts remain readable and editable manually. No partial output is silently accepted. |

## 7. Open journey questions

1. **Project granularity.** Is a project a single product, or can one
   workspace hold several related projects? *Recommendation: one project per
   product; revisit in M4.*
2. **Stage skipping.** May an experienced developer skip DISCOVERY and start
   at REQUIREMENTS? *Recommendation: allow it, but record the skipped stage
   as an explicit, visible gap.*
3. **Multiple entry points.** Can a developer start from an existing
   requirements document instead of an idea? *Recommendation: not in MVP.*
4. **Review timing.** Is REVIEW a one-time closing stage, or a recurring
   checkpoint during BUILD? *Recommendation: a closing review in MVP; periodic
   checkpoints are post-MVP.*
5. **Collaboration.** Can a project be shared read-only before team features
   exist? *Recommendation: post-MVP.*
