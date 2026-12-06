# Deployment architecture

> **Superseded in part — 2026-12-06.** This document describes the hybrid
> deployment model, in which hosted browser access was the primary experience
> and local deployment was an alternative. That model was withdrawn:
> [ADR-0021](../decisions/0021-local-first-product-direction.md) makes FORGE a
> local-first tool with no hosted user data, no accounts and SQLite as the only
> database. ADR-0014, ADR-0015 and ADR-0016 are superseded.
>
> The document is kept because its local-deployment reasoning and cost analysis
> remain informative about why the hosted model was considered. It is **not** a
> description of what FORGE now builds, and no part of it should be implemented
> without a new decision record. For the current position see
> [ADR-0021](../decisions/0021-local-first-product-direction.md) and
> [ADR-0022](../decisions/0022-workspace-and-first-increment.md).

This document specifies how FORGE is deployed, in both approved modes, and why
the hybrid model was chosen over hosted-only and local-only.

**Status:** proposed, pending approval. Implements ADR-0014 (hybrid
deployment), ADR-0015 (dual-dialect persistence) and ADR-0016 (identity seam).
It supersedes the deployment conclusion of ADR-0010 while preserving that
record's local-deployment detail.

**Founder-approved:** the hybrid model; **hosted browser access is the primary
product experience**; local deployment must also be supported; SQLite for
local deployment; local-only access explicitly not approved.

**Corrected in this revision:** an earlier draft framed hosting as most likely
deferred. Hosting is primary, and its release scope is a founder decision made
on cost evidence — not an assumption. Realistic hosting costs are in §7.

## 1. The problem with both obvious answers

A purely local installation makes an intermediate developer install a runtime,
run commands, and administer a database file before their first useful
session. That is a system-administration task, and it directly contradicts the
goal of easy access.

A purely hosted application excludes anyone who wants to run FORGE themselves,
makes FORGE's own model spend a business decision before validation, and
weakens the privacy posture the product claims.

The mistake to avoid is treating these as two products. Two deployment targets
are affordable. Two architectures are not.

## 2. The recommendation

**Hybrid, with one codebase: hosted by default, local fully supported.**

```mermaid
flowchart TB
    subgraph shared["Shared, identical in both deployments"]
        web["apps/web<br/>Next.js"]
        api["apps/api<br/>Fastify + domain modules"]
        ai["AI orchestration<br/>validation pipeline"]
        exp["Export / import<br/>Markdown + JSON"]
    end

    subgraph seams["Deployment seams (configuration only)"]
        s1["IdentityProvider"]
        s2["Repository / dialect"]
    end

    subgraph hosted["Hosted deployment"]
        h1["Accounts session"]
        h2[("PostgreSQL")]
        h3["Managed TLS, edge"]
    end

    subgraph local["Local deployment"]
        l1["Installation session"]
        l2[("SQLite file")]
        l3["Loopback 127.0.0.1"]
    end

    web --> api
    api --> ai
    api --> exp
    api --> s1
    api --> s2
    s1 -.-> h1
    s1 -.-> l1
    s2 -.-> h2
    s2 -.-> l2

    classDef seam fill:#fff4e5,stroke:#b26b00,stroke-width:2px
    class s1,s2 seam
```

The orange boxes are the **only** places where deployment mode is observable.
Everything else is shared code with identical behaviour.

## 3. Evaluation of the three options

### 3.1 Onboarding and accessibility

| Model       | A new user must                                                                                     |
| ----------- | --------------------------------------------------------------------------------------------------- |
| Hosted only | Sign up, choose a provider, paste a key, start working                                              |
| Local only  | Install Node, clone the repo, configure `.env`, run migrations, start two processes, open localhost |
| **Hybrid**  | **Sign up and start working** (default); or install, if they prefer control                         |

The local-only path is a genuine barrier: it asks a developer to become the
administrator of FORGE before using it. The hosted default removes that
entirely, which is the stated goal.

### 3.2 Infrastructure and operating cost

| Model       | Fixed cost                                        | Marginal cost                                 |
| ----------- | ------------------------------------------------- | --------------------------------------------- |
| Hosted only | Always-on application + database                  | Storage and bandwidth per user                |
| Local only  | Zero                                              | Zero                                          |
| **Hybrid**  | One small application instance + managed Postgres | Storage per hosted user; zero for local users |

Hosted cost is modest at MVP scale (a small managed Postgres plus one
application container) and does not grow with local users, who are free. The
key economic decision is that **users bring their own AI keys** (ADR-0017), so
FORGE's cost is infrastructure, not model inference.

