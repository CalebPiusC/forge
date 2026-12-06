import { z } from 'zod'
import { ARTEFACT_KINDS } from './project.js'

/**
 * Artefact version states (ADR-0005).
 *
 * Approved versions are immutable. Approval is recorded as an event; `state`
 * is a denormalised cache validated against the event log in tests.
 */
export const VERSION_STATES = ['draft', 'approved', 'superseded'] as const

export type VersionState = (typeof VERSION_STATES)[number]

/** Who produced a version. Used to distinguish AI output from developer content. */
export const VERSION_AUTHORS = ['human', 'mentor'] as const

export type VersionAuthor = (typeof VERSION_AUTHORS)[number]

/** One immutable snapshot of an artefact. */
export const artefactVersionSchema = z.object({
  id: z.string().uuid(),
  artefactId: z.string().uuid(),
  versionNo: z.number().int().positive(),
  state: z.enum(VERSION_STATES),
  author: z.enum(VERSION_AUTHORS),
  /** Shape version of `content`, so old content stays readable. */
  schemaVersion: z.number().int().positive(),
  /** Validated JSON document. Shape depends on the artefact kind. */
  content: z.unknown(),
  createdAt: z.string().datetime(),
})

export type ArtefactVersion = z.infer<typeof artefactVersionSchema>

/** A stable artefact identity with its version history. */
export const artefactSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  kind: z.enum(ARTEFACT_KINDS),
  createdAt: z.string().datetime(),
})

export type Artefact = z.infer<typeof artefactSchema>

/** An approval event: the only path to approved state (ADR-0005, ADR-0006). */
export const approvalSchema = z.object({
  id: z.string().uuid(),
  artefactVersionId: z.string().uuid(),
  approvedAt: z.string().datetime(),
  note: z.string().max(2000).nullable(),
})

export type Approval = z.infer<typeof approvalSchema>
