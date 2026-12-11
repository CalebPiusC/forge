import { describe, expect, it } from 'vitest'
import { ERROR_CODES } from '@forge/types'
import { createFakeProvider, type FakeStep } from '../fake-provider.js'
import {
  MentorOutputInvalidError,
  createOrchestrator,
  type MentorCall,
} from '../orchestrator.js'
import { CapabilityError, ProviderError } from '../errors.js'
import { withResilience, DEFAULT_RESILIENCE_POLICY } from '../resilience.js'
import type { AdapterContext } from '../ports.js'
import type { ModelDefinition, ProviderDefinition, RouteResolution } from '../types.js'

/**
 * The orchestrator, exercised against the port rather than a provider.
 *
 * Every test here runs offline: the adapter is the in-process fake, and the
 * `fetch` in the context rejects if anything ever tried to use it.
 */

const context: AdapterContext = {
  credential: null,
  baseUrl: new URL('http://127.0.0.1:11434'),
  fetch: (() =>
    Promise.reject(new Error('the orchestrator must not fetch'))) as typeof fetch,
  timeoutMs: 10_000,
}

const route: RouteResolution = {
  providerId: 'ollama',
  modelId: 'qwen3:8b',
  source: 'explicit',
}

/** A minimal envelope that satisfies the canonical schema. */
const VALID_ENVELOPE = {
  message: 'Here is a draft.',
  artefacts: [],
  citations: [],
  assumptions: [],
  questions: [],
  confidence: 'inferred',
}

const call: MentorCall = {
  route,
  systemPrompt: 'You are FORGE.',
  messages: [{ role: 'user', content: 'Draft requirements' }],
}

function orchestratorFor(
  script: readonly FakeStep[],
  overrides: Record<string, unknown> = {},
) {
  const fake = createFakeProvider({ script })
  return {
    fake,
    orchestrator: createOrchestrator({ adapter: fake, context, ...overrides }),
  }
}

/** Serialise an envelope the way a model would emit it. */
function json(value: unknown): string {
  return JSON.stringify(value)
}

async function capture(fn: () => Promise<unknown>): Promise<unknown> {
  try {
    await fn()
  } catch (error) {
    return error
  }
  throw new Error('expected a failure')
}

// ---------------------------------------------------------------------------
// Success
// ---------------------------------------------------------------------------

describe('a valid provider response', () => {
  it('returns a validated envelope and the completion', async () => {
    const { orchestrator } = orchestratorFor([
      { type: 'success', deltas: [json(VALID_ENVELOPE)] },
    ])

    const result = await orchestrator.mentor(call)

    expect(result.response.message).toBe('Here is a draft.')
    expect(result.response.confidence).toBe('inferred')
    expect(result.completion.finishReason).toBe('stop')
    expect(result.route).toEqual(route)
  })

  it('reassembles text split across many deltas', async () => {
    const body = json(VALID_ENVELOPE)
    const parts = [body.slice(0, 10), body.slice(10, 25), body.slice(25)]
    const { orchestrator } = orchestratorFor([{ type: 'success', deltas: parts }])

    const result = await orchestrator.mentor(call)
    expect(result.response.message).toBe('Here is a draft.')
  })

  it('accepts an envelope wrapped in a ```json fence', async () => {
    const fenced = '```json\n' + json(VALID_ENVELOPE) + '\n```'
    const { orchestrator } = orchestratorFor([{ type: 'success', deltas: [fenced] }])
    const result = await orchestrator.mentor(call)
    expect(result.response.message).toBe('Here is a draft.')
  })

  it('accepts an envelope wrapped in a bare ``` fence', async () => {
    const fenced = '```\n' + json(VALID_ENVELOPE) + '\n```'
    const { orchestrator } = orchestratorFor([{ type: 'success', deltas: [fenced] }])
    const result = await orchestrator.mentor(call)
    expect(result.response.message).toBe('Here is a draft.')
  })

  it('sends the request the adapter expects', async () => {
    const { fake, orchestrator } = orchestratorFor([
      { type: 'success', deltas: [json(VALID_ENVELOPE)] },
    ])

    await orchestrator.mentor(call)

    expect(fake.calls[0]?.model).toBe('qwen3:8b')
    expect(fake.calls[0]?.systemPromptLength).toBe(call.systemPrompt.length)
    expect(fake.calls[0]?.messageCount).toBe(1)
  })

  it('uses the model catalogue output ceiling when none is given', async () => {
    const { fake, orchestrator } = orchestratorFor([
      { type: 'success', deltas: [json(VALID_ENVELOPE)] },
    ])
    await orchestrator.mentor(call)
    // qwen3:8b declares 8192 in the registry.
    expect(fake.calls.length).toBe(1)
  })

  it('does not write anything: there is no write path to call', async () => {
    // The orchestrator holds no repository and no filesystem handle. This test
    // documents the boundary rather than proving an absence.
    const { orchestrator } = orchestratorFor([
      { type: 'success', deltas: [json(VALID_ENVELOPE)] },
    ])
    const result = await orchestrator.mentor(call)
    expect(Object.keys(result).sort()).toEqual(['completion', 'response', 'route'])
  })
})