### 3.3 Privacy and security

| Model       | Posture                                                                                     |
| ----------- | ------------------------------------------------------------------------------------------- |
| Hosted only | All content on FORGE infrastructure; trust required; keys must be encrypted or session-only |
| Local only  | Strongest: content never leaves the machine except the AI call                              |
| **Hybrid**  | User chooses; hosted users get clear disclosure and encrypted keys                          |

Hybrid preserves the strongest available posture for users who want it, rather
than forcing one trade-off on everyone.

### 3.4 Persistence and recovery

| Model       | Story                                                                               |
| ----------- | ----------------------------------------------------------------------------------- |
| Hosted only | Managed backups, standard point-in-time recovery                                    |
| Local only  | File plus export; the user is the operator, so recovery depends on their discipline |
| **Hybrid**  | Hosted gets managed recovery; local gets documented backup plus the export bundle   |

Export and import (ADR-0012) unify the user-facing story: a user can move
between deployments with the same artifact.

### 3.5 AI provider key handling

| Model       | Keys live                                                       |
| ----------- | --------------------------------------------------------------- |
| Hosted only | Server-side, encrypted per user (or session-only)               |
| Local only  | Environment or process memory                                   |
| **Hybrid**  | Same, per deployment, behind one configuration model (ADR-0017) |

Hybrid is what makes BYOK coherent: two storage modes, one model, one UI.

### 3.6 Multi-user implications

| Model       | Work required                                                        |
| ----------- | -------------------------------------------------------------------- |
| Hosted only | Accounts, tenancy, isolation **from day one**                        |
| Local only  | None                                                                 |
| **Hybrid**  | Accounts for hosted, none for local, behind one interface (ADR-0016) |

This is the sharpest cost of hybrid, and the reason ADR-0016 insists on a
single authorisation seam: the risk is not the work, it is two drifting
authorisation paths.

### 3.7 Maintenance burden

| Model       | Burden                                                                |
| ----------- | --------------------------------------------------------------------- |
| Hosted only | One target, but operational duty forever                              |
| Local only  | One target, but support for every user's environment                  |
| **Hybrid**  | Two targets **if** they share one application; two products otherwise |

The mitigation is structural: CI runs both dialects and both identity modes
from the first commit, so "two targets" means two configurations in a matrix,
not two codebases.

### 3.8 Future scalability

Hosted scales conventionally: more instances, a managed database, a CDN.
Local scales with the user's machine, which is correct for one user. Nothing
about hybrid blocks later scale.

## 4. Comparison summary

| Criterion       | Hosted only | Local only | Hybrid |
| --------------- | ----------- | ---------- | ------ |
| Onboarding      | ●●●         | ○○○        | ●●●    |
| Operating cost  | ●○○         | ●●●        | ●●○    |
| Privacy         | ●○○         | ●●●        | ●●●    |
| Recovery        | ●●●         | ●○○        | ●●●    |
| Key handling    | ●●○         | ●●●        | ●●●    |
| Multi-user work | ○○○ (huge)  | ●●● (none) | ●●○    |
| Maintenance     | ●●○         | ●●●        | ●●○    |
| Scalability     | ●●●         | ○○○        | ●●●    |

Hybrid wins overall and loses only on maintenance — the cost this
architecture is specifically designed to contain.

## 5. How the two deployments stay one product

| Invariant                         | Enforcement                                                                 |
| --------------------------------- | --------------------------------------------------------------------------- |
| Same domain logic                 | One `apps/api`; no deployment conditionals in modules                       |
| Same API contract                 | One `/v1` surface; clients cannot tell which deployment they speak to       |
| Same AI pipeline                  | One orchestration module; adapters differ, validation does not              |
| Same UI                           | One `apps/web`; feature parity by construction                              |
| Same export format                | One generator; identical output from both                                   |
| Behavioural parity of persistence | One repository contract test suite, run against SQLite and PostgreSQL in CI |
| One authorisation model           | One `IdentityProvider` interface; two small implementations                 |

**Anti-patterns, explicitly forbidden:**

- Deployment checks inside domain modules.
- A hosted-only feature path.
- A second set of API routes for hosted.
- Separate front ends.

## 6. Deployment topologies

### 6.1 Local

```text
developer machine
├── apps/web   (Next.js, port 3000, proxy to api)
├── apps/api   (Fastify, bound to 127.0.0.1)
├── SQLite file in a documented data directory
└── .env with provider key (git-ignored)
```

Started by one documented command. No Docker required. Data directory
documented; backup is a documented copy operation (ADR-0020).

