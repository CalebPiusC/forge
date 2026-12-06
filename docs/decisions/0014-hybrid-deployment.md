# 0014 — Hybrid deployment: hosted by default, local supported, one codebase

- **Status:** **Superseded by [ADR-0021](0021-local-first-product-direction.md)** (2026-12-06). Never approved.
  Originally proposed, superseding the deployment conclusion of ADR-0010. Kept for the
  reasoning, not as a description of current direction.
- **Date:** 2026-12-06
- **Related:** ADR-0001, ADR-0004, ADR-0009, ADR-0010, ADR-0015, ADR-0016
- **Founder-approved inputs:** hybrid architecture approved; **hosted browser
  access is the primary product experience**; local deployment must also be
  supported; SQLite approved for local deployment; local installation is not
  the only way to use FORGE.
- **Revised:** hosted release scope is not assumed. Cost evidence is in
  [deployment architecture §7](../architecture/deployment-architecture.md#7-hosting-cost-and-operational-analysis),
  and DEP-1 remains a founder decision.

## Context

ADR-0010 recommended a local installation as the first release, on the
grounds that it is cheapest to build and strongest for privacy. The founder
has accepted SQLite for local deployment but has explicitly **not** approved
local-only use, and has confirmed that requiring users to become system
administrators works against the product goal.

The relevant constraint is not "which is cheaper" but "which makes FORGE
usable by the target audience without either building two products or
trapping users in one deployment mode".

Three models were evaluated against eight criteria.

## Evaluation

| Criterion                   | (1) Hosted only                                                       | (2) Local only                                             | (3) Hybrid                                                                    |
| --------------------------- | --------------------------------------------------------------------- | ---------------------------------------------------------- | ----------------------------------------------------------------------------- |
| **Onboarding**              | Best — sign in, no install                                            | Worst — install Node, run commands, manage a database file | Best — hosted by default; local for those who want it                         |
| **Infrastructure cost**     | Highest — always-on servers, per-user storage, AI proxying            | Lowest — zero marginal cost                                | Medium — one small server for hosted; no cost for local users                 |
| **Privacy**                 | Content and keys on FORGE infrastructure; needs trust                 | Strongest — nothing leaves the machine except the AI call  | Both — user chooses                                                           |
| **Persistence & recovery**  | Central, standard backups                                             | File plus export; user is their own operator               | Hosted gets managed backup; local keeps export guarantee                      |
| **API-key handling**        | Server-side proxy; user keys must be stored encrypted or never stored | Server-side env or session memory                          | Hosted: encrypted per-user keys or bring-your-own-session; local: env/session |
| **Multi-user implications** | Requires accounts, tenancy, isolation from day one                    | None                                                       | Hosted requires accounts; local does not                                      |
| **Maintenance burden**      | One deploy target, one runtime                                        | One deploy target, many environments to support            | **Two deployment targets to test and support**                                |
| **Scalability**             | Naturally scalable                                                    | Not a scaling story                                        | Each target scales on its own terms                                           |

**Hosted only** fails the approved "users control retention" and privacy
posture for self-hosters, and forces account infrastructure before the core
loop is validated. It also makes FORGE's own AI costs a business decision
before there is any business.

**Local only** is directly rejected by the founder. It also demands that an
intermediate developer install a runtime and administer a database before
their first useful session, which contradicts the accessibility goal.

**Hybrid** satisfies both, at the price of supporting two deployment targets.
That price is manageable **only if the two targets share one application** —
which is the central design question this ADR answers.

## Decision

Adopt a **hybrid deployment model with a single codebase**.

1. **Hosted browser application is the primary experience.** A user signs in
   and starts working; no installation and no system administration.
2. **Local installation remains fully supported**, as a first-class
   deployment rather than a development-only path.
3. **Both deployments run the same applications**: the same `apps/web`, the
   same `apps/api`, the same domain modules, the same API contract.
4. **Deployment differences are confined to two seams**: the database driver
   (ADR-0015) and the identity provider (ADR-0016). Nothing else varies.
5. **The local path is supported from M2** because it is the development and
   test configuration. The hosted path's release scope is DEP-1. Infrastructure
   is estimated at **≈$9–14/month** for a credible deployment sized to the
   application's real memory needs, and **every figure is an estimate pending
   the measurements in [deployment §7.7](../architecture/deployment-architecture.md#77-hosting-claims-that-require-validation-before-commitment)**.
   The binding constraint is maintainer capacity, not spend. No platform is
   selected; Fly.io + Neon is a candidate only.

### What explicitly does not differ between deployments

To avoid "two products in one repository", the following are identical in
both modes and are treated as invariants:

- domain logic and module boundaries (ADR-0001);
- API routes, contract and error envelope (ADR-0003);
- artefact versioning and approval semantics (ADR-0005);
- AI orchestration and validation pipeline (ADR-0006, ADR-0008);
- export and import format (ADR-0012);
- UI, design tokens and accessibility guarantees.

### What does differ

| Concern          | Hosted                                              | Local                            |
| ---------------- | --------------------------------------------------- | -------------------------------- |
| Database driver  | PostgreSQL                                          | SQLite                           |
| Identity         | Accounts (session or federated)                     | Installation session (ADR-0009)  |
| Provider keys    | Server-side, encrypted per account, or session-only | Environment or session memory    |
| Backup           | Managed snapshots                                   | Documented file copy plus export |
| Network exposure | Public HTTPS                                        | Loopback                         |

## Consequences

**Positive**

- Users choose their trade-off between convenience and control, without
  choosing a different product.
- The accessibility goal is met: no system administration for the default
  path.
- Self-hosting keeps the open-source promise meaningful and preserves a
  strong privacy story.
- One codebase means every feature is tested once and available in both.

**Negative**

- Two deployment targets must be tested. Mitigated by making SQLite the
  default developer configuration and PostgreSQL the CI matrix target, so both
  are exercised on every pull request.
- Hosted operation introduces real cost and operational responsibility —
  a founder decision, not a technical one.
- Two identity modes must be maintained (ADR-0016 keeps this to one interface
  plus two small implementations).
- A hosted deployment makes the AI bill FORGE's problem unless users bring
  their own keys (ADR-0017).

**Neutral**

- SQLite is not abandoned; it is correctly scoped to local deployment rather
  than stretched into a hosted multi-tenant database.

## Alternatives considered

| Alternative                                                     | Why not chosen                                                                                                                                    |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Hosted only**                                                 | Rejected: excludes self-hosters, contradicts user-controlled retention, forces accounts before validation.                                        |
| **Local only**                                                  | Rejected by the founder; also worst onboarding for the target audience.                                                                           |
| **Two separate products** (a hosted app and a self-hosted fork) | Guarantees divergence: two domains, two validation pipelines, two sets of bugs. Explicitly the outcome this ADR exists to prevent.                |
| **Hosted now, local "later"**                                   | The local path is the development configuration; deferring it would mean shipping an untested deployment story and then retrofitting portability. |

## Revisit when

- Operating the hosted deployment proves unsustainable (cost or maintenance),
  at which point local becomes the primary path and hosting a community
  option — a reversible decision because the codebase is shared.
- A managed-service model is approved that changes the key-handling
  economics.