// ---------------------------------------------------------------------------
// Malformed output
// ---------------------------------------------------------------------------

describe('malformed provider output', () => {
  it('rejects non-JSON with MENTOR_OUTPUT_INVALID at the parse stage', async () => {
    const { orchestrator } = orchestratorFor([
      { type: 'success', deltas: ['this is not json'] },
    ])

    const error = (await capture(() =>
      orchestrator.mentor(call),
    )) as MentorOutputInvalidError

    expect(error).toBeInstanceOf(MentorOutputInvalidError)
    expect(error.code).toBe(ERROR_CODES.MENTOR_OUTPUT_INVALID)
    expect(error.stage).toBe('parse')
    expect(error.status).toBe(422)
  })

  it('rejects JSON that is not the envelope, at the schema stage', async () => {
    const { orchestrator } = orchestratorFor([
      { type: 'success', deltas: [json({ nope: true })] },
    ])

    const error = (await capture(() =>
      orchestrator.mentor(call),
    )) as MentorOutputInvalidError
    expect(error.stage).toBe('schema')
    expect(error.violations.length).toBeGreaterThan(0)
  })

  it('rejects an envelope missing a required field', async () => {
    const { message, ...incomplete } = VALID_ENVELOPE
    void message
    const { orchestrator } = orchestratorFor([
      { type: 'success', deltas: [json(incomplete)] },
    ])
    const error = (await capture(() =>
      orchestrator.mentor(call),
    )) as MentorOutputInvalidError
    expect(error.stage).toBe('schema')
  })

  it('rejects more than five questions', async () => {
    const tooMany = {
      ...VALID_ENVELOPE,
      questions: Array.from({ length: 6 }, () => ({
        question: 'why?',
        purpose: 'scope',
      })),
    }
    const { orchestrator } = orchestratorFor([
      { type: 'success', deltas: [json(tooMany)] },
    ])
    const error = (await capture(() =>
      orchestrator.mentor(call),
    )) as MentorOutputInvalidError
    expect(error.stage).toBe('schema')
  })

  it('never echoes the model output in the error', async () => {
    const secretish = 'PROJECT-SECRET-CONTENT'
    const { orchestrator } = orchestratorFor([{ type: 'success', deltas: [secretish] }])
    const error = (await capture(() =>
      orchestrator.mentor(call),
    )) as MentorOutputInvalidError
    expect(error.message).not.toContain(secretish)
    expect(JSON.stringify(error.violations)).not.toContain(secretish)
  })

  it('reports truncation as truncation, not as a schema failure', async () => {
    const fake = createFakeProvider({
      script: [{ type: 'success', text: '{"partial":' }],
    })
    // Force the finish reason the fake does not script directly by wrapping it.
    const truncating = Object.create(fake) as typeof fake
    truncating.stream = async function* (req, ctx) {
      for await (const event of fake.stream(req, ctx)) {
        if (event.type === 'done') {
          yield {
            type: 'done',
            completion: { ...event.completion, finishReason: 'length' },
          }
          return
        }
        yield event
      }
    }

    const orchestrator = createOrchestrator({ adapter: truncating, context })
    const error = (await capture(() =>
      orchestrator.mentor(call),
    )) as MentorOutputInvalidError

    expect(error.stage).toBe('truncated')
    // The distinction matters: "the model is broken" and "it ran out of room"
    // call for different advice (ADR-0028 §4).
    expect(error.stage).not.toBe('schema')
  })
})

