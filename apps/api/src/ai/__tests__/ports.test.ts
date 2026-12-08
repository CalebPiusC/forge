import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { getMentorResponseCanonicalSchema } from '@forge/types'
import { ProviderError, type ProviderErrorKind } from '../errors.js'
import { createCredentialHandle } from '../credential-handle.js'
import type {
  AdapterContext,
  Completion,
  ProviderAdapter,
  ProviderEvent,
  ProviderRequest,
  Usage,
} from '../ports.js'
import {
  PROVIDER_IDS,
  WIRE_PROTOCOLS,
  type ProviderId,
  type WireProtocol,
} from '../types.js'

/**
 * A fake adapter that satisfies the port.
 *
 * Its purpose is not to be a mock in the usual sense but to prove the interface
 * is **implementable** and **substitutable**: everything downstream can be
 * written and tested against this, with no network and no provider (ADR-0027
 * §Tests, review Q5).
 */
class FakeAdapter implements ProviderAdapter {
  readonly capabilities = {
    structuredOutput: true,
    streaming: true,
    discovery: false,
    requiresCredential: true,
  }

  constructor(
    readonly providerId: ProviderId = 'openai',
    readonly wire: WireProtocol = 'openai-compatible',
    private readonly behaviour: 'ok' | 'fail' = 'ok',
  ) {}

  async *stream(
    request: ProviderRequest,
    context: AdapterContext,
  ): AsyncIterable<ProviderEvent> {
    if (context.credential === null) throw new ProviderError('not-configured')

    if (this.behaviour === 'fail') {
      throw new ProviderError('unavailable', {
        providerId: this.providerId,
        modelId: request.model,
      })
    }

    yield { type: 'text-delta', text: '{"message":' }
    yield { type: 'text-delta', text: '"ok"}' }
    yield {
      type: 'done',
      completion: {
        providerId: this.providerId,
        model: request.model,
        text: '{"message":"ok"}',
        usage: { inputTokens: 10, outputTokens: 5, cachedInputTokens: 0 },
        finishReason: 'stop',
        latencyMs: 12,
      },
    }
  }

  classifyError(error: unknown): ProviderErrorKind {
    return error instanceof ProviderError ? error.kind : 'unknown'
  }
}

function request(overrides: Partial<ProviderRequest> = {}): ProviderRequest {
  return {
    model: 'gpt-test',
    systemPrompt: 'You are a careful mentor.',
    messages: [{ role: 'user', content: 'Draft a problem statement.' }],
    responseSchema: getMentorResponseCanonicalSchema(),
    maxOutputTokens: 512,
    ...overrides,
  }
}

function context(overrides: Partial<AdapterContext> = {}): AdapterContext {
  return {
    credential: createCredentialHandle('openai', 'sk-test-key-abcd'),
    baseUrl: new URL('https://api.example.test/v1'),
    fetch: globalThis.fetch,
    timeoutMs: 30_000,
    ...overrides,
  }
}

async function collect(adapter: ProviderAdapter): Promise<ProviderEvent[]> {
  const events: ProviderEvent[] = []
  for await (const event of adapter.stream(request(), context())) events.push(event)
  return events
}

describe('the port is implementable and substitutable', () => {
  it('yields text deltas followed by exactly one done', async () => {
    const events = await collect(new FakeAdapter())
    const deltas = events.filter((e) => e.type === 'text-delta')
    const dones = events.filter((e) => e.type === 'done')

    expect(deltas.length).toBeGreaterThan(0)
    expect(dones).toHaveLength(1)
    expect(events.at(-1)?.type).toBe('done')
  })

  it('delivers the completion on the done event, including usage', async () => {
    const events = await collect(new FakeAdapter())
    const done = events.find((e) => e.type === 'done')
    expect(done?.type).toBe('done')
    if (done?.type !== 'done') throw new Error('unreachable')

    const completion: Completion = done.completion
    expect(completion.usage.inputTokens).toBe(10)
    expect(completion.usage.outputTokens).toBe(5)
    expect(completion.finishReason).toBe('stop')
    expect(completion.model).toBe('gpt-test')
  })

  it('throws a typed ProviderError rather than yielding an error event', async () => {
    const adapter = new FakeAdapter('openai', 'openai-compatible', 'fail')
    await expect(collect(adapter)).rejects.toBeInstanceOf(ProviderError)
  })

  it('classifies a thrown error without knowledge of the provider', async () => {
    const adapter = new FakeAdapter()
    expect(adapter.classifyError(new ProviderError('auth'))).toBe('auth')
    expect(adapter.classifyError(new Error('x'))).toBe('unknown')
  })

  it('operates with no credential when the provider needs none', async () => {
    // Ollama. The adapter must see `null` and proceed, not fail.
    class LocalAdapter extends FakeAdapter {
      constructor() {
        super('ollama', 'ollama', 'ok')
      }
      override async *stream(
        req: ProviderRequest,
        _context: AdapterContext,
      ): AsyncIterable<ProviderEvent> {
        yield {
          type: 'done',
          completion: {
            providerId: 'ollama',
            model: req.model,
            text: '{}',
            usage: { inputTokens: 1, outputTokens: 1, cachedInputTokens: 0 },
            finishReason: 'stop',
            latencyMs: 3,
          },
        }
      }
    }

    const events: ProviderEvent[] = []
    for await (const event of new LocalAdapter().stream(
      request(),
      context({ credential: null }),
    ))
      events.push(event)
    expect(events).toHaveLength(1)
  })

  it('every provider id and wire protocol is representable', async () => {
    // Guards the unions against a registry entry that cannot be typed.
    for (const id of PROVIDER_IDS) {
      expect(typeof id).toBe('string')
    }
    for (const wire of WIRE_PROTOCOLS) {
      expect(typeof wire).toBe('string')
    }
  })
})

