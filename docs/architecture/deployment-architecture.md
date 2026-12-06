# Deployment architecture

This document specifies how FORGE is deployed, in both approved modes, and why
the hybrid model was chosen over hosted-only and local-only.

**Status:** proposed, pending approval. Implements ADR-0014 (hybrid
deployment), ADR-0015 (dual-dialect persistence) and ADR-0016 (identity seam).
It supersedes the deployment conclusion of ADR-0010 while preserving that
record's local-deployment detail.

**Founder-approved:** SQLite for local deployment; local-only access **not**
approved; accessible browser access is a product goal.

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

## 7. Sequencing

The architecture supports hosting from M2; the **release scope** is a founder
decision.

| Option | M2 scope | Risk |
| --- | --- | --- |
| **Hosted in MVP** | Repository seam + accounts + hosting + PostgreSQL all in M2 | M2 grows substantially before the core loop is proven |
| **Hosted immediately after MVP** *(recommended)* | Repository seam + dialect abstraction + local deployment; accounts and PostgreSQL in the next milestone | Two release cycles to full accessibility |

**Recommendation: build the seams in M2, ship hosting right after.** The seam
is where all the cost lives; it is cheap to build first and expensive to
retrofit. Accounts and managed hosting are a well-understood milestone that
can follow validation without rework.

What must **not** happen is launching the hosted path without finishing it —
a half-built identity seam is worse than a clearly local product.

## 8. Open deployment decisions

| # | Decision | Options | Recommendation |
| --- | --- | --- | --- |
| DEP-1 | Hosted in MVP release, or immediately after | (a) in MVP; (b) after MVP | (b) — see §7 |
| DEP-2 | Hosting platform | (a) managed PaaS; (b) containers on a VPS; (c) serverless | (a) for lowest operational burden at MVP scale |
| DEP-3 | Hosted auth mechanism | (a) passwordless email; (b) OAuth via GitHub/Google; (c) both | (c) eventually, (b) first — the audience already has GitHub accounts |
| DEP-4 | Key persistence for hosted users | (a) session-only; (b) encrypted at rest; (c) both | (c), defaulting to session-only |
| DEP-5 | Free-tier limits | (a) unlimited hosted; (b) project caps; (c) storage caps | (b) or (c) if abuse appears; no limits until it is a real problem |

These require founder input; none blocks M2 seam work.
