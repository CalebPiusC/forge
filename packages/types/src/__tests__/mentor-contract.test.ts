import { describe, expect, it } from 'vitest'
import {
  CONFIDENCE_LEVELS,
  getMentorResponseCanonicalSchema,
  getMentorResponseJsonSchema,
  mentorResponseSchema,
  traceabilityViolations,
  type MentorResponse,
} from '../mentor-contract.js'

/** A known-good envelope. Every field is present because the schema requires it. */
function validResponse(overrides: Partial<MentorResponse> = {}): MentorResponse {
  return {
    message: 'Here is what I would draft from the approved problem statement.',
    artefacts: [
      {
        kind: 'problem-statement',
        statement: 'Planning meals around what is already in the fridge is guesswork.',
        audience: 'Home cooks who shop weekly.',
      },
    ],
    citations: [{ versionId: '3f2a1b4c-5d6e-4f7a-8b9c-0d1e2f3a4b5c', ref: 'PS-001' }],
    assumptions: [],
    questions: [
      {
        question: 'Do you want dietary constraints modelled?',
        purpose: 'Scope the data model.',
      },
    ],
    confidence: 'stated',
    ...overrides,
  }
}

describe('mentorResponseSchema — accepts valid input', () => {
  it('accepts a minimal grounded response', () => {
    expect(mentorResponseSchema.safeParse(validResponse()).success).toBe(true)
  })

  it('accepts an empty artefacts list with no citations', () => {
    // A pure-prose answer, e.g. an explanation. Nothing is claimed, so nothing
    // is ungrounded.
    expect(
      mentorResponseSchema.safeParse(
        validResponse({
          artefacts: [],
          citations: [],
          assumptions: [],
          confidence: 'inferred',
        }),
      ).success,
    ).toBe(true)
  })

  it('accepts null for a nullable field', () => {
    const parsed = mentorResponseSchema.safeParse(
      validResponse({
        artefacts: [
          {
            kind: 'requirement-set',
            requirements: [
              {
                ref: 'R-001',
                statement: 'The app lists what is in the fridge.',
                priority: 'must',
                acceptanceCriterion: null,
              },
            ],
          },
        ],
      }),
    )
    expect(parsed.success).toBe(true)
  })

  it('accepts an assumption-marked response', () => {
    expect(
      mentorResponseSchema.safeParse(
        validResponse({
          citations: [],
          assumptions: [
            {
              statement: 'The developer implied a mobile app.',
              rationale: 'The idea mentions "on the go" with no platform named.',
            },
          ],
          confidence: 'inferred',
        }),
      ).success,
    ).toBe(true)
  })
})

