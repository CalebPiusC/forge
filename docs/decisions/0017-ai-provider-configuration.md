# 0017 — Per-user AI provider configuration (narrowed to a single local user)

- **Status:** Proposed — **storage model superseded by [ADR-0026](0026-provider-credential-storage.md)**
- **Date:** 2026-12-06
- **Amendment note:** this record was written when ADR-0014 required a hosted
  deployment. [ADR-0021](0021-local-first-product-direction.md) removed hosted
  access, accounts and multi-tenancy, so §3's four-mode storage table and §4's
  envelope encryption describe storage that no longer exists. Read them as
  **superseded by ADR-0026**, which keeps two modes (environment, session) and no
  at-rest persistence. Everything else in this record remains in force and is
  unaffected: BYOK as the primary model, no resale of model access, a provider
  registry, explicit user selection, the "never returned to the browser" rule,
  the failure matrix and the cost-visibility rules. The title said "per-user";
  the product has one user, so read it as "per-installation".
- **Related:** ADR-0006, ADR-0007, ADR-0008, ADR-0021, ADR-0025, ADR-0026, ADR-0027, [AI architecture](../architecture/ai-architecture.md)
- **Founder-approved inputs:** multiple providers, configurable by the user;
  local installation and hosted access both required.

## Context

ADR-0007 established a provider abstraction and server-side key handling.
ADR-0014 now requires the same provider system to work in two deployments with
different trust models:

- **Local:** the operator owns the machine and supplies keys via environment
  or a session. There is no one to protect the key from but the operator.
- **Hosted:** many users share infrastructure. A user's key must not be
  readable by FORGE operators, other users, or an attacker who gains database
  access.

The commercial question is inseparable: if hosted FORGE provides its own model
budget, every request costs the project money, which turns an open-source tool
into a business with metering and billing before validation.

## Decision

**Bring-your-own-key is the primary model in both deployments.** Supported
providers are configured per user; FORGE does not resell model access in the
MVP.

1. **A provider registry** lists supported providers with their capabilities,
   default models and configuration fields. Adding a provider is an adapter
   plus a registry entry.
2. **Users configure their own provider** and model. There is no hidden
   default model that silently spends someone's money.
3. **Key storage differs by deployment and is explicit in the UI:**

| Mode | Storage | Encryption | Lifetime |
| --- | --- | --- | --- |
| Local, environment | Environment variable | N/A (OS-level) | Process lifetime |
| Local, session | Process memory only | N/A | Until restart |
| Hosted, session-only | Encrypted in memory for the session | Server-held key | Session |
| Hosted, persisted | Encrypted at rest, per user | Envelope encryption, server key | Until revoked |

4. **Persisted hosted keys are encrypted at rest with envelope encryption**,
   never stored in plaintext, never logged, never exported.
5. **A key is never returned to the browser after submission** — not in full,
   not partially. The UI shows only a masked fingerprint and the provider name.
6. **Model selection is explicit and recorded** on every generated artefact
   (ADR-0008), so output is accountable to the model that produced it.

## Consequences

**Positive**

- Hosted operation has no marginal AI cost to the project; the economics work
  at any scale of users.
- Users keep control of spend and provider choice, consistent with the
  product's "developer retains authority" principle.
- Supports local and hosted with one configuration model.

**Negative**

- BYOK is a real onboarding barrier: users must obtain a key before the
  mentor works. Mitigated by clear first-run guidance and a provider-agnostic
  explanation of what a key is and where to get one.
- Hosted key storage creates a serious security obligation. Encrypted,
  per-user, revocable, never displayed — and reviewed before launch.
- Organisations may eventually want centrally managed keys; that is a later
  requirement, not the MVP.

## Provider failure behaviour

| Condition | Behaviour |
| --- | --- |
| No provider configured | Clear first-run prompt; the workspace remains usable for manual work |
| Key invalid or revoked | Explicit "authentication failed" with a link to configuration; never retried blindly |
| Model unavailable | Fail visibly; do not silently substitute a different model |
| Rate limited | Report with retry-after where provided; back off, do not spin |
| Provider outage | Report and offer the option to switch provider; approved artefacts remain usable |
| Cost/usage limit reached | Report the limit, stop the operation, write nothing |

## Cost visibility

- Per-operation token usage shown after each mentor call.
- Per-project rolling usage visible in the workspace.
- Provider and model shown alongside every generated artefact.
- Dollar estimates shown only when the user has supplied pricing for their
  provider; otherwise tokens are shown without inventing prices.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| **FORGE provides its own provider budget** | Makes every hosted user a cost centre requiring metering, billing and abuse prevention before validation. Revisit only with a business model. |
| **Server-wide single key for all hosted users** | Every user shares one bill and one rate limit; abuse is unconstrained; attribution is impossible. |
| **Client-side keys** | Violates NFR-022 and prevents server-side validation of model output (ADR-0008). |
| **One mandated provider** | Contradicts the approved multi-provider direction. |

## Revisit when

- A commercial model is approved (managed keys, credits, or team billing).
- Organisation-level key management is requested.