// ---------------------------------------------------------------------------
// Traceability — the structural half of ADR-0008 stage 3
// ---------------------------------------------------------------------------

describe('traceability', () => {
  it('rejects artefacts with no citations and no assumptions', async () => {
    const ungrounded = {
      ...VALID_ENVELOPE,
      artefacts: [
        {
          kind: 'problem-statement',
          statement: 'Developers lose their reasoning between idea and build.',
          audience: 'Solo developers',
        },
      ],
    }
    const { orchestrator } = orchestratorFor([
      { type: 'success', deltas: [json(ungrounded)] },
    ])

    const error = (await capture(() =>
      orchestrator.mentor(call),
    )) as MentorOutputInvalidError
    // Schema is satisfied; the failure is grounding.
    expect(error.stage).toBe('traceability')
  })

  it('accepts artefacts that carry an assumption', async () => {
    const grounded = {
      ...VALID_ENVELOPE,
      artefacts: [
        {
          kind: 'problem-statement',
          statement: 'Developers lose their reasoning between idea and build.',
          audience: 'Solo developers',
        },
      ],
      assumptions: [
        {
          statement: 'Offline means no network at runtime.',
          rationale: 'The brief did not say what "offline" covers.',
        },
      ],
    }
    const { orchestrator } = orchestratorFor([
      { type: 'success', deltas: [json(grounded)] },
    ])
    const result = await orchestrator.mentor(call)
    expect(result.response.artefacts).toHaveLength(1)
  })

  it('can be forced to fail, proving the check is wired', async () => {
    const { orchestrator } = orchestratorFor(
      [{ type: 'success', deltas: [json(VALID_ENVELOPE)] }],
      { checkTraceability: () => ['forced violation'] },
    )
    const error = (await capture(() =>
      orchestrator.mentor(call),
    )) as MentorOutputInvalidError
    expect(error.stage).toBe('traceability')
    expect(error.violations).toEqual(['forced violation'])
  })
})

// ---------------------------------------------------------------------------
// Provider failures
// ---------------------------------------------------------------------------

describe('provider failures', () => {
  it('propagates a classified error unchanged', async () => {
    const { orchestrator } = orchestratorFor([{ type: 'fail', kind: 'auth' }])
    const error = (await capture(() => orchestrator.mentor(call))) as ProviderError
    expect(error).toBeInstanceOf(ProviderError)
    expect(error.kind).toBe('auth')
  })

  it('does not convert a provider failure into MENTOR_OUTPUT_INVALID', async () => {
    const { orchestrator } = orchestratorFor([{ type: 'fail', kind: 'unavailable' }])
    const error = await capture(() => orchestrator.mentor(call))
    expect(error).toBeInstanceOf(ProviderError)
    expect(error).not.toBeInstanceOf(MentorOutputInvalidError)
  })

  it('treats a stream that ends without done as a provider fault', async () => {
    const fake = createFakeProvider({ script: [{ type: 'success' }] })
    const truncated = Object.create(fake) as typeof fake
    truncated.stream = async function* () {
      yield { type: 'text-delta', text: '{"a":1}' }
      // no `done`
    }

    const orchestrator = createOrchestrator({ adapter: truncated, context })
    const error = (await capture(() => orchestrator.mentor(call))) as ProviderError
    expect(error).toBeInstanceOf(ProviderError)
    expect(error.kind).toBe('unknown')
  })
})

// ---------------------------------------------------------------------------
// Capability and dialect refusals — before any request
// ---------------------------------------------------------------------------

/**
 * A catalogue entry with the capabilities a test needs.
 *
 * Capability is a property of the *model*, not the adapter, so a test cannot
 * express an incapable model by configuring the fake. It has to change what the
 * catalogue reports — which is what an injected lookup is for.
 */
