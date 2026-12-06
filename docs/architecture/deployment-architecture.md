# Deployment architecture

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

| Model | A new user must |
| --- | --- |
| Hosted only | Sign up, choose a provider, paste a key, start working |
| Local only | Install Node, clone the repo, configure `.env`, run migrations, start two processes, open localhost |
| **Hybrid** | **Sign up and start working** (default); or install, if they prefer control |

The local-only path is a genuine barrier: it asks a developer to become the
administrator of FORGE before using it. The hosted default removes that
entirely, which is the stated goal.

### 3.2 Infrastructure and operating cost

| Model | Fixed cost | Marginal cost |
| --- | --- | --- |
| Hosted only | Always-on application + database | Storage and bandwidth per user |
| Local only | Zero | Zero |
| **Hybrid** | One small application instance + managed Postgres | Storage per hosted user; zero for local users |

Hosted cost is modest at MVP scale (a small managed Postgres plus one
application container) and does not grow with local users, who are free. The
key economic decision is that **users bring their own AI keys** (ADR-0017), so
FORGE's cost is infrastructure, not model inference.

### 3.3 Privacy and security

| Model | Posture |
| --- | --- |
| Hosted only | All content on FORGE infrastructure; trust required; keys must be encrypted or session-only |
| Local only | Strongest: content never leaves the machine except the AI call |
| **Hybrid** | User chooses; hosted users get clear disclosure and encrypted keys |

Hybrid preserves the strongest available posture for users who want it, rather
than forcing one trade-off on everyone.

### 3.4 Persistence and recovery

| Model | Story |
| --- | --- |
| Hosted only | Managed backups, standard point-in-time recovery |
| Local only | File plus export; the user is the operator, so recovery depends on their discipline |
| **Hybrid** | Hosted gets managed recovery; local gets documented backup plus the export bundle |

Export and import (ADR-0012) unify the user-facing story: a user can move
between deployments with the same artifact.

### 3.5 AI provider key handling

| Model | Keys live |
| --- | --- |
| Hosted only | Server-side, encrypted per user (or session-only) |
| Local only | Environment or process memory |
| **Hybrid** | Same, per deployment, behind one configuration model (ADR-0017) |

Hybrid is what makes BYOK coherent: two storage modes, one model, one UI.

### 3.6 Multi-user implications

| Model | Work required |
| --- | --- |
| Hosted only | Accounts, tenancy, isolation **from day one** |
| Local only | None |
| **Hybrid** | Accounts for hosted, none for local, behind one interface (ADR-0016) |

This is the sharpest cost of hybrid, and the reason ADR-0016 insists on a
single authorisation seam: the risk is not the work, it is two drifting
authorisation paths.

### 3.7 Maintenance burden

| Model | Burden |
| --- | --- |
| Hosted only | One target, but operational duty forever |
| Local only | One target, but support for every user's environment |
| **Hybrid** | Two targets **if** they share one application; two products otherwise |

The mitigation is structural: CI runs both dialects and both identity modes
from the first commit, so "two targets" means two configurations in a matrix,
not two codebases.

### 3.8 Future scalability

Hosted scales conventionally: more instances, a managed database, a CDN.
Local scales with the user's machine, which is correct for one user. Nothing
about hybrid blocks later scale.

## 4. Comparison summary

| Criterion | Hosted only | Local only | Hybrid |
| --- | --- | --- | --- |
| Onboarding | ●●● | ○○○ | ●●● |
| Operating cost | ●○○ | ●●● | ●●○ |
| Privacy | ●○○ | ●●● | ●●● |
| Recovery | ●●● | ●○○ | ●●● |
| Key handling | ●●○ | ●●● | ●●● |
| Multi-user work | ○○○ (huge) | ●●● (none) | ●●○ |
| Maintenance | ●●○ | ●●● | ●●○ |
| Scalability | ●●● | ○○○ | ●●● |

Hybrid wins overall and loses only on maintenance — the cost this
architecture is specifically designed to contain.

## 5. How the two deployments stay one product