describe('mentorResponseSchema — rejects invalid input', () => {
  const cases: Array<[string, unknown]> = [
    ['a missing message', { ...validResponse(), message: undefined }],
    ['an empty message', { ...validResponse(), message: '' }],
    ['a missing artefacts field', { ...validResponse(), artefacts: undefined }],
    [
      'an unknown artefact kind',
      { ...validResponse(), artefacts: [{ kind: 'nonsense' }] },
    ],
    [
      'a citation that is not a UUID',
      { ...validResponse(), citations: [{ versionId: 'x', ref: 'r' }] },
    ],
    [
      'an empty citation ref',
      {
        ...validResponse(),
        citations: [{ versionId: '3f2a1b4c-5d6e-4f7a-8b9c-0d1e2f3a4b5c', ref: '' }],
      },
    ],
    [
      'more than five questions (FR-073)',
      {
        ...validResponse(),
        questions: Array.from({ length: 6 }, () => ({ question: 'q', purpose: 'p' })),
      },
    ],
    [
      'a question with no purpose (FR-073)',
      {
        ...validResponse(),
        questions: [{ question: 'Why?', purpose: '' }],
      },
    ],
    ['an invalid confidence value', { ...validResponse(), confidence: 'certain' }],
    [
      'a requirement ref of the wrong shape',
      {
        ...validResponse(),
        artefacts: [
          {
            kind: 'requirement-set',
            requirements: [
              {
                ref: 'REQ-1',
                statement: 's',
                priority: 'must',
                acceptanceCriterion: null,
              },
            ],
          },
        ],
      },
    ],
    [
      'a requirement with an invalid priority',
      {
        ...validResponse(),
        artefacts: [
          {
            kind: 'requirement-set',
            requirements: [
              {
                ref: 'R-001',
                statement: 's',
                priority: 'essential',
                acceptanceCriterion: null,
              },
            ],
          },
        ],
      },
    ],
    [
      'an empty requirement set',
      {
        ...validResponse(),
        artefacts: [{ kind: 'requirement-set', requirements: [] }],
      },
    ],
    ['a null in place of the array', { ...validResponse(), citations: null }],
    ['extra unknown fields are stripped, not trusted', 'CHECKED-SEPARATELY'],
  ]

  it.each(cases.filter(([, value]) => value !== 'CHECKED-SEPARATELY'))(
    'rejects %s',
    (_label, value) => {
      expect(mentorResponseSchema.safeParse(value).success).toBe(false)
    },
  )

  it('cannot express approval: there is no state field on an artefact', () => {
    // ADR-0008 stage 4 is structural: the contract has no way to say "approved".
    const withState = {
      ...validResponse(),
      artefacts: [{ ...validResponse().artefacts[0], state: 'approved' }],
    }
    const parsed = mentorResponseSchema.safeParse(withState)
    // Zod strips unknown keys by default rather than failing, so assert the
    // parsed value carries no state — the guarantee is absence, not rejection.
    expect(parsed.success).toBe(true)
    expect(parsed.success && parsed.data.artefacts[0]).not.toHaveProperty('state')
  })

  it('cannot carry a credential: the contract has no field that could hold one', () => {
    const withKey = { ...validResponse(), apiKey: 'sk-should-not-exist' }
    const parsed = mentorResponseSchema.safeParse(withKey)
    expect(parsed.success).toBe(true)
    expect(parsed.success && parsed.data).not.toHaveProperty('apiKey')
  })
})

describe('derived JSON Schema', () => {
  const mentorResponseJsonSchema = getMentorResponseJsonSchema()
  const MENTOR_RESPONSE_SCHEMA = getMentorResponseCanonicalSchema()

  it('is derived from the same Zod schema, not hand-written', () => {
    expect(mentorResponseJsonSchema).toBeDefined()
    expect(MENTOR_RESPONSE_SCHEMA.jsonSchema).toBe(mentorResponseJsonSchema)
  })

  it('is memoised: repeated calls return the same object', () => {
    // Derivation is lazy and cached, so importing the module costs nothing and
    // repeated adapter calls do not re-walk the schema.
    expect(getMentorResponseJsonSchema()).toBe(getMentorResponseJsonSchema())
    expect(getMentorResponseCanonicalSchema().jsonSchema).toBe(mentorResponseJsonSchema)
  })

  it('builds a fresh wrapper each call, so a caller cannot mutate the cache', () => {
    expect(getMentorResponseCanonicalSchema()).not.toBe(
      getMentorResponseCanonicalSchema(),
    )
    expect(getMentorResponseCanonicalSchema().jsonSchema).toBe(mentorResponseJsonSchema)
  })

  it('declares every root property as required (OpenAI strict mode)', () => {
    const schema = mentorResponseJsonSchema as Record<string, unknown>
    const properties = Object.keys(schema.properties as Record<string, unknown>).sort()
    expect([...(schema.required as string[])].sort()).toEqual(properties)
  })

  it('sets additionalProperties false at the root', () => {
    expect(
      (mentorResponseJsonSchema as Record<string, unknown>).additionalProperties,
    ).toBe(false)
  })

  it('contains no composition keyword strict mode rejects', () => {
    const text = JSON.stringify(mentorResponseJsonSchema)
    for (const keyword of ['allOf', 'oneOf', '"not"', '"if"']) {
      expect(text, `${keyword} must not appear`).not.toContain(keyword)
    }
  })

  it('reflects a schema change rather than drifting', () => {
    // If someone edits the Zod schema, the derived JSON must change with it.
    // This is the drift guard the design asks for: one source of truth.
    const text = JSON.stringify(mentorResponseJsonSchema)
    expect(text).toContain('"message"')
    expect(text).toContain('"artefacts"')
    expect(text).toContain('"confidence"')
    expect(text).toContain('"questions"')
  })

  it('carries a name and a version for recording with each artefact', () => {
    expect(MENTOR_RESPONSE_SCHEMA.name).toBe('mentor_response')
    expect(MENTOR_RESPONSE_SCHEMA.version).toBe(1)
  })

  it('documents that a known-bad envelope is rejected by the Zod schema', () => {
    // The JSON Schema is a wire projection; validation is always performed by
    // Zod (ADR-0008 stage 1). This asserts the validator that matters.
    expect(mentorResponseSchema.safeParse({ message: 1 }).success).toBe(false)
  })
})

