# Security policy

How to report a vulnerability in FORGE, and what to expect afterwards.

## Supported versions

FORGE is **pre-release**. There is no released version and no maintained
release branch, so no version is currently receiving security support.

| Version            | Supported                              |
| ------------------ | -------------------------------------- |
| Latest `main`      | Best effort — fixes are made on `main` |
| Any tagged release | None — no release has been made        |
| Older commits      | None                                   |

This table will be replaced when the first release exists. Until then the honest
statement is: **there is no supported version, and fixes go into `main`.**

## Reporting a vulnerability

**Do not open a public issue for a security problem.** A public issue tells
everyone about the weakness before a fix exists.

Use GitHub's private vulnerability reporting: on the repository's **Security**
tab, choose **Report a vulnerability**. This opens a private advisory visible
only to the maintainer.

If private reporting is not available, contact the maintainer through GitHub
directly — for example, via their GitHub profile — rather than in a public
thread. **No security email address is published**, deliberately: an address
that is not monitored is worse than none, and inventing one would misdirect
reporters. This is recorded as an open item for the owner.

### What to include

- What the vulnerability is, and why it matters.
- The affected component (`apps/api`, `apps/web`, `apps/site`, a package) and
  the commit you tested.
- Steps to reproduce, as precisely as you can.
- The impact you believe it has.
- Any suggested fix or mitigation.

Do not include real user data, real credentials, or other people's personal
information. Use synthetic values in reproduction steps.

## What to expect

| Stage                                                            | Target                                        |
| ---------------------------------------------------------------- | --------------------------------------------- |
| Acknowledgement of your report                                   | Within 7 days                                 |
| Initial assessment (is it a vulnerability, what is the severity) | Within 14 days                                |
| Fix or documented mitigation for a confirmed issue               | Depends on severity; discussed with you       |
| Public disclosure                                                | Coordinated with you after a fix is available |

These are targets, not guarantees: the project has a single maintainer. If you
have had no response in 14 days, it is reasonable to follow up.

We will credit you in the advisory when a fix is published, unless you ask us
not to.

## Scope

**In scope:**

- The API in `apps/api`, including authentication, authorisation, request
  handling, and data storage.
- The developer application in `apps/web`.
- The marketing site in `apps/site`.
- The shared packages in `packages/`.

**Out of scope:**

- Vulnerabilities in third-party dependencies that are already publicly known
  and have an upstream fix. Report those upstream; a Dependabot alert is
  sufficient here.
- Findings from automated scanners submitted without a demonstrated impact.
- Denial of service through unrealistic resource exhaustion on a local,
  single-user deployment.
- Social engineering, and anything requiring access to a maintainer's machine
  or accounts.
- Missing security headers on the static marketing site, unless you can show a
  concrete consequence.

## Security practices in this repository

- Dependencies are installed from a committed lockfile.
- CI runs the full test suite, including an integration suite that speaks raw
  HTTP to the compiled API.
- Configuration and secrets are not committed; `.gitignore` excludes local
  environment files.
- Security-relevant changes use the `security/` branch prefix, so they are
  visible in review history.

## A note on AI-assisted contributions

AI assistance is permitted; accountability is not delegatable. A contributor
who submits a change is responsible for its security properties whether or not
a model helped write it. Reviewing AI-generated code for injection, unsafe
deserialisation, path traversal and authentication mistakes is the submitter's
job.
