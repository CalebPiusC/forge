# Contributing to FORGE

Thank you for your interest in contributing to FORGE. This guide explains how
to get involved, the standards contributions are expected to meet, and the
workflow contributors are asked to follow.

> **Current stage:** FORGE is in its foundation stage. A first runnable
> increment exists — the API, the marketing site, and the shared packages all
> build and are tested in CI — and the technology stack is recorded in
> [docs/decisions](docs/decisions/README.md). The developer-facing application
> is still under construction, so documentation, product definition, design and
> issue discussion remain the most useful early contributions. Contributions to
> existing code are welcome; see [Testing expectations](#testing-expectations)
> for the commands to run before opening a pull request.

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
| `security/` | Security fixes, hardening, and vulnerability reports | `security/request-line-authority` |

Branch names should describe the task, not the author or the tooling used to
produce the change.

Use `security/` for anything that fixes or mitigates a vulnerability. This is
not cosmetic: it makes security work visible in review history, and it separates
a fix that may need to be released quickly from ordinary feature work. For a
vulnerability that is not yet public, **do not open a public pull request** —
report it privately as described in [SECURITY.md](SECURITY.md) first.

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
  messages. Commits should read as ordinary project history. In particular,
  **do not add an AI agent as a `Co-authored-by:` trailer** — this is enforced,
  see [AI co-authorship](#ai-co-authorship).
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

### Pull request requirements

A pull request is ready for review when all of the following are true. Reviewers
may close a pull request that does not meet them and ask for a new one.

- **One purpose.** It does what the title says and nothing unrelated. Refactors
  that happen to be nearby belong in a separate pull request.
- **It builds.** `pnpm run typecheck` and `pnpm run build` pass locally.
- **It is tested.** Behaviour changes carry tests; bug fixes include a test that
  failed before the fix. Documentation-only changes are exempt but must have
  working links.
- **It is formatted.** `pnpm run format:check` passes.
- **It is honest.** Any claim about what works is verifiable by running it. If
  something is not done, say so in the description rather than implying it is.
- **It is documented.** Behaviour, structure or contributor-facing convention
  changes come with the matching documentation update.
- **It records decisions.** A significant technical or product choice is
  recorded in [docs/decisions](docs/decisions/README.md), not only argued in
  the pull request thread.
- **It has no AI co-author trailers.** See
  [AI co-authorship](#ai-co-authorship).
- **It adds no unrequested dependency.** A new dependency needs a stated reason
  in the description.
- **It contains no secrets.** No credentials, tokens, keys, or local environment
  files.

The pull request template asks for the information review needs; fill it in
rather than deleting it.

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

### Commands

Run what is relevant to your change. From the repository root:

```bash
pnpm install            # once; postinstall builds the shared packages
pnpm run format:check   # Prettier, check only — run `pnpm run format` to fix
pnpm run typecheck      # every package
pnpm run test           # every package's tests, via turbo
pnpm run build          # every package
pnpm run test:scripts   # repository-level checks under scripts/
```

Before opening a pull request, at minimum run `format:check`, `typecheck`,
`test`, and — if you touched documentation or configuration — `test:scripts`.

CI runs these plus a build of the marketing site and a check that its export is
static. Run the same commands locally so review is about the change, not about
discovering that it does not build.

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
- Do not credit an AI agent as a co-author. Using AI assistance is fine;
  attributing authorship to it is not — see [AI co-authorship](#ai-co-authorship).

## AI co-authorship

**You may use AI-assisted tools. You may not attribute authorship to one.**

FORGE is built with AI assistance and makes no secret of it. What it does not
accept is an AI agent recorded as the *author* of a contribution, because
authorship is a claim that a person is accountable for the change — can explain
it, defend it in review, and answer for it when it breaks. An agent cannot hold
that responsibility, so it cannot hold that credit.

### The rule

- **Do not add an AI agent as a `Co-authored-by:` trailer.** This includes
  Claude, GitHub Copilot, OpenAI Codex, ChatGPT, Gemini, Cursor, Windsurf,
  CodeWhisperer, Aider, Devin, and any similarly described agent.
- **Do commit under your own name**, with your own email, as the author.
- **Human co-authors are fine.** A person who genuinely contributed to the
  commit may be listed, including a person whose name contains an AI product
  word. `Claude Martin`, `Jean-Claude Martin` and `Sweep Ochieng` are people,
  not agents, and the check does not flag them.
- **A dedicated vendor address is treated as an agent.** `@anthropic.com`,
  `@openai.com`, `@cursor.sh` and similar dedicated AI-vendor domains are
  flagged even if the display name looks human — a human-looking name does not
  launder a vendor address. On shared platforms the local part decides: a
  `gemini@` or `copilot@` address is flagged, while `priya@google.com` and
  `sam@github.com` are people.

Mentioning an AI tool in the commit *body* is allowed and often useful. The
check reads `Co-authored-by:` trailers only; it never flags prose or subject
lines. Writing "this replaces the approach suggested by Copilot" in a commit
body is fine. Listing Copilot as a co-author is not.

### How it is enforced

Two independent mechanisms:

1. **CI** — `scripts/check-ai-coauthors.mjs` runs on every pull request and on
   every push to `main`, over every commit in the change. It fails the build if
   an agent trailer is found.
2. **Locally**, before you push:

   ```bash
   node scripts/check-ai-coauthors.mjs --range main..HEAD
   ```

   Or check the message you are about to write:

   ```bash
   node scripts/check-ai-coauthors.mjs --message-file .git/COMMIT_EDITMSG
   ```

### What the check can and cannot guarantee

The check is a **heuristic**, and being precise about its limits is better than
implying it is airtight.

**It reliably catches:**

- an agent product identity as the whole display name — `Claude`,
  `GitHub Copilot`, `OpenAI Codex`, `Cursor Agent`;
- an address at a dedicated AI-vendor domain, whatever the display name;
- an agent-flavoured local part on a shared platform, such as `gemini@google.com`
  or `copilot@users.noreply.github.com`;
- a machine-account marker such as `[bot]` or a `-bot` / `-agent` suffix.

**It deliberately does not flag:**

- a product word inside a longer human name, because `Claude Martin` and
  `Sweep Ochieng` are people;
- an address that merely contains a vendor word, such as
  `dana@anthropic-research.example`;
- ordinary addresses at platforms that host humans, such as
  `priya@google.com` and `sam@users.noreply.github.com`.

**It cannot catch a determined attempt to hide an agent.** A trailer such as
`Co-authored-by: A Person <a.person@example.com>` is indistinguishable from a
human without knowing who that person is, and the check does not attempt to
guess. The rule is enforced on the *shape* of the attribution, and the
contributor remains responsible for what they record. Review is the control for
the rest.

### What the check inspects on a push

The check inspects **every commit the change adds**, not just the last one. How
the range is chosen depends on the event:

| Event | Range inspected |
| --- | --- |
| Pull request | Every commit from the PR's base to its head |
| Push, `before` available | Every commit between the previous tip and the pushed commit |
| Push, `before` all zeros or unavailable | **The entire history reachable from the pushed commit** |

**The fallback is strict, and this has a consequence you should know about.** It
applies to a first push to a branch, and to a force-push whose previous tip
GitHub no longer reports. In those cases there is no base to diff against, and
the check inspects the whole history rather than skipping.

That means: **if any historical commit reachable from the pushed commit contains
a prohibited co-author trailer, the check fails — even if the push itself adds
nothing but clean commits.** The failure names the offending commit, which may
predate your work entirely.

This is deliberate. The alternative — skipping enforcement when the base is
unknown — turns an unusual event into a bypass, and a governance check that
silently does nothing is worse than one that is inconvenient. The cost is that
a repository containing a historical violation must have that commit rewritten
(or the trailer amended) before a first push or a force-push will pass.

To see what the fallback would find before pushing:

```bash
node scripts/check-ai-coauthors.mjs --range HEAD
```

### If it fails

Amend or reword the offending commit and force-push **your branch** — never
`main`:

```bash
git rebase -i <base>     # mark the commit "reword", delete the trailer
git commit --amend       # for the most recent commit only
git push --force-with-lease
```

Rewriting your own branch before review is expected. Rewriting `main` is not.

### A note on tooling that adds trailers automatically

Some AI coding tools append a `Co-authored-by:` trailer without asking. If your
tool does this, disable it. Contributing with a clean commit is your
responsibility, and "the tool did it" will not pass the check. Agents operating
in this repository are expected to commit with `--no-verify` disabled and with
any auto-attribution feature turned off, not to bypass the check.

## Contributor levels

Descriptions of how involvement grows. **These are not permission levels.**
They do not grant merge rights, admin access, or any control over the
repository, and no contributor level is required to open an issue or a pull
request.

| Level | Who | What it means |
| --- | --- | --- |
| **Contributor** | Anyone whose pull request has been merged | Listed in the history; no special access |
| **Regular contributor** | A sustained record of accepted contributions | Reviews are still required; maintainers may ask for your opinion earlier |
| **Reviewer** | Invited by a maintainer | May review pull requests and leave approving or requesting-changes reviews. **Cannot merge.** |
| **Maintainer** | Invited by the owner | Merge rights and triage. Accountable for the areas they maintain |

Notes:

- **Status is earned by contribution, not by request.** There is no application
  form and no threshold that converts automatically; maintainers invite people
  whose work and judgement they have seen.
- **Review from a Reviewer is advisory until a Maintainer merges.** Approval is
  a signal, not a merge button.
- **Only Maintainers and the owner can merge.** No contributor level changes
  who has admin access.
- **Recognition is not a gate.** The most valuable contribution is often an
  issue that correctly describes a problem.

## Licensing of contributions

FORGE is released under the MIT License (see [LICENSE](LICENSE)).
By submitting a contribution, you agree that your contribution will be
licensed under the project's license.
