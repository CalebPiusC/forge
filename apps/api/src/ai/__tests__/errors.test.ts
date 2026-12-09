import { describe, expect, it } from 'vitest'
import { ERROR_CODES, apiErrorSchema } from '@forge/types'
import {
  CAPABILITIES,
  CapabilityError,
  PROVIDER_ERROR_KINDS,
  PROVIDER_ERROR_MAPPING,
  ProviderError,
  classifyError,
  toProviderError,
  type ProviderErrorKind,
} from '../errors.js'

describe('provider error taxonomy', () => {
  /**
   * The completeness test the design asks for: enumerate the union so a kind
   * added without a mapping fails here rather than at runtime.
   */
  it('maps every kind to exactly one status, code and retry decision', () => {
    for (const kind of PROVIDER_ERROR_KINDS) {
      const mapping = PROVIDER_ERROR_MAPPING[kind]
      expect(mapping, `no mapping for kind "${kind}"`).toBeDefined()
      expect(typeof mapping.status).toBe('number')
      expect(mapping.status).toBeGreaterThanOrEqual(400)
      expect(mapping.status).toBeLessThan(600)
      expect(typeof mapping.code).toBe('string')
      expect(typeof mapping.retry.retry).toBe('boolean')
      expect(typeof mapping.actionable).toBe('boolean')
    }
  })

  it('has no mapping for a kind that is not in the union', () => {
    const mapped = Object.keys(PROVIDER_ERROR_MAPPING)
    expect(new Set(mapped)).toEqual(new Set(PROVIDER_ERROR_KINDS))
    expect(mapped).toHaveLength(PROVIDER_ERROR_KINDS.length)
  })

  it('has exactly the eight kinds the specification names', () => {
    expect([...PROVIDER_ERROR_KINDS].sort()).toEqual(
      [
        'auth',
        'content-filter',
        'invalid-request',
        'not-configured',
        'rate-limited',
        'timeout',
        'unavailable',
        'unknown',
      ].sort(),
    )
  })

  it('uses the status and code from the specification', () => {
    // Copied from provider-interface-spec §4 so a silent edit fails here.
    const expected: Record<ProviderErrorKind, { status: number; code: string }> = {
      auth: { status: 409, code: 'PROVIDER_AUTH_FAILED' },
      'rate-limited': { status: 429, code: 'PROVIDER_RATE_LIMITED' },
      timeout: { status: 504, code: 'PROVIDER_TIMEOUT' },
      unavailable: { status: 503, code: 'PROVIDER_UNAVAILABLE' },
      'invalid-request': { status: 502, code: 'PROVIDER_REQUEST_REJECTED' },
      'content-filter': { status: 422, code: 'PROVIDER_CONTENT_FILTERED' },
      'not-configured': { status: 409, code: 'PROVIDER_NOT_CONFIGURED' },
      unknown: { status: 502, code: 'PROVIDER_FAILED' },
    }

    for (const [kind, want] of Object.entries(expected) as [
      ProviderErrorKind,
      { status: number; code: string },
    ][]) {
      expect(PROVIDER_ERROR_MAPPING[kind].status).toBe(want.status)
      expect(PROVIDER_ERROR_MAPPING[kind].code).toBe(want.code)
    }
  })

  it('never retries auth, invalid-request, content-filter, not-configured or unknown', () => {
    // A revoked key retried three times is three 401s and a slower failure.
    for (const kind of [
      'auth',
      'invalid-request',
      'content-filter',
      'not-configured',
      'unknown',
    ] as const) {
      expect(PROVIDER_ERROR_MAPPING[kind].retry.retry).toBe(false)
    }
  })

  it('retries only rate-limited, timeout and unavailable', () => {
    const retryable = PROVIDER_ERROR_KINDS.filter(
      (kind) => PROVIDER_ERROR_MAPPING[kind].retry.retry,
    )
    expect([...retryable].sort()).toEqual(['rate-limited', 'timeout', 'unavailable'])
  })

  it('honours retry-after only for rate limiting', () => {
    for (const kind of PROVIDER_ERROR_KINDS) {
      const retry = PROVIDER_ERROR_MAPPING[kind].retry
      if (retry.retry) {
        expect(retry.honourRetryAfter).toBe(kind === 'rate-limited')
      }
    }
  })

  it('maps every kind to a code that exists in the shared taxonomy', () => {
    const known = new Set<string>(Object.values(ERROR_CODES))
    for (const kind of PROVIDER_ERROR_KINDS) {
      expect(known.has(PROVIDER_ERROR_MAPPING[kind].code)).toBe(true)
    }
  })
})

