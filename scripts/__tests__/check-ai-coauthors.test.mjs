// Uses the Node.js built-in test runner: the script under test has no
// dependencies, so its tests need none either.
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  classifyCoAuthor,
  extractCoAuthors,
  findViolations,
  formatReport,
} from '../check-ai-coauthors.mjs'

describe('extractCoAuthors', () => {
  it('finds a standard trailer', () => {
    assert.deepEqual(extractCoAuthors('feat: x\n\nCo-authored-by: A B <a@b.c>'), [
      'A B <a@b.c>',
    ])
  })

  it('is case-insensitive in the trailer key', () => {
    const message = 'fix: y\n\nco-authored-by: A <a@b.c>\nCo-Authored-By: D <d@e.f>'
    assert.equal(extractCoAuthors(message).length, 2)
  })

  it('tolerates spacing around the colon', () => {
    assert.deepEqual(extractCoAuthors('fix: y\n\nCo-authored-by :   A <a@b.c>'), [
      'A <a@b.c>',
    ])
  })

  it('ignores prose that mentions authorship', () => {
    const message =
      'docs: explain co-authorship\n\nThis explains why co-authored-by is prohibited.'
    assert.deepEqual(extractCoAuthors(message), [])
  })

  it('returns nothing when there are no trailers', () => {
    assert.deepEqual(extractCoAuthors('chore: tidy\n\nJust a body.'), [])
  })
})

describe('classifyCoAuthor — known agents are rejected', () => {
  const agents = [
    ['Claude', 'Claude <noreply@anthropic.com>'],
    ['Claude Code', 'Claude Code <noreply@anthropic.com>'],
    ['Anthropic', 'Anthropic <support@anthropic.com>'],
    ['GitHub Copilot', 'GitHub Copilot <copilot@github.com>'],
    ['Copilot lowercase', 'github copilot <copilot@users.noreply.github.com>'],
    ['OpenAI Codex', 'OpenAI Codex <codex@openai.com>'],
    ['Codex bare', 'Codex <noreply@openai.com>'],
    ['ChatGPT', 'ChatGPT <noreply@openai.com>'],
    ['Gemini', 'Gemini <gemini@google.com>'],
    ['Windsurf', 'Windsurf <agent@codeium.com>'],
    ['Cursor Agent', 'Cursor Agent <agent@cursor.sh>'],
    ['CodeWhisperer', 'Amazon CodeWhisperer <q@amazon.com>'],
    ['Aider', 'Aider <aider@example.com>'],
    ['Devin', 'Devin <devin@cognition.ai>'],
    ['generic AI agent', 'AI Agent <agent@example.com>'],
    ['LLM', 'Some LLM <llm@example.com>'],
  ]

  for (const [label, value] of agents) {
    it(`rejects ${label}: ${value}`, () => {
      assert.notEqual(classifyCoAuthor(value), null)
    })
  }

  it('is case-insensitive', () => {
    assert.notEqual(classifyCoAuthor('CLAUDE <NOREPLY@ANTHROPIC.COM>'), null)
    assert.notEqual(classifyCoAuthor('claude <noreply@anthropic.com>'), null)
  })
})

describe('classifyCoAuthor — humans pass', () => {
  /**
   * The task requires: "Do not reject legitimate human co-authors simply
   * because their name contains a word associated with an AI product."
   */
  const humans = [
    'Ada Lovelace <ada@example.com>',
    'Grace Hopper <grace@navy.example>',
    'Alan Turing <alan@example.org>',
    // A human whose first name is an AI product name.
    'Claude Martin <claude.martin@example.com>',
    // A human surname that coincides with a product name.
    'Maria Cursor <maria@example.com>',
    // A human first name that coincides with a product name.
    'Gemini Patel <gemini.patel@example.com>',
  ]

  for (const value of humans) {
    it(`accepts ${value}`, () => {
      assert.equal(classifyCoAuthor(value), null)
    })
  }
})

