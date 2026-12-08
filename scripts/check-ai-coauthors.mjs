#!/usr/bin/env node
/**
 * Reject AI-agent co-authorship in commits (CONTRIBUTING.md § AI co-authorship).
 *
 * FORGE permits AI coding assistants. It does not permit an AI agent to be
 * recorded as a co-author, because authorship means a human is accountable for
 * the change. This script is the mechanical half of that policy; the policy
 * itself is in CONTRIBUTING.md and this file's job is only to detect the
 * attribution trailers.
 *
 * ## Design rules
 *
 * 1. **Anchored to `Co-authored-by:` trailers.** Only trailer lines are
 *    examined, never prose. A commit whose *body* says "reviewed with Claude" is
 *    fine; a `Co-authored-by: Claude <noreply@anthropic.com>` is not. Without
 *    this anchor, any sentence containing an AI product name would fail.
 *
 * 2. **Name and address are evaluated separately.** The value is split into a
 *    display name and an email address. A vendor domain is decisive on its own
 *    (a human-looking name cannot launder `@openai.com`), and a *whole-name*
 *    product identity is decisive on its own. A human whose name merely
 *    contains a product word — `Claude Martin`, `Jean-Claude Martin`,
 *    `Sweep Ochieng` — is not flagged, because the product word is not the
 *    whole name and the address carries no vendor signal.
 *
 * 3. **Case-insensitive**, because `Co-Authored-By` and `co-authored-by` are the
 *    same trailer to Git.
 *
 * 4. **Exempt dependabot and other genuine bots is deliberately NOT done.** A
 *    bot co-author is still not a human author. Where a maintainer needs an
 *    exemption, it belongs in an explicitly reviewed list here, not in a
 *    silent pattern.
 *
 * ## Usage
 *
 *   node scripts/check-ai-coauthors.mjs              # commits in this PR/branch
 *   node scripts/check-ai-coauthors.mjs --range A..B # explicit range
 *   node scripts/check-ai-coauthors.mjs --message-file F
 *
 * Exit codes: 0 clean, 1 policy violation, 2 usage or git error.
 */

import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

/**
 * A `Co-authored-by:` value split into its display name and email address.
 *
 * Git's trailer format is `Name <email>`; either part may be missing in a
 * hand-written message. Splitting first is what lets the detector reason about
 * the *name* and the *address* separately, which is the whole point: an agent is
 * identified by an agent name or a vendor domain, never by a substring that also
 * occurs in an ordinary human name.
 */
function parseIdentity(value) {
  const angled = /^(.*?)\s*<([^>]*)>\s*$/.exec(value)
  if (angled) {
    return { name: angled[1].trim(), email: angled[2].trim().toLowerCase() }
  }
  return { name: value.trim(), email: '' }
}

/**
 * Normalised forms of the display name, used for whole-token matching.
 *
 * `Jean-Claude Martin` becomes `jean claude martin`; the hyphen and apostrophe
 * variants both reduce to spaces so a token match is not defeated by
 * punctuation.
 */