describe('ProviderError', () => {
  it('carries the mapping for its kind', () => {
    const error = new ProviderError('auth')
    expect(error.kind).toBe('auth')
    expect(error.status).toBe(409)
    expect(error.code).toBe('PROVIDER_AUTH_FAILED')
  })

  it('exposes retryability from the mapping', () => {
    expect(new ProviderError('unavailable').retryable).toBe(true)
    expect(new ProviderError('auth').retryable).toBe(false)
  })

  it('uses a fixed, safe message rather than provider text', () => {
    // The constructor takes no message: provider error bodies can echo the
    // request, which contains project content (NFR-020, NFR-024).
    const error = new ProviderError('unknown')
    expect(error.message).toBe('The provider request failed. Nothing was saved.')
    expect(error.message).not.toContain('{')
  })

  it('does not accept a provider-supplied message', () => {
    // Compile-time proof: the second argument is options, not a string.
    const error = new ProviderError('timeout', { providerId: 'openai', modelId: 'm' })
    expect(error.message).toBe(
      'The provider took too long to respond. Nothing was saved.',
    )
    expect(error.providerId).toBe('openai')
  })

  it('produces log context with no message and no credential', () => {
    const context = new ProviderError('rate-limited', {
      retryAfterSeconds: 3,
    }).toLogContext()
    expect(context).toEqual({
      kind: 'rate-limited',
      code: 'PROVIDER_RATE_LIMITED',
      status: 429,
      retryAfterSeconds: 3,
    })
    expect(JSON.stringify(context)).not.toContain('sk-')
  })

  it('omits optional fields from log context when absent', () => {
    const context = new ProviderError('auth').toLogContext()
    expect(context).not.toHaveProperty('providerId')
    expect(context).not.toHaveProperty('retryAfterSeconds')
  })

  it('serialises without a provider message or secret', () => {
    const error = new ProviderError('auth', { providerId: 'openai' })
    const json = JSON.stringify({ ...error.toLogContext() })
    expect(json).not.toContain('key')
    expect(json).not.toContain('Bearer')
  })
})

describe('CapabilityError', () => {
  it('uses the capability code and is not a ProviderError', () => {
    const error = new CapabilityError('structuredOutput', 'groq', 'qwen/qwen3.8-27b')
    expect(error.code).toBe('PROVIDER_CAPABILITY_UNSUPPORTED')
    expect(error.status).toBe(409)
    expect(error).not.toBeInstanceOf(ProviderError)
  })

  it('names the model and the capability in its message', () => {
    const error = new CapabilityError('streaming', 'ollama', 'qwen3:8b')
    expect(error.message).toContain('ollama/qwen3:8b')
    expect(error.message).toContain('stream responses')
  })

  it('has a label for every capability', () => {
    for (const capability of CAPABILITIES) {
      const error = new CapabilityError(capability, 'p', 'm')
      expect(error.message.length).toBeGreaterThan(20)
    }
  })
})

describe('classifyError', () => {
  it('returns the kind of an existing ProviderError', () => {
    expect(classifyError(new ProviderError('rate-limited'))).toBe('rate-limited')
  })

  it('classifies abort-like errors as timeout', () => {
    expect(
      classifyError(Object.assign(new Error('aborted'), { name: 'AbortError' })),
    ).toBe('timeout')
    expect(
      classifyError(Object.assign(new Error('timed out'), { name: 'TimeoutError' })),
    ).toBe('timeout')
  })

  it('classifies a network TypeError as unavailable', () => {
    expect(classifyError(new TypeError('fetch failed'))).toBe('unavailable')
  })

  it('classifies anything unrecognised as unknown rather than throwing', () => {
    // Totality: this function must never throw, because the retry decorator
    // depends on getting a kind back for any input.
    const inputs: unknown[] = [undefined, null, 0, 'x', {}, [], Symbol('s'), () => {}]
    for (const input of inputs) {
      expect(() => classifyError(input)).not.toThrow()
      expect(classifyError(input)).toBe('unknown')
    }
  })

  it('does not let a CapabilityError masquerade as a provider failure', () => {
    // Defensive: a CapabilityError should never reach the retry decorator, but
    // if it does it must not be retried.
    const kind = classifyError(new CapabilityError('structuredOutput', 'p', 'm'))
    expect(PROVIDER_ERROR_MAPPING[kind].retry.retry).toBe(false)
  })
})