| Invariant | Enforcement |
| --- | --- |
| Same domain logic | One `apps/api`; no deployment conditionals in modules |
| Same API contract | One `/v1` surface; clients cannot tell which deployment they speak to |
| Same AI pipeline | One orchestration module; adapters differ, validation does not |
| Same UI | One `apps/web`; feature parity by construction |
| Same export format | One generator; identical output from both |
| Behavioural parity of persistence | One repository contract test suite, run against SQLite and PostgreSQL in CI |
| One authorisation model | One `IdentityProvider` interface; two small implementations |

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

| Setting | Local | Hosted |
| --- | --- | --- |
| `DATABASE_DRIVER` | `sqlite` | `postgres` |
| `IDENTITY_MODE` | `installation` | `accounts` |
| `PUBLIC_ORIGIN` | `http://localhost:3000` | hosted domain |
| `KEY_STORAGE` | `env` or `session` | `encrypted` or `session` |
| `BIND_ADDRESS` | `127.0.0.1` | `0.0.0.0` behind proxy |

Startup validates the combination and refuses to start on an invalid or
insecure pairing (for example `IDENTITY_MODE=installation` with
`BIND_ADDRESS=0.0.0.0`).

## 7. Hosting cost and operational analysis

Hosted access is the primary experience, so hosting must be affordable for an
unfunded open-source project. The numbers below are **published list prices
checked in December 2026**, not estimates invented here. Prices change; this
table must be re-checked before any commitment.

### 7.1 What the hosted deployment actually needs

| Component | Requirement |
| --- | --- |
| Web + API | Node process serving both; sub-second responses; SSE for mentor streaming |
| Database | Managed PostgreSQL (ADR-0015) |
| Identity | Sessions for accounts (ADR-0016) |
| TLS | Automatic certificates |
| Storage | Negligible — projects are text, measured in kilobytes |

Two facts dominate the cost: **project data is tiny**, and **AI inference is
the user's cost, not FORGE's** (BYOK, ADR-0017). Hosting therefore costs
mostly compute and almost no storage.

### 7.2 Application hosting options

| Option | Monthly cost | Operational trade-off |
| --- | --- | --- |
| **Fly.io** — shared-cpu-1x, 256 MB (`iad`/`ewr`) | **≈ $2.19** per always-on machine; volume $0.15/GB-month; egress $0.02/GB (NA/EU) | Cheapest always-on container. Regional pricing varies (≈ $2.28 Amsterdam, $2.53 Frankfurt). Personal orgs receive $5/month of usage on the free plan (Nov 2026). Scales by adding machines; you run migrations yourself. |
| **Railway** — Hobby | **$5/month**, including $5 of usage; always-on services; usage metered per second beyond that | Simplest operational model with managed Postgres one click away. Idle services still bill because they stay on. Free plan sleeps after 5–10 minutes idle. |
| **Vercel** — Hobby / Pro | $0 personal non-commercial / **$20/month** Pro | Best Next.js experience, but the Hobby tier is **non-commercial only** and a hosted FORGE service would not qualify. Realistically $20/month. |
| **VPS + self-managed** (e.g. small Hetzner/DO droplet) | **≈ $4–6/month** | Cheapest at scale, highest operational burden: patching, certificates, monitoring, backups are yours. Not where a solo maintainer should start. |
| **Serverless (Lambda/Cloud Run)** | Near $0 at low traffic, unpredictable above | Idle cost is excellent; streaming SSE, connection pooling to Postgres and cold starts all need care. Adds complexity not justified before there is traffic. |

### 7.3 Database options

| Option | Monthly cost | Trade-off |
| --- | --- | --- |
| **Neon** — Free | **$0**, permanent (not a trial): 100 CU-hours and 1 GB storage per project, scale-to-zero after 5 minutes, 6-hour restore window, 1 manual snapshot | Excellent for launch. No scheduled backups on free. Suspend on quota exhaustion, data retained. |
| **Neon** — Launch | Usage-based, no minimum: $0.106/CU-hour, $0.35/GB-month. Roughly **$2–3/month** at MVP traffic with scale-to-zero | Adds 7-day history, 100 snapshots, 500 GB egress. |
| **Railway Postgres** | Included in the $5 usage allowance at MVP size | Convenient if the app is on Railway; couples compute and data to one vendor. |
| **Supabase** Free | $0, shared CPU, pauses after a week of inactivity | Viable; different trade-off (pauses on inactivity rather than scaling to zero). |
| **Fly Managed Postgres** | From ≈ $4/month | Reasonable if the app is on Fly; one fewer vendor. |

