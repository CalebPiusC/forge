import { describe, expect, it } from 'vitest'
import { createFakeProvider } from '../fake-provider.js'
import { ProviderError } from '../errors.js'
import type { AdapterContext, ProviderEvent } from '../ports.js'

/**
 * The fake provider is test infrastructure, so it needs tests of its own: a
 * fake that silently misbehaves would make every test built on it worthless.
 */

const context: AdapterContext = {
  credential: null,
  baseUrl: new URL('http://127.0.0.1:11434'),
  fetch: (() => Promise.reject(new Error('no network'))) as typeof fetch,
  timeoutMs: 1_000,
}

const request = {
  model: 'qwen3:8b',
  systemPrompt: 's',
  messages: [{ role: 'user' as const, content: 'hi' }],
  responseSchema: { name: 's', version: 1, jsonSchema: {} },
  maxOutputTokens: 10,
}

async function collect(events: AsyncIterable<ProviderEvent>): Promise<ProviderEvent[]> {
  const out: ProviderEvent[] = []
  for await (const event of events) out.push(event)
  return out
}

async function capture(fn: () => Promise<unknown>): Promise<unknown> {
  try {
    await fn()
  } catch (error) {
    return error
  }
  throw new Error('expected a failure')
}

describe('the fake provider implements the port', () => {
  it('exposes the identity a real adapter would', () => {
    const fake = createFakeProvider({ script: [{ type: 'success' }] })
    expect(fake.providerId).toBe('ollama')
    expect(fake.wire).toBe('ollama')
    expect(fake.capabilities.requiresCredential).toBe(false)
  })

  it('allows tests to declare a reduced capability set', () => {
    const fake = createFakeProvider({
      script: [{ type: 'success' }],
      capabilities: { structuredOutput: false },
    })
    expect(fake.capabilities.structuredOutput).toBe(false)
    expect(fake.capabilities.streaming).toBe(true)
  })

  it('accepts a different provider id', () => {
    const fake = createFakeProvider({
      script: [{ type: 'success' }],
      providerId: 'openai',
    })
    expect(fake.providerId).toBe('openai')
  })

  it('classifies a ProviderError by its kind', () => {
    const fake = createFakeProvider({ script: [{ type: 'success' }] })
    expect(fake.classifyError(new ProviderError('rate-limited'))).toBe('rate-limited')
  })

  it('classifies an abort-shaped error as timeout', () => {
    const fake = createFakeProvider({ script: [{ type: 'success' }] })
    const abort = Object.assign(new Error('x'), { name: 'AbortError' })
    expect(fake.classifyError(abort)).toBe('timeout')
  })

  it('classifies anything else as unknown', () => {
    const fake = createFakeProvider({ script: [{ type: 'success' }] })
    expect(fake.classifyError('a string')).toBe('unknown')
  })
})

