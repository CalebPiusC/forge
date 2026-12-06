# Technology stack recommendation

This document recommends a concrete initial stack for FORGE, explains what
each technology is responsible for, and states what is deliberately excluded.
The choices support the architecture in
[system-architecture.md](system-architecture.md) and are recorded as ADRs
0002, 0003, 0004 and 0009–0012.

**Status:** proposed, pending founder approval. **No technology has been
installed or added to the repository** — this is a recommendation for M2 to
act on, not a change to the project's dependencies.

**Versions** are recorded only as the current major line at the time of
writing. Exact versions are pinned in M2, when the workspace is initialised.

## 1. Selection principles

In priority order, per the brief:

1. **Open source** with a permissive licence and no proprietary runtime.
2. **Low operational cost** — an unfunded project must not need paid
   infrastructure to exist.
3. **Maintainability** — one language, one type system, few moving parts.
4. **A manageable development environment** — one command to start, one
   command to test.
5. **A clear scaling path** — no rewrite when accounts and hosting arrive.
6. **Not chosen for popularity.** Every entry below is justified by a
   requirement, not by fashion.

## 2. Core stack

| Layer | Choice | Responsibility | Required for MVP | ADR |
| --- | --- | --- | --- | --- |
| Language | **TypeScript** | One language across web, API and shared packages | Yes | 0002 |
| Web application | **Next.js (App Router) + React** | Marketing surface and engineering workspace | Yes | 0002 |
| API | **Fastify** | Domain logic, validation, orchestration, persistence | Yes | 0001, 0003 |
| Database | **SQLite** (WAL) | System of record | Yes | 0004 |
| Data access | **Drizzle ORM + SQL migrations** | Typed queries, portable schema | Yes | 0004 |
| Validation | **Zod** | Shared schemas, boundary validation, AI output validation | Yes | 0003, 0008 |
| Styling | **Tailwind CSS + design tokens** | Implements the approved brand direction | Yes | — |
| Tests | **Vitest** (unit/integration), **Playwright** (end-to-end) | Correctness of the core loop | Yes | — |
| Workspace tooling | **pnpm workspaces + Turborepo** | Multi-package repository, cached tasks | Yes (M2) | *record pending* |
| Runtime | **Node.js LTS** | Single runtime for both applications | Yes | — |

### 2.1 Why each one

**TypeScript.** The domain is a graph of typed artefacts with identifiers
crossing every boundary. Shared types between web, API and packages eliminate
a whole class of contract drift, and the AI output contract (ADR-0008) is
naturally expressed as types with runtime validation.

*Trade-off:* compile-time cost and some ceremony for small scripts. Worth it
for a long-lived codebase; the alternative (plain JavaScript) trades that for
a much worse incident profile in a product whose correctness claim is its
differentiator.

**Next.js.** Two very different surfaces — a static marketing site and a
dense application — in one deployment unit, with static generation for the
former and a client-heavy workspace for the latter. Route groups keep them
separate without a second deployment.

*Trade-off:* the fastest-moving dependency in the stack, so upgrades are a
recurring cost. Mitigated by keeping framework code at the edges.

**Fastify.** Small, fast, schema-first, explicit. The API is mostly
orchestration and validation, which suits a framework that does not hide the
request pipeline. Its lifecycle hooks make the CSRF, origin-check and
request-ID cross-cutting concerns from
[security-architecture.md](security-architecture.md) straightforward.

*Trade-off:* a smaller ecosystem than Express and a stronger opinion about
schemas. Both are acceptable; the schema opinion is an advantage here.

**SQLite.** Zero operational cost, real transactions and foreign keys, and a
single file that is trivial to back up. For one user it is strictly better
than a server database. The migration path to PostgreSQL is planned, not
hoped for.

*Trade-off:* single-writer concurrency, which is exactly the constraint that
ends when collaboration begins — at which point PostgreSQL arrives (ADR-0004).

**Drizzle ORM.** Typed schema in TypeScript with generated SQL migrations, and
first-class support for both SQLite and PostgreSQL. That portability is the
reason it is preferred over a SQLite-only alternative.

*Trade-off:* younger than Prisma, with a smaller community. Accepted for the
dialect portability and the transparency of the generated SQL.