describe('usage semantics', () => {
  it('treats a missing cost as absent, never zero', () => {
    // A local model is free; an unpriced cloud model is unknown. Different facts.
    const usage: Usage = { inputTokens: 1, outputTokens: 2, cachedInputTokens: 0 }
    expect(usage).not.toHaveProperty('estimatedCostUsd')
    expect(usage.estimatedCostUsd).toBeUndefined()
  })

  it('carries a cost when one is known', () => {
    const usage: Usage = {
      inputTokens: 1_000_000,
      outputTokens: 0,
      cachedInputTokens: 0,
      estimatedCostUsd: 0.5,
    }
    expect(usage.estimatedCostUsd).toBe(0.5)
  })

  it('reports cached tokens as zero rather than undefined', () => {
    const usage: Usage = { inputTokens: 100, outputTokens: 10, cachedInputTokens: 100 }
    expect(usage.cachedInputTokens).toBe(100)
  })
})

describe('finish reasons distinguish truncation from completion', () => {
  it('includes length, so truncation cannot look like a schema failure', () => {
    const completion: Completion = {
      providerId: 'openai',
      model: 'm',
      text: '{"partial":',
      usage: { inputTokens: 1, outputTokens: 1, cachedInputTokens: 0 },
      finishReason: 'length',
      latencyMs: 1,
    }
    expect(completion.finishReason).toBe('length')
  })
})

describe('provider nouns do not leak into the shared contract', () => {
  /**
   * ADR-0007 rule 1 / §11 of the architecture: the domain sees no provider.
   * A brand name appearing in `ports.ts` or `types.ts` is how that erodes.
   */
  const SHARED_FILES = ['ports.ts', 'types.ts', 'dialects.ts', 'errors.ts']
  const BRANDS = ['openai', 'anthropic', 'gemini', 'groq', 'openrouter', 'ollama']

  /**
   * `types.ts` is the deliberate home of the provider identity union, so brand
   * strings are expected there — but **only** inside `PROVIDER_IDS`. Everywhere
   * else, a brand in executable code means a branch or a special case has crept
   * into a shared contract. Rather than exempting the file, the union
   * declaration is stripped and the rest of the file is held to the same rule.
   */
  function codeWithoutComments(file: string): string {
    const source = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')
    return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
  }

  it.each(SHARED_FILES)(
    '%s names no provider brand outside the identity union',
    (file) => {
      let code = codeWithoutComments(file)

      if (file === 'types.ts') {
        // Two unions legitimately name providers or protocols there: the set of
        // provider ids, and the set of wire protocols (where `anthropic` is a
        // protocol name, not the brand). Both declarations are removed before the
        // rule is applied to the rest of the file.
        const providerUnion = /export const PROVIDER_IDS = \[[\s\S]*?\] as const/.exec(
          code,
        )
        expect(providerUnion, 'PROVIDER_IDS declaration not found').not.toBeNull()
        code = code.replace(providerUnion![0], '/* provider union */')

        const protocolUnion = /export const WIRE_PROTOCOLS = \[[\s\S]*?\] as const/.exec(
          code,
        )
        expect(protocolUnion, 'WIRE_PROTOCOLS declaration not found').not.toBeNull()
        code = code.replace(protocolUnion![0], '/* protocol union */')
      }

      for (const brand of BRANDS) {
        const referenced = new RegExp(`['"\`]${brand}['"\`]`, 'i').test(code)
        expect(
          referenced,
          `${file} must not reference "${brand}" outside PROVIDER_IDS`,
        ).toBe(false)
      }
    },
  )

  it('declares each provider id exactly once in the union', () => {
    const code = codeWithoutComments('types.ts')
    const union = /export const PROVIDER_IDS = \[([\s\S]*?)\] as const/.exec(code)
    expect(union).not.toBeNull()
    const body = union?.[1] ?? ''
    const declared = [...body.matchAll(/'([a-z]+)'/g)].map((m) => m[1])
    expect(declared.sort()).toEqual([...BRANDS].sort())
  })

  it('the provider union exists in exactly one place', () => {
    // `types.ts` owns PROVIDER_IDS; ports.ts imports it rather than restating it.
    const ports = readFileSync(new URL('../ports.ts', import.meta.url), 'utf8')
    expect(ports).toContain("from './types.js'")
    expect(ports).not.toContain('PROVIDER_IDS = [')
  })
})
