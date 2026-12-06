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

| Capability | Intended purpose | Status |
| --- | --- | --- |
| Discovery | Clarify the problem, goals, and constraints behind an idea | Specified (proposed) — not implemented |
| Requirements | Turn an idea into clear, testable requirements | Specified (proposed) — not implemented |
| Architecture | Reason about structure and major technical decisions early | Specified (proposed) — not implemented |
| Roadmaps | Break a product into an ordered, realistic plan of work | Specified (proposed) — not implemented |
| Implementation guidance | Support building the software step by step | Specified (proposed) — not implemented |
| Continuous learning | Help developers learn from the process as they build | Deferred — post-MVP |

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

There is no application code, no database, and no AI functionality yet. No
release has been published, and there is no demonstration or deployment to
try. Frontend, backend, data, and AI technology choices have not been made;
open questions are tracked in the documentation linked below.

## Technology status

| Area | Status |
| --- | --- |
| Frontend / web application | Not selected — not implemented |
| Backend / API | Not selected — not implemented |
| Database | Not selected — not implemented |
| AI provider or model | Not selected — not integrated |
| Deployment | Hybrid agreed (hosted default, local supported); hosting not yet built |

The intended repository layout (see below) reserves places for these pieces,
but reserving a directory is not a technology decision.

## Repository structure

```text
forge/
├── apps/
│   ├── web/            # Planned web application (not implemented)
│   └── api/            # Planned API service (not implemented)
├── packages/
│   ├── ui/             # Planned shared user-interface package
│   ├── config/         # Planned shared configuration package
│   └── types/          # Planned shared type definitions
├── docs/
│   ├── product/        # Vision, product overview, principles
│   ├── architecture/   # Architecture overview and decisions
│   ├── design/         # Brand and UI design reference
│   └── decisions/      # Architecture/decision records
├── assets/
│   ├── branding/       # Approved FORGE brand assets (to be added)
│   └── mascot/         # FORGE mascot assets (to be added)
├── .github/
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
