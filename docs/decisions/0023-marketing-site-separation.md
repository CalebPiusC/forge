# 0023 — A separate statically exported marketing site

- Status: Accepted
- Date: 2026-12-06
- Relates to: [ADR-0021](0021-local-first-product-direction.md), [ADR-0022](0022-workspace-and-first-increment.md)

## Context

ADR-0021 placed the public web presence on Vercel as a static marketing site
with no server and no user data. ADR-0022 recorded that this was not yet true:
the landing page lived in `apps/web` alongside the workspace, so the only
application that could be deployed was one whose main pages needed a local API
and a SQLite file.

ADR-0022 left two options open and recommended the first: split the marketing
site into its own application, or deploy the workspace itself (which would
require superseding ADR-0021). This record takes the first option.

The brand reference (§7) independently requires the marketing and application
surfaces to be deliberately different in tone while sharing tokens, typefaces
and accent. Putting them in one application makes that a matter of discipline;
splitting them makes it structural.

## Decision

`apps/site` is a second Next.js application, built with `output: 'export'`.

**It is static.** The build emits `apps/site/out/` — HTML, CSS, JS and fonts.
There is no server runtime, no API route, no database and no environment
variable. That is what makes it deployable to Vercel or any static host, and
what guarantees it cannot acquire user data.

**It shares the design system, not the code.** It consumes
`@forge/ui/tokens.css` and the same Geist typefaces, and it reads stage names
from `@forge/types` so the seven stages cannot disagree between the two
surfaces. It does not import application components or data access.

**The decision index is generated.** `scripts/generate-decisions.mjs` reads the
status line from each record in `docs/decisions/` and writes
`apps/site/src/lib/decisions.ts`. The site therefore cannot claim a record is
Accepted when it is Proposed. The generator fails on a status it cannot parse
rather than guessing, and CI runs it with `--check` so the committed index
cannot drift.

**Documentation links out instead of being duplicated.** The docs pages point at
the Markdown files on GitHub. Rendering them here would create a second copy
that drifts from the repository, which is the opposite of the point.

**The site is excluded from the root `dev` task.** `pnpm dev` still starts
exactly two processes — the API and the workspace — so the local application is
unaffected. `pnpm dev:site` and `pnpm preview:site` cover the marketing site.

## Consequences

Easier: the public site can be deployed from a fork with no configuration and
no secrets; a change to marketing copy cannot break the workspace; the
application has no public deployment path to get wrong.

Harder: two Next.js applications to maintain and upgrade. This is accepted
because they have different rendering models — one is a static export, the
other is a server-rendered local application — and merging them would mean
either a server on the deployment or a database in the browser.

Constrained: the marketing site cannot show live product data, and the
application cannot be linked to as a hosted demo. Both follow from ADR-0021.

## Alternatives considered

**Deploy `apps/web` and accept broken workspace routes** — rejected in ADR-0022.
A deployed site whose main pages fail at runtime reads as an outage.

**One application, with the marketing pages static and the workspace dynamic** —
technically possible in Next.js, but `output: 'export'` is all-or-nothing, so
this would require dropping the static export and therefore a server runtime on
the deployment. It would also put marketing and application code in one build,
which the brand reference argues against.

**A separate static-site generator (Astro, Eleventy)** — a reasonable choice for
a purely static site, and lighter. Rejected because the approved stack is
Next.js, the team already knows it, and introducing a second framework for one
application is a larger decision than this increment needs to make. It can be
revisited if the site grows.

**Duplicating the documentation into the site** — rejected. A second copy of
the docs will drift, and there is no reason for the marketing site to become a
docs host.
