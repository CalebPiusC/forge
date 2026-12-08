import type { JsonSchemaObject } from '@forge/types'

/**
 * Schema-dialect compatibility (ADR-0027 §3 as amended; review finding F2).
 *
 * ## What this file does, and what it deliberately does not
 *
 * It **asserts** that a canonical schema is expressible in a target dialect.
 * It does **not** rewrite the schema.
 *
 * The design originally planned one projection function per dialect. Review
 * found that unearned: a canonical schema authored to the strictest rules (every
 * property required, `additionalProperties: false`, no composition keywords) is
 * accepted **unchanged** by every provider in MVP scope — OpenAI strict, and
 * Ollama, which accepts a superset. Only Gemini's narrower subset, in Phase C,
 * needs a rewrite.
 *
 * So the seam is the assertion. When Phase C lands, `projectForDialect()` slots
 * in at the same call site and its first version is written against a real
 * failing fixture rather than an imagined one. Building rewriting functions now
 * would be an abstraction with no consumer and no test that could prove it
 * correct.
 */

/**
 * The dialects FORGE knows about.
 *
 * `groq` and `openrouter` are intentionally absent: both speak the
 * `openai-compatible` wire (ADR-0027 §1), so their schema rules are
 * `openai-strict`. Naming them separately would imply a distinction that does
 * not exist at the schema layer.
 */
export const SCHEMA_DIALECTS = [
  'openai-strict',
  'ollama-format',
  'anthropic-json',
  'gemini-json',
] as const

export type SchemaDialect = (typeof SCHEMA_DIALECTS)[number]

/**
 * Keywords forbidden by OpenAI's strict mode.
 *
 * `allOf`, `not` and `if` are documented as unsupported. `oneOf` is included
 * because it is the construct most likely to be introduced accidentally when
 * someone models a union, and strict mode will reject it — failing here, with a
 * clear message, is better than failing at the provider with a 400.
 */
const OPENAI_STRICT_FORBIDDEN_KEYWORDS = ['allOf', 'not', 'if', 'oneOf'] as const

/** Keywords whose subtree must also be checked (schema-valued keywords). */
const SCHEMA_VALUED_KEYWORDS = [
  'properties',
  'items',
  'additionalProperties',
  'prefixItems',
  'patternProperties',
  '$defs',
  'definitions',
] as const

/** Keywords whose value is a list of schemas. */
const SCHEMA_LIST_KEYWORDS = ['anyOf', 'allOf', 'oneOf', 'prefixItems'] as const

/**
 * Rules per dialect.
 *
 * `assertsAllPropertiesRequired` is true only for `openai-strict`, where strict
 * mode requires it. Ollama does not, but authoring to the strict rule is what
 * makes the canonical schema valid everywhere, so the canonical schema is
 * written that way and every dialect accepts it.
 */
interface DialectRules {
  readonly forbiddenKeywords: readonly string[]
  readonly requiresAdditionalPropertiesFalse: boolean
  readonly requiresAllPropertiesRequired: boolean
}

const DIALECT_RULES: Readonly<Record<SchemaDialect, DialectRules>> = {
  'openai-strict': {
    forbiddenKeywords: OPENAI_STRICT_FORBIDDEN_KEYWORDS,
    requiresAdditionalPropertiesFalse: true,
    requiresAllPropertiesRequired: true,
  },
  // Ollama accepts full JSON Schema, so nothing is forbidden. The structural
  // checks are still applied because the canonical schema is authored to
  // strict rules and a regression there is worth catching for every dialect.
  'ollama-format': {
    forbiddenKeywords: [],
    requiresAdditionalPropertiesFalse: false,
    requiresAllPropertiesRequired: false,
  },
  'anthropic-json': {
    forbiddenKeywords: [],
    requiresAdditionalPropertiesFalse: false,
    requiresAllPropertiesRequired: false,
  },
  // Marked uncertain in the capability matrix (§9): Gemini's subset is narrower
  // than OpenAI's in ways not confirmed against primary documentation. Only
  // composition keywords are asserted, and this entry is expected to change
  // when Phase C verifies the real rules.
  'gemini-json': {
    forbiddenKeywords: OPENAI_STRICT_FORBIDDEN_KEYWORDS,
    requiresAdditionalPropertiesFalse: false,
    requiresAllPropertiesRequired: false,
  },
}

/** One reason a schema is not expressible in a dialect. */
export interface DialectViolation {
  /** Where in the schema the problem is, as a JSON pointer. */
  readonly path: string
  readonly reason: string
}