describe('scripted outcomes', () => {
  it('emits deltas then exactly one done', async () => {
    const fake = createFakeProvider({ script: [{ type: 'success', deltas: ['a', 'b'] }] })
    const events = await collect(fake.stream(request, context))

    expect(events.map((e) => e.type)).toEqual(['text-delta', 'text-delta', 'done'])
    const done = events.at(-1)
    if (done?.type !== 'done') throw new Error('expected done')
    expect(done.completion.text).toBe('ab')
    expect(done.completion.model).toBe('qwen3:8b')
  })

  it('allows the completion text to differ from the deltas', async () => {
    const fake = createFakeProvider({
      script: [{ type: 'success', deltas: ['ignored'], text: 'final' }],
    })
    const events = await collect(fake.stream(request, context))
    const done = events.at(-1)
    if (done?.type !== 'done') throw new Error('expected done')
    expect(done.completion.text).toBe('final')
  })

  it('fails before any event', async () => {
    const fake = createFakeProvider({ script: [{ type: 'fail', kind: 'auth' }] })
    const error = (await capture(() =>
      collect(fake.stream(request, context)),
    )) as ProviderError
    expect(error.kind).toBe('auth')
  })

  it('carries retryAfterSeconds when scripted', async () => {
    const fake = createFakeProvider({
      script: [{ type: 'fail', kind: 'rate-limited', retryAfterSeconds: 7 }],
    })
    const error = (await capture(() =>
      collect(fake.stream(request, context)),
    )) as ProviderError
    expect(error.retryAfterSeconds).toBe(7)
  })

  it('fails after emitting output', async () => {
    const fake = createFakeProvider({
      script: [{ type: 'fail-after-output', deltas: ['partial'], kind: 'timeout' }],
    })

    const seen: string[] = []
    const error = (await capture(async () => {
      for await (const event of fake.stream(request, context)) {
        if (event.type === 'text-delta') seen.push(event.text)
      }
    })) as ProviderError

    expect(seen).toEqual(['partial'])
    expect(error.kind).toBe('timeout')
  })

  it('consumes steps in order and repeats the last', async () => {
    const fake = createFakeProvider({
      script: [
        { type: 'fail', kind: 'unavailable' },
        { type: 'success', deltas: ['ok'] },
      ],
    })

    await capture(() => collect(fake.stream(request, context)))
    await collect(fake.stream(request, context))
    await collect(fake.stream(request, context))

    expect(fake.callCount).toBe(3)
  })

  it('rejects a call before any script exists', async () => {
    const fake = createFakeProvider({ script: [] })
    await expect(collect(fake.stream(request, context))).rejects.toThrow(/empty script/)
  })
})

describe('hanging, for timeout tests', () => {
  it('never resolves without an abort', async () => {
    const fake = createFakeProvider({ script: [{ type: 'hang' }] })
    const controller = new AbortController()

    const promise = capture(() =>
      collect(fake.stream(request, { ...context, signal: controller.signal })),
    )
    controller.abort()
    const error = (await promise) as Error
    expect(error.name).toBe('AbortError')
  })

  it('rejects immediately when the signal is already aborted', async () => {
    const fake = createFakeProvider({ script: [{ type: 'hang' }] })
    const controller = new AbortController()
    controller.abort()

    const error = (await capture(() =>
      collect(fake.stream(request, { ...context, signal: controller.signal })),
    )) as Error
    expect(error.name).toBe('AbortError')
  })
})

describe('call recording', () => {
  it('records what the orchestrator sent, without recording content', async () => {
    const fake = createFakeProvider({ script: [{ type: 'success' }] })
    await collect(fake.stream(request, context))

    const recorded = fake.calls[0]
    expect(recorded?.model).toBe('qwen3:8b')
    expect(recorded?.timeoutMs).toBe(1_000)
    expect(recorded?.hadSignal).toBe(false)
    expect(recorded?.systemPromptLength).toBe(1)
    expect(recorded?.messageCount).toBe(1)
    // No field holds the prompt or the message body.
    expect(Object.keys(recorded ?? {}).sort()).toEqual([
      'hadSignal',
      'messageCount',
      'model',
      'systemPromptLength',
      'timeoutMs',
    ])
  })

  it('records whether a cancellation signal was present', async () => {
    const fake = createFakeProvider({ script: [{ type: 'success' }] })
    const controller = new AbortController()
    await collect(fake.stream(request, { ...context, signal: controller.signal }))
    expect(fake.calls[0]?.hadSignal).toBe(true)
  })

  it('resets the cursor and the log', async () => {
    const fake = createFakeProvider({ script: [{ type: 'fail', kind: 'auth' }] })
    await capture(() => collect(fake.stream(request, context)))
    expect(fake.callCount).toBe(1)

    fake.reset([{ type: 'success', deltas: ['again'] }])
    expect(fake.callCount).toBe(0)

    const events = await collect(fake.stream(request, context))
    expect(events.at(-1)?.type).toBe('done')
  })
})