### 6.2 Hosted

```text
edge (TLS, static assets)
└── apps/web  ── proxies ──►  apps/api (one or more instances)
                                    ├── PostgreSQL (managed)
                                    ├── encrypted per-user provider keys
                                    └── outbound calls to AI providers
```

Standard container deployment. Migrations run as a release step. Both
applications originate from the same image definitions.

### 6.3 What differs in configuration

| Setting           | Local                   | Hosted                   |
| ----------------- | ----------------------- | ------------------------ |
| `DATABASE_DRIVER` | `sqlite`                | `postgres`               |
| `IDENTITY_MODE`   | `installation`          | `accounts`               |
| `PUBLIC_ORIGIN`   | `http://localhost:3000` | hosted domain            |
| `KEY_STORAGE`     | `env` or `session`      | `encrypted` or `session` |
| `BIND_ADDRESS`    | `127.0.0.1`             | `0.0.0.0` behind proxy   |

Startup validates the combination and refuses to start on an invalid or
insecure pairing (for example `IDENTITY_MODE=installation` with
`BIND_ADDRESS=0.0.0.0`).

## 7. Hosting cost and operational analysis

Hosted access is the primary product experience, so hosting must be affordable
for an unfunded open-source project. This section does **not** select a
platform. It establishes what a hosted FORGE plausibly costs so that DEP-1
(sequencing) and DEP-2 (platform) can be decided on evidence rather than
impression.

### 7.0 How to read the numbers

Every figure below carries one of three labels. They are **not**
interchangeable.

| Label                          | Meaning                                                                                   | Binding?                                 |
| ------------------------------ | ----------------------------------------------------------------------------------------- | ---------------------------------------- |
| **Published**                  | A rate taken from the provider's public pricing page, checked in December 2026            | No — prices change without notice        |
| **Usage estimate**             | A computed figure: published rate × assumed usage. The estimate depends on the assumption | No — it is an estimate about _our_ usage |
| **Illustrative configuration** | A named combination of components, priced to show order of magnitude                      | No — it is a scenario, not a quote       |

No figure in this document is a commitment, a budget, or a quote. Rates were
checked in December 2026 and **must be re-checked before any decision is made
on them**. Provider free tiers change terms frequently — Fly.io reintroduced a
free allowance in November 2026, for example, and Vercel's Hobby terms
restrict commercial use.

### 7.1 What the hosted deployment actually needs

| Component          | Requirement                                                            |
| ------------------ | ---------------------------------------------------------------------- |
| Web + API          | Node processes serving the workspace and API; SSE for mentor streaming |
| Database           | Managed PostgreSQL (ADR-0015)                                          |
| Identity           | Sessions for accounts (ADR-0016)                                       |
| TLS                | Automatic certificates                                                 |
| Persistent storage | Project text — small, but not zero (see 7.3)                           |
| **Memory**         | **The binding constraint — see 7.2**                                   |

### 7.2 Memory: why 256 MB is not assumed sufficient

An earlier draft priced a 256 MB machine as though it were the production
host. It is not, and the earlier text should not have implied it. Published
operating experience for this stack:

- **Next.js production server:** commonly **200–300 MB resident** with no
  traffic, and it climbs with route count and concurrent renders. Guidance
  from hosting write-ups converges on **512 MB as tight and 1 GB as
  comfortable** for a small app.
- **Next.js build:** peaks at roughly **1.5–3 GB** for a typical app — a build
  that must happen in CI or on a larger machine, **not** on the runtime host.
- **Fastify:** small, but it is a second Node process. Two Node processes on
  one machine share the total.

**Consequence:** a 256 MB machine is adequate for a prototype or a personal
single-user instance, and **is not a credible production host for FORGE** once
the web app and API run together. The realistic production floor is **512 MB,
with 1 GB the comfortable target** — and the recommendation below is priced
accordingly.

This is an _estimate from published operating experience_, not a measurement
of FORGE, which does not exist yet. **M2 must record actual resident memory
from a built application before any hosting configuration is treated as
sized.** The figure is recorded in 7.7 as a validation task, not an assumption
to be trusted.

### 7.3 Application hosting: published rates