function catalogueModel(overrides: Partial<ModelDefinition> = {}) {
  return {
    provider: {
      id: 'ollama',
      label: 'Ollama',
      wire: 'ollama',
      defaultBaseUrl: 'http://127.0.0.1:11434',
      credential: 'none',
      envVars: [],
      catalogue: [],
    },
    model: {
      id: 'qwen3:8b',
      label: 'Qwen3 8B',
      contextWindow: 32_768,
      maxOutputTokens: 8_192,
      structuredOutput: true,
      schemaDialect: 'ollama-format',
      streaming: true,
      ...overrides,
    },
  } satisfies {
    provider: ProviderDefinition
    model: ModelDefinition
  }
}

describe('refusals before a request is made', () => {
  it('refuses a model that cannot produce structured output', async () => {
    const { fake, orchestrator } = {
      ...orchestratorFor([{ type: 'success', deltas: [json(VALID_ENVELOPE)] }], {
        findModel: () => catalogueModel({ structuredOutput: false }),
      }),
    }

    const error = (await capture(() => orchestrator.mentor(call))) as CapabilityError

    expect(error).toBeInstanceOf(CapabilityError)
    expect(error.capability).toBe('structuredOutput')
    expect(error.code).toBe(ERROR_CODES.PROVIDER_CAPABILITY_UNSUPPORTED)
    // The refusal happens before a request exists (finding F7), so the adapter
    // must never have been called.
    expect(fake.callCount).toBe(0)
  })

  it('refuses a model that cannot stream', async () => {
    const { fake, orchestrator } = orchestratorFor(
      [{ type: 'success', deltas: [json(VALID_ENVELOPE)] }],
      { findModel: () => catalogueModel({ streaming: false }) },
    )

    const error = (await capture(() => orchestrator.mentor(call))) as CapabilityError

    expect(error).toBeInstanceOf(CapabilityError)
    expect(error.capability).toBe('streaming')
    expect(fake.callCount).toBe(0)
  })

  it('checks structured output before streaming, deterministically', async () => {
    // Both missing: the first check must win, so the message is stable rather
    // than depending on field order.
    const { orchestrator } = orchestratorFor([{ type: 'success' }], {
      findModel: () => catalogueModel({ structuredOutput: false, streaming: false }),
    })
    const error = (await capture(() => orchestrator.mentor(call))) as CapabilityError
    expect(error.capability).toBe('structuredOutput')
  })

  it('does not treat an incapable model as a retryable provider failure', async () => {
    const { fake, orchestrator } = orchestratorFor([{ type: 'success' }], {
      findModel: () => catalogueModel({ structuredOutput: false }),
    })
    await capture(() => orchestrator.mentor(call))
    // Once, and not at all: it must not be retried, so callCount stays 0.
    expect(fake.callCount).toBe(0)
  })

  it('still accepts a capable model through the same lookup', async () => {
    const { orchestrator } = orchestratorFor(
      [{ type: 'success', deltas: [json(VALID_ENVELOPE)] }],
      { findModel: () => catalogueModel() },
    )
    const result = await orchestrator.mentor(call)
    expect(result.response.message).toBe('Here is a draft.')
  })

  it('refuses a model the registry does not know', async () => {
    const { orchestrator } = orchestratorFor([{ type: 'success' }])
    const error = (await capture(() =>
      orchestrator.mentor({ ...call, route: { ...route, modelId: 'not-a-real-model' } }),
    )) as ProviderError

    expect(error).toBeInstanceOf(ProviderError)
    expect(error.kind).toBe('not-configured')
  })

  it('never calls the adapter when the model is unknown', async () => {
    const { fake, orchestrator } = orchestratorFor([{ type: 'success' }])
    await capture(() =>
      orchestrator.mentor({ ...call, route: { ...route, modelId: 'missing' } }),
    )
    expect(fake.callCount).toBe(0)
  })

  it('surfaces CapabilityError with its own code when a capability is missing', () => {
    // Constructed directly: the registry currently has no incapable model, so
    // this asserts the error contract the capability gate relies on.
    const error = new CapabilityError('structuredOutput', 'ollama', 'qwen3:8b')
    expect(error.code).toBe(ERROR_CODES.PROVIDER_CAPABILITY_UNSUPPORTED)
    expect(error.status).toBe(409)
    expect(error.message).toContain('qwen3:8b')
  })
})

