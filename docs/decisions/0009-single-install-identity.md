# 0009 — Installation-scoped identity for local deployment

- **Status:** Accepted (amended by ADR-0016, then by ADR-0021)
- **Date:** 2026-12-06
- **Amendment note:** the original record assumed this was the only identity
  model. Hybrid deployment (ADR-0014) requires accounts for hosted use.
  ADR-0016 introduces a single identity interface with two implementations,
  so this record describes the **local** implementation and remains correct
  within that scope.
- **Amendment note (ADR-0021):** accounts are withdrawn, so ADR-0016 is
  superseded and the hosted implementation it introduced no longer exists.
  This record is again the **only** identity model: a per-install session
  cookie that exists for CSRF and origin protection, not authentication.
- **Related:** ADR-0004, [security architecture](../architecture/security-architecture.md)
- **Product decision:** implements D2 (single-user first release)

## Context

The first release is single-user and browser-based. The temptation is to
build accounts now "so we don't have to retrofit them". The cost of doing so
is substantial: registration, password or federated login, session
management, email verification, password reset, multi-tenancy in every query,
and a migration for existing data.

Meanwhile, the risk the brief warns against is precisely premature
multi-tenant authentication.

## Decision

For a local installation serving one operator, identity is not a meaningful
security boundary: there is exactly one user, and that user controls the
machine and the database file. Therefore:

1. **No accounts in the MVP.** A single installation serves a single
   developer.
2. **A local session** is established at startup with a per-install secret;
   the browser receives an `HttpOnly`, `SameSite=Strict` cookie. This is not
   a security boundary against the operator — it is CSRF and drive-by
   protection.
3. **Every row carries a `tenant_id`** (a fixed constant in the MVP, a real
   entity later). This is the one piece of multi-tenant shape adopted early,
   because retrofitting it is a data migration while including it costs
   nothing.
4. **The API binds to loopback by default.** Exposing an installation on a
   network is an explicit, documented opt-in with a stated warning, since
   there is no account model to protect it.
5. **Accounts arrive with a real decision.** The migration plan: introduce a
   user entity, backfill the single existing tenant to a real user, add
   authentication, and move to one tenant per account. No schema rewrite.

## Consequences

**Positive**

- Removes a large, security-sensitive surface from the MVP entirely.
- The product's core loop can be validated without identity infrastructure.
- `tenant_id` plus an API that never trusts client-supplied identity means
  the later change is additive.

**Negative**

- A user cannot use FORGE from two machines against the same project without
  export/import or running their own instance.
- Hosted use is impossible until accounts exist — which is the intended
  sequencing, not an oversight.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| **Full accounts in the MVP** | Days-to-weeks of work, high security surface, and every query becomes tenant-scoped before there is a second tenant. |
| **Third-party auth provider** | Adds a vendor dependency and external service to a local-first tool. |
| **No identity at all, no tenant column** | Cheapest, but guarantees a multi-tenant data migration later. The column costs nothing now. |

## Revisit when

- Hosting is approved.
- Any collaboration feature is approved (it requires accounts first).