describe('agent addresses are flagged regardless of display name', () => {
  /**
   * A trailer at a dedicated AI-vendor domain is an agent attribution even if
   * the display name looks human: a human-looking name must not launder a
   * vendor address. The converse also holds — an address that merely *contains*
   * a vendor word is not a vendor domain, and must not block a person.
   */
  const agents = [
    'Dana Okafor <dana@anthropic.com>',
    'Sam Rivera <sam@openai.com>',
    'A Person <someone@cursor.sh>',
    'Priya Nair <priya@cognition.ai>',
    // Shared platforms: the local part decides.
    'A Person <gemini@google.com>',
    'A Person <copilot@users.noreply.github.com>',
  ]

  for (const value of agents) {
    it(`flags ${value}`, () => {
      assert.notEqual(classifyCoAuthor(value), null)
    })
  }

  const humans = [
    // A domain that merely contains a vendor word is not a vendor domain.
    'Dana Okafor <dana@anthropic-research.example>',
    'Sam Rivera <sam@openai-community.example>',
    // Real people work at these domains.
    'Priya Raman <priya@google.com>',
    'Sam Okafor <sam@github.com>',
    'Ada Lovelace <ada@users.noreply.github.com>',
  ]

  for (const value of humans) {
    it(`does not flag ${value}`, () => {
      assert.equal(classifyCoAuthor(value), null)
    })
  }
})

describe('classifyCoAuthor — human names containing agent words are not evidence', () => {
  /**
   * These are the specific false positives reported in review. Each is an
   * ordinary human name that contains, or is, an AI-agent product word. None is
   * an attribution and none may block a contributor.
   *
   * The rule that makes this work is structural, not a list of exceptions: an
   * agent is identified by a *whole-name* product identity or a *vendor
   * address*. A product word inside a longer human name satisfies neither.
   */
  const humans = [
    // Bare display name, no address at all.
    'Claude Martin',
    'Jean-Claude Martin <jc@example.com>',
    'Claude Martin <claude@example.com>',
    'Claude Martin <claude.martin@example.com>',
    // A surname that is an agent product name.
    'Sweep Ochieng <sweep@example.com>',
    'Maria Cursor <maria@example.com>',
    'Aider Okoro <aider@example.com>',
    'Magnus Cline <magnus@example.com>',
    'Codex Mwangi <codex@example.com>',
    'Windsurf Bello <windsurf@example.com>',
    'Devin Osei <devin@example.com>',
    // A given name that is an agent product name.
    'Gemini Patel <gemini.patel@example.com>',
    'Gemini Adeyemi <gemini@example.com>',
    'Chris Codeium <chris@example.com>',
  ]

  for (const value of humans) {
    it(`accepts ${value}`, () => {
      assert.equal(classifyCoAuthor(value), null)
    })
  }

  it('still rejects the bare product identity with no human surname', () => {
    // The distinction is the whole name, not the presence of the word.
    assert.notEqual(classifyCoAuthor('Claude'), null)
    assert.notEqual(classifyCoAuthor('Copilot'), null)
    assert.notEqual(classifyCoAuthor('Cursor Agent'), null)
  })
})

describe('findViolations', () => {
  it('reports nothing for a clean message', () => {
    assert.deepEqual(findViolations('feat: add provider registry\n\nBody text.'), [])
  })

  it('reports a violation with the commit it came from', () => {
    const message = 'feat: x\n\nCo-authored-by: Claude <noreply@anthropic.com>'
    const violations = findViolations(message, { commit: 'abc123def456' })
    assert.equal(violations.length, 1)
    assert.equal(violations[0].commit, 'abc123def456')
    assert.match(violations[0].coAuthor, /Claude/)
    // The label names the address, which is what identified the value.
    assert.match(violations[0].label, /anthropic\.com/)
  })

  it('reports every offending trailer, not just the first', () => {
    const message = [
      'feat: x',
      '',
      'Co-authored-by: Claude <noreply@anthropic.com>',
      'Co-authored-by: GitHub Copilot <copilot@github.com>',
    ].join('\n')
    assert.equal(findViolations(message).length, 2)
  })

  it('allows a human co-author alongside a clean change', () => {
    const message = 'feat: x\n\nCo-authored-by: Ada Lovelace <ada@example.com>'
    assert.deepEqual(findViolations(message), [])
  })

  it('does not flag an AI product mentioned in the body', () => {
    const message =
      'docs: document the policy\n\nWritten after discussing how Claude Code is used by contributors.'
    assert.deepEqual(findViolations(message), [])
  })

  it('does not flag a subject line that contains a product name', () => {
    // A commit that changes how FORGE talks to Copilot is not itself authored by it.
    const message = 'feat(providers): add a Copilot compatibility note'
    assert.deepEqual(findViolations(message), [])
  })
})

