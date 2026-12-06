import type { FastifyReply } from 'fastify'
import type { ApiError, ErrorCode } from '@forge/types'

/**
 * A typed application error carrying a stable code (ADR-0003).
 *
 * Messages are safe to display: they never contain project content, secrets,
 * or stack details (NFR-024).
 */
export class AppError extends Error {
  readonly code: ErrorCode
  readonly statusCode: number
  readonly details?: Record<string, unknown>

  constructor(
    code: ErrorCode,
    message: string,
    statusCode: number,
    details?: Record<string, unknown>,
  ) {
    super(message)
    this.name = 'AppError'
    this.code = code
    this.statusCode = statusCode
    if (details !== undefined) this.details = details
  }
}

export function notFound(message: string): AppError {
  return new AppError('NOT_FOUND', message, 404)
}

export function validationFailed(
  message: string,
  details?: Record<string, unknown>,
): AppError {
  return new AppError('VALIDATION_FAILED', message, 422, details)
}

/** Write the single error envelope. Used by the error handler only. */
export function sendError(
  reply: FastifyReply,
  statusCode: number,
  code: string,
  message: string,
  requestId: string,
  details?: Record<string, unknown>,
): void {
  const body: ApiError = {
    error: {
      code,
      message,
      requestId,
      ...(details !== undefined ? { details } : {}),
    },
  }
  reply.status(statusCode).send(body)
}
