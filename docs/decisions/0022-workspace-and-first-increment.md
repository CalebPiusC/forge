# 0022 — Workspace structure and the first runnable increment

- Status: Accepted
- Date: 2026-12-06
- Supersedes: nothing
- Relates to: [ADR-0004](0004-sqlite-system-of-record.md), [ADR-0021](0021-local-first-product-direction.md)

## Context

ADR-0021 set the product direction: an open-source, local-first tool, SQLite
only, no accounts, no hosted data. It did not say what the repository looks
like, how the two processes are arranged, or which driver reaches SQLite.

This record covers the choices made while building the first runnable
increment — the scaffold that produces a working local development loop. It
exists so that later contributors do not have to infer these decisions from
configuration files, and so that the reasoning is available where a choice
turned out to differ from the earlier documentation.

The constraint throughout was the first-run experience: a developer cloning
FORGE onto their own machine should reach a running application without
installing a compiler toolchain or approving build scripts.

## Decision

### Repository layout

A pnpm workspace with Turborepo, as the approved stack specified:

```
apps/web        Next.js application and the only browser-facing surface
apps/api        Fastify API, bound to loopback, owner of the database
packages/types  Domain types and Zod schemas shared by both
packages/ui     Design tokens and shared components
packages/config Shared TypeScript and tooling configuration
```

Applications depend on packages, never the reverse. `packages/types` and
`packages/ui` contain no I/O and no data fetching.

### Two processes, one direction of traffic

`apps/web` serves the browser; `apps/api` owns SQLite. The browser talks only to
`apps/web`, through its own routes, which proxy to the API over loopback. The
API is never exposed to the browser and never bound to a non-loopback address —
the second is enforced at startup in `apps/api/src/config.ts` and covered by a
test, because with no authentication a misconfigured bind would publish a
user's projects to their network.

This keeps the browser same-origin, which means no CORS configuration and no
cross-site cookie surface, and it means the API's address is a deployment detail
rather than a contract.

### `node:sqlite` as the driver

ADR-0004 decided SQLite in WAL mode; it did not decide which driver. The
built-in `node:sqlite` module is used rather than `better-sqlite3`.

The deciding factor was installation. `better-sqlite3` is a native addon: on a
clean machine it either downloads a prebuilt binary or compiles from source.
During this increment both failure modes occurred — a TLS failure fetching the
prebuilt binary, and a failed `node-gyp` compile. The build then failed even
though a later attempt produced a working binding, so `pnpm install` was not
reliably green. `node:sqlite` ships with the runtime, so installation is
deterministic and needs no approvals. For a tool whose value proposition is that
a developer runs it themselves, this is worth more than the addon's maturity.

Costs accepted: the module is still flagged experimental in Node 22 (it prints a
warning once at startup, which does not affect behaviour), and the API requires
Node ≥ 22.5. Both are recorded in `engines`, and the warning is visible rather
than suppressed. If the module's API changes, the impact is confined to
`apps/api/src/persistence/database.ts` and `projects.ts`.

This supersedes nothing. If a future Node release stabilises the module, this
choice becomes strictly better; if it is removed, the driver swap is one file.

### Schema applied from code, not a migration tool

SQL lives in `apps/api/src/persistence/schema.ts` as an ordered list, applied in
a transaction and recorded in `schema_migrations`. There is one database, one
user, and no remote deployment to coordinate — a migration framework would add
a dependency and a workflow to manage a problem that does not exist here. The
recorded version makes a later move to numbered migration files mechanical if
the schema outgrows this.

The tenant column that ADR-0009 introduced is not created. ADR-0021 removed
multi-tenancy; carrying a column that is always null would imply a requirement
that no longer exists.

### Repository interface retained

Persistence sits behind a `ProjectRepository` interface even though there is now
only one implementation and no second dialect to abstract over. The reason is
not portability: it is that domain logic can be tested without touching a
database, and every SQL statement stays in one file. The interface is a testing
and organisation boundary, not a swap-in point.

### Configuration fails closed

`loadConfig` validates the environment once and refuses to start on invalid
input, with a message naming the variable and the reason. There are no silent
fallbacks for security-relevant values.

### Deployment

No deployment is configured in this increment, and none is claimed.

ADR-0021 says the public Vercel deployment is a static marketing site. That
remains the intended direction, but it is not yet true of this repository: the
landing page currently lives in the same Next.js application as the workspace,
and the workspace routes (`/projects`, `/projects/[id]`, `/api/projects`) need
the local API and a SQLite file. Deploying that application to Vercel as it
stands would produce a site whose main pages fail at runtime — worse than no
deployment, because it looks like an outage rather than a boundary.

> **Resolved 2026-12-06.** Option 1 below was taken: the marketing site is now
> its own statically exported application in `apps/site`, recorded in
> [ADR-0023](0023-marketing-site-separation.md). The reasoning is kept because
> it explains why the deployment was not shipped in this increment.

Two routes were therefore open, and the choice was a product decision rather
than a technical one:

1. **Split the marketing site into its own application** (for example
   `apps/site`), statically rendered with no server functions, deployed to
   Vercel. The workspace stays local. This keeps one codebase, one design
   system, and a deployment that cannot misrepresent what FORGE does.
2. **Deploy the workspace itself.** This requires server-side rendering, a
   hosted database and accounts — all explicitly out of scope in ADR-0021. It
   would need that record superseded before any work starts.

Option 1 was recommended, and is now implemented in ADR-0023. It was
deliberately not part of this increment, because the increment's purpose was to
prove the local loop, and adding a second application then would have broadened
the change before the first one had been reviewed.

## Consequences

Easier: clean install on any machine with a supported Node; no native build
step in CI; a browser surface that cannot accidentally reach the API; SQL
confined to two files; tests that construct an isolated database per case.

Harder: the API cannot be used from another machine, by design, so a future
remote or multi-device feature would need a decision and not a configuration
change. The experimental warning will appear on every start until Node
stabilises the module.

Constrained: no Redis, no PostgreSQL, no authentication, no hosted database.
Each would require a new record superseding ADR-0021.

## Alternatives considered

**`better-sqlite3`** — the more mature, widely used driver, with a synchronous
API close to what is written here. Rejected on installation reliability, as
described above, not on capability.

**Drizzle ORM at this stage** — the approved stack names Drizzle. It is not
introduced yet because the first increment has one table and four statements;
the ORM's value grows with the schema, and adopting it now would mean modelling
schemas it would then have to be migrated into. The hand-written statements are
written so that this can change; the decision is deferred, not reversed.

**A single Next.js process with SQLite accessed from route handlers** — fewer
moving parts, and enough for a local tool. Rejected because it would make the
database the web application's concern, contradicting the API boundary the
architecture documents specify, and it would tie schema access to Next's
server runtime.

**Deploying the API to a serverless host** — rejected as incompatible with
ADR-0021: a local database cannot run on a serverless platform, and hosted data
is out of scope.
