# GitHub repository settings

What must be configured in GitHub for the governance in this repository to
actually take effect, what is already verified, and what is still missing.

**Why this file exists:** several protections are repository _settings_, not
files. Committing a workflow or a `CODEOWNERS` file does nothing on its own —
someone with admin access has to switch the setting on. Without this list, the
documentation would imply protections that are not active.

**Nothing in this document is a claim that a setting is enabled.** The status
column says what was verified, and by what method.

Verified on: 2026-12-06, against `CalebPiusC/forge`.

## Verified as currently set

Read directly from the GitHub API with the authenticated account.

| Setting                               | State            | Method                               |
| ------------------------------------- | ---------------- | ------------------------------------ |
| Repository visibility                 | Public           | `gh repo view` → `isPrivate: false`  |
| Default branch                        | `main`           | `gh repo view` → `defaultBranchRef`  |
| Issues                                | **Enabled**      | `hasIssuesEnabled: true`             |
| Discussions                           | **Disabled**     | `hasDiscussionsEnabled: false`       |
| Wiki                                  | **Enabled**      | `hasWikiEnabled: true`               |
| Delete branch on merge                | **Disabled**     | `deleteBranchOnMerge: false`         |
| Merge commits                         | Enabled          | `allow_merge_commit: true`           |
| Squash merges                         | Enabled          | `allow_squash_merge: true`           |
| Rebase merges                         | Enabled          | `allow_rebase_merge: true`           |
| Security policy shown on Security tab | **Not detected** | `isSecurityPolicyEnabled: false`     |
| Custom social preview image           | **Not set**      | `usesCustomOpenGraphImage: false`    |
| Rulesets                              | **None** (`[]`)  | `GET /repos/{owner}/{repo}/rulesets` |

### Notes on the verified state

- **`isSecurityPolicyEnabled: false` despite `SECURITY.md` existing.** GitHub
  reports this field as `false` until it has indexed a `SECURITY.md` on the
  default branch. The file is on a branch awaiting review, so the flag cannot
  flip yet. **Re-check after merge** rather than assuming it is broken.
- **Discussions are disabled.** This is why
  `.github/ISSUE_TEMPLATE/config.yml` contains no discussion link, and why the
  support documentation does not send people to one. If Discussions are enabled
  later, add the link and the community expectations in the same change.
- **`deleteBranchOnMerge` is disabled**, while the contributing guide asks
  contributors to delete merged branches. Either enable the setting or keep
  relying on the manual habit; do not assume it is automatic.

## Could not be verified — permission limited

The authenticated account reports **admin permission** on the repository
(`viewerCanAdminister: true`), but the token in use is **read-only for
repository settings**. Both a read of branch protection and a no-op `PATCH` of
the repository description returned:

```text
403 Resource not accessible by integration
```

The same applied to `/actions/permissions`.

**Consequence:** this session cannot report whether branch protection is
configured, cannot read the Actions permission model, and cannot enable
anything. The following are therefore recorded as **manual owner action**, not
as completed work.

| #   | Setting                                   | Recommended value                          | Why                                                                                                                                                                       |
| --- | ----------------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Require status checks before merging**  | `Lint, typecheck, test, build`             | The only real required check today. Without it, a red CI run can still be merged.                                                                                         |
| 2   | **Require branches to be up to date**     | On                                         | A green run on a stale branch does not prove the merge result is green.                                                                                                   |
| 3   | **Required checks — co-authorship**       | `No AI-agent co-authors`                   | Once the workflow has run once, its name becomes selectable as a required check. Before that, it cannot be chosen.                                                        |
| 4   | **Require review from code owners**       | On, if `CODEOWNERS` is wanted              | `CODEOWNERS` has no effect until this is enabled.                                                                                                                         |
| 5   | **Require a pull request before merging** | On, with at least 1 approval               | The project's own workflow assumes review happens.                                                                                                                        |
| 6   | **Require conversation resolution**       | On                                         | Prevents merging with unanswered review threads.                                                                                                                          |
| 7   | **Block force pushes on `main`**          | On                                         | `main` history should be append-only.                                                                                                                                     |
| 8   | **Block deletion of `main`**              | On                                         | —                                                                                                                                                                         |
| 9   | **Actions default workflow permissions**  | Read repository contents                   | The checks in this repository only read. Write permissions should be granted per workflow, not globally.                                                                  |
| 10  | **Private vulnerability reporting**       | On                                         | `SECURITY.md` tells reporters to use the Security tab. If private reporting is off, that instruction leads to a dead end. **This matters more than any other item here.** |
| 11  | **Secret scanning + push protection**     | On                                         | Free for public repositories.                                                                                                                                             |
| 12  | **Dependabot alerts / security updates**  | On                                         | No `dependabot.yml` exists; these are repository settings, not a file.                                                                                                    |
| 13  | **Social preview image**                  | `assets/branding/forge-social-preview.png` | Cannot be set until that image exists.                                                                                                                                    |
| 14  | **Delete branch on merge**                | On, to match `CONTRIBUTING.md`             | See the note above.                                                                                                                                                       |
| 15  | **Wiki**                                  | Off, unless intended                       | An enabled wiki is an unversioned second documentation surface.                                                                                                           |

