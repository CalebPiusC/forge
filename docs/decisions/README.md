# Decision records

This directory holds the records of significant product and technical
decisions for FORGE. A decision record captures what was decided, why, and
with what consequences, so contributors do not have to reconstruct reasoning
from commit history or chat.

## How decisions are recorded

- Create one file per decision, named `NNNN-short-title.md`.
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

- Add the record to the index below.
- Do not rewrite a record after it is accepted. To change a decision, write a
  new record that supersedes the old one and update both statuses. Amendments
  that clarify scope without reversing a decision are recorded in an
  **amendment note** at the top of the original, with the original reasoning
  preserved.

## Status vocabulary

| Status                | Meaning                                                                 |
| --------------------- | ----------------------------------------------------------------------- |
| **Founder-approved**  | A product decision approved by the repository owner. Binding.           |
| **Accepted**          | A technical decision in effect; implementation may depend on it.        |
| **Accepted (scoped)** | Accepted for one deployment or context, as stated in the record.        |
| **Proposed**          | Written and under review. Implementable in design, but not yet binding. |
| **Superseded**        | Replaced by a later record, which the record links to.                  |
| **Rejected**          | Considered and not adopted; kept for context.                           |
| **Open question**     | Tracked in product or architecture docs; no record yet.                 |

The earlier wording _Confirmed_ is synonymous with **Accepted**.

## Founder-approved product decisions

