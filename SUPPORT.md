# Support

How to get help with FORGE, and where each kind of question belongs.

## Start here

- **[README](README.md)** — what FORGE is, its current status, and how to run it
  locally.
- **[docs/](docs/)** — product definition, requirements, architecture, and
  decision records.
- **[CONTRIBUTING.md](CONTRIBUTING.md)** — how to propose a change, and the
  standards a contribution must meet.

## Where to ask

| You need                                 | Use                                                                                                   |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| To report a reproducible defect          | [Open a bug report](https://github.com/CalebPiusC/forge/issues/new?template=bug_report.yml)           |
| To propose a capability or a change      | [Open a feature request](https://github.com/CalebPiusC/forge/issues/new?template=feature_request.yml) |
| Help using or understanding the project  | [Open an issue](https://github.com/CalebPiusC/forge/issues/new) describing what you are trying to do  |
| To report a **security vulnerability**   | **Do not use issues.** See [SECURITY.md](SECURITY.md)                                                 |
| To report a **code of conduct** incident | See [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) — do not post details publicly                           |

## Before opening an issue

1. **Search existing issues.** Someone may have reported it, or a decision may
   already explain why the behaviour is intentional.
2. **Check the documentation**, particularly
   [docs/decisions](docs/decisions/README.md) — many "why is it like this?"
   questions are answered there by design.
3. **Confirm what stage the project is in.** FORGE is pre-release. A capability
   that is planned but absent is not a bug; it is the roadmap. The README's
   status section is the reference.

## What support is not available

Be aware of the limits, so expectations are accurate:

- **No guaranteed response time.** The project has a single maintainer, and
  support is best-effort.
- **No commercial support, SLA, or private consulting.** None is offered.
- **No chat or community server.** No Discord, Slack, or forum exists. Do not
  infer one from a link elsewhere; if a community channel is ever created it
  will be listed in the README.
- **No email support address.** No support email is published or monitored.
- **No support for modified forks.** If you changed the code, describe the
  change in your issue; the answer may be that it is unsupported.

## Getting a useful answer

A good issue includes:

- **What you expected** and **what happened instead**.
- **Exact steps to reproduce** — the commands, in order.
- **Your environment** — OS, Node version (`node --version`), and pnpm version
  (`pnpm --version`).
- **The relevant output** — the error, the log, the stack trace. Not a
  screenshot of text where the text could have been pasted.
- **What you already tried**, so nobody repeats it.

Remove secrets, tokens, personal data, and private file paths before posting.

## Contributing instead of asking

If your question is "why does FORGE do it this way?", the answer is often a
decision record — and improving the documentation that led you to ask is itself
a welcome contribution. See [CONTRIBUTING.md](CONTRIBUTING.md).
