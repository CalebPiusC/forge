# Product definition

This document states what FORGE is, the problem it solves, who it serves, and
why a developer would choose it over a general-purpose AI assistant. It is
the product-level answer that the rest of the specification builds on.

**Status of this document:** proposed product specification for Milestone 1.1,
awaiting founder review. The product name, tagline, one-line description, and
approved brand direction are confirmed and not restated as proposals here.

Related: [vision](vision.md) · [principles](principles.md) ·
[user journeys](user-journeys.md) · [MVP scope](mvp-scope.md) ·
[requirements](requirements.md)

## 1. What FORGE is

FORGE is an open-source AI software engineering platform that guides a
developer from an initial idea through discovery, requirements, architecture,
planning, implementation, and review. It is a structured workspace in which a
project's understanding accumulates over time, and an AI mentor works inside
that structure.

Three words carry the definition:

- **Guided.** Each stage of the engineering process has a defined purpose and
  exit condition. FORGE does not drop a developer into a blank chat box.
- **Accumulating.** Every stage produces durable artefacts — a problem
  statement, requirements, decisions, a plan — that later stages read and
  build on. The project's context lives in the project, not in a scrollback.
- **Mentoring.** FORGE explains, questions, and challenges. It is accountable
  for helping the developer understand what is being built and why.

The founding philosophy, adopted from the product direction:

> Don't just generate software. Develop better software engineers.

## 2. The problem it solves

A developer with an idea faces a gap that is not primarily a code-writing
problem. To reach an engineered product they must decide *what* to build,
*why*, *how* it should be structured, *in what order* to build it, and *how
to know* whether it is right. Most tools optimise for the last mile — writing
code — and leave that preceding work to the developer's experience and
self-discipline.

The consequences are observable and common:

- **Premature building.** Code starts before the problem is understood, so
  effort goes into features nobody validated.
- **Implicit requirements.** "Done" is undefined, scope drifts, and defects
  are discovered as disagreements rather than tests.
- **Unrecorded architecture.** Structural decisions are made by accident and
  become expensive to reverse.
- **No plan.** Work proceeds by whatever seems most urgent, not by
  dependency and risk.
- **Learning by scar tissue.** Lessons arrive late, are not captured, and do
  not transfer to the next project.

Existing AI assistants address the moment of writing. FORGE addresses the
process that should surround it.

## 3. Who it serves

FORGE serves developers — people who write and intend to maintain software —
working on projects where engineering discipline will matter. Full audience
analysis, including the recommended launch segment, is in
[user-journeys.md](user-journeys.md#2-who-forge-serves).

Summary of the groups considered:

| Group | Core need | Fit for early FORGE |
| --- | --- | --- |
| Beginners and learners | Structure that compensates for inexperience; explanations, not just answers | High value, high support cost |
| Intermediate developers | Confidence that their process is sound; help avoiding scope and design mistakes | **Recommended launch focus** |
| Experienced engineers | Fast, rigorous capture of decisions; less ceremony than doing it by hand | Secondary; gains come from speed, not education |
| Independent developers and solo builders | One accountable process from idea to review without a team to lean on | **Recommended launch focus** |

## 4. Why choose FORGE over a generic AI chatbot or coding assistant

| | General AI assistant | Coding assistant | FORGE |
| --- | --- | --- | --- |
| Starting point | A blank conversation | Existing code | A project with a defined stage |
| Scope | Whatever is asked | Completion, refactoring, tests | Idea through architecture, plan, build guidance and review |
| Memory of the project | Conversation history; lost when it ends | Repository files | Structured project artefacts that persist and are cited |
| Effect on understanding | Variable; often answers without teaching | Improves speed, not judgement | Explicitly develops the developer's judgement |
| Handling of decisions | Accepts or invents requirements | Rarely involved | Surfaces decisions, records them, requires approval |
| Accountability | None to the project | None to the plan | Every recommendation traced to a requirement or decision |
| Openness | Closed product | Closed or partially open | Open source, self-hostable, inspectable |

The honest position: FORGE is not trying to be a better autocomplete. It
competes on **process quality and accountability**, not raw generation speed.
A developer who only wants code produced quickly is better served by a
coding assistant; FORGE's value appears when the developer wants the result
to be understood, planned, and maintainable.

## 5. Central value proposition

> **FORGE turns a vague idea into a documented, defensible engineering plan —
> and helps you understand every decision in it — before and while you build.**

Stated as outcomes for the developer:

1. You know what you are building and why, in writing.
2. Your requirements are checkable, so progress is measurable.
3. Your architecture is chosen deliberately and its trade-offs are recorded.
4. Your plan is ordered by dependency and risk, not by mood.
5. You are a better engineer at the end than at the start.

## 6. What FORGE deliberately will not attempt to be

Explicit non-goals protect the MVP from scope creep. These are proposals for
founder confirmation; none is currently contradicted by an existing decision.

- **Not an autonomous coding agent.** FORGE guides implementation; it does
  not take over a repository and commit unattended. The developer remains the
  author of the code.
- **Not a replacement for team process tools.** Issue tracking, sprint
  management, and team capacity planning belong to tools such as GitHub
  Projects. FORGE may connect to them (post-MVP) but will not reproduce them.
- **Not an infrastructure platform.** FORGE does not host applications, run
  CI, manage deployments, or provide runtime monitoring.
- **Not a codebase explainer.** FORGE begins from an idea; it is not
  primarily a tool for reverse-engineering large existing systems.
- **Not a certification authority.** FORGE's review is guidance, not
  professional audit or compliance certification.
- **Not a model-agnostic chat wrapper.** FORGE's value is the structure and
  mentoring method around the model, not access to a model.
- **Not a replacement for the developer's judgement.** Every consequential
  decision requires developer approval.

## 7. Positioning statement

For developers with an idea and the ambition to engineer it properly, FORGE
is an open-source, AI-guided software engineering workspace that takes a
project from discovery through requirements, architecture, plan, build and
review — with every decision recorded and explained. Unlike AI assistants
that generate code on request, FORGE develops both the software and the
engineer.

## 8. Product definition status

**Approved since this document was drafted:**

1. **Launch segment** — intermediate developers and independent builders, with
   beginners remaining welcome. Confirmed.
2. **Non-goals in section 6** — confirmed, including the no-autonomous-agent
   boundary, now specified as ADR-0018.
3. **Self-hosting and hosting** — both are product goals. Hybrid deployment
   (ADR-0014) replaces the earlier local-only assumption: hosted browser access
   is the default experience and local installation remains supported.

**Still open:**

- **How to present FORGE's openness** — the "Open source, self-hostable"
  claim in section 4's comparison table is now accurate in direction, but no
  hosted deployment exists yet, so marketing copy must not imply one does.
- **Release sequencing** (D3) and **hosted release scope** (DEP-1) — recorded
  in [requirements.md](requirements.md#112-decisions-still-open) and
  [deployment-architecture.md](../architecture/deployment-architecture.md#8-open-deployment-decisions).
