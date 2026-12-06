# 0010 — Local installation model (superseded in part)

- **Status:** Superseded by ADR-0014 for deployment strategy; retained for its
  local-deployment detail
- **Date:** 2026-12-06
- **Supersession note:** this record proposed a local installation as *the*
  first release. The founder approved SQLite for local deployment but did not
  approve local-only access, and confirmed hosted browser access as a product
  goal. ADR-0014 replaces the deployment strategy with a hybrid model. The
  reasoning below remains accurate about the local deployment itself — privacy,
  zero cost, and the loopback trust boundary — and is preserved unedited.
- **Related:** ADR-0004, ADR-0009, [security architecture](../architecture/security-architecture.md)
- **Product decisions:** resolves the deployment half of D2; D8 (retention) and
  the hosting question remain open

## Context

A single-user browser application must run somewhere. Three models are
plausible for the MVP:

- a **hosted service** (the developer signs up, data lives on FORGE's servers);
- a **local installation** (the developer runs FORGE on their machine and
  opens it in a browser);
- a **static client** with all logic in the browser and provider keys in the
  client.

The product constraints point hard at the second: single-user, privacy
sensitive (project content goes to an AI provider only for the requested
operation), no accounts, and NFR-022's server-side key rule.

## Decision

The first release is a **local installation**: two Node processes (web and
API) started together, opened at `http://localhost`, with all data stored
locally in SQLite (ADR-0004).

1. **Distribution is a documented, reproducible start** — one command from a
   clone, or a published package that runs the same processes. Container
   packaging is optional and not an MVP requirement.
2. **The API is the trust boundary**; the web application is served in front
   of it and proxies API calls, so the browser never talks to a different
   origin. This also avoids CORS configuration and keeps cookies `SameSite`.
3. **The installation is stateful and must be treated as such:** a documented
   data directory, a documented backup, and a documented restore.
4. **Self-hosting is not a separate product.** Any future hosted offering
   runs the same applications with a managed database; hosting is a
   deployment decision, not an architecture fork.

## Consequences

**Positive**

- Privacy is structurally strong: project content and provider keys never
  leave the operator's machine except in the AI call itself.
- Zero hosting cost, which matters for an unfunded open-source project.
- The same applications deploy to a server later with no code change
  (ADR-0001, ADR-0004).

**Negative**

- Users must install and run software; this is a real adoption barrier for
  the target audience and should be measured.
- Data portability between installations depends on export (FR-006), which
  therefore becomes a higher-stakes feature than it would be in a hosted
  product.
- There is no central place to gather evaluation or telemetry data; quality
  must be measured by self-hosted runs and contributions.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| **Hosted service first** | Requires accounts, tenancy, hosting cost, privacy obligations and operational maturity before the core loop is validated. Contradicts the release sequencing in the product specification. |
| **Static client, keys in browser** | Violates NFR-022 and cannot run the citation validation pipeline reliably. |
| **Desktop application shell (Electron/Tauri)** | Better install experience, but a new packaging and release surface. Worth revisiting once the loop is validated; the architecture stays the same. |

## Revisit when

- The loop is validated and hosted access is approved.
- An installer or desktop shell would materially reduce the adoption barrier.
