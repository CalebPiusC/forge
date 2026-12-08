/**
 * The two workflows must resolve the same commit range for the same event.
 *
 * `.github/workflows/ci.yml` and `.github/workflows/ai-coauthorship.yml` both
 * run `scripts/check-ai-coauthors.mjs` as a separate step. Two copies of the
 * same shell logic is a drift hazard: if one is fixed and the other is not, the
 * weaker workflow still reports green, and — because that is the one that can be
 * marked as a required check — the weaker workflow is the one that gates.
 *
 * This test reads the **actual YAML files** and compares what they do. It does
 * not re-implement the range logic in JavaScript. A previous version of these
 * tests did exactly that, and would have passed even if both workflows were
 * reverted to the bug they were written to catch.
 *
 * ## What is parsed, and why
 *
 * The `run:` script is extracted verbatim from the YAML, then reduced to its
 * three decision branches (pull request, normal push, fallback). The branch
 * bodies are kept as text rather than reimplemented, so a change to one
 * workflow alone is visible as a diff between the two extracted texts.
 *
 * GitHub's expression syntax (`${{ ... }}`) is never evaluated here. It is
 * reduced to a stable placeholder so the comparison is about the *shape* of the
 * shell, not the syntax of the substitution.
 */

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))

const CI = '.github/workflows/ci.yml'
const COAUTHORS = '.github/workflows/ai-coauthorship.yml'

/** Read a file relative to the repository root. */
function read(relativePath) {
  return readFileSync(join(ROOT, relativePath), 'utf8')
}

/**
 * Extract the `run: |` block whose script invokes the co-authorship checker.
 *
 * `ci.yml` contains more than one literal block (the site export assertion is
 * another), so the block is located by content rather than by position.
 */
function extractCheckerScript(yamlPath) {
  const lines = read(yamlPath).split('\n')

  const start = lines.findIndex((line) => /^\s*run:\s*\|\s*$/.test(line))
  const starts = []
  lines.forEach((line, index) => {
    if (/^\s*run:\s*\|\s*$/.test(line)) starts.push(index)
  })

  for (const from of starts) {
    const indent = lines[from].search(/\S/)
    const body = []
    for (let i = from + 1; i < lines.length; i += 1) {
      const line = lines[i]
      if (line.trim() === '') {
        body.push('')
        continue
      }
      // A line at or left of the `run:` indentation ends the block.
      if (line.search(/\S/) <= indent) break
      body.push(line)
    }
    const script = body.join('\n')
    if (script.includes('check-ai-coauthors.mjs')) return script
  }

  assert.fail(`${yamlPath}: no \`run: |\` block invokes check-ai-coauthors.mjs`)
}

/** Collapse GitHub expression substitutions so shell shape can be compared. */
function stripExpressions(script) {
  return script.replace(/\$\{\{[^}]*\}\}/g, '<EXPR>')
}

