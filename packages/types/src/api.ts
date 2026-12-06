import { z } from 'zod'

/**
 * The single API error envelope (ADR-0003, amended by ADR-0021).
 *
 * `code` is stable and machine-readable, `message` is safe to display,
 * `details` carries structured context, and `requestId` correlates with
 * server logs without exposing project content (NFR-024).
 */
export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.record(z.string(), z.unknown()).optional(),
    requestId: z.string(),
  }),
})

export type ApiError = z.infer<typeof apiErrorSchema>

/** Error codes the MVP can return. Extended as capabilities land. */
export const ERROR_CODES = {
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  NOT_FOUND: 'NOT_FOUND',
  PROJECT_NOT_FOUND: 'PROJECT_NOT_FOUND',
  ARTEFACT_IMMUTABLE: 'ARTEFACT_IMMUTABLE',
  CONFLICT: 'CONFLICT',
  CONFIGURATION_INVALID: 'CONFIGURATION_INVALID',
  INTERNAL: 'INTERNAL',
} as const

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES]

/** Response body returned by the health endpoint. */
export const healthResponseSchema = z.object({
  status: z.literal('ok'),
  version: z.string(),
  uptimeSeconds: z.number(),
})

export type HealthResponse = z.infer<typeof healthResponseSchema>
