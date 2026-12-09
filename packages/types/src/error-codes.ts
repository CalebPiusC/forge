import { z } from 'zod'

/**
 * Error codes the API can return. Extended as capabilities land.
 *
 * The two provider blocks are additive (ADR-0027 §4). `code` is `z.string()` in
 * `apiErrorSchema`, so a client that does not know a new code still parses the
 * envelope — adding one here cannot break an existing consumer.
 *
 * The provider codes are grouped to keep the taxonomy legible:
 *
 * - `PROVIDER_*` mirror the eight classified failure kinds one to one, so the
 *   provider layer never has to invent a code at a call site.
 * - `MENTOR_OUTPUT_INVALID` is not a provider failure either: the provider
 *   succeeded and FORGE rejected the content (ADR-0008).
 * - `PROVIDER_CAPABILITY_UNSUPPORTED` is a ninth entry with **no** classified
 *   kind. It is a refusal made *before* a request is built (the selected model
 *   cannot honour the operation), not a provider failure. Keeping it distinct
 *   stops it being smuggled into `invalid-request`, which would imply the
 *   provider rejected something (provider-interface-spec §7, review finding F7).
 */
export const ERROR_CODES = {
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  NOT_FOUND: 'NOT_FOUND',
  PROJECT_NOT_FOUND: 'PROJECT_NOT_FOUND',
  ARTEFACT_IMMUTABLE: 'ARTEFACT_IMMUTABLE',
  CONFLICT: 'CONFLICT',
  CONFIGURATION_INVALID: 'CONFIGURATION_INVALID',
  INTERNAL: 'INTERNAL',

  // ---- Provider failure codes (one per ProviderErrorKind) ------------------
  PROVIDER_AUTH_FAILED: 'PROVIDER_AUTH_FAILED',
  PROVIDER_RATE_LIMITED: 'PROVIDER_RATE_LIMITED',
  PROVIDER_TIMEOUT: 'PROVIDER_TIMEOUT',
  PROVIDER_UNAVAILABLE: 'PROVIDER_UNAVAILABLE',
  PROVIDER_REQUEST_REJECTED: 'PROVIDER_REQUEST_REJECTED',
  PROVIDER_CONTENT_FILTERED: 'PROVIDER_CONTENT_FILTERED',
  PROVIDER_NOT_CONFIGURED: 'PROVIDER_NOT_CONFIGURED',
  PROVIDER_FAILED: 'PROVIDER_FAILED',

  // ---- Refusal raised before a request is built ---------------------------
  PROVIDER_CAPABILITY_UNSUPPORTED: 'PROVIDER_CAPABILITY_UNSUPPORTED',

  // ---- Model output that failed FORGE's own validation ---------------------
  /**
   * The model answered, and the answer did not pass validation (ADR-0008).
   *
   * Distinct from `VALIDATION_FAILED`, which is a malformed *request* from the
   * browser. Here the caller's input was fine and the provider returned
   * something FORGE refused to accept. Naming it separately is what lets the
   * interface say "the model's response did not pass our checks, nothing was
   * saved" rather than blaming the developer for their own input.
   *
   * Nothing is written when this is raised (ADR-0006 rule 4).
   */
  MENTOR_OUTPUT_INVALID: 'MENTOR_OUTPUT_INVALID',
} as const

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES]