describe('formatReport', () => {
  it('is empty when there is nothing to report', () => {
    assert.equal(formatReport([]), '')
  })

  it('names the policy, the offender and the fix', () => {
    const report = formatReport([
      {
        commit: 'abc123',
        coAuthor: 'Claude <noreply@anthropic.com>',
        label: 'Claude (Anthropic)',
      },
    ])
    assert.ok(report.includes('must not be listed as co-authors'))
    assert.ok(report.includes('CONTRIBUTING.md'))
    assert.ok(report.includes('abc123'))
    assert.ok(report.includes('Claude <noreply@anthropic.com>'))
    assert.ok(report.includes('git commit --amend'))
  })

  it('does not itself contain a bare co-author trailer that would re-trigger the check', () => {
    const report = formatReport([{ commit: 'abc', coAuthor: 'X', label: 'Y' }])
    // The report is printed, never committed, but a regression here would be
    // confusing if the output were ever pasted into a commit message.
    assert.deepEqual(extractCoAuthors(report), [])
  })
})

describe('CLI — fails closed and detects real commits', () => {
  // These tests build throwaway repositories and invoke the script as a
  // subprocess, because the behaviour under test is the exit code, which is
  // what CI acts on.
  const script = fileURLToPath(new URL('../check-ai-coauthors.mjs', import.meta.url))

  function makeRepo(t, commits) {
    const dir = mkdtempSync(join(tmpdir(), 'forge-coauthor-'))
    t.after(() => rmSync(dir, { recursive: true, force: true }))
    const run = (args) =>
      execFileSync('git', args, {
        cwd: dir,
        env: {
          ...process.env,
          GIT_AUTHOR_NAME: 'Test',
          GIT_AUTHOR_EMAIL: 'test@example.com',
          GIT_COMMITTER_NAME: 'Test',
          GIT_COMMITTER_EMAIL: 'test@example.com',
        },
      })
    run(['init', '-q'])
    for (const args of commits) run(['commit', '-q', '--allow-empty', ...args])
    return dir
  }

  function checkRepo(dir, range) {
    return spawnSync(process.execPath, [script, '--range', range], {
      cwd: dir,
      encoding: 'utf8',
    })
  }

  it('exits 0 for a clean commit', (t) => {
    const dir = makeRepo(t, [
      ['-m', 'chore: base'],
      ['-m', 'feat: clean'],
    ])
    const result = checkRepo(dir, 'HEAD~1..HEAD')
    assert.equal(result.status, 0)
    assert.match(result.stdout, /No AI-agent co-authorship/)
  })

  it('exits 1 for an agent co-author in a real commit object', (t) => {
    const dir = makeRepo(t, [
      ['-m', 'chore: base'],
      ['-m', 'feat: bad', '-m', 'Co-authored-by: Claude <noreply@anthropic.com>'],
    ])
    const result = checkRepo(dir, 'HEAD~1..HEAD')
    assert.equal(result.status, 1)
    assert.match(result.stderr, /must not be listed as co-authors/)
  })

  it('allows a human co-author in a real commit', (t) => {
    const dir = makeRepo(t, [
      ['-m', 'chore: base'],
      ['-m', 'feat: fine', '-m', 'Co-authored-by: Ada Lovelace <ada@example.com>'],
    ])
    assert.equal(checkRepo(dir, 'HEAD~1..HEAD').status, 0)
  })

  it('exits non-zero when the range contains no commits', (t) => {
    // A regression guard: `git log A..A` succeeds and prints nothing, which
    // previously reported a pass having inspected nothing. The check must fail
    // closed instead.
    const dir = makeRepo(t, [['-m', 'chore: base']])
    const result = checkRepo(dir, 'HEAD..HEAD')
    assert.notEqual(result.status, 0)
    assert.match(result.stderr, /contains no commits/)
  })

  it('exits 2 on an unreadable range', (t) => {
    const dir = makeRepo(t, [['-m', 'chore: base']])
    const result = checkRepo(dir, 'no-such-ref..HEAD')
    assert.equal(result.status, 2)
  })
})