describe('toProviderError', () => {
  it('returns an existing ProviderError unchanged when there is no override', () => {
    const original = new ProviderError('auth')
    expect(toProviderError(original)).toBe(original)
  })

  it('applies an adapter override, because a 401 is auth however it surfaced', () => {
    const error = toProviderError(new TypeError('fetch failed'), 'auth', {
      providerId: 'openai',
    })
    expect(error.kind).toBe('auth')
    expect(error.providerId).toBe('openai')
  })

  it('classifies when no override is given', () => {
    expect(toProviderError(new TypeError('boom')).kind).toBe('unavailable')
  })

  it('carries retry-after through', () => {
    const error = toProviderError(new Error('429'), 'rate-limited', {
      retryAfterSeconds: 12,
    })
    expect(error.retryAfterSeconds).toBe(12)
  })
})

describe('error codes are additive to the shared envelope', () => {
  it('parses an API error carrying a provider code', () => {
    // The point of `code: z.string()`: adding a code cannot break a client.
    const parsed = apiErrorSchema.safeParse({
      error: {
        code: PROVIDER_ERROR_MAPPING['rate-limited'].code,
        message: 'Rate limited.',
        requestId: 'req-1',
      },
    })
    expect(parsed.success).toBe(true)
  })

  it('still parses every pre-existing code', () => {
    for (const code of [
      'VALIDATION_FAILED',
      'NOT_FOUND',
      'PROJECT_NOT_FOUND',
      'ARTEFACT_IMMUTABLE',
      'CONFLICT',
      'CONFIGURATION_INVALID',
      'INTERNAL',
    ]) {
      const parsed = apiErrorSchema.safeParse({
        error: { code, message: 'x', requestId: 'r' },
      })
      expect(parsed.success, code).toBe(true)
    }
  })

  it('exposes nine provider codes: eight kinds plus the capability refusal', () => {
    const providerCodes = Object.values(ERROR_CODES).filter((code) =>
      code.startsWith('PROVIDER_'),
    )
    expect(providerCodes).toHaveLength(9)
    expect(providerCodes).toContain('PROVIDER_CAPABILITY_UNSUPPORTED')
  })

  it('keeps the deterministic domain codes intact', () => {
    expect(ERROR_CODES.VALIDATION_FAILED).toBe('VALIDATION_FAILED')
    expect(ERROR_CODES.INTERNAL).toBe('INTERNAL')
  })

  it('carries MENTOR_OUTPUT_INVALID as a distinct code (ADR-0008)', () => {
    expect(ERROR_CODES.MENTOR_OUTPUT_INVALID).toBe('MENTOR_OUTPUT_INVALID')
    // It must not alias VALIDATION_FAILED: the caller's request was well formed
    // and the model's answer was not, which are different messages to the user.
    expect(ERROR_CODES.MENTOR_OUTPUT_INVALID).not.toBe(ERROR_CODES.VALIDATION_FAILED)
  })

  it('does not make MENTOR_OUTPUT_INVALID look like a provider code', () => {
    // It is raised after a successful provider call, so prefixing it PROVIDER_
    // would imply the provider failed. The count assertion above depends on it.
    expect(ERROR_CODES.MENTOR_OUTPUT_INVALID.startsWith('PROVIDER_')).toBe(false)
  })

  it('keeps every error code unique', () => {
    const values = Object.values(ERROR_CODES)
    expect(new Set(values).size).toBe(values.length)
  })
})
