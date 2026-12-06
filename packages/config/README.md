# packages/config — planned shared configuration

**Status: not implemented.** This directory reserves the place for
configuration shared across FORGE applications and packages. No tooling has
been selected and no configuration exists yet.

When built, this package will be the single source for shared settings and
conventions (for example build, lint, or formatting configuration), so the
applications in `apps/` do not drift apart. Secrets and local environment
values must never be committed here; see `.gitignore` and
[CONTRIBUTING.md](../../CONTRIBUTING.md).