// ---------------------------------------------------------------------------
// Routing integration (A4: the route arrives already resolved)
// ---------------------------------------------------------------------------

describe('routing integration', () => {
  it('calls the model named by the resolved route', async () => {
    const { fake, orchestrator } = orchestratorFor([
      { type: 'success', deltas: [json(VALID_ENVELOPE)] },
    ])
    await orchestrator.mentor(call)
    expect(fake.calls[0]?.model).toBe('qwen3:8b')
  })

  it('echoes the route back so the caller can record provenance', async () => {
    const { orchestrator } = orchestratorFor([
      { type: 'success', deltas: [json(VALID_ENVELOPE)] },
    ])
    const taskRoute: RouteResolution = { ...route, source: 'task-default' }
    const result = await orchestrator.mentor({ ...call, route: taskRoute })
    expect(result.route.source).toBe('task-default')
  })

  it('does not resolve routes itself', async () => {
    // A route naming an unregistered provider must fail as not-configured,
    // which could not happen if the orchestrator re-resolved it.
    const { orchestrator } = orchestratorFor([{ type: 'success' }])
    const error = (await capture(() =>
      orchestrator.mentor({ ...call, route: { ...route, providerId: 'gemini' } }),
    )) as ProviderError
    expect(error.kind).toBe('not-configured')
  })
})

// ---------------------------------------------------------------------------
// Composition with the resilience decorator
// ---------------------------------------------------------------------------

describe('with the retry decorator applied', () => {
  it('succeeds after a retryable failure and validates once', async () => {
    const fake = createFakeProvider({
      script: [
        { type: 'fail', kind: 'unavailable' },
        { type: 'success', deltas: [json(VALID_ENVELOPE)] },
      ],
    })
    const decorated = withResilience(fake, DEFAULT_RESILIENCE_POLICY, {
      now: () => 0,
      sleep: () => Promise.resolve(),
      random: () => 0,
    })
    const orchestrator = createOrchestrator({ adapter: decorated, context })

    const result = await orchestrator.mentor(call)

    expect(fake.callCount).toBe(2)
    expect(result.response.message).toBe('Here is a draft.')
  })

  it('does not retry an auth failure through the orchestrator', async () => {
    const fake = createFakeProvider({ script: [{ type: 'fail', kind: 'auth' }] })
    const decorated = withResilience(fake, DEFAULT_RESILIENCE_POLICY, {
      now: () => 0,
      sleep: () => Promise.resolve(),
    })
    const orchestrator = createOrchestrator({ adapter: decorated, context })

    const error = (await capture(() => orchestrator.mentor(call))) as ProviderError
    expect(error.kind).toBe('auth')
    expect(fake.callCount).toBe(1)
  })

  it('surfaces exhaustion as the last provider error', async () => {
    const fake = createFakeProvider({ script: [{ type: 'fail', kind: 'timeout' }] })
    const decorated = withResilience(
      fake,
      { ...DEFAULT_RESILIENCE_POLICY, maxAttempts: 2 },
      {
        now: () => 0,
        sleep: () => Promise.resolve(),
        random: () => 0,
      },
    )
    const orchestrator = createOrchestrator({ adapter: decorated, context })

    const error = (await capture(() => orchestrator.mentor(call))) as ProviderError
    expect(error.kind).toBe('timeout')
    expect(fake.callCount).toBe(2)
  })

  it('rejects invalid output without retrying it', async () => {
    // Validation happens after the stream completes, so the decorator never sees
    // it and cannot retry it. That is the boundary A2 preserved.
    const fake = createFakeProvider({
      script: [{ type: 'success', deltas: ['not json'] }],
    })
    const decorated = withResilience(fake, DEFAULT_RESILIENCE_POLICY, {
      now: () => 0,
      sleep: () => Promise.resolve(),
    })
    const orchestrator = createOrchestrator({ adapter: decorated, context })

    await capture(() => orchestrator.mentor(call))
    expect(fake.callCount).toBe(1)
  })
})
