import { describe, expect, it } from 'vitest'
import { describedBy, firstInvalidField, parseFormFailure } from './form-errors'

/**
 * Turning a rejected write into per-field messages.
 *
 * The defect this guards against: the API said which fields it refused, and
 * both forms threw that away and showed one sentence — "Check the highlighted
 * fields and try again" — with nothing highlighted.
 */

const FIELDS = ['name', 'seedIdea', 'experienceLevel'] as const

/** The envelope `POST /v1/projects` returns for an invalid body. */
const rejected = {
  error: {
    code: 'VALIDATION_FAILED',
    message: 'Check the highlighted fields and try again.',
    requestId: '00000000-0000-4000-8000-000000000000',
    details: {
      fields: {
        name: ['A project needs a name.'],
        seedIdea: ['Describe the idea in a sentence or more.', 'A second message.'],
      },
    },
  },
}

describe('parseFormFailure', () => {
  it('keeps the summary and one message for each refused field', () => {
    const failure = parseFormFailure(rejected, FIELDS, 'Could not create the project.')

    expect(failure.message).toBe('Check the highlighted fields and try again.')
    expect(failure.fields).toEqual({
      name: 'A project needs a name.',
      seedIdea: 'Describe the idea in a sentence or more.',
    })
  })

  it('ignores fields the form does not have', () => {
    const failure = parseFormFailure(rejected, ['name'] as const, 'fallback')
    expect(failure.fields).toEqual({ name: 'A project needs a name.' })
  })

  it('returns only the summary when the API named no fields', () => {
    const failure = parseFormFailure(
      { error: { code: 'NOT_FOUND', message: 'That project does not exist.' } },
      FIELDS,
      'fallback',
    )
    expect(failure).toEqual({ message: 'That project does not exist.', fields: {} })
  })

  it.each([
    ['null (an empty or unparseable body)', null],
    ['a string', 'Bad Gateway'],
    ['an array', []],
    ['an envelope with no error', {}],
    ['an error that is not an object', { error: 'nope' }],
    ['a blank message', { error: { message: '   ' } }],
    ['a message of the wrong type', { error: { message: 42 } }],
  ])('falls back to the caller’s wording for %s', (_label, body) => {
    expect(parseFormFailure(body, FIELDS, 'Could not save.')).toEqual({
      message: 'Could not save.',
      fields: {},
    })
  })

  it.each([
    ['fields that is not an object', { fields: 'name' }],
    ['a field whose messages are not a list', { fields: { name: 'required' } }],
    ['a field with no usable message', { fields: { name: [null, '', 7] } }],
    ['details of the wrong type', 'broken'],
  ])('does not invent a field error from %s', (_label, details) => {
    const failure = parseFormFailure(
      { error: { message: 'Rejected.', details } },
      FIELDS,
      'fallback',
    )
    expect(failure).toEqual({ message: 'Rejected.', fields: {} })
  })

  it('skips unusable entries to reach the first real message', () => {
    const failure = parseFormFailure(
      {
        error: { message: 'Rejected.', details: { fields: { name: ['', 'Too long.'] } } },
      },
      FIELDS,
      'fallback',
    )
    expect(failure.fields).toEqual({ name: 'Too long.' })
  })
})

describe('firstInvalidField', () => {
  it('follows the order the form presents its fields, not the order of the errors', () => {
    const fields = { experienceLevel: 'Invalid.', seedIdea: 'Too short.' }
    expect(firstInvalidField(fields, FIELDS)).toBe('seedIdea')
  })

  it('is undefined when nothing was refused', () => {
    expect(firstInvalidField({}, FIELDS)).toBeUndefined()
  })
})

describe('describedBy', () => {
  it('joins the ids that are rendered', () => {
    expect(describedBy('seed-idea-hint', 'seed-idea-error')).toBe(
      'seed-idea-hint seed-idea-error',
    )
  })

  it('drops ids for elements that are not rendered', () => {
    expect(describedBy('seed-idea-hint', undefined, false, null, '')).toBe(
      'seed-idea-hint',
    )
  })

  it('omits the attribute entirely when there is nothing to point at', () => {
    // An empty aria-describedby is an invalid reference, not "no description".
    expect(describedBy(undefined, false)).toBeUndefined()
  })
})
