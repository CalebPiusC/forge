# Decision records

This directory holds the records of significant product and technical
decisions for FORGE. A decision record captures what was decided, why, and
with what consequences, so contributors do not have to reconstruct reasoning
from commit history or chat.

## How decisions are recorded

- Create one file per decision, named `NNNN-short-title.md`, where `NNNN` is
  the next sequential number (for example `0001-modular-monolith.md`).
- Use this template:

  ```markdown
  # NNNN — Title

  - Status: Proposed | Accepted | Superseded by NNNN | Rejected
  - Date: YYYY-MM-DD

  ## Context

  What problem or question prompted this decision?

  ## Decision

  What was decided?

  ## Consequences

  What becomes easier, harder, or constrained as a result?

  ## Alternatives considered

  What else was possible, and why was it not chosen?
  ```

- Add the new record to the index below.
- Do not rewrite a record after it is accepted. To change a decision, write a
  new record that supersedes the old one and update both statuses.

## Status vocabulary

| Status | Meaning |
| --- | --- |
| **Proposed** | Written and under review; not yet in effect |
| **Accepted** | Approved by the repository owner and in effect |
| **Superseded** | Replaced by a later record (which the record links to) |
| **Rejected** | Considered and not adopted; kept for context |
| **Open question** | Tracked in product or architecture docs; no record yet |

Product documents use the same vocabulary. The earlier wording *Confirmed* is
synonymous with **Accepted**; records written before this change use it.

## Index

### Architecture decision records

All records below are **Proposed** as of Milestone 1.2 and require owner
approval before implementation depends on them.

| # | Title | Status | Scope |
| --- | --- | --- | --- |
| [0001](0001-modular-monolith.md) | Modular monolith with a dedicated API | Proposed | Application architecture |
| [0002](0002-web-and-api-frameworks.md) | Next.js web, Fastify API, TypeScript end to end | Proposed | Stack |
| [0003](0003-rest-api-and-validation.md) | REST `/v1` with server-side validation | Proposed | API |
| [0004](0004-sqlite-system-of-record.md) | SQLite as system of record, PostgreSQL path | Proposed | Persistence |
| [0005](0005-append-only-artefact-versions.md) | Append-only versions with approval events | Proposed | Data integrity |
| [0006](0006-ai-orchestration-boundary.md) | AI orchestration isolated from deterministic logic | Proposed | AI safety |
| [0007](0007-provider-abstraction.md) | Model-agnostic provider abstraction | Proposed | AI |
| [0008](0008-structured-output-contract.md) | Schema-validated, citation-checked output | Proposed | AI safety |
| [0009](0009-single-install-identity.md) | Installation-scoped identity, no accounts | Proposed | Security |
| [0010](0010-local-installation-architecture.md) | Local installation model for the first release | Proposed | Deployment |
| [0011](0011-project-intelligence-model.md) | Relational project intelligence, no graph or vectors | Proposed | Data model |
| [0012](0012-portable-export-format.md) | Markdown export with JSON sidecar | Proposed | Portability |
| [0013](0013-integration-boundaries.md) | Integration boundaries, unbuilt | Proposed | Extensibility |

### Product and foundation decisions

| # | Title | Status |
| --- | --- | --- |
| — | Repository foundation structure (`apps/`, `packages/`, `docs/`, `assets/`) | Accepted — established at project foundation |
| — | Brand & UI Reference v1.0 (monochrome identity, `#536DFE` accent, Geist Sans/Mono) | Accepted — recorded in [docs/design](../design/brand-ui-reference.md) |
| — | Product specification: definition, journeys, MVP scope, mentor behaviour, requirements | Proposed — decisions D1–D10 in [requirements.md](../product/requirements.md#11-unresolved-product-decisions) |
| — | MIT License | Proposed — copyright holder and year to be confirmed by the owner before finalising (see [LICENSE](../../LICENSE)) |

### Open questions without a record

| Question | Where it is tracked |
| --- | --- |
| Launch segment (D1) | [requirements.md](../product/requirements.md#11-unresolved-product-decisions) |
| Single-user release (D2) | Resolved in product direction; deployment half recorded in ADR-0010 |
| Release sequencing (D3) | [requirements.md](../product/requirements.md#11-unresolved-product-decisions) |
| Project granularity (D4) | [requirements.md](../product/requirements.md#11-unresolved-product-decisions) |
| BUILD guidance depth (D5) | [requirements.md](../product/requirements.md#11-unresolved-product-decisions) |
| Teaching model (D6) | [requirements.md](../product/requirements.md#11-unresolved-product-decisions) |
| Export format (D7) | Addressed by ADR-0012; repository-ready format still deferred |
| Data retention (D8) | [requirements.md](../product/requirements.md#11-unresolved-product-decisions) |
| Quality criteria (D9) | [requirements.md](../product/requirements.md#11-unresolved-product-decisions) |
| Stage naming (D10) | [requirements.md](../product/requirements.md#11-unresolved-product-decisions) |
| Default AI provider and configuration model | [ai-architecture.md](../architecture/ai-architecture.md#12-open-ai-decisions) |
| Workspace tooling | M1.2 report; record to be added if accepted |