## Configured in this repository (files, not settings)

These are committed to the branch for review. They take effect **after merge to
`main`**, and some require a setting above to matter.

| File                                                  | What it does                                                                                        | Depends on                                   |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| `.github/workflows/ci.yml`                            | Format, decisions index, repository check tests, co-authorship, typecheck, build, test, site export | —                                            |
| `.github/workflows/ai-coauthorship.yml`               | Standalone co-authorship check, so it can be a required check on its own                            | Manual action 3                              |
| `scripts/check-ai-coauthors.mjs`                      | Rejects AI agents as `Co-authored-by:` trailers                                                     | —                                            |
| `scripts/__tests__/check-ai-coauthors.test.mjs`       | 40 tests for the above; runs on Node's built-in runner                                              | —                                            |
| `.github/CODEOWNERS`                                  | Ownership map                                                                                       | Manual action 4 to have any review effect    |
| `.github/ISSUE_TEMPLATE/*.yml`                        | Issue forms (replacing the Markdown templates)                                                      | —                                            |
| `.github/ISSUE_TEMPLATE/config.yml`                   | Contact links: security advisory, docs, contributing                                                | Manual action 10 for the security link       |
| `.github/pull_request_template.md`                    | PR checklist, verification and visual-change sections                                               | —                                            |
| `SECURITY.md`                                         | Security policy                                                                                     | **Manual action 10**                         |
| `CONTRIBUTING.md`                                     | Workflow, branch prefixes, commits, PR requirements, AI policy, contributor levels                  | —                                            |
| `CODE_OF_CONDUCT.md`                                  | Contributor Covenant 2.1                                                                            | A reporting channel (see below)              |
| `SUPPORT.md`                                          | Where to ask, and what support is not offered                                                       | —                                            |
| `docs/release-policy.md`                              | SemVer and release process                                                                          | —                                            |
| `docs/decisions/0029-brand-monochrome-and-tagline.md` | Monochrome accent and the single approved tagline                                                   | Covered by `CODEOWNERS` (`/docs/decisions/`) |

## Blocked on something that does not exist

| Item                                        | Blocked on                                                                                 |
| ------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `assets/branding/forge-readme-banner.png`   | The supplied source artwork. None is present in the repository or the working environment. |
| `assets/branding/forge-social-preview.png`  | The same source artwork.                                                                   |
| Social preview setting (manual action 13)   | The image above.                                                                           |
| A code-of-conduct reporting address         | The owner. An unmonitored or invented address is worse than a documented gap.              |
| `CHANGELOG.md`                              | The first release. Deliberately not created empty.                                         |
| A supported-versions table in `SECURITY.md` | The first release. The table states plainly that no version is supported yet.              |

## How to verify these yourself

```bash
# What this session could read
gh repo view --json isPrivate,defaultBranchRef,hasIssuesEnabled,hasDiscussionsEnabled,isSecurityPolicyEnabled,usesCustomOpenGraphImage
gh api repos/CalebPiusC/forge/rulesets

# What requires settings permission
gh api repos/CalebPiusC/forge/branches/main/protection
```

If the last command still returns `403` for you, the token lacks the
**Administration** permission; use the GitHub UI instead. A 404 means branch
protection has never been configured.
