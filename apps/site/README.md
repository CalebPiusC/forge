# apps/site — the marketing website

The public face of FORGE: what it is, how it works, where to get it.

This is a **separate application** from the workspace in `apps/web`, on purpose.
[ADR-0021](../../docs/decisions/0021-local-first-product-direction.md) places the
public web presence on Vercel as a static site, and
[ADR-0022](../../docs/decisions/0022-workspace-and-first-increment.md) keeps the
application local. The brand reference goes further and requires the two
surfaces to be different in tone while sharing tokens, typefaces and accent
(§7). Splitting them is what makes that distinction structural rather than a
matter of discipline.

## What this application is

- Static HTML, exported at build time (`output: 'export'`).
- No database, no API, no authentication, no server functions.
- Deployable to Vercel or any static host — `out/` is the whole artefact.

## What it must never do

- **Never imply functionality that does not exist.** The landing page describes
  the direction and marks what is actually built. The status section exists for
  this reason; do not remove it while the product is incomplete.
- **Never gain a backend.** If a page needs data at request time, it does not
  belong here.
- **Never duplicate the documentation.** The docs pages link to the files in
  `docs/` on GitHub rather than rendering a second copy that can drift.

## Commands

```bash
pnpm dev:site      # from the repository root — http://localhost:3002
pnpm build:site    # static export to apps/site/out
pnpm preview:site  # serve the export on http://localhost:3003, as a host would
```

The root `pnpm dev` deliberately excludes this application. The local workspace
stays exactly two processes; the marketing site is a separate concern.

## Deploying to Vercel

Set the project's **root directory** to `apps/site`. `vercel.json` handles the
rest: it installs from the repository root (the site depends on workspace
packages) and publishes `out/`.

Nothing is required beyond that. There are no environment variables, no
secrets, and no services to connect. The site can be deployed from a fork
without touching the application.

## Updating the decision records index

`src/lib/decisions.ts` is generated from the status lines in
`docs/decisions/*.md`, so the site cannot claim a status that a record does not
have. When a record is added or its status changes, regenerate it:

```bash
node scripts/generate-decisions.mjs
```

The generator fails loudly if a record's status cannot be parsed, rather than
guessing.

## Content

All externally visible copy lives in `src/lib/content.ts`. Changing the
description of a stage or a feature means changing it in one place.
