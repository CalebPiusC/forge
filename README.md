# FORGE

> From an idea to an engineered product.

FORGE is an open-source, AI-powered software engineering companion that helps
developers transform ideas into properly engineered software through discovery,
requirements, architecture, roadmaps, implementation guidance, and continuous
learning.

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

FORGE is in its **foundation stage**. The repository currently contains
project documentation and structure only:

- product, design, and architecture documentation, including a drafted
  product specification (definition, user journeys, MVP scope, mentor
  behaviour, and requirements) awaiting founder approval;
- a development roadmap covering milestones M0–M6;
- contribution and licensing information;
- the intended top-level layout for future applications and packages.

A first runnable increment exists: you can start the application locally,
create a project from its idea, rename it, and see it listed. There is no AI
functionality yet, no release has been published, and there is no hosted
instance to try — FORGE runs on your machine, against a database file you own.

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

| Command             | What it does                                            |
| ------------------- | ------------------------------------------------------- |
| `pnpm build`        | Build every package and application, including the site |
| `pnpm test`         | Run the test suites                                     |
| `pnpm typecheck`    | Type-check without emitting                             |
| `pnpm format`       | Format with Prettier                                    |
| `pnpm dev:site`     | Run only the marketing site on port 3002                |
| `pnpm build:site`   | Static-export the marketing site to `apps/site/out`     |
| `pnpm preview:site` | Serve the static export on port 3003, as a host would   |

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
│   └── types/          # Domain types and Zod schemas
├── docs/
│   ├── product/        # Vision, product overview, principles
│   ├── architecture/   # Architecture overview and decisions
│   ├── design/         # Brand and UI design reference
│   └── decisions/      # Architecture/decision records
├── assets/
│   ├── branding/       # Approved FORGE brand assets
│   └── mascot/         # FORGE mascot assets
├── scripts/            # Repository tooling
├── .github/
│   ├── workflows/      # Continuous integration
│   └── ISSUE_TEMPLATE/ # Issue templates
├── README.md
├── CONTRIBUTING.md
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

## Approved brand direction

FORGE's approved visual identity is black and white with a single electric
blue accent (`#536DFE`), set in Geist Sans and Geist Mono. Full guidance —
spacing, components, navigation, marketing/application distinction, and
mascot usage — is in
[docs/design/brand-ui-reference.md](docs/design/brand-ui-reference.md).

## Contributing

Contributions are welcome. Please read the
[contributing guide](CONTRIBUTING.md) before opening an issue or submitting a
change — it covers how to get involved, branch and commit conventions, and
testing expectations.

## License

FORGE is proposed for release under the MIT License; see [LICENSE](LICENSE).
The copyright holder and year in that file are to be confirmed by the
repository owner before the license is finalised for a first release.
