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

/**
 * Error codes live in `./error-codes.ts` so the provider layer can extend the
 * taxonomy without this file growing a second concern. Re-exported here so
 * every existing `import { ERROR_CODES } from '@forge/types'` is unchanged.
 */
export { ERROR_CODES, type ErrorCode } from './error-codes.js'

/** Response body returned by the health endpoint. */
export const healthResponseSchema = z.object({
  status: z.literal('ok'),
  version: z.string(),
  uptimeSeconds: z.number(),
})

export type HealthResponse = z.infer<typeof healthResponseSchema>