| Area                   | Approved direction                                                                       | Record                                                                                                          |
| ---------------------- | ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Project granularity    | One FORGE project per product                                                            | [requirements §11.1](../product/requirements.md#111-founder-approved-decisions)                                 |
| Initial audience       | Intermediate developers and independent builders; beginners welcome                      | [requirements §11.1](../product/requirements.md#111-founder-approved-decisions)                                 |
| BUILD experience       | Guidance and feedback on code the developer shares                                       | [ADR-0018](0018-build-scope.md)                                                                                 |
| Repository integration | Deferred beyond MVP                                                                      | [ADR-0018](0018-build-scope.md)                                                                                 |
| Export                 | Markdown + JSON sidecar                                                                  | [ADR-0012](0012-portable-export-format.md)                                                                      |
| AI providers           | Multiple, configurable by the user                                                       | [ADR-0017](0017-ai-provider-configuration.md)                                                                   |
| Project retention      | Users control deletion and retention; **recovery period not approved** (open as D8a)     | [ADR-0019](0019-retention-and-deletion.md)                                                                      |
| Local persistence      | SQLite with reliable export and recovery                                                 | [ADR-0004](0004-sqlite-system-of-record.md)                                                                     |
| Deployment model       | **Local-first** desktop-style use; the public web application is a static marketing site | [ADR-0021](0021-local-first-product-direction.md), implemented by [ADR-0023](0023-marketing-site-separation.md) |
| Database               | **SQLite only**; no hosted database and no second dialect                                | [ADR-0021](0021-local-first-product-direction.md)                                                               |
| Approval authority     | Developers retain authority over consequential decisions                                 | [ADR-0005](0005-append-only-artefact-versions.md), [ADR-0006](0006-ai-orchestration-boundary.md)                |

## Architecture decision records

### Accepted

| #                                      | Title                                    | Status   | Note                                               |
| -------------------------------------- | ---------------------------------------- | -------- | -------------------------------------------------- |
| [0012](0012-portable-export-format.md) | Markdown export with JSON sidecar        | Accepted | Founder-approved format                            |
| [0013](0013-integration-boundaries.md) | Integration boundaries, unbuilt          | Accepted | Technical; repository integration founder-deferred |
| [0018](0018-build-scope.md)            | BUILD guides and reviews, never executes | Accepted | Founder-approved scope                             |

### Accepted for a scoped deployment

| #                                       | Title                        | Status           | Note                                 |
| --------------------------------------- | ---------------------------- | ---------------- | ------------------------------------ |
| [0004](0004-sqlite-system-of-record.md) | SQLite as system of record   | Accepted (local) | Hosted uses PostgreSQL, see ADR-0015 |
| [0009](0009-single-install-identity.md) | Installation-scoped identity | Accepted (local) | Hosted accounts, see ADR-0016        |

### Proposed

| #                                             | Title                                                 | Scope                                      |
| --------------------------------------------- | ----------------------------------------------------- | ------------------------------------------ |
| [0001](0001-modular-monolith.md)              | Modular monolith with a dedicated API                 | Application architecture                   |
| [0002](0002-web-and-api-frameworks.md)        | Next.js, Fastify, TypeScript end to end               | Stack                                      |
| [0003](0003-rest-api-and-validation.md)       | REST `/v1` with server-side validation                | API                                        |
| [0005](0005-append-only-artefact-versions.md) | Append-only versions with approval events             | Data integrity                             |
| [0006](0006-ai-orchestration-boundary.md)     | AI orchestration isolated from deterministic logic    | AI safety                                  |
| [0007](0007-provider-abstraction.md)          | Model-agnostic provider abstraction                   | AI                                         |
| [0008](0008-structured-output-contract.md)    | Schema-validated, citation-checked output             | AI safety                                  |
| [0011](0011-project-intelligence-model.md)    | Relational project intelligence, no graph or vectors  | Data model                                 |
| [0014](0014-hybrid-deployment.md)             | Hybrid deployment: hosted default, local supported    | Deployment                                 |
| [0015](0015-dual-dialect-persistence.md)      | SQLite local, PostgreSQL hosted, one repository layer | Persistence                                |
| [0016](0016-identity-seam.md)                 | One identity seam, two modes                          | Security                                   |
| [0017](0017-ai-provider-configuration.md)     | Per-user provider configuration with BYOK             | AI                                         |
| [0019](0019-retention-and-deletion.md)        | User-controlled retention with explicit deletion      | Data governance                            |
| [0021](0021-local-first-product-direction.md) | Local-first product direction and scope               | Product, persistence, deployment, security |
| [0023](0023-marketing-site-separation.md)     | Separate static marketing site                        | Deployment, structure                      |
| [0020](0020-backup-and-recovery.md)           | Backup and recovery distinct from export              | Data governance                            |

### Superseded

| #                                               | Title                                   | Superseded by                                                                           |
| ----------------------------------------------- | --------------------------------------- | --------------------------------------------------------------------------------------- |
| [0010](0010-local-installation-architecture.md) | Local installation as the first release | [ADR-0014](0014-hybrid-deployment.md) — deployment strategy only; local detail retained |
| [0014](0014-hybrid-deployment.md)               | Hybrid deployment: hosted default       | [ADR-0021](0021-local-first-product-direction.md) — local-first only                    |
| [0015](0015-dual-dialect-persistence.md)        | SQLite local, PostgreSQL hosted         | [ADR-0021](0021-local-first-product-direction.md) — SQLite only                         |
| [0016](0016-identity-seam.md)                   | One identity seam, two modes            | [ADR-0021](0021-local-first-product-direction.md) — no accounts                         |

## Open questions without a record

| Question                                                      | Where tracked                                                                                                              |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Release sequencing: after M3 or after M5 (D3)                 | [requirements §11.2](../product/requirements.md#112-decisions-still-open)                                                  |
| Teaching model depth (D6)                                     | [requirements §11.2](../product/requirements.md#112-decisions-still-open)                                                  |
| Naming of the final stage (D10)                               | [requirements §11.2](../product/requirements.md#112-decisions-still-open)                                                  |
| Deletion recovery period, if any (D8a)                        | [ADR-0019](0019-retention-and-deletion.md), [requirements](../product/requirements.md#d8a--deletion-recovery-period--open) |
| Hosted in MVP or immediately after (DEP-1)                    | [deployment §7.8](../architecture/deployment-architecture.md#78-sequencing-options)                                        |
| Hosting platform (DEP-2)                                      | [deployment](../architecture/deployment-architecture.md#8-open-deployment-decisions)                                       |
| Hosted authentication mechanism (DEP-3)                       | [deployment](../architecture/deployment-architecture.md#8-open-deployment-decisions)                                       |
| Hosted key persistence default (DEP-4)                        | [deployment](../architecture/deployment-architecture.md#8-open-deployment-decisions)                                       |
| Hosting platform (DEP-2) — cost evidence, recommendation only | [deployment §7](../architecture/deployment-architecture.md#7-hosting-cost-and-operational-analysis)                        |
| Free-tier limits (DEP-5)                                      | [deployment](../architecture/deployment-architecture.md#8-open-deployment-decisions)                                       |
| Default AI provider                                           | [ai-architecture](../architecture/ai-architecture.md#12-open-ai-decisions)                                                 |
| Workspace tooling record                                      | [implementation readiness](../architecture/implementation-readiness.md)                                                    |
| MIT licence copyright line                                    | [LICENSE](../../LICENSE)                                                                                                   |
