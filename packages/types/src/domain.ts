import { z } from 'zod'

/**
 * One of the six checkable quality criteria adopted in D9
 * (requirements.md §9). FORGE assesses projects against these.
 */
export const QUALITY_CRITERIA = [
  'traceable',
  'checkable',
  'justified',
  'planned',
  'understood',
  'honest',
] as const

export type QualityCriterion = (typeof QUALITY_CRITERIA)[number]

/** Requirement priority (MoSCoW, requirements.md §intro). */
export const PRIORITIES = ['must', 'should', 'could'] as const

export type Priority = (typeof PRIORITIES)[number]

/**
 * A requirement lives inside a requirements artefact version and is
 * projected into a row so traceability is a join (ADR-0011).
 */
export const requirementSchema = z.object({
  id: z.string().uuid(),
  /** Stable human-facing identifier, e.g. "R-004". */
  ref: z.string().regex(/^R-\d{3,}$/, 'Requirement references look like R-004.'),
  statement: z.string().min(1),
  /** Every must-have needs one (FR-035). */
  acceptanceCriterion: z.string().min(1).nullable(),
  priority: z.enum(PRIORITIES),
  /** Artefact version this requirement was derived from. */
  sourceVersionId: z.string().uuid().nullable(),
})

export type Requirement = z.infer<typeof requirementSchema>

/** Typed relations between entities, making traceability a join. */
export const RELATION_TYPES = [
  'derives_from',
  'satisfies',
  'depends_on',
  'supersedes',
  'blocks',
] as const

export type RelationType = (typeof RELATION_TYPES)[number]

/** An architecture decision, one per significant choice (ADR-0005). */
export const decisionSchema = z.object({
  id: z.string().uuid(),
  ref: z.string().regex(/^AD-\d{3,}$/, 'Decision references look like AD-002.'),
  title: z.string().min(1),
  context: z.string().min(1),
  options: z.array(z.string()).min(1),
  choice: z.string().min(1),
  consequences: z.string().min(1),
  /** A decision serving no requirement is flagged, not silently kept (FR-043). */
  servesRequirementRefs: z.array(z.string()).default([]),
})

export type Decision = z.infer<typeof decisionSchema>
