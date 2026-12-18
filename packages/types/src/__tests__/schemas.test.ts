import { describe, expect, it } from 'vitest'
import {
  ARTEFACT_KINDS,
  ARTEFACT_STAGE,
  STAGE_ORDER,
  STAGES,
  createProjectInputSchema,
  updateProjectInputSchema,
} from '../index.js'

describe('stages', () => {
  it('orders every stage exactly once', () => {
    const orders = STAGES.map((s) => STAGE_ORDER[s])
    expect(new Set(orders).size).toBe(STAGES.length)
    expect(Math.min(...orders)).toBe(0)
    expect(Math.max(...orders)).toBe(STAGES.length - 1)
  })

  it('maps every artefact to a real stage', () => {
    for (const kind of ARTEFACT_KINDS) {
      expect(STAGES).toContain(ARTEFACT_STAGE[kind])
    }
  })
})

describe('createProjectInputSchema', () => {
  it('accepts a name and a sentence-length idea', () => {
    const result = createProjectInputSchema.safeParse({
      name: 'Kitchen planner',
      seedIdea: 'A tool that helps plan meals from what is already in the fridge.',
    })
    expect(result.success).toBe(true)
  })

  it('rejects an empty name', () => {
    const result = createProjectInputSchema.safeParse({
      name: '   ',
      seedIdea: 'A tool that helps plan meals from what is already in the fridge.',
    })
    expect(result.success).toBe(false)
  })

  it('rejects an idea too short to work with', () => {
    const result = createProjectInputSchema.safeParse({
      name: 'Kitchen planner',
      seedIdea: 'meal app',
    })
    expect(result.success).toBe(false)
  })

  it('trims whitespace from the name', () => {
    const result = createProjectInputSchema.parse({
      name: '  Kitchen planner  ',
      seedIdea: 'A tool that helps plan meals from what is already in the fridge.',
    })
    expect(result.name).toBe('Kitchen planner')
  })
})

describe('updateProjectInputSchema', () => {
  it('does not accept a seed idea, which is immutable', () => {
    const result = updateProjectInputSchema.parse({
      name: 'Renamed',
      seedIdea: 'attempting to change the idea',
    } as unknown)
    expect(result).not.toHaveProperty('seedIdea')
  })

  it('refuses a blank name in words a form can show', () => {
    // The same sentence creation uses; the default ("String must contain at
    // least 1 character(s)") is not something to put beside an input.
    const result = updateProjectInputSchema.safeParse({ name: '   ' })

    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.message).toBe('A project needs a name.')
  })
})
