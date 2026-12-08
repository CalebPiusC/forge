# Release policy

How FORGE is versioned and released. Written **before** the first release, so
that the first one is not improvised.

**Current state: no release exists.** There is no version number, no tag, and no
package published to any registry. Nothing in this document should be read as
describing a release that has happened.

## Versioning

FORGE will use [Semantic Versioning 2.0.0](https://semver.org/spec/v2.0.0.html)
once it reaches `1.0.0`.

| Stage             | Versions | Meaning                                                                            |
| ----------------- | -------- | ---------------------------------------------------------------------------------- |
| Pre-release (now) | `0.y.z`  | Unstable. Any release may break anything, and `y` increments for breaking changes. |
| Stable            | `1.y.z`  | Compatibility commitments apply; breaking changes require a major version          |

Until `1.0.0`:

- **`0.y` is the compatibility boundary.** A breaking change bumps `y`.
- **No deprecation guarantees.** Features may be removed without a cycle,
  though removals are still documented.
- **Data compatibility is not promised across `y` versions.** The local SQLite
  database may require a migration, or manual intervention, between them. Where
  that is true the release notes must say so explicitly.

`1.0.0` will be declared when the MVP capabilities in
[MVP scope](product/mvp-scope.md) are implemented, tested and usable without
hand-holding — not on a date.

### What counts as a breaking change

For a local, single-user application, "public API" means:

- **HTTP API** — endpoint paths, request and response shapes, status codes, and
  required headers.
- **Data on disk** — the SQLite schema, and the configuration it reads.
- **Configuration** — environment variables, their names, and their defaults.
- **Documented behaviour** — anything the documentation states as a guarantee.

Internal modules, component structure and styling are not public API and may
change in a minor release.

## Releases

A release is a **git tag** on `main` plus **GitHub release notes**. There is no
package registry publication at this time.

### Tag format

```text
v<major>.<minor>.<patch>
```

Example shape: `v0.1.0`. Prereleases append a SemVer prerelease identifier, for
example `v0.1.0-rc.1`.

Tags are **annotated** and **signed where the maintainer's setup allows**.

### The process

1. **`main` is green.** CI passes on the commit being released.
2. **The changelog entry is written** (see below) and merged.
3. **The version is bumped** in the relevant `package.json` files.
4. **The tag is created** on that commit and pushed: `git tag -a vX.Y.Z -m "..."`.
5. **Release notes are published** from the changelog entry, marked as
   pre-release if the version is `0.y.z`.

Releases are cut **from `main` only**. No release branch exists while the
project is pre-release.

### Immutability

**A published tag is never moved or deleted.** If a release is wrong, it is
superseded by a new patch release, not quietly rewritten. Users may have built
against the old tag, and a moved tag makes their builds unreproducible.

The one exception: a release that is found to leak a secret may be removed
entirely, with a public explanation.

## Changelog

Releases are described in `CHANGELOG.md` at the repository root, which **does not
exist yet** — it is created with the first release, not before. A changelog
pre-filled with `Unreleased` sections and no releases is noise.

The format will follow [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
with sections for Added, Changed, Deprecated, Removed, Fixed and Security.

Every entry says what changed **for the person using FORGE**, not which module
was touched. "Projects can be renamed without losing their history" is an entry;
"refactor ProjectService" is not.

## Security releases

- A security fix is released **as soon as it is ready**, ahead of any planned
  release, as a patch version.
- The release notes name the affected versions and the mitigation.
- The vulnerability is described in a GitHub security advisory, with credit to
  the reporter unless they decline it.
- See [SECURITY.md](../SECURITY.md) for reporting.

There is no supported-version matrix while the project is pre-release: fixes go
to `main` and into the next release.

## Compatibility commitments

The project commits to **honesty about what is stable**, not to premature
stability.

- Before `1.0.0`, backwards compatibility is **best effort**. Release notes
  state which breaking changes occurred and what to do about them.
- After `1.0.0`, breaking changes require a major version, with a documented
  migration path.
- **Deprecations before `1.0.0` are announced, not enforced.** After `1.0.0`
  they remain for at least one minor release.

## What this policy does not cover

- **Hosting.** No hosted instance is offered, so there is no uptime commitment.
- **Support windows.** There is no LTS and no supported-version matrix while the
  project is pre-release.
- **Package distribution.** If FORGE is ever published to a registry, its
  publication policy will be added here first.

## Open items

| #   | Open                                            | Owner                    |
| --- | ----------------------------------------------- | ------------------------ |
| R1  | Whether releases are signed, and with what key  | Owner                    |
| R2  | The version at which the pre-release stage ends | Owner, at MVP completion |
| R3  | Whether an npm package is ever published        | Owner                    |
