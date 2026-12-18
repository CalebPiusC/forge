import { z } from 'zod'

/**
 * The FORGE journey stages, in order.
 *
 * IDEA is the entry point and has no artefact of its own; DISCOVERY is the
 * first stage with one. REVIEW is the closing stage (ADR-0019 terminology is
 * still open as D10, so this follows the approved journey naming).
 */
export const STAGES = [
  'idea',
  'discovery',
  'requirements',
  'architecture',
  'roadmap',
  'build',
  'review',
] as const

export type Stage = (typeof STAGES)[number]

/** Index of each stage in the journey, for ordering and progress display. */
export const STAGE_ORDER: Record<Stage, number> = {
  idea: 0,
  discovery: 1,
  requirements: 2,
  architecture: 3,
  roadmap: 4,
  build: 5,
  review: 6,
}

/** Artefact kinds. One artefact per kind per project. */
export const ARTEFACT_KINDS = [
  'problem_statement',
  'requirements',
  'architecture',
  'roadmap',
] as const

export type ArtefactKind = (typeof ARTEFACT_KINDS)[number]

/** Which stage each artefact belongs to. */
export const ARTEFACT_STAGE: Record<ArtefactKind, Stage> = {
  problem_statement: 'discovery',
  requirements: 'requirements',
  architecture: 'architecture',
  roadmap: 'roadmap',
}

/**
 * A project is the durable record of one engineering effort: one product,
 * one idea, one accumulated set of artefacts (ADR-0011, D4 approved: one
 * project per product).
 */
export const projectSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(120),
  /** The original idea, stored verbatim and never modified (FR-002). */
  seedIdea: z.string().min(1),
  /** Domain experience level, asked rather than inferred (FR-009). */
  experienceLevel: z.enum(['beginner', 'intermediate', 'experienced']).nullable(),
  currentStage: z.enum(STAGES),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  /** Soft-delete marker. Recovery period is open as D8a (ADR-0019). */
  deletedAt: z.string().datetime().nullable(),
})

export type Project = z.infer<typeof projectSchema>

/** Payload for creating a project. */
export const createProjectInputSchema = z.object({
  name: z.string().trim().min(1, 'A project needs a name.').max(120),
  seedIdea: z
    .string()
    .trim()
    .min(
      10,
      'Describe the idea in a sentence or more, so the mentor has something to work with.',
    ),
  experienceLevel: z.enum(['beginner', 'intermediate', 'experienced']).optional(),
})

export type CreateProjectInput = z.infer<typeof createProjectInputSchema>

/** Payload for renaming a project. The seed idea is never editable. */
export const updateProjectInputSchema = z.object({
  name: z.string().trim().min(1, 'A project needs a name.').max(120).optional(),
  experienceLevel: z
    .enum(['beginner', 'intermediate', 'experienced'])
    .nullable()
    .optional(),
})

export type UpdateProjectInput = z.infer<typeof updateProjectInputSchema>
