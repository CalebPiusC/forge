import { describe, expect, it } from 'vitest'
import { getMentorResponseCanonicalSchema, type JsonSchemaObject } from '@forge/types'
import {
  DialectIncompatibleError,
  SCHEMA_DIALECTS,
  assertDialectCompatible,
  collectDialectViolations,
  type SchemaDialect,
} from '../dialects.js'

/** A minimal well-formed strict schema, for tests that are not about the envelope. */
function strictSchema(): JsonSchemaObject {
  return {
    type: 'object',
    properties: { a: { type: 'string' }, b: { type: 'number' } },
    required: ['a', 'b'],
    additionalProperties: false,
  }
}

describe('the canonical mentor schema is expressible in every dialect', () => {
  it.each(SCHEMA_DIALECTS)('passes for %s', (dialect: SchemaDialect) => {
    // This is the claim that makes the deferred projection safe (ADR-0027 §3):
    // for every dialect FORGE knows, the canonical schema is accepted unchanged.
    expect(() =>
      assertDialectCompatible(getMentorResponseCanonicalSchema().jsonSchema, dialect),
    ).not.toThrow()
  })

  it.each(SCHEMA_DIALECTS)('reports no violations for %s', (dialect: SchemaDialect) => {
    const violations = collectDialectViolations(
      getMentorResponseCanonicalSchema().jsonSchema,
      dialect,
    )
    expect(violations).toEqual([])
  })

  it('is strict-mode clean: additionalProperties false at the root', () => {
    expect(getMentorResponseCanonicalSchema().jsonSchema.additionalProperties).toBe(false)
  })

  it('is strict-mode clean: no composition keywords anywhere', () => {
    const text = JSON.stringify(getMentorResponseCanonicalSchema().jsonSchema)
    for (const keyword of ['allOf', 'oneOf', '"not"', '"if"']) {
      expect(text, `${keyword} must not appear`).not.toContain(keyword)
    }
  })

  it('is strict-mode clean: every root property is required', () => {
    const schema = getMentorResponseCanonicalSchema().jsonSchema
    const properties = Object.keys(schema.properties as Record<string, unknown>).sort()
    const required = [...(schema.required as string[])].sort()
    expect(required).toEqual(properties)
  })
})

describe('assertion can actually fail', () => {
  /**
   * P1's definition of done: "the assertion must be able to fail, or it is
   * decorative". These tests are the reason to believe the passing ones above.
   */

  it('rejects an unsupported keyword in openai-strict', () => {
    const schema: JsonSchemaObject = {
      type: 'object',
      properties: { a: { type: 'string' } },
      required: ['a'],
      allOf: [{ type: 'object' }],
    }
    expect(() => assertDialectCompatible(schema, 'openai-strict')).toThrow(
      DialectIncompatibleError,
    )
  })

  it('names the offending keyword and its path', () => {
    const schema: JsonSchemaObject = {
      type: 'object',
      properties: { a: { allOf: [{ type: 'string' }] } },
      required: ['a'],
      additionalProperties: false,
    }
    const violations = collectDialectViolations(schema, 'openai-strict')
    expect(violations).toHaveLength(1)
    expect(violations[0]?.path).toBe('/properties/a/allOf')
    expect(violations[0]?.reason).toContain('allOf')
  })

  it('rejects a missing additionalProperties: false', () => {
    const schema: JsonSchemaObject = {
      type: 'object',
      properties: { a: { type: 'string' } },
      required: ['a'],
    }
    expect(() => assertDialectCompatible(schema, 'openai-strict')).toThrow(
      /additionalProperties/,
    )
  })

  it('rejects an optional property in openai-strict', () => {
    const schema: JsonSchemaObject = {
      type: 'object',
      properties: { a: { type: 'string' }, b: { type: 'string' } },
      required: ['a'],
      additionalProperties: false,
    }
    const violations = collectDialectViolations(schema, 'openai-strict')
    expect(violations).toHaveLength(1)
    expect(violations[0]?.reason).toContain('b')
  })

  it('reports every violation, not just the first', () => {
    const schema: JsonSchemaObject = {
      type: 'object',
      properties: { a: { type: 'string' } },
      required: [],
      oneOf: [{ type: 'object' }],
    }
    const violations = collectDialectViolations(schema, 'openai-strict')
    // oneOf unsupported, additionalProperties missing, property a not required
    expect(violations.length).toBeGreaterThanOrEqual(3)
  })

  it('accepts deep-nested violations', () => {
    const schema: JsonSchemaObject = {
      type: 'object',
      properties: {
        items: {
          type: 'array',
          items: {
            type: 'object',
            properties: { x: { type: 'string' } },
            required: ['x'],
            allOf: [],
          },
        },
      },
      required: ['items'],
      additionalProperties: false,
    }
    const violations = collectDialectViolations(schema, 'openai-strict')
    expect(violations.some((v) => v.path === '/properties/items/items/allOf')).toBe(true)
  })

  it('accepts a nullable field expressed as required-with-null', () => {
    // This is the modelling rule the canonical schema depends on.
    const schema: JsonSchemaObject = {
      type: 'object',
      properties: { note: { anyOf: [{ type: 'string' }, { type: 'null' }] } },
      required: ['note'],
      additionalProperties: false,
    }
    expect(() => assertDialectCompatible(schema, 'openai-strict')).not.toThrow()
  })
})

