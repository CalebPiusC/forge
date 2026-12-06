# Contributing to FORGE

Thank you for your interest in contributing to FORGE. This guide explains how
to get involved, the standards contributions are expected to meet, and the
workflow contributors are asked to follow.

> **Current stage:** FORGE is in its foundation stage. The repository
> contains documentation and structure only — there is no application code to
> build or run yet. Early contributions are therefore most useful in
> documentation, product definition, design, and issue discussion. Code
> contributions will follow once the technology stack is decided and recorded
> in [docs/decisions](docs/decisions/README.md).

## Ways to get involved

- **Report problems** — use the issue templates for bugs and feature
  requests (see [Reporting issues](#reporting-issues)).
- **Improve documentation** — clarify, correct, or extend the docs under
  [`docs/`](docs/). Documentation changes follow the same review process as
  code changes.
- **Discuss proposals** — product and architecture ideas that are not yet
  approved should be raised as issues first, so they can be discussed and
  recorded as decisions before implementation begins. See the status
  definitions in [docs/decisions/README.md](docs/decisions/README.md).
- **Contribute code** — once implementation begins, follow the workflow and
  conventions below.

You do not need permission to open an issue or to propose an improvement.

## Code quality expectations

- Keep changes small, focused, and limited to the stated purpose. Avoid
  unrelated refactoring in the same change.
- Write readable code and documentation that a new contributor can follow.
- Follow the conventions already present in the area you touch; when no
  convention exists yet, keep the change simple and consistent with the
  surrounding documentation.
- Do not add dependencies without a clear reason, and note any new dependency
  in your pull request description.
- Do not commit secrets, credentials, tokens, or local environment files.
  See `.gitignore`; configuration examples should use placeholder values only.
- Update documentation when your change affects behaviour, structure, or
  contributor-facing conventions.
- Record significant technical or product choices as decision records rather
  than leaving them only in code or pull request discussion.

## Branch naming

Name branches after the work they contain, using a type prefix and a short
kebab-case description:

| Prefix | Use for | Example |
| --- | --- | --- |
| `feat/` | New functionality | `feat/project-dashboard` |
| `fix/` | Bug fixes | `fix/login-redirect` |
| `docs/` | Documentation only | `docs/project-foundation` |
| `chore/` | Maintenance and tooling | `chore/initial-structure` |
| `refactor/` | Behaviour-preserving restructuring | `refactor/api-client` |
| `test/` | Test-only changes | `test/roadmap-validation` |

Branch names should describe the task, not the author or the tooling used to
produce the change.

## Commit messages

Use [Conventional Commits](https://www.conventionalcommits.org/):

```text
<type>(<scope>): <short imperative summary>
```

Examples:

```text
docs(product): add product vision and principles
feat(web): add project dashboard layout
fix(api): return 404 for unknown project ids
chore: establish initial repository structure
```

Guidelines:

- Types: `feat`, `fix`, `docs`, `chore`, `refactor`, `test`, `style`, `perf`,
  `ci`, `build`.
- The summary should complete the sentence "this commit …" in the imperative
  mood ("add", not "added").
- Keep the subject line concise; put detail in the body when needed.
- Do not add tool-generated attribution trailers or signatures to commit
  messages. Commits should read as ordinary project history.
- One commit should do one thing. Split unrelated changes.

## Reporting issues

Before opening an issue, search existing issues to avoid duplicates.

For bugs, use the bug report template and include:

- what you expected to happen and what actually happened;
- the steps to reproduce the problem, as precisely as possible;
- relevant versions, environment details, logs, or screenshots (with any
  secrets removed).

For features and proposals, use the feature request template and include:

- the problem the proposal solves, not only the proposed solution;
- the behaviour you would like to see;
- any alternatives you considered.

Use a clear, specific title. Keep each issue to one topic.

## Proposed contribution workflow

1. **Discuss first** for anything beyond a small, obvious fix — open an issue
   describing the proposal so it can be agreed before work begins.
2. **Fork and branch** from the primary branch using the naming conventions
   above.
3. **Make the change**, keeping it focused. Add or update tests and
   documentation as described below.
4. **Verify locally** — run the relevant tests, linters, and checks for the
   area you touched, and make sure nothing unrelated is included.
5. **Open a pull request** using the pull request template: describe what
   changed and why, how you verified it, and link the related issue.
6. **Respond to review** — address feedback with follow-up commits or an
   explanation. Maintainers may ask for changes before merging.
7. **Merge** happens only after review and passing checks. The repository
   owner decides when changes are published.

## Pull request workflow

FORGE uses short-lived branches and focused pull requests:

- Keep each branch scoped to one task and open the pull request when the
  change is ready for review — not before, and not long after.
- Run the relevant tests and checks first, and state honestly what you ran.
- Merge promptly once the acceptance criteria and required checks pass and
  the repository owner authorises the merge. Completed work should not sit
  waiting.
- Delete the merged branch.

## Testing expectations

- Every behaviour change should be covered by tests appropriate to the area
  (unit, integration, or end-to-end), and new code should arrive with tests
  rather than as a follow-up promise.
- Run the tests and checks relevant to your change before opening a pull
  request, and state in the pull request what you ran and the result. If a
  check cannot be run, say so honestly instead of claiming it passed.
- Bug fixes should include a test that fails before the fix and passes after
  it, where practical.
- Documentation-only changes do not require tests, but links and formatting
  should be checked.

These expectations will be made concrete (exact commands) once the technology
stack and tooling are chosen and documented.

## Tools, disclosure, and responsibility

Contributors may use the development tools of their choice, including
AI-assisted tools, where the applicable project and platform rules allow it.
There are no artificial restrictions on tooling in this guide. However:

- Contributors must follow any disclosure requirements that apply to their
  contribution, and must disclose tool use when a reviewer or project policy
  asks about it.
- The contributor remains fully responsible for everything submitted under
  their name: read, understand, and be able to explain every line, and verify
  that it is correct, tested, and appropriate to merge.
- Never submit secrets, credentials, or private data, and never present
  another person's work as your own.

## Licensing of contributions

FORGE is proposed for release under the MIT License (see [LICENSE](LICENSE),
whose copyright line is pending final confirmation by the repository owner).
By submitting a contribution, you agree that your contribution will be
licensed under the project's license.
