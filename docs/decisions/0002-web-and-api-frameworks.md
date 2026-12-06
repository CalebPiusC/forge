# 0002 — Next.js for web, Fastify for API, TypeScript end to end

- **Status:** Proposed
- **Date:** 2026-12-06
- **Related:** ADR-0001, [system architecture](../architecture/system-architecture.md)

## Context

Two surfaces are needed: a **marketing site** that explains FORGE and a
**engineering workspace** that is a dense, stateful, keyboard-heavy
application. They differ substantially in rendering strategy, layout and
performance profile, and the [design reference](../design/brand-ui-reference.md)
requires them to stay visually one brand while behaving differently.

Constraints that matter for the choice:

- Accessibility to WCAG 2.2 AA, keyboard operability (NFR-030, NFR-031).
- A shared UI package (`packages/ui`) and shared contracts
  (`packages/types`) across surfaces.
- Streaming AI responses (NFR-001) and fast artefact reads (NFR-002).
- One language across the stack to keep contributor onboarding cheap.
- Long-term ecosystem support; this is a multi-year open-source project.

## Decision

Use **Next.js (App Router) with React and TypeScript** for `apps/web`, and
**Fastify with TypeScript** for `apps/api`. Both applications are TypeScript;
domain contracts are shared through `packages/types` and validated with Zod.

- **Marketing** is rendered with static generation and server components;
  it ships almost no client JavaScript.
- **Workspace** is a client-heavy application within the same Next.js app,
  using route groups to keep marketing and application layouts separate.
- **The API is a standalone Fastify process**, not Next.js route handlers,
  for the reasons in ADR-0001.

Versions are pinned at implementation time in M2; this record commits to the
frameworks, not to a version number.

## Consequences

**Positive**

- One language and one type system across web, API and shared packages.
- React's ecosystem covers the component needs of a complex workspace, and
  is the most likely stack a contributor already knows.
- Next.js gives the marketing site static performance and SEO for free, while
  still hosting the workspace in the same deployment unit.
- Fastify is small, fast, schema-first and explicit — a good fit for an API
  that is mostly orchestration and validation rather than framework magic.

**Negative**

- Next.js moves quickly and carries upgrade cost. Mitigated by keeping
  framework-specific code at the edges (routing and rendering) and domain
  logic in plain TypeScript.
- Running two Node processes locally is slightly more setup than one.
- React Server Components introduce a second mental model. Restricted by
  convention: server components for marketing and initial data, client
  components for the workspace.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| **Single Next.js app with route handlers as the API** | Simplest to start, but contradicts ADR-0001's boundary and the need for background AI work. |
| **SvelteKit** | Excellent performance and developer experience, but a smaller hiring and contribution pool, and less mature component ecosystem for a long-lived open-source product. |
| **Vite + React SPA and a separate marketing site** | Clean separation, but two web deployments and no server rendering for marketing without adding a separate SSG. |
| **Astro for marketing + React SPA for workspace** | Strong marketing performance, but adds a third application and framework for a small surface, raising maintenance cost above its benefit. |
| **Vue/Nuxt or Angular** | Viable, but no advantage over React for this product, and smaller overlap with the likely contributor base. |

## Revisit when

- Next.js upgrade cost or bundling limitations become a recurring drag.
- The workspace outgrows a single web application and needs independent
  deployment from marketing.