describe('traceabilityViolations — structural part of ADR-0008 stage 3', () => {
  it('passes a grounded response', () => {
    expect(traceabilityViolations(validResponse())).toEqual([])
  })

  it('passes a response with no artefacts, whatever its citations', () => {
    const prose = validResponse({ artefacts: [], citations: [], confidence: 'inferred' })
    expect(traceabilityViolations(prose)).toEqual([])
  })

  it('fails artefacts with neither citations nor assumptions', () => {
    const ungrounded = validResponse({ citations: [], assumptions: [] })
    const problems = traceabilityViolations(ungrounded)
    expect(problems.length).toBeGreaterThan(0)
    expect(problems[0]).toContain('no citations and no assumptions')
  })

  it('accepts assumptions in place of citations', () => {
    const inferred = validResponse({
      citations: [],
      confidence: 'inferred',
      assumptions: [{ statement: 'Assumed web.', rationale: 'No platform named.' }],
    })
    expect(traceabilityViolations(inferred)).toEqual([])
  })

  it('fails a "stated" response with no citation', () => {
    const claimed = validResponse({
      citations: [],
      confidence: 'stated',
      assumptions: [{ statement: 's', rationale: 'r' }],
    })
    const problems = traceabilityViolations(claimed)
    expect(problems.some((p) => p.includes('"stated"'))).toBe(true)
  })

  it('returns reasons rather than throwing, so the caller decides the policy', () => {
    expect(() => traceabilityViolations(validResponse({ citations: [] }))).not.toThrow()
  })
})

describe('importing the module has no side effects', () => {
  /**
   * Bundle-safety regression guard.
   *
   * A `'use client'` import of this module pulls it into a browser bundle. When
   * `MENTOR_RESPONSE_SCHEMA` was a module-level constant, that import ran
   * `z.toJSONSchema()` at load — verified to put zod in the client bundle.
   * Derivation is now lazy, and this test keeps it that way: it asserts the
   * only exports that cost anything are the functions, called by the caller.
   */
  it('exposes no eagerly-derived schema constant', async () => {
    const module = await import('../mentor-contract.js')
    const exported = Object.keys(module)

    for (const name of exported) {
      const value = (module as unknown as Record<string, unknown>)[name]
      if (typeof value === 'object' && value !== null && 'jsonSchema' in value) {
        throw new Error(
          `"${name}" is an object carrying a derived schema. Export a function instead, ` +
            'or importing this module in a client component will derive it at load.',
        )
      }
    }
  })

  it('exposes the schema only through functions', async () => {
    const module = await import('../mentor-contract.js')
    expect(typeof module.getMentorResponseJsonSchema).toBe('function')
    expect(typeof module.getMentorResponseCanonicalSchema).toBe('function')
  })
})

describe('confidence levels', () => {
  it('are exactly stated and inferred', () => {
    expect([...CONFIDENCE_LEVELS]).toEqual(['stated', 'inferred'])
  })
})
