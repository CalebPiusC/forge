# 0021 — Local-first product direction supersedes hybrid hosting

- **Status:** Accepted (founder decision)
- **Date:** 2026-12-06
- **Supersedes:** ADR-0014 (hybrid deployment), ADR-0015 (dual-dialect persistence), ADR-0016 (identity seam)
- **Supersedes in part:** ADR-0004 (SQLite scope widens back to the whole product), ADR-0009 (the only identity model becomes the only model), ADR-0017 (provider configuration simplifies: no hosted key storage)
- **Related:** ADR-0006, ADR-0007, ADR-0012, ADR-0018, ADR-0020

## Context

Milestone 1.3 specified a hybrid product: a hosted multi-tenant deployment as
the primary experience, with local installation supported beside it. That
required PostgreSQL alongside SQLite, an identity seam across two auth modes,
and encrypted per-user provider keys — a substantial architecture serving a
commercial SaaS future.

The founder has now decided the product direction explicitly: **FORGE is an
open-source, local-first software engineering tool, built primarily for
personal use and published for other developers.** Not a commercial SaaS
platform.

This is a narrowing decision, not a reversal of the product's purpose. The
engineering journey, the mentor, the approval model and the quality bar are
unchanged. What disappears is the multi-tenant, multi-deployment apparatus
that existed to support a business model the project is not pursuing.

Three architectural consequences follow directly, and they are why this record
supersedes rather than amends the earlier decisions: the hosted deployment is
gone, so PostgreSQL has no role; with one deployment there is nothing for an
identity seam to span; and with no hosted keys there is nothing to encrypt at
rest.

## Decision

**FORGE is local-first, single-user, and account-free.**

### Confirmed scope

| Area                 | Decision                                                                      |
| -------------------- | ----------------------------------------------------------------------------- |
| Product model        | Open-source local-first tool; personal use first, public for other developers |
| Users                | Single-user experience                                                        |
| Persistence          | **SQLite** for all application data — the only store                          |
| Accounts             | None. No registration, no sessions, no auth                                   |
| Hosting of user data | None. No hosted PostgreSQL, no cloud sync                                     |
| AI                   | Multiple configurable providers, bring-your-own-key                           |
| Portability          | Markdown + JSON export/import                                                 |
| Public web presence  | A **static marketing site on Vercel** — no server, no user data               |
| Licence              | MIT                                                                           |

### Explicitly out of scope

Subscription plans and billing; multi-tenancy; team management; hosted user
databases; complex cloud infrastructure; enterprise features. These are not
"deferred to a later milestone" — they are **not the product**.

### What this changes architecturally

1. **SQLite is the system of record, without a second dialect.** The repository
   layer from ADR-0004 stays because it makes the domain testable and keeps SQL
   out of business logic — not because a second dialect might arrive. No
   PostgreSQL work, no dual-dialect contract matrix.
2. **Identity collapses to one model.** The installation is the identity. The
   `IdentityProvider` interface from ADR-0016 is replaced by the simpler
   arrangement already specified in ADR-0009: a per-install session cookie that
   exists for CSRF and origin protection, not user authentication.
3. **`tenant_id` is removed from the schema.** It existed solely to make a
   future multi-tenant migration cheap. With multi-tenancy out of scope, the
   column is dead weight on every row and every query.
4. **Provider keys are environment- or session-scoped only** (ADR-0017's two
   local modes). No at-rest encryption, no per-user key vault.
5. **The API remains.** `apps/api` still owns domain logic, and the web app
   still calls it over HTTP. This is retained deliberately — see below.

### The API is retained, and why

The brief permits "API/application boundaries only where genuinely needed".
The boundary earns its place for three reasons that survive the narrowed
product:

- **The mentor must not be able to approve.** ADR-0006's guarantee is enforced
  by giving the AI orchestration module an interface with no approval
  capability. That is a server-side constraint; a browser-only application
  would move the same logic into code the user (and any injected content) can
  inspect and bypass.
- **Provider keys must not reach the browser** (NFR-022). A client-only
  application cannot satisfy this.
- **Export, versioning and traceability are domain operations** with their own
  tests; isolating them from rendering keeps them testable without a browser.

What is _not_ retained: background job infrastructure, message queues, service
decomposition, and any abstraction that only existed to serve hosting.

### Deployment

| Surface         | Where                  | What it contains                                                    |
| --------------- | ---------------------- | ------------------------------------------------------------------- |
| Marketing site  | **Vercel**, static     | Public description of FORGE; no user data, no server runtime needed |
| The application | **The user's machine** | Web + API processes, SQLite file, provider key in local environment |

Vercel hosts the _public face of the project_, not the product. This keeps the
approved Vercel deployment while remaining consistent with no hosted user data.

## Consequences

**Positive**

- Substantially smaller MVP: no accounts, no tenancy, no second database, no
  key encryption, no backup window negotiation with a provider.
- A stronger privacy position: project content never leaves the machine except
  in the AI call the user explicitly triggers.
- Zero hosting cost and zero operational duty for user data.
- Fewer moving parts to test, and one configuration to document.

**Negative**

- Users must install and run software; some will not. This is accepted as the
  cost of the chosen model.
- No cross-device sync; the export bundle is the transfer mechanism
  (ADR-0012), which makes export a load-bearing feature rather than a
  convenience.
- The project forgoes the hosted adoption path that the previous architecture
  was built around.

**Neutral**

- The Vercel deployment remains, scoped to a static marketing site.

## Alternatives considered

| Alternative                                        | Why not chosen                                                                                                                           |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| **Keep hybrid architecture, implement only local** | Leaves PostgreSQL plumbing, an identity seam and key encryption in the codebase serving nobody. Dead abstraction is a maintenance tax.   |
| **Drop the API and go fully client-side**          | Fastest to ship, but moves approval enforcement and provider keys into the browser, breaking the two guarantees the product is built on. |
| **Serverless functions on Vercel for the API**     | A hosted API implies hosted user data, which is explicitly out of scope.                                                                 |

## Revisit when

- A hosted offering is reconsidered as a **separate product** with its own
  record. It would not be a redeployment of this codebase without design work.
- Cross-device sync is requested; that is a sync design, not a hosting change.
