<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/branding/forge-readme-banner.png">
  <source media="(prefers-color-scheme: light)" srcset="assets/branding/forge-readme-banner-light.png">
  <img src="assets/branding/forge-readme-banner-light.png" alt="FORGE — the wordmark over a structure drawn as a wireframe on the left, resolving into a machined solid on the right. From an idea to an engineered product." width="100%">
</picture>

# FORGE

> **From an idea to an engineered product.**

FORGE is an open-source, AI-powered software engineering companion. It carries a
project from idea through discovery, requirements, architecture and planning into
implementation — and develops the developer along the way.

[![CI](https://github.com/CalebPiusC/forge/actions/workflows/ci.yml/badge.svg)](https://github.com/CalebPiusC/forge/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-black.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-%E2%89%A522.5-black)](package.json)
[![Status: pre--release](https://img.shields.io/badge/status-pre--release-black)](docs/roadmap.md)

> **Where FORGE is going.** The MVP plans a project and guides its build. The
> confirmed long-term direction extends that into understanding an existing
> codebase, tracking progress against the plan, reviewing work produced by AI
> agents, and identifying security and quality risks —
> [vision](docs/product/vision.md) and
> [roadmap](docs/roadmap.md#product-direction-beyond-the-milestones). **None of
> that is implemented**, and none of it is in the MVP.

## The problem

Turning an idea into working software is rarely just a coding task. Before a
single line is written, someone has to understand the problem, clarify what
should be built, decide how it should be structured, and plan a realistic path
from first draft to a finished product. Ideas that skip those steps often
become software that is hard to explain, hard to change, and hard to maintain.

FORGE is intended to support that engineering process — not only the writing
of code, but the discovery, planning, and learning that surround it.

## Product vision

See [docs/product/vision.md](docs/product/vision.md) for the full vision.

In short: FORGE aims to be a companion that helps a developer take an idea
through discovery, requirements, architecture, and a roadmap, then guides
implementation and continuous learning along the way — so the result is an
engineered product, not just a generated one.

## Core capabilities

The capabilities below are **planned**. They describe the intended product;
they are not implemented yet, and FORGE has no public release at this time.

| Capability              | Intended purpose                                           | Status                                 |
| ----------------------- | ---------------------------------------------------------- | -------------------------------------- |
| Discovery               | Clarify the problem, goals, and constraints behind an idea | Specified (proposed) — not implemented |
| Requirements            | Turn an idea into clear, testable requirements             | Specified (proposed) — not implemented |
| Architecture            | Reason about structure and major technical decisions early | Specified (proposed) — not implemented |
| Roadmaps                | Break a product into an ordered, realistic plan of work    | Specified (proposed) — not implemented |
| Implementation guidance | Support building the software step by step                 | Specified (proposed) — not implemented |
| Continuous learning     | Help developers learn from the process as they build       | Deferred — post-MVP                    |

No feature should be described as available until it is implemented, tested,
and released.

## Intended audience

FORGE is intended for software developers who want help turning ideas into
properly engineered software. The proposed launch segment — pending founder
approval — is intermediate developers and independent builders starting new
projects they intend to maintain; see
[user-journeys.md](docs/product/user-journeys.md#2-who-forge-serves).

## Project status

FORGE is in its **foundation stage** and is **pre-release**. No version has
been published and there is no hosted instance to try — FORGE runs on your
machine, against a database file you own.

What exists:

- **A first runnable increment.** You can start the application locally, create
  a project from its idea, rename it, delete it, and see it listed.
- **The engineering record.** Product, design and architecture documentation,
  including a drafted product specification (definition, user journeys, MVP
  scope, mentor behaviour and requirements) awaiting founder approval, and a
  development roadmap covering milestones M0–M6.
- **The project scaffolding.** Contribution and release governance, continuous
  integration, and the top-level layout for applications and packages.

What does not exist yet:

- **No AI functionality.** The provider integration is the next milestone; see
  the [decision records](docs/decisions/README.md).
- **No release.** Nothing is versioned, tagged, or supported as a version.
- **No accounts or authentication.** The application is single-user and local,
  and enforces that it cannot be reached from another machine.

## Technology status

| Area                       | Status                                                                       |
| -------------------------- | ---------------------------------------------------------------------------- |
| Frontend / web application | Next.js App Router, React 19 — shell and project list implemented            |
| Backend / API              | Fastify 5 — health and project CRUD implemented                              |
| Database                   | SQLite (WAL) through Node's built-in `node:sqlite`, one local file           |
| AI provider or model       | Not integrated; provider work is the next milestone                          |
| Deployment                 | Application: local only. Marketing site: static export, deployable to Vercel |

The technology choices and the reasoning behind them are recorded in the
[decision records](docs/decisions/README.md), most recently
[ADR-0022](docs/decisions/0022-workspace-and-first-increment.md).

## Running FORGE locally

Requirements: **Node.js 22.5 or newer** and **pnpm 9 or newer**. Nothing else —
no database server, no Docker, no API keys.

```bash
pnpm install
```

Start the API and the web application:

```bash
pnpm dev
```

Then open <http://localhost:3000>. Both processes bind to the loopback
interface only — `127.0.0.1` — and refuse to start otherwise. See
[Security](#security) below.

Your data lives in `apps/api/.forge-data/forge.db`. Back it up by copying that
file; delete it to start over. It never leaves your machine.

To create a project from the command line instead:

```bash
curl -X POST http://127.0.0.1:3001/v1/projects \
  -H 'content-type: application/json' \
  -d '{"name":"Kitchen planner","seedIdea":"A tool that plans meals from what is already in the fridge."}'
```

### Other commands

| Command                | What it does                                            |
| ---------------------- | ------------------------------------------------------- |
| `pnpm build`           | Build every package and application, including the site |
| `pnpm test`            | Run the test suites                                     |
| `pnpm typecheck`       | Type-check without emitting                             |
| `pnpm format`          | Format with Prettier                                    |
| `pnpm format:check`    | Check formatting without writing                        |
| `pnpm test:scripts`    | Run the repository-level check tests (`scripts/`)       |
| `pnpm check:coauthors` | Check commits for AI-agent co-authorship                |
| `pnpm dev:site`        | Run only the marketing site on port 3002                |
| `pnpm build:site`      | Static-export the marketing site to `apps/site/out`     |
| `pnpm preview:site`    | Serve the static export on port 3003, as a host would   |

`pnpm dev` starts only the API and the workspace. The marketing site is a
separate application and is not part of the local development loop.

### The marketing site

`apps/site` is a statically exported Next.js application — no database, no API,
no server functions. Deploy it to Vercel by pointing a project at `apps/site`
as the root directory; `vercel.json` handles the rest. See
[apps/site/README.md](apps/site/README.md).

### Security

FORGE has no accounts or authentication. The only thing keeping your projects
private is that the application cannot be reached from anywhere else, so that
is enforced rather than assumed ([ADR-0024](docs/decisions/0024-local-application-security-controls.md)).

- **Loopback only.** Both servers bind `127.0.0.1` and verify the address the
  operating system actually assigned. Binding anywhere else — including
  `localhost`, which the system resolver decides — refuses to start.
- **`Host` is validated** against an explicit allowlist. A request addressed to
  another hostname is rejected, which is what stops DNS rebinding.
- **`Origin` is required** on every state-changing request (`POST`, `PATCH`,
  `DELETE`) and must be this application.

If you call the API directly rather than through the web application, send both
headers. Requests without an `Origin` are refused on purpose: there are no
credentials to tell a legitimate script from a malicious page, so an absent
`Origin` cannot be treated as trusted.

```bash
curl -X POST http://127.0.0.1:3001/v1/projects \
  -H 'Host: 127.0.0.1:3001' \
  -H 'Origin: http://127.0.0.1:3000' \
  -H 'content-type: application/json' \
  -d '{"name":"Kitchen planner","seedIdea":"A tool that plans meals from what is already in the fridge."}'
```

### Configuration

The API reads these environment variables; every default is suitable for local
use. See [`apps/api/.env.example`](apps/api/.env.example).

| Variable         | Default                    | Notes                                                |
| ---------------- | -------------------------- | ---------------------------------------------------- |
| `HOST`           | `127.0.0.1`                | Must be a loopback address; anything else is refused |
| `PORT`           | `3001`                     |                                                      |
| `LOG_LEVEL`      | `info`                     | `debug`, `info`, `warn` or `error`                   |
| `FORGE_DATA_DIR` | `.forge-data`              | Directory holding the SQLite file                    |
| `FORGE_API_URL`  | `http://127.0.0.1:3001/v1` | Used by the web application to reach the API         |

No secrets are required. Provider keys, when they arrive, are supplied by the
person running FORGE and are not committed to the repository.

## Repository structure

```text
forge/
├── apps/
│   ├── web/            # Next.js application — the browser-facing surface
│   ├── site/           # Static marketing website — deploys independently
│   └── api/            # Fastify API — owns the local SQLite database
├── packages/
│   ├── ui/             # Design tokens and shared components
│   ├── config/         # Shared TypeScript configuration
│   ├── security/       # Bind, host and origin guards shared by the servers
│   └── types/          # Domain types and Zod schemas
├── docs/
│   ├── product/        # Vision, product overview, principles
│   ├── architecture/   # Architecture overview and decisions
│   ├── design/         # Brand and UI design reference (approved)
│   ├── brand/          # Brand identity and design direction
│   ├── governance/     # GitHub settings the workflow depends on
│   └── decisions/      # Architecture/decision records
├── assets/
│   ├── branding/       # Logo, README banner and social preview (none committed yet)
│   └── mascot/         # Mascot assets (none committed yet)
├── scripts/            # Repository tooling
│   └── __tests__/      # Tests for repository tooling
├── .github/
│   ├── workflows/      # CI and the co-authorship check
│   └── ISSUE_TEMPLATE/ # Issue forms
├── README.md
├── CONTRIBUTING.md
├── CODE_OF_CONDUCT.md
├── SECURITY.md
├── SUPPORT.md
├── LICENSE
└── .gitignore
```

## Documentation

- [Product vision](docs/product/vision.md)
- [Product overview](docs/product/product-overview.md)
- [Product definition](docs/product/product-definition.md)
- [User journeys](docs/product/user-journeys.md)
- [MVP scope](docs/product/mvp-scope.md)
- [AI mentor experience](docs/product/mentor-experience.md)
- [Product requirements](docs/product/requirements.md)
- [Product principles](docs/product/principles.md)
- [Development roadmap](docs/roadmap.md)
- [Brand & UI design reference](docs/design/brand-ui-reference.md)
- [Brand identity](docs/brand/brand-identity.md)
- [Design direction](docs/brand/design-direction.md)
- [Architecture overview](docs/architecture/architecture-overview.md)
- [System architecture](docs/architecture/system-architecture.md)
- [Data architecture](docs/architecture/data-architecture.md)
- [AI architecture](docs/architecture/ai-architecture.md)
- [AI provider architecture](docs/architecture/ai-provider-architecture.md)
- [Provider interface specification](docs/architecture/provider-interface-spec.md)
- [Provider capability matrix](docs/architecture/provider-capability-matrix.md)
- [Provider security assessment](docs/architecture/provider-security-assessment.md)
- [AI provider audit](docs/architecture/ai-provider-audit.md)
- [AI provider implementation plan](docs/architecture/ai-provider-implementation.md)
- [AI provider MVP recommendation](docs/architecture/ai-provider-mvp-recommendation.md)
- [Provider design review findings](docs/architecture/provider-design-review-findings.md)
- [P1 implementation notes](docs/architecture/ai-provider-p1-notes.md)
- [Security architecture](docs/architecture/security-architecture.md)
- [Deployment architecture](docs/architecture/deployment-architecture.md)
- [Implementation readiness](docs/architecture/implementation-readiness.md)
- [Technology stack recommendation](docs/architecture/technology-stack.md)
- [Decision records](docs/decisions/README.md)
- [Contributing guide](CONTRIBUTING.md)
- [Code of conduct](CODE_OF_CONDUCT.md)
- [Security policy](SECURITY.md)
- [Support](SUPPORT.md)

## What makes FORGE different

Tools that generate code optimise for output. FORGE optimises for
**understanding**: what the problem is, what must be true for a solution to
work, what was decided and why, and what changes when the idea changes. That
record is what makes software explainable, maintainable and safe to change —
and it is the part most tools skip.

Three commitments follow from that, and they constrain the product:

- **The developer decides.** FORGE proposes and records; it never approves a
  consequential change on your behalf.
- **Evidence over assertion.** A capability described as working is one you can
  run. Planned work is labelled as planned.
- **Built in the open.** The reasoning is in the repository — decisions,
  requirements, and the limits of what exists.

## Brand

FORGE's approved identity is **monochrome**: black, white, charcoal and neutral
greys, with restrained metallic detail in imagery and no accent colour.
Hierarchy comes from weight, scale, contrast and rule weight — not hue. Type is
Geist Sans and Geist Mono. The approved tagline is _From an idea to an
engineered product._

The move from the previously approved electric-blue accent is recorded in
[ADR-0029](docs/decisions/0029-brand-monochrome-and-tagline.md). **The design
tokens still contain the old accent value** — switching them restyles the
application, so it is a separate, approved change rather than a documentation
edit.

| Document                                                       | Purpose                                                                    |
| -------------------------------------------------------------- | -------------------------------------------------------------------------- |
| [Brand & UI Reference v1.0](docs/design/brand-ui-reference.md) | Approved values — colours, typography, mascot, marketing/application split |
| [Brand identity](docs/brand/brand-identity.md)                 | Purpose, positioning, audience, personality, voice, tagline                |
| [Design direction](docs/brand/design-direction.md)             | Visual principles, graphic language, accessibility, contribution policy    |
| [Brand index](docs/brand/README.md)                            | Status of each document, open items, asset status                          |

The brand is **specified, not implemented**: no application styling was changed
by this documentation, and the UI is frozen pending review.

## Contributing

Contributions are welcome, in documentation, design, code, and issue discussion
alike. Start with the [contributing guide](CONTRIBUTING.md) — it covers the
workflow, branch and commit conventions, the standards a pull request must
meet, the **AI co-authorship policy**, and how contributor levels work.

Two things to know before you open a pull request:

- **AI tools are allowed; AI authorship is not.** Author commits under your own
  name. The check is automated and runs in CI.
- **Claims must be verifiable.** If it is described as working, it runs.

Also please read the [Code of Conduct](CODE_OF_CONDUCT.md). For questions that
are not bugs or proposals, see [SUPPORT.md](SUPPORT.md); for vulnerabilities,
[SECURITY.md](SECURITY.md).

## Reporting a vulnerability

FORGE is a local, single-user application with no accounts. If you find a
vulnerability, **do not open a public issue**: report it privately. The
supported-version table, the reporting steps and the response targets are in
[SECURITY.md](SECURITY.md). The runtime security model — loopback binding,
host validation and required origins — is described under
[Security](#security) above.

## License

MIT — see [LICENSE](LICENSE). Copyright (c) 2026 pius caleb.
