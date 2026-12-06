# Decision records

This directory holds the records of significant product and technical
decisions for FORGE. A decision record captures what was decided, why, and
with what consequences, so contributors do not have to reconstruct reasoning
from commit history or chat.

## How decisions are recorded

- Create one file per decision, named `NNNN-short-title.md`, where `NNNN` is
  the next sequential number (for example `0001-repository-structure.md`).
- Use this template:

  ```markdown
  # NNNN — Title

  - Status: Confirmed | Proposed | Superseded by NNNN
  - Date: YYYY-MM-DD

  ## Context

  What problem or question prompted this decision?

  ## Decision

  What was decided?

  ## Consequences

  What becomes easier, harder, or constrained as a result?
  ```

- Add the new record to the index below.
- Do not rewrite a record after it is confirmed. To change a decision, write
  a new record that supersedes the old one and update both statuses.

## Status definitions

| Status | Meaning |
| --- | --- |
| **Confirmed** | Approved by the repository owner and in effect |
| **Proposed** | Under discussion; not yet in effect and must not be implemented as if decided |
| **Superseded** | Replaced by a later record (which the record links to) |
| **Open question** | A question tracked in the product or architecture docs that has no decision record yet |

Project documents use the same vocabulary: confirmed decisions, proposed
decisions, and open questions are labelled as such rather than blended
together.

## Index

| # | Title | Status |
| --- | --- | --- |
| — | Repository foundation structure (`apps/`, `packages/`, `docs/`, `assets/`) | Confirmed — established at project foundation; numbered record to be added as `0001` if the owner wishes it formalised |
| — | Brand & UI Reference v1.0 (black-and-white identity, `#536DFE` accent, Geist Sans/Mono) | Confirmed — recorded in [docs/design/brand-ui-reference.md](../design/brand-ui-reference.md) |
| — | MIT License | Proposed — file present in the repository root; copyright holder and year to be confirmed by the owner before finalising (see [LICENSE](../../LICENSE)) |
| — | Product specification: definition, journeys, MVP scope, mentor behaviour, requirements | Proposed — drafted in Milestone 1.1 (see [docs/product](../product/product-overview.md#specification-documents)); decisions D1–D10 in [requirements.md](../product/requirements.md#11-unresolved-product-decisions) require founder input |

No numbered decision records exist yet. The product decisions raised by the
M1.1 specification are numbered D1–D10 inside
[requirements.md](../product/requirements.md#11-unresolved-product-decisions);
they should be promoted to numbered records here once decided. Technology decisions — stack, API
style, data store, authentication, AI provider, deployment — are open
questions listed in the
[architecture overview](../architecture/architecture-overview.md) and must
become records here before implementation relies on them. The
[roadmap](../roadmap.md) sequences those decisions under M1.