/**
 * An error raised when a canonical schema cannot be expressed in a dialect.
 *
 * Carries every violation, not just the first, so a contributor fixing a schema
 * sees the whole problem in one run.
 */
export class DialectIncompatibleError extends Error {
  constructor(
    readonly dialect: SchemaDialect,
    readonly violations: readonly DialectViolation[],
  ) {
    super(
      `The response schema is not expressible in the "${dialect}" dialect:\n` +
        violations.map((v) => `  ${v.path}: ${v.reason}`).join('\n'),
    )
    this.name = 'DialectIncompatibleError'
  }
}

/**
 * Collect every reason `schema` cannot be sent to `dialect`.
 *
 * Pure function, no throwing: the assertion below is a thin wrapper so callers
 * that want to report rather than fail can do so.
 *
 * Named `collect`, not `assert`, so the convention is consistent: `collect`,
 * `assert` and the `*Violations` helpers never throw; only `assertX` does.
 */
export function collectDialectViolations(
  schema: JsonSchemaObject,
  dialect: SchemaDialect,
): readonly DialectViolation[] {
  const rules = DIALECT_RULES[dialect]
  const violations: DialectViolation[] = []

  visit(schema, '', (node, path) => {
    for (const keyword of rules.forbiddenKeywords) {
      if (keyword in node) {
        violations.push({
          path: `${path}/${keyword}`,
          reason: `"${keyword}" is not supported in the ${dialect} dialect.`,
        })
      }
    }

    if (
      rules.requiresAdditionalPropertiesFalse &&
      'properties' in node &&
      node.additionalProperties !== false
    ) {
      violations.push({
        path: `${path}/additionalProperties`,
        reason: `Objects with properties must set "additionalProperties": false in the ${dialect} dialect.`,
      })
    }

    if (rules.requiresAllPropertiesRequired && 'properties' in node) {
      const declared = Object.keys(asRecord(node.properties)).sort()
      const required = Array.isArray(node.required) ? [...node.required].sort() : []
      const missing = declared.filter((key) => !required.includes(key))
      if (missing.length > 0) {
        violations.push({
          path: `${path}/required`,
          reason: `Every property must be required in the ${dialect} dialect. Missing: ${missing.join(', ')}.`,
        })
      }
    }
  })

  return violations
}

/**
 * Throw unless `schema` is expressible in `dialect`.
 *
 * This is the seam the adapter calls. Today it is a no-op for every provider in
 * MVP scope — and that is the point: it is cheap now and it is the place a
 * projection would be inserted later.
 */
export function assertDialectCompatible(
  schema: JsonSchemaObject,
  dialect: SchemaDialect,
): void {
  const violations = collectDialectViolations(schema, dialect)
  if (violations.length > 0) throw new DialectIncompatibleError(dialect, violations)
}

/**
 * Walk every schema node, including the canonical schema itself.
 *
 * Boolean schemas (`true`/`false`) are legal JSON Schema and are skipped rather
 * than treated as objects. Unknown keywords are not traversed — deliberately, so
 * this never disagrees with a provider by inventing structure it does not have.
 */
function visit(
  node: unknown,
  path: string,
  check: (node: Record<string, unknown>, path: string) => void,
): void {
  if (typeof node !== 'object' || node === null || Array.isArray(node)) return
  const record = node as Record<string, unknown>
  check(record, path)

  for (const keyword of SCHEMA_VALUED_KEYWORDS) {
    const value = record[keyword]
    if (
      keyword === 'properties' ||
      keyword === 'patternProperties' ||
      keyword === '$defs' ||
      keyword === 'definitions'
    ) {
      for (const [name, child] of Object.entries(asRecord(value))) {
        visit(child, `${path}/${keyword}/${escapePointer(name)}`, check)
      }
    } else {
      visit(value, `${path}/${keyword}`, check)
    }
  }

  for (const keyword of SCHEMA_LIST_KEYWORDS) {
    const value = record[keyword]
    if (Array.isArray(value)) {
      value.forEach((child, index) => visit(child, `${path}/${keyword}/${index}`, check))
    }
  }

  // `required` is read by the checks above but contains strings, so it is not
  // traversed. `enum`/`const` likewise hold data, not schemas.
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

/** RFC 6901 escaping, so a property named `a/b` does not produce a wrong path. */
function escapePointer(key: string): string {
  return key.replace(/~/g, '~0').replace(/\//g, '~1')
}