| Option                           | Published rate (Dec 2026)                                                                   | Label     |
| -------------------------------- | ------------------------------------------------------------------------------------------- | --------- |
| **Fly.io** shared-cpu-1x, 256 MB | $2.19/month, always-on (`iad`/`ewr`)                                                        | Published |
| **Fly.io** shared-cpu-1x, 512 MB | $4.39/month, always-on                                                                      | Published |
| **Fly.io** shared-cpu-1x, 1 GB   | $8.78/month, always-on                                                                      | Published |
| **Fly.io** volumes               | $0.15/GB-month, provisioned                                                                 | Published |
| **Fly.io** egress                | $0.02/GB North America/Europe; higher elsewhere                                             | Published |
| **Railway** Hobby                | **$5/month subscription that includes $5 of usage**; resources metered per second beyond it | Published |
| **Railway** resource rates       | RAM $10/GB-month; CPU $20/vCPU-month; egress $0.05/GB; volume $0.15/GB-month                | Published |
| **Vercel** Hobby / Pro           | $0 personal **non-commercial** / $20/month Pro                                              | Published |
| **VPS** (small droplet)          | ≈ $4–6/month for 1–2 GB RAM                                                                 | Published |

**Railway is not a flat $5 hosting price.** The $5 is a subscription fee that
includes $5 of metered usage. A web process and a database can exceed it:
Railway's own worked example has an always-on app at roughly $10/month in
usage alone. Published rates make the real range **$5–15/month** depending on
what runs there.

### 7.4 Database: published rates and estimates

| Option                   | Published rate                                             | Usage estimate                                                                                                                            | Label                                                          |
| ------------------------ | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| **Neon** Free            | $0/month — a **permanent plan with quotas**, not a trial   | $0, provided quotas hold: 100 CU-hours/project, 1 GB storage/project, scale-to-zero after 5 min, 6-hour restore, **no scheduled backups** | Published terms; $0 is a plan price, not a guarantee for FORGE |
| **Neon** Launch          | $0.106/CU-hour compute; $0.35/GB-month storage; no minimum | ≈ $2–3/month at low traffic with scale-to-zero                                                                                            | Published rates + **usage estimate**                           |
| **Railway** Postgres     | Same resource rates as 7.3                                 | Sits inside the $5 included usage at small size                                                                                           | Published + usage estimate                                     |
| **Supabase** Free        | $0                                                         | Pauses after ~1 week of inactivity                                                                                                        | Published terms                                                |
| **Fly** Managed Postgres | From ≈ $4/month                                            | ≈ $4+/month                                                                                                                               | Published                                                      |

**Neon Free is a quota, not a price guarantee.** If FORGE exceeds 100 CU-hours
or 1 GB in a project, compute suspends until the period resets or the project
upgrades; data is retained. That is a **user-visible outage**, and it is the
central operational risk of building on a free tier. The $2–3/month Launch
figure is an _estimate_ that depends on the scale-to-zero assumption holding.

### 7.5 Illustrative configurations — full stack, not one line item

Each row is a complete deployment including application compute, persistent
storage and network transfer. **No row is a quote.**

| Configuration           | Composition (server-side rates)                          | Estimate/month | Label                      |
| ----------------------- | -------------------------------------------------------- | -------------- | -------------------------- |
| **A. Minimum credible** | Fly 1 GB app + 1 GB volume + ~20 GB egress + Neon Free   | **≈ $9.20**    | Illustrative configuration |
| **B. Comfortable**      | Fly 1 GB app + 2 GB volume + ~50 GB egress + Neon Launch | **≈ $12–14**   | Illustrative configuration |
| **C. Single-vendor**    | Railway Hobby (app + Postgres)                           | **$5–15**      | Illustrative configuration |
| **D. VPS**              | 2 GB droplet + self-managed Postgres                     | **≈ $6–12**    | Illustrative configuration |

Configuration A in detail, so the arithmetic is inspectable:

| Line                              | Rate               | Amount      |
| --------------------------------- | ------------------ | ----------- |
| Fly shared-cpu-1x 1 GB, always-on | $8.78/month        | $8.78       |
| Fly volume, 1 GB provisioned      | $0.15/GB-month     | $0.15       |
| Egress, ~20 GB to NA/EU           | $0.02/GB           | $0.40       |
| Neon Free                         | $0 (quota-limited) | $0.00       |
| **Total**                         |                    | **≈ $9.33** |

Note what the earlier draft got wrong: quoting $2.19 for a 256 MB machine
omitted the memory the application actually needs, the volume, and egress.
**Honest scale is roughly $9–14/month for a credible production deployment**,
not $0–2. That remains affordable for an open-source project — but it is the
real number, and presenting the smallest available machine as the production
cost understated it by a factor of four.

### 7.6 Infrastructure spend versus operational responsibility

These are different costs and conflating them produces bad decisions.