describe('permissive dialects are permissive', () => {
  it('ollama-format accepts a schema that openai-strict rejects', () => {
    const schema: JsonSchemaObject = {
      type: 'object',
      properties: { a: { type: 'string' }, b: { type: 'string' } },
      required: ['a'],
      oneOf: [{ type: 'object' }],
    }
    expect(() => assertDialectCompatible(schema, 'ollama-format')).not.toThrow()
    expect(() => assertDialectCompatible(schema, 'openai-strict')).toThrow()
  })

  it('anthropic-json forbids no keywords', () => {
    const schema: JsonSchemaObject = {
      type: 'object',
      properties: { a: { type: 'string' } },
      oneOf: [{ type: 'object' }],
    }
    expect(() => assertDialectCompatible(schema, 'anthropic-json')).not.toThrow()
  })

  it('gemini-json rejects composition keywords but not optionality', () => {
    const withComposition: JsonSchemaObject = { not: { type: 'string' } }
    expect(() => assertDialectCompatible(withComposition, 'gemini-json')).toThrow()

    const optionalProperty: JsonSchemaObject = {
      type: 'object',
      properties: { a: { type: 'string' } },
      required: [],
    }
    expect(() => assertDialectCompatible(optionalProperty, 'gemini-json')).not.toThrow()
  })
})

describe('traversal robustness', () => {
  it('handles an empty schema without throwing', () => {
    expect(() => collectDialectViolations({}, 'openai-strict')).not.toThrow()
  })

  it('skips boolean schemas rather than treating them as objects', () => {
    // `additionalProperties: true` and `items: false` are legal JSON Schema.
    const schema: JsonSchemaObject = {
      type: 'object',
      properties: {},
      required: [],
      additionalProperties: true,
    }
    expect(() => collectDialectViolations(schema, 'ollama-format')).not.toThrow()
  })

  it('escapes a property name containing a slash in the reported path', () => {
    const schema: JsonSchemaObject = {
      type: 'object',
      properties: { 'a/b': { allOf: [] } },
      required: ['a/b'],
      additionalProperties: false,
    }
    const violations = collectDialectViolations(schema, 'openai-strict')
    expect(violations[0]?.path).toBe('/properties/a~1b/allOf')
  })

  it('walks $defs', () => {
    const schema: JsonSchemaObject = {
      type: 'object',
      properties: {},
      required: [],
      additionalProperties: false,
      $defs: { reused: { if: { type: 'string' } } },
    }
    const violations = collectDialectViolations(schema, 'openai-strict')
    expect(violations.some((v) => v.path.includes('$defs/reused'))).toBe(true)
  })

  it('is a pure function: it does not mutate the schema', () => {
    const schema = strictSchema()
    const before = JSON.stringify(schema)
    collectDialectViolations(schema, 'openai-strict')
    expect(JSON.stringify(schema)).toBe(before)
  })
})