### 7.4 Realistic monthly totals

| Scenario | Composition | Monthly cost |
| --- | --- | --- |
| **Launch configuration** | Fly app (256 MB) + Neon Free database + Free TLS | **$0–2.19** |
| **Small production** | Fly app (512 MB) + Neon Launch + monitoring | **≈ $5–8** |
| **Convenience configuration** | Railway Hobby (app + Postgres together) | **$5–10** |
| **VPS configuration** | Droplet + self-managed Postgres + backups | **≈ $6–12**, plus maintainer time |

### 7.5 Operational trade-offs, stated plainly

| | Managed (Fly + Neon) | Single platform (Railway) | VPS |
| --- | --- | --- | --- |
| Setup effort | Low | Lowest | High |
| Vendor count | Two | One | One |
| Database backups | Neon free has **no scheduled backups**; snapshots are manual | Managed | **Yours** |
| Scale-to-zero | Neon yes, Fly optional | No | No |
| Patching / OS | None | None | **Yours** |
| Exit cost | Low — plain Postgres, containerised app | Low | Low |
| Ceiling before rework | Thousands of users | Hundreds | Depends entirely on effort |

**The honest summary:** a hosted FORGE can run for **$0–2 per month at
launch** and **under $10 per month** well beyond validation. Hosting is not
expensive. It is *unbounded in the maintainer's time* — accounts, security
updates, incident response, abuse handling and support are ongoing
commitments, and those do not appear on a billing page.

### 7.6 Sequencing options

Both are viable on cost. The difference is what M2 delivers.

| Option | M2 scope | Time to hosted | Risk |
| --- | --- | --- | --- |
| **(a) Hosted in MVP** | Repository seam + dialect abstraction + **accounts + hosting + PostgreSQL in CI** | Immediate at release | M2 grows substantially; the core loop is validated later, and identity/tenancy are designed before the product has been used |
| **(b) Seams in M2, hosting next milestone** | Repository seam + dialect abstraction + local deployment; accounts and hosting follow immediately | One milestone later | Hosted experience is the primary one but arrives second; two release cycles to the full product |

**Recommendation: (b) — but as a tightly sequenced second step, not a distant
aspiration.** The seam is where the cost lives; building it before accounts is
cheap, retrofitting it afterwards is expensive. Deferring the *deployment*
preserves the seam; deferring the *seam* would not.

This recommendation is **not** a claim that hosting should wait indefinitely.
Hosting is the primary experience and should follow the moment the loop is
demonstrated — the monthly cost is low enough that the decision is about
maintainer capacity, not money.

**This is decision DEP-1 and requires founder approval.**

## 8. Open deployment decisions

| # | Decision | Options | Recommendation |
| --- | --- | --- | --- |
| **DEP-1** | **Hosted in the MVP release, or the milestone immediately after** | (a) in MVP; (b) immediately after | (b) — see §7.6; a sequencing choice, not a deferral of hosting |
| DEP-2 | Hosting platform | (a) Fly.io + Neon (~$2–5/mo); (b) Railway ($5–10/mo, one vendor); (c) VPS (~$4–6/mo, high effort); (d) serverless | (a) — lowest cost with managed operations; evidence in §7 |
| DEP-3 | Hosted auth mechanism | (a) passwordless email; (b) OAuth via GitHub/Google; (c) both | (c) eventually, (b) first — the audience already has GitHub accounts |
| DEP-4 | Key persistence for hosted users | (a) session-only; (b) encrypted at rest; (c) both | (c), defaulting to session-only |
| DEP-5 | Free-tier limits | (a) unlimited hosted; (b) project caps; (c) storage caps | (b) or (c) if abuse appears; no limits until it is a real problem |

These require founder input; none blocks M2 seam work.