function nameTokens(name) {
  return name
    .toLowerCase()
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/[._'-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Known AI-agent *product identities*, matched against the whole display name.
 *
 * These are names that no ordinary person plausibly has as a complete name,
 * because they name a product. Each is anchored with `^...$` so that a human
 * whose name merely *contains* one of these words is unaffected:
 * `Claude Martin` does not match `^claude$`, and neither does
 * `Jean-Claude Martin`.
 *
 * Adding an entry is a policy change and should be reviewed as such.
 */
const AGENT_NAMES = [
  // Anthropic
  /^claude$/,
  /^claude code$/,
  /^claude (ai|assistant|agent)$/,
  /^anthropic( (ai|assistant|claude))?$/,
  // GitHub
  /^github copilot$/,
  /^copilot$/,
  /^copilot (agent|assistant|chat|workspace)$/,
  // OpenAI
  /^chatgpt$/,
  /^gpt(-?\d[\w.]*)?$/,
  /^openai( codex)?$/,
  /^openai codex$/,
  /^codex( (agent|cli|ai))?$/,
  // Google
  /^gemini( (ai|agent|assistant|code assist))?$/,
  /^duet ai$/,
  // Cursor / Windsurf / Codeium
  /^cursor( (agent|ai|composer))?$/,
  /^windsurf( (agent|ai))?$/,
  /^codeium( (ai|assistant))?$/,
  // Amazon
  /^amazon (q|codewhisperer)$/,
  /^codewhisperer$/,
  // Autonomous coding agents
  /^devin( ai)?$/,
  /^aider( (ai|agent))?$/,
  /^sweep( ai| agent)?$/,
  /^cline( (ai|agent))?$/,
  /^continue( (ai|agent))?$/,
  // Explicitly self-describing identities
  /^(an )?ai (agent|assistant|coding agent)$/,
  /^(an )?llm$/,
  /^ai$/,
]

/**
 * Name *suffixes* that identify a machine account.
 *
 * Applied to the part before `@` in the address, and to the whole display name
 * when there is no address. These are naming conventions, not product names:
 * `Claude Martin` ends in "martin", `Sweep Ochieng` ends in "ochieng".
 */
const AGENT_SUFFIXES = [/[-._ ](bot|agent|assistant|automation|ci|codewhisperer)$/]

/**
 * Product words that are never ordinary human names, matched anywhere in the
 * display name.
 *
 * Deliberately short. `codex`, `copilot`, `cursor`, `aider` and `devin` are
 * excluded: each is either a surname or a plausible given name, and they are
 * already detected when they appear as the *whole* name (see `AGENT_NAMES`).
 * `Claude` is excluded for the same reason — it is a common French given name.
 */
const BARE_AGENT_WORDS =
  /(^|[\s-])(llm|chatgpt|codewhisperer|anthropic|openai|claude code)($|[\s-])/

/**
 * Domains whose *only* business is AI tooling.
 *
 * A trailer at one of these is an agent attribution whatever the display name
 * says — the rule that a human-looking name cannot launder a vendor address,
 * and the primary signal, because an address is harder to get wrong than a name.
 *
 * These are domains an ordinary developer does not hold a personal address at.
 */
const DEDICATED_VENDOR_DOMAINS = [
  /(^|\.)anthropic\.com$/,
  /(^|\.)openai\.com$/,
  /(^|\.)cursor\.(sh|com)$/,
  /(^|\.)codeium\.com$/,
  /(^|\.)windsurf\.(com|ai)$/,
  /(^|\.)cognition(-labs)?\.(ai|com)$/,
]

/**
 * Domains that host both AI agents and large numbers of ordinary humans.
 *
 * `google.com` employs a great many developers, and `github.com` /
 * `users.noreply.github.com` carry real human co-authors daily. Flagging the
 * whole domain would block legitimate contributors, so at these domains only
 * the *local part* decides: `gemini@google.com` is the assistant,
 * `priya@google.com` is a person.
 */
const SHARED_PLATFORM_DOMAINS = [
  {
    domain: /(^|\.)google\.com$/,
    local: /(^|[-._])(gemini|duet|bard|assistant|ai)($|[-._])/,
  },
  {
    domain: /(^|\.)(github\.com|users\.noreply\.github\.com|noreply\.github\.com)$/,
    local: /(^|[-._])copilot($|[-._])/,
  },
]

/**
 * Decide whether an email address belongs to an AI agent or vendor platform.
 */
function isAgentAddress(email) {
  if (!email) return false

  const at = email.lastIndexOf('@')
  const local = at === -1 ? email : email.slice(0, at)
  const domain = at === -1 ? '' : email.slice(at + 1)
  if (!domain) return false

  if (DEDICATED_VENDOR_DOMAINS.some((pattern) => pattern.test(domain))) {
    return true
  }

  for (const rule of SHARED_PLATFORM_DOMAINS) {
    if (rule.domain.test(domain) && rule.local.test(local)) return true
  }

  return false
}

/**
 * Decide whether a display name is an agent identity.
 *
 * Order matters: a human name is *not* excused first. The name must either be a
 * complete product name, or end in a machine-account suffix. A human surname
 * that happens to be an agent product name is handled by requiring the product
 * name to be the *whole* name.
 */
function isAgentName(name) {
  // `github-actions[bot]`, `dependabot[bot]`: the bracket decoration is the
  // machine marker, and normalisation removes it, so check the raw name first.
  if (/\[bot\]$/i.test(name.trim())) return true

  const normalised = nameTokens(name)
  if (!normalised) return false

  if (AGENT_NAMES.some((pattern) => pattern.test(normalised))) return true
  if (AGENT_SUFFIXES.some((pattern) => pattern.test(normalised))) return true

  // A machine account with no human name at all: `agent@`, `bot@`.
  if (/^(bot|agent|assistant|automation|ci|noreply|no-reply)$/.test(normalised)) {
    return true
  }

  return false
}

/**
 * The canonical trailer prefix Git recognises.
 *
 * `git interpret-trailers` treats these case-insensitively; so do we.
 */
const CO_AUTHOR_TRAILER = /^\s*co-authored-by\s*:\s*(.+?)\s*$/i

/**
 * Extract every `Co-authored-by` trailer value from a commit message.
 *
 * Only the trailer block (the last paragraph) is considered by Git, but this
 * scans the whole message and anchors on the trailer prefix, which is stricter
 * in the direction that matters: a `Co-authored-by:` anywhere in the message is
 * treated as an attribution claim.
 */
export function extractCoAuthors(message) {
  const values = []
  for (const line of message.split(/\r?\n/)) {
    const match = CO_AUTHOR_TRAILER.exec(line)
    if (match) values.push(match[1].trim())
  }
  return values
}

/**
 * Classify one `Co-authored-by` value.
 *
 * Returns `null` when the value is acceptable, or `{ label }` when it names a
 * known AI agent.
 */
export function classifyCoAuthor(value) {
  const { name, email } = parseIdentity(value)

  // A product word in the display name is decisive when the address does not
  // itself identify a vendor. `Some LLM <llm@example.com>` and
  // `anthropic-ai[bot] <noreply@github.com>` are flagged; `Claude Martin
  // <claude@example.com>` is not, because "claude" is a person's first name and
  // the list below contains only words that are not ordinary names.
  if (BARE_AGENT_WORDS.test(nameTokens(name))) {
    return { label: 'AI agent identity' }
  }

  // Address first: it is the hardest signal to spoof accidentally and the one
  // that a human-looking display name must not be able to hide behind.
  if (isAgentAddress(email)) {
    return { label: `agent or vendor address (@${email.slice(email.indexOf('@') + 1)})` }
  }

  if (isAgentName(name)) {
    return { label: `AI agent identity (${name.trim()})` }
  }

  return null
}

/**
 * Scan one commit message.
 *
 * Returns a list of violations; empty means the message is acceptable.
 */
export function findViolations(message, context = {}) {
  const violations = []
  for (const value of extractCoAuthors(message)) {
    const verdict = classifyCoAuthor(value)
    if (verdict) {
      violations.push({
        ...context,
        coAuthor: value,
        label: verdict.label,
      })
    }
  }
  return violations
}

/** Format violations as the message a contributor will actually read. */
export function formatReport(violations) {
  if (violations.length === 0) return ''

  const lines = [
    '',
    'AI agents must not be listed as co-authors.',
    '',
    'FORGE permits AI coding assistants, but every commit must have a human',
    'author who is accountable for it. An AI agent in a Co-authored-by trailer',
    'records authorship that no human holds. See CONTRIBUTING.md, "AI',
    'co-authorship".',
    '',
    'Detected:',
  ]

  for (const v of violations) {
    const where = v.commit ? `commit ${v.commit}` : 'commit message'
    lines.push(`  - ${where}: "${v.coAuthor}" (matches ${v.label})`)
  }

  lines.push(
    '',
    'To correct it, amend the commit so the trailer is removed or replaced with',
    'the human who takes responsibility:',
    '',
    '    git rebase -i <base>            # mark the commit "reword"',
    '    # or, for the most recent commit:',
    '    git commit --amend',
    '',
    'Then force-push your branch (never main). Rewriting your own branch before',
    'review is expected; rewriting main is not.',
    '',
  )

  return lines.join('\n')
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

function readArg(argv, name) {
  const index = argv.indexOf(name)
  return index === -1 ? undefined : argv[index + 1]
}

/**
 * The commit range to inspect.
 *
 * Priority: an explicit `--range`, then `--base` against HEAD, then the commits
 * this branch adds over `origin/main`, then HEAD itself. On a GitHub pull
 * request the workflow passes an explicit range, so this fallback only serves
 * local use.
 */
function resolveRange(argv) {
  const explicit = readArg(argv, '--range')
  if (explicit) return explicit

  const base = readArg(argv, '--base')
  if (base) return `${base}..HEAD`

  try {
    execFileSync('git', ['rev-parse', '--verify', 'origin/main'], { stdio: 'pipe' })
    return 'origin/main..HEAD'
  } catch {
    return 'HEAD'
  }
}

function commitsInRange(range) {
  // `execFileSync` rejects NUL in an argument, so the delimiters are control
  // characters that cannot appear in a commit message but are still legal argv.
  const RECORD = '\u001e' // record separator
  const FIELD = '\u001f' // unit separator
  const format = ['%H', '%B'].join(FIELD) + RECORD

  const output = execFileSync('git', ['log', '--format=' + format, range], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  return output
    .split(RECORD)
    .map((chunk) => chunk.replace(/^\n+/, ''))
    .filter((chunk) => chunk.trim().length > 0)
    .map((chunk) => {
      const [hash, message] = chunk.split(FIELD)
      return { hash: (hash ?? '').trim().slice(0, 12), message: message ?? '' }
    })
}

function main(argv) {
  const messageFile = readArg(argv, '--message-file')
  let violations = []

  if (messageFile) {
    const message = readFileSync(messageFile, 'utf8')
    violations = findViolations(message)
  } else {
    const range = resolveRange(argv)
    let commits
    try {
      commits = commitsInRange(range)
    } catch (error) {
      console.error(`::error::Could not read commits for range "${range}".`)
      console.error(String(error.stderr ?? error.message))
      process.exit(2)
    }

    // Fail closed. `git log A..A` yields nothing and exits 0, so a mistyped,
    // reversed or identical range would otherwise report a clean result having
    // inspected no commit at all. A governance check must never pass because it
    // looked at nothing.
    if (commits.length === 0) {
      console.error(`::error::The range "${range}" contains no commits.`)
      console.error('')
      console.error(
        'Nothing was inspected, so this is reported as a failure rather than a',
      )
      console.error(
        'pass. Check the range: an empty result usually means the two ends are',
      )
      console.error(
        'the same commit, the order is reversed, or the history was not fetched',
      )
      console.error('deep enough (use `fetch-depth: 0` in the checkout step).')
      process.exit(2)
    }

    for (const commit of commits) {
      violations.push(...findViolations(commit.message, { commit: commit.hash }))
    }
  }

  if (violations.length > 0) {
    // The `::error::` form surfaces in the GitHub Actions summary.
    for (const line of formatReport(violations).split('\n')) {
      console.error(line.startsWith('::') ? line : `::error::${line}`)
    }
    process.exit(1)
  }

  console.log('No AI-agent co-authorship found.')
}

// Only run when invoked directly, so the functions above are unit-testable.
if (process.argv[1] && import.meta.url === `file://${process.argv[1]}`) {
  main(process.argv.slice(2))
}