|                       | Infrastructure spend                 | Operational responsibility                                                                                                                                                             |
| --------------------- | ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **What it is**        | Money paid to providers              | Maintainer time and risk                                                                                                                                                               |
| **Scale**             | **≈ $9–14/month** (7.5)              | **Unbounded**                                                                                                                                                                          |
| **Includes**          | Compute, storage, transfer, database | Account system & auth, security patching, incident response, abuse handling, backup verification, cost monitoring, on-call, user support, privacy/GDPR obligations, uptime expectation |
| **Grows with**        | Users and traffic, slowly            | Users, incidents, and age of the system                                                                                                                                                |
| **Can be reduced by** | Free tiers, scale-to-zero            | Nothing — it is inherent to hosting                                                                                                                                                    |
| **Who bears it**      | The project                          | The maintainer, personally                                                                                                                                                             |

**The decisive point for DEP-1:** at $9–14/month, infrastructure is not the
binding constraint on a hosted FORGE. **Maintainer capacity is.** Hosting is
cheap to rent and expensive to own. A hosted service implies promises —
uptime, data safety, security response — that a solo maintainer must keep.

This does not argue against hosting. It argues for hosting _after_ the core
loop is validated, so the maintenance burden begins against a product already
known to be worth maintaining.

### 7.7 Hosting claims that require validation before commitment

| Claim                                                              | How to validate                                                           | When       |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------- | ---------- |
| Actual resident memory of the built application                    | Record RSS of the web and API processes after M2 delivers a working build | M2 exit    |
| SSE streaming behaves correctly behind the chosen platform's proxy | Prototype a streaming endpoint on the candidate platform                  | M2 (spike) |
| Neon scale-to-zero does not add unacceptable cold-start latency    | Measure first-query latency after idle                                    | M2/M3      |
| Free-tier quotas are sufficient for early users                    | Instrument CU-hour and storage consumption in a staging deployment        | Post-M3    |
| Egress assumption (~20–50 GB)                                      | Measure real transfer in staging                                          | Post-M3    |

Until these are measured, **every figure in this section remains an estimate.**

### 7.8 Sequencing options

Both are viable on cost. The difference is what M2 delivers.

| Option                                      | M2 scope                                                                                          | Time to hosted       | Risk                                                                                                                         |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------- | -------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| **(a) Hosted in MVP**                       | Repository seam + dialect abstraction + **accounts + hosting + PostgreSQL in CI**                 | Immediate at release | M2 grows substantially; the core loop is validated later, and identity/tenancy are designed before the product has been used |
| **(b) Seams in M2, hosting next milestone** | Repository seam + dialect abstraction + local deployment; accounts and hosting follow immediately | One milestone later  | Hosted experience is the primary one but arrives second                                                                      |

**Recommendation: (b) — as a tightly sequenced second step, not a distant
aspiration.** The seam is where the engineering cost lives; building it before
accounts is cheap, retrofitting it afterwards is expensive. Deferring the
_deployment_ preserves the seam; deferring the _seam_ would not.

At ≈ $9–14/month, cost is not the reason for this recommendation. **Maintainer
capacity (7.6) is** — begin owning a hosted service once the loop it serves is
demonstrated.

**This is DEP-1 and remains a founder decision.**

## 8. Open deployment decisions

| #         | Decision                                                          | Options                                                       | Recommendation                                                                                                                                                        |
| --------- | ----------------------------------------------------------------- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **DEP-1** | **Hosted in the MVP release, or the milestone immediately after** | (a) in MVP; (b) immediately after                             | (b) — see §7.8; a sequencing choice, not a deferral of hosting                                                                                                        |
| **DEP-2** | **Hosting platform**                                              | (a) Fly.io + Neon; (b) Railway; (c) VPS; (d) serverless       | (a) is a **candidate, not a selection**: ≈$9–14/mo at assumed sizing, two vendors, managed backups on paid tiers. Requires the measurements in §7.7 before commitment |
| DEP-3     | Hosted auth mechanism                                             | (a) passwordless email; (b) OAuth via GitHub/Google; (c) both | (c) eventually, (b) first — the audience already has GitHub accounts                                                                                                  |
| DEP-4     | Key persistence for hosted users                                  | (a) session-only; (b) encrypted at rest; (c) both             | (c), defaulting to session-only                                                                                                                                       |
| DEP-5     | Free-tier limits                                                  | (a) unlimited hosted; (b) project caps; (c) storage caps      | (b) or (c) if abuse appears; no limits until it is a real problem                                                                                                     |

These require founder input; none blocks M2 seam work.
