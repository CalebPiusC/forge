# 0013 — Integration boundaries defined now, implemented later

- **Status:** Accepted (technical boundary; repository integration explicitly deferred by the founder)
- **Date:** 2026-12-06
- **Related:** ADR-0001, ADR-0003, ADR-0007
- **Product requirements:** none in the MVP; this record constrains future work

## Context

Future integrations are likely: GitHub for repositories and issues, coding
agents in editors, additional AI providers, local models, and deployment
platforms. The MVP must not implement any of them, but it should not make them
impossible either.

The failure mode to avoid is designing for integrations the product has not
validated. The second failure mode is designing a core that they cannot
attach to.

## Decision

Define three boundaries now. Implement none of them.

| Boundary | Purpose | MVP state |
| --- | --- | --- |
| **Provider adapter** | AI providers and local models | Interface exists (ADR-0007); one adapter implemented |
| **Event journal** | Durable record of domain events (`artefact.approved`, `stage.advanced`, `task.completed`) that outward integrations can consume | Events are written; no consumers |
| **API contract** | Any client — CLI, editor, integration — speaks REST/JSON (ADR-0003) | Versioned prefix `/v1` in place |

Rules:

1. **Integrations are consumers of events or API clients, never embedded in
   the domain.** A GitHub sync must not require domain code to know about
   GitHub.
2. **No integration is an MVP dependency.** The product must be fully usable
   with no external service other than the chosen AI provider.
3. **Coding agents are not the product.** FORGE may hand a task to an agent it
   does not control, but an agent's output is untrusted input and follows the
   same validation and approval path as any other generated content
   (ADR-0006, ADR-0008).
4. **Integrations are outbound by default.** FORGE pulls no authority from an
   external system in the MVP; it only exports state to one when a future
   decision record says so.

## Consequences

**Positive**

- No integration debt in the MVP: nothing to support that users do not have.
- A future GitHub or agent integration is additive and testable in isolation.

**Negative**

- The event journal is written before anything consumes it; a small amount of
  unused infrastructure. Justified by the cost of bolting events on later.
- Some integrations will want to push data into FORGE (for example issue
  statuses). That flow requires a new decision, not an assumption.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| **Build a plugin system in the MVP** | A plugin contract designed before two real plugins is almost always wrong, and it is a security surface. |
| **No boundaries at all — integrate ad hoc later** | Cheapest today, expensive the day a repository connection needs to know which approvals happened and when. |
| **Event sourcing as the core mechanism** | Already rejected in ADR-0005; here the journal is an output, not the source of truth. |

## Revisit when

- The first real integration is approved (currently GitHub, post-MVP per the
  product specification).