/** Remove whole-line comments and trailing blank lines. */
function stripComments(script) {
  return script
    .split('\n')
    .map((line) => line.replace(/\s+#.*$/, '').trimEnd())
    .filter((line) => !/^\s*#/.test(line))
    .join('\n')
    .trim()
}

/**
 * Normalise a script for structural comparison.
 *
 * Comments and `${{ }}` are removed: the two workflows are allowed to explain
 * themselves differently, and to echo different diagnostics, but they must make
 * the same decision.
 */
function normalise(script) {
  const text = stripComments(stripExpressions(script))
  return (
    text
      .split('\n')
      .map((line) => line.trim())
      // `echo` lines are diagnostics only and carry no range decision.
      .filter((line) => line !== '' && !line.startsWith('echo '))
      .join('\n')
  )
}

/**
 * Extract the three decision branches from a normalised script.
 *
 * The shell is an if / elif / else chain assigning `range`. This returns the
 * condition and body of each arm, so the test can compare them individually and
 * report *which* arm differs.
 */
function extractBranches(script) {
  const lines = script.split('\n')
  const branches = []
  let current = null
  let depth = 0

  for (const line of lines) {
    const ifMatch = /^(?:el)?if\s+\[(.+?)\];\s*then$/.exec(line)
    if (ifMatch) {
      current = {
        condition: ifMatch[1].trim(),
        body: [],
        kind: line.startsWith('elif') ? 'elif' : 'if',
      }
      branches.push(current)
      continue
    }
    if (/^else$/.test(line)) {
      current = { condition: null, body: [], kind: 'else' }
      branches.push(current)
      continue
    }
    if (/^fi$/.test(line)) {
      current = null
      continue
    }
    if (current) current.body.push(line)
  }

  return branches.map((branch) => ({ ...branch, body: branch.body.join('\n') }))
}

/** Find the branch that assigns `range` for a given condition fragment. */
function branchMatching(branches, fragment) {
  return branches.find(
    (branch) => branch.condition && branch.condition.includes(fragment),
  )
}

/** Extract the range assignment from a branch body. */
function rangeAssignment(body) {
  const match = /^range=(.+)$/m.exec(body)
  assert.ok(match, `no range assignment in body:\n${body}`)
  return match[1].trim()
}

describe('workflow range resolution — the two workflows agree', () => {
  const ciScript = extractCheckerScript(CI)
  const coScript = extractCheckerScript(COAUTHORS)

  const ciNormalised = normalise(ciScript)
  const coNormalised = normalise(coScript)

  it('both workflows have a checker script', () => {
    assert.ok(ciScript.includes('check-ai-coauthors.mjs'))
    assert.ok(coScript.includes('check-ai-coauthors.mjs'))
  })

  it('resolves the identical set of branches', () => {
    const ciBranches = extractBranches(ciNormalised)
    const coBranches = extractBranches(coNormalised)

    assert.equal(
      ciBranches.length,
      coBranches.length,
      `branch count differs: ${CI} has ${ciBranches.length}, ${COAUTHORS} has ${coBranches.length}`,
    )
    assert.deepEqual(
      ciBranches.map((b) => b.kind),
      coBranches.map((b) => b.kind),
      'branch kinds differ (if/elif/else structure)',
    )
  })

  it('has the same overall range-resolution logic once comments are removed', () => {
    // The strongest check: after removing comments and expressions, the shell
    // that decides the range must be identical. This fails as soon as one
    // workflow is edited without the other.
    assert.equal(
      ciNormalised,
      coNormalised,
      `range logic differs between ${CI} and ${COAUTHORS}\n\n--- ${CI} ---\n${ciNormalised}\n\n--- ${COAUTHORS} ---\n${coNormalised}`,
    )
  })
})

describe('workflow range resolution — required behaviours', () => {
  const workflows = [
    [CI, normalise(extractCheckerScript(CI))],
    [COAUTHORS, normalise(extractCheckerScript(COAUTHORS))],
  ]

  for (const [path, script] of workflows) {
    const branches = extractBranches(script)

    it(`${path}: pull requests inspect from the PR base to the PR head`, () => {
      const branch = branchMatching(branches, 'EVENT_NAME')
      assert.ok(branch, 'no pull_request branch keyed on EVENT_NAME')
      assert.match(
        branch.condition,
        /pull_request/,
        'the branch must key on pull_request',
      )

      const assignment = rangeAssignment(branch.body)
      assert.match(assignment, /PR_BASE/, 'PR range must start at the PR base')
      assert.match(assignment, /PR_HEAD/, 'PR range must end at the PR head')
      assert.match(assignment, /\.\./, 'PR range must be a two-ended range')
    })

    it(`${path}: a normal push inspects every commit the push added`, () => {
      const branch = branchMatching(branches, 'PUSH_BEFORE')
      assert.ok(branch, 'no push branch keyed on PUSH_BEFORE')

      const assignment = rangeAssignment(branch.body)
      // The defect was `$HEAD~1..$HEAD`: the pushed tip's parent. A range that
      // mentions `~1` here is checking only the last commit.
      assert.doesNotMatch(
        assignment,
        /~1\b/,
        'push range must not use ~1 — that inspects only the final commit',
      )
      assert.match(assignment, /PUSH_BEFORE/, 'push range must start at the previous tip')
      assert.match(assignment, /PUSH_AFTER/, 'push range must end at the pushed commit')
    })

    it(`${path}: the zero-SHA fallback does not skip enforcement`, () => {
      const branch = branchMatching(branches, 'PUSH_BEFORE')
      assert.ok(branch, 'no push branch to fall back from')

      // The guard must explicitly test for the all-zero SHA rather than only
      // testing that the variable is non-empty.
      assert.match(
        branch.condition,
        /0{40}/,
        'the push condition must reject the all-zero before-SHA',
      )
      assert.match(
        branch.condition,
        /-n\s+"\$PUSH_BEFORE"/,
        'the push condition must also reject an empty before-SHA',
      )

      const fallback = branches.find((candidate) => candidate.kind === 'else')
      assert.ok(fallback, 'no else branch for the zero-SHA fallback')

      const assignment = rangeAssignment(fallback.body)
      // Inspecting the pushed commit alone means "all history reachable from
      // it", not "nothing" and not "the last commit".
      assert.equal(
        assignment,
        '"$PUSH_AFTER"',
        'the fallback must inspect history reachable from the pushed commit',
      )
      assert.doesNotMatch(
        assignment,
        /~1\b/,
        'the fallback must not narrow to the last commit',
      )
    })

    it(`${path}: no branch regresses to inspecting only the final commit`, () => {
      for (const branch of branches) {
        assert.doesNotMatch(
          branch.body,
          /~1\b/,
          `branch "${branch.condition ?? 'else'}" uses ~1, which inspects only the final commit`,
        )
      }
    })
  }
})