**Zod.** One schema definition serves request validation, response typing,
AI output validation and evaluation assertions. This reuse is what keeps the
citation-checking pipeline (ADR-0008) cheap to maintain.

*Trade-off:* runtime cost on large payloads, which is negligible at project
document scale.

**Tailwind CSS with design tokens.** The approved brand direction is a small
monochrome scale plus one accent, a 4 px spacing system and two typefaces.
Tokens express that exactly; utility classes keep components consistent
without a bespoke CSS architecture. `packages/ui` owns the token layer.

*Trade-off:* markup density. Contained inside `packages/ui` primitives.

**Vitest and Playwright.** Deterministic domain logic and the approval rules
must be testable without a browser; the journey must be testable with one.
Vitest handles the former (including the AI pipeline with a fake adapter),
Playwright the latter.

*Trade-off:* two test runners, each with its own configuration. Justified by
the clear split between logic and journey tests.

**pnpm workspaces + Turborepo.** The repository is explicitly a multi-package
workspace (`apps/`, `packages/`). pnpm gives strict dependency isolation
(which prevents the shared packages from secretly importing app code), and
Turborepo caches lint, test and build tasks across them.

*Trade-off:* two tools where npm workspaces alone might do. Turborepo is
optional at scale but pays for itself once evaluation fixtures run in CI.
This choice still needs a decision record when accepted.

**Node.js LTS.** The only runtime both Next.js and Fastify target without
compromise.

*Trade-off:* none material at this stage.

## 3. Deliberately excluded

| Technology | Why not now |
| --- | --- |
| PostgreSQL | Not needed for one user; planned as the hosted target |
| Vector database / embeddings | No measured retrieval failure; ADR-0011 |
| Graph database | Projects are tens of nodes, not millions |
| Redis or a job queue service | Background work is bounded; an in-process scheduler suffices |
| Docker as a requirement | Convenience for some, not a prerequisite for contributors |
| ORMs other than Drizzle | Prisma is heavier; raw SQL loses the shared schema |
| A UI component library (shadcn and similar) | The brand direction is specific and small; copying a design system in would fight it. Primitives come from `packages/ui` |
| State management library | Server state via the API plus local component state is sufficient; revisit if the workspace becomes unwieldy |
| Authentication provider | No accounts in the MVP (ADR-0009) |
| A hosted observability service | Local structured logs and request IDs suffice |
| Monorepo alternatives (Nx) | More capability than needed, steeper learning curve |

## 4. Stack by milestone

| Milestone | Technologies activated |
| --- | --- |
| M2 | pnpm + Turborepo, TypeScript, Next.js, Fastify, SQLite, Drizzle, Zod, Tailwind, Vitest, Playwright |
| M3 | Provider adapter SDK for the chosen provider; evaluation runner |
| M6 | CI matrices, packaging, optional container image |

Nothing in M2 requires a technology that is not listed in section 2.

## 5. Cost profile

| Item | MVP cost | Notes |
| --- | --- | --- |
| Hosting | None | Runs on the operator's machine (ADR-0010) |
| Database | None | SQLite file |
| CI | Free tier sufficient | Tests are local and fast |
| AI usage | Operator-funded | Via the developer's own provider key |
| Domain | None for MVP | No hosted surface |

The MVP has **no mandatory recurring cost**, which is the central reason for
the local-installation decision.

## 6. Risk register

| Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- |
| Next.js upgrade churn | Medium | Medium | Framework code confined to routing and rendering; upgrade in one PR per major |
| Drizzle immaturity | Medium | Medium | Repository layer isolates it; migrations are plain SQL |
| SQLite growing pains | Low | Medium | Single user; PostgreSQL plan exists |
| Model output validation rejects too much | Medium | Medium | One corrective retry; evaluation fixtures track rejection rate |
| Provider API changes | High | Low | Adapter boundary (ADR-0007) |
| Contributor unfamiliarity with the workspace | Medium | Medium | One-command setup, documented in M2 |

## 7. Open stack decisions

1. **Workspace tooling record** — pnpm + Turborepo is recommended but not yet
   an ADR. Low risk; needs a yes.
2. **Default AI provider** — the stack is provider-agnostic by design, but a
   default must be chosen for first-run configuration.
3. **Node version policy** — pin the current LTS and support only that line.
   Recommended for simplicity; a decision nonetheless.