describe('CI push range — every commit in a push is inspected', () => {
  /**
   * Regression tests for the defect found in review: the workflows used
   * `<sha>~1..<sha>` on a push, which inspects only the final commit of a
   * multi-commit push. A violation in any other commit passed silently.
   *
   * These tests build real repositories and reproduce the *workflow's* range
   * computation, so a regression in either the script or the range logic is
   * caught. The range resolution mirrors `.github/workflows/ci.yml` and
   * `.github/workflows/ai-coauthorship.yml`.
   */
  const script = fileURLToPath(new URL('../check-ai-coauthors.mjs', import.meta.url))
  const ZERO_SHA = '0'.repeat(40)

  function makeRepo(t, messages) {
    const dir = mkdtempSync(join(tmpdir(), 'forge-push-'))
    t.after(() => rmSync(dir, { recursive: true, force: true }))
    const env = {
      ...process.env,
      GIT_AUTHOR_NAME: 'Test',
      GIT_AUTHOR_EMAIL: 'test@example.com',
      GIT_COMMITTER_NAME: 'Test',
      GIT_COMMITTER_EMAIL: 'test@example.com',
    }
    const run = (...args) => execFileSync('git', args, { cwd: dir, env })
    run('init', '-q')
    for (const message of messages) run('commit', '-q', '--allow-empty', '-m', message)
    return dir
  }

  const rev = (dir, ref) =>
    execFileSync('git', ['rev-parse', ref], { cwd: dir, encoding: 'utf8' }).trim()

  /**
   * The range the workflows compute for a push event.
   *
   * Kept in sync with the `run:` block in both workflows. The all-zero / empty
   * `before` case inspects the whole history rather than skipping.
   */
  function pushRange(before, after) {
    if (!before || before === ZERO_SHA) return after
    return `${before}..${after}`
  }

  const check = (dir, range) =>
    spawnSync(process.execPath, [script, '--range', range], {
      cwd: dir,
      encoding: 'utf8',
    })

  const bad = (label) =>
    `feat: ${label}\n\nCo-authored-by: Claude <noreply@anthropic.com>`

  const positions = [
    ['first', [bad('first commit'), 'chore: second', 'chore: third']],
    ['middle', ['chore: first', bad('middle commit'), 'chore: third']],
    ['final', ['chore: first', 'chore: second', bad('final commit')]],
  ]

  for (const [position, messages] of positions) {
    it(`detects a violation in the ${position} commit of a three-commit push`, (t) => {
      const dir = makeRepo(t, ['chore: base', ...messages])
      const before = rev(dir, 'HEAD~3')
      const after = rev(dir, 'HEAD')

      const range = pushRange(before, after)
      const result = check(dir, range)

      assert.equal(result.status, 1, `expected a violation for the ${position} commit`)
      assert.match(result.stderr, /must not be listed as co-authors/)
    })

    it(`the old ${position}-commit range would have been checked correctly only by the fix`, (t) => {
      // Documents the regression: `sha~1..sha` sees only the final commit.
      const dir = makeRepo(t, ['chore: base', ...messages])
      const after = rev(dir, 'HEAD')
      const narrow = check(dir, `${after}~1..${after}`)

      if (position === 'final') {
        assert.equal(narrow.status, 1, 'the final commit is visible to the old range')
      } else {
        assert.equal(
          narrow.status,
          0,
          'the old range misses a violation outside the final commit — this is why it was fixed',
        )
      }
    })
  }

  it('a clean multi-commit push passes', (t) => {
    const dir = makeRepo(t, ['chore: base', 'chore: one', 'chore: two', 'chore: three'])
    const range = pushRange(rev(dir, 'HEAD~3'), rev(dir, 'HEAD'))
    assert.equal(check(dir, range).status, 0)
  })

  it('a first push with an all-zero before SHA still inspects history', (t) => {
    // No base to diff against. Enforcement must not be skipped: the whole
    // history of the pushed commit is inspected instead.
    const dir = makeRepo(t, ['chore: base', bad('bad'), 'chore: last'])
    const after = rev(dir, 'HEAD')

    for (const before of [ZERO_SHA, '']) {
      const range = pushRange(before, after)
      assert.equal(range, after, 'the fallback range is the pushed commit itself')
      const result = check(dir, range)
      assert.equal(result.status, 1, 'the violation in history is still detected')
    }
  })

  it('a clean first push with an all-zero before SHA passes', (t) => {
    const dir = makeRepo(t, ['chore: base', 'chore: one'])
    assert.equal(check(dir, pushRange(ZERO_SHA, rev(dir, 'HEAD'))).status, 0)
  })
})
