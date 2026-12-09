import { describe, expect, it } from 'vitest'
import { createFakeProvider, type FakeStep } from '../fake-provider.js'
import { ProviderError, PROVIDER_ERROR_MAPPING, PROVIDER_ERROR_KINDS } from '../errors.js'
import {
  DEFAULT_RESILIENCE_POLICY,
  withResilience,
  type ResiliencePolicy,
  type RetryLogEvent,
} from '../resilience.js'
import type { AdapterContext, ProviderEvent } from '../ports.js'

/**
 * The resilience decorator. Every assertion here maps to an invariant in
 * ADR-0027 §5 or provider-interface-spec §6, because retry behaviour that is
 * merely plausible is a way to duplicate someone's output.
 */

const context: AdapterContext = {
  credential: null,
  baseUrl: new URL('http://127.0.0.1:11434'),
  fetch: (() => Promise.reject(new Error('the fake never fetches'))) as typeof fetch,
  timeoutMs: 10_000,
}

const request = {
  model: 'qwen3:8b',
  systemPrompt: 'system',
  messages: [{ role: 'user' as const, content: 'hi' }],
  responseSchema: { name: 's', version: 1, jsonSchema: {} },
  maxOutputTokens: 100,
}

/** A clock that only moves when a sleep happens, so budgets are exact. */
function fakeClock() {
  let time = 0
  const sleeps: number[] = []
  return {
    now: () => time,
    sleep: (ms: number) => {
      sleeps.push(ms)
      time += ms
      return Promise.resolve()
    },
    sleeps,
    advance: (ms: number) => {
      time += ms
    },
  }
}

function policy(overrides: Partial<ResiliencePolicy> = {}): ResiliencePolicy {
  return { ...DEFAULT_RESILIENCE_POLICY, ...overrides }
}

/** Drain a stream to completion, returning the collected events. */
async function drain(events: AsyncIterable<ProviderEvent>): Promise<ProviderEvent[]> {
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

// ---------------------------------------------------------------------------
// Retryability comes from the mapping, and nothing else
// ---------------------------------------------------------------------------

describe('retryability is taken from PROVIDER_ERROR_MAPPING', () => {
  it('retries exactly the kinds the mapping marks retryable', async () => {
    for (const kind of PROVIDER_ERROR_KINDS) {
      const shouldRetry = PROVIDER_ERROR_MAPPING[kind].retry.retry
      const fake = createFakeProvider({ script: [{ type: 'fail', kind }] })
      const clock = fakeClock()
      const decorated = withResilience(fake, policy({ maxAttempts: 3 }), clock)

      await capture(() => drain(decorated.stream(request, context)))

      expect(fake.callCount, `kind=${kind}`).toBe(shouldRetry ? 3 : 1)
    }
  })

  it('never retries auth', async () => {
    const fake = createFakeProvider({ script: [{ type: 'fail', kind: 'auth' }] })
    const decorated = withResilience(fake, policy({ maxAttempts: 3 }), fakeClock())
    const error = await capture(() => drain(decorated.stream(request, context)))
    expect((error as ProviderError).kind).toBe('auth')
    expect(fake.callCount).toBe(1)
  })

  it('never retries invalid-request', async () => {
    const fake = createFakeProvider({
      script: [{ type: 'fail', kind: 'invalid-request' }],
    })
    const decorated = withResilience(fake, policy({ maxAttempts: 3 }), fakeClock())
    await capture(() => drain(decorated.stream(request, context)))
    expect(fake.callCount).toBe(1)
  })

  it('never retries content-filter', async () => {
    const fake = createFakeProvider({
      script: [{ type: 'fail', kind: 'content-filter' }],
    })
    const decorated = withResilience(fake, policy({ maxAttempts: 3 }), fakeClock())
    await capture(() => drain(decorated.stream(request, context)))
    expect(fake.callCount).toBe(1)
  })

  it('never retries unknown', async () => {
    const fake = createFakeProvider({ script: [{ type: 'fail', kind: 'unknown' }] })
    const decorated = withResilience(fake, policy({ maxAttempts: 3 }), fakeClock())
    await capture(() => drain(decorated.stream(request, context)))
    expect(fake.callCount).toBe(1)
  })

  it('never retries not-configured', async () => {
    const fake = createFakeProvider({
      script: [{ type: 'fail', kind: 'not-configured' }],
    })
    const decorated = withResilience(fake, policy({ maxAttempts: 3 }), fakeClock())
    await capture(() => drain(decorated.stream(request, context)))
    expect(fake.callCount).toBe(1)
  })
})

// ---------------------------------------------------------------------------
// Success, and success after a retry
// ---------------------------------------------------------------------------

describe('successful calls', () => {
  it('passes events through untouched on the first attempt', async () => {
    const fake = createFakeProvider({
      script: [{ type: 'success', deltas: ['a', 'b'] }],
    })
    const decorated = withResilience(fake, policy(), fakeClock())
    const events = await drain(decorated.stream(request, context))

    expect(events.filter((e) => e.type === 'text-delta')).toHaveLength(2)
    expect(events.at(-1)?.type).toBe('done')
    expect(fake.callCount).toBe(1)
  })

  it('succeeds after a retryable failure, yielding one complete result', async () => {
    const fake = createFakeProvider({
      script: [
        { type: 'fail', kind: 'unavailable' },
        { type: 'success', deltas: ['ok'] },
      ],
    })
    const decorated = withResilience(fake, policy({ maxAttempts: 3 }), fakeClock())
    const events = await drain(decorated.stream(request, context))

    expect(fake.callCount).toBe(2)
    // One `done`, not two: the failed attempt produced no events.
    expect(events.filter((e) => e.type === 'done')).toHaveLength(1)
    expect(events.filter((e) => e.type === 'text-delta')).toHaveLength(1)
  })

  it('preserves the adapter identity so callers cannot tell it is decorated', () => {
    const fake = createFakeProvider({ script: [{ type: 'success' }] })
    const decorated = withResilience(fake)
    expect(decorated.providerId).toBe(fake.providerId)
    expect(decorated.wire).toBe(fake.wire)
    expect(decorated.capabilities).toEqual(fake.capabilities)
  })

  it('delegates classifyError to the wrapped adapter', () => {
    const fake = createFakeProvider({ script: [{ type: 'success' }] })
    const decorated = withResilience(fake)
    expect(decorated.classifyError(new ProviderError('auth'))).toBe('auth')
  })
})

// ---------------------------------------------------------------------------
// No retry after the first delta — the rule that protects the developer
// ---------------------------------------------------------------------------

describe('no retry after output has been delivered', () => {
  it('does not retry a failure that happened after a delta', async () => {
    const fake = createFakeProvider({
      script: [{ type: 'fail-after-output', deltas: ['partial'] }],
    })
    const decorated = withResilience(fake, policy({ maxAttempts: 5 }), fakeClock())

    const error = await capture(() => drain(decorated.stream(request, context)))

    expect((error as ProviderError).kind).toBe('unavailable')
    expect(fake.callCount).toBe(1)
  })

  it('lets the caller keep the partial text it already received', async () => {
    const fake = createFakeProvider({
      script: [{ type: 'fail-after-output', deltas: ['kept', ' then cut'] }],
    })
    const decorated = withResilience(fake, policy({ maxAttempts: 5 }), fakeClock())

    const seen: string[] = []
    const error = await capture(async () => {
      for await (const event of decorated.stream(request, context)) {
        if (event.type === 'text-delta') seen.push(event.text)
      }
    })

    expect(seen).toEqual(['kept', ' then cut'])
    expect(error).toBeInstanceOf(ProviderError)
    expect(fake.callCount).toBe(1)
  })

  it('still retries when the failure precedes any output', async () => {
    const fake = createFakeProvider({
      script: [
        { type: 'fail', kind: 'timeout' },
        { type: 'success', deltas: ['late'] },
      ],
    })
    const decorated = withResilience(fake, policy({ maxAttempts: 3 }), fakeClock())
    await drain(decorated.stream(request, context))
    expect(fake.callCount).toBe(2)
  })
})

// ---------------------------------------------------------------------------
// Exhaustion
// ---------------------------------------------------------------------------

describe('retry exhaustion', () => {
  it('stops at maxAttempts and rethrows the last failure', async () => {
    const fake = createFakeProvider({ script: [{ type: 'fail', kind: 'unavailable' }] })
    const decorated = withResilience(fake, policy({ maxAttempts: 3 }), fakeClock())

    const error = await capture(() => drain(decorated.stream(request, context)))

    expect(fake.callCount).toBe(3)
    expect((error as ProviderError).kind).toBe('unavailable')
  })

  it('honours maxAttempts of 1 by never retrying', async () => {
    const fake = createFakeProvider({ script: [{ type: 'fail', kind: 'unavailable' }] })
    const decorated = withResilience(fake, policy({ maxAttempts: 1 }), fakeClock())
    await capture(() => drain(decorated.stream(request, context)))
    expect(fake.callCount).toBe(1)
  })

  it('logs exhaustion exactly once', async () => {
    const events: RetryLogEvent[] = []
    const fake = createFakeProvider({ script: [{ type: 'fail', kind: 'unavailable' }] })
    const decorated = withResilience(fake, policy({ maxAttempts: 3 }), {
      ...fakeClock(),
      log: (e) => events.push(e),
    })
    await capture(() => drain(decorated.stream(request, context)))

    expect(events.filter((e) => e.event === 'provider-retry-exhausted')).toHaveLength(1)
    expect(events.filter((e) => e.event === 'provider-retry')).toHaveLength(2)
  })

  it('does not log a retry for a non-retryable failure', async () => {
    const events: RetryLogEvent[] = []
    const fake = createFakeProvider({ script: [{ type: 'fail', kind: 'auth' }] })
    const decorated = withResilience(fake, policy({ maxAttempts: 3 }), {
      ...fakeClock(),
      log: (e) => events.push(e),
    })
    await capture(() => drain(decorated.stream(request, context)))
    expect(events).toHaveLength(0)
  })
})

// ---------------------------------------------------------------------------
// The total budget — the invariant most easily got wrong
// ---------------------------------------------------------------------------

describe('the total elapsed budget', () => {
  it('covers attempts and delays together, not each attempt', async () => {
    const clock = fakeClock()
    const fake = createFakeProvider({ script: [{ type: 'fail', kind: 'unavailable' }] })

    // Budget 900 ms, exponential 250 → 500. After the first delay (250) the
    // second delay (500) would land at 750 elapsed, and a third attempt could
    // not complete inside 900. The decorator must stop rather than overrun.
    const decorated = withResilience(
      fake,
      policy({
        maxAttempts: 10,
        baseDelayMs: 250,
        maxDelayMs: 8_000,
        totalBudgetMs: 900,
      }),
      clock,
    )

    await capture(() => drain(decorated.stream(request, context)))

    const spent = clock.sleeps.reduce((a, b) => a + b, 0)
    expect(spent).toBeLessThanOrEqual(900)
    expect(fake.callCount).toBeLessThan(10)
  })

  it('refuses a delay that would consume the whole remaining budget', async () => {
    const clock = fakeClock()
    const fake = createFakeProvider({ script: [{ type: 'fail', kind: 'unavailable' }] })

    // baseDelay 1000 with a 500 ms budget: the first backoff cannot fit.
    const decorated = withResilience(
      fake,
      policy({ maxAttempts: 3, baseDelayMs: 1_000, totalBudgetMs: 500 }),
      { ...clock, random: () => 1 },
    )

    const error = await capture(() => drain(decorated.stream(request, context)))
    expect(fake.callCount).toBe(1)
    expect((error as ProviderError).kind).toBe('unavailable')
    expect(clock.sleeps).toHaveLength(0)
  })

  it('never exceeds the budget across many attempts', async () => {
    const clock = fakeClock()
    const fake = createFakeProvider({ script: [{ type: 'fail', kind: 'timeout' }] })
    const decorated = withResilience(
      fake,
      policy({
        maxAttempts: 100,
        baseDelayMs: 10,
        maxDelayMs: 40,
        totalBudgetMs: 1_000,
      }),
      { ...clock, random: () => 0.999 },
    )

    await capture(() => drain(decorated.stream(request, context)))

    // The clock advanced only by sleeps, so its total is the elapsed budget.
    expect(clock.now()).toBeLessThanOrEqual(1_000)
  })

  it('shrinks a per-attempt deadline to what the budget has left', async () => {
    const clock = fakeClock()
    const fake = createFakeProvider({
      script: [{ type: 'fail', kind: 'unavailable' }, { type: 'success' }],
    })
    const decorated = withResilience(
      fake,
      policy({ maxAttempts: 3, baseDelayMs: 100, totalBudgetMs: 5_000 }),
      clock,
    )

    await drain(decorated.stream(request, context))

    // The fake records the timeout it was given. The second attempt must not be
    // handed the full 10 s context deadline when only ~4.9 s of budget remain.
    expect(fake.calls[0]?.timeoutMs).toBe(5_000)
    expect(fake.calls[1]?.timeoutMs).toBeLessThan(5_000)
  })
})

// ---------------------------------------------------------------------------
// Backoff shape
// ---------------------------------------------------------------------------

describe('backoff', () => {
  it('doubles per attempt before jitter', async () => {
    const clock = fakeClock()
    const fake = createFakeProvider({ script: [{ type: 'fail', kind: 'unavailable' }] })
    const decorated = withResilience(
      fake,
      policy({
        maxAttempts: 4,
        baseDelayMs: 100,
        maxDelayMs: 8_000,
        totalBudgetMs: 60_000,
      }),
      // random() === 1 is clamped to just under 1, so the delay is the target.
      { ...clock, random: () => 1 },
    )

    await capture(() => drain(decorated.stream(request, context)))

    expect(clock.sleeps[0]).toBe(100)
    expect(clock.sleeps[1]).toBe(200)
    expect(clock.sleeps[2]).toBe(400)
  })

  it('caps a delay at maxDelayMs', async () => {
    const clock = fakeClock()
    const fake = createFakeProvider({ script: [{ type: 'fail', kind: 'unavailable' }] })
    const decorated = withResilience(
      fake,
      policy({
        maxAttempts: 6,
        baseDelayMs: 1_000,
        maxDelayMs: 2_000,
        totalBudgetMs: 60_000,
      }),
      { ...clock, random: () => 1 },
    )

    await capture(() => drain(decorated.stream(request, context)))
    for (const delay of clock.sleeps) expect(delay).toBeLessThanOrEqual(2_000)
  })

  it('applies full jitter, so a zero draw produces no delay', async () => {
    const clock = fakeClock()
    const fake = createFakeProvider({ script: [{ type: 'fail', kind: 'unavailable' }] })
    const decorated = withResilience(
      fake,
      policy({ maxAttempts: 2, baseDelayMs: 1_000 }),
      { ...clock, random: () => 0 },
    )
    await capture(() => drain(decorated.stream(request, context)))
    expect(clock.sleeps).toEqual([0])
  })

  it('honours retry-after when the provider supplies it', async () => {
    const clock = fakeClock()
    const fake = createFakeProvider({
      script: [
        { type: 'fail', kind: 'rate-limited', retryAfterSeconds: 2 },
        { type: 'success' },
      ],
    })
    const decorated = withResilience(
      fake,
      policy({ maxAttempts: 3, baseDelayMs: 10, maxDelayMs: 8_000 }),
      // A draw of 1 makes the delay equal the target, which retry-after raised.
      { ...clock, random: () => 1 },
    )

    await drain(decorated.stream(request, context))
    expect(clock.sleeps[0]).toBe(2_000)
  })

  it('ignores retry-after on a kind that does not honour it', async () => {
    const clock = fakeClock()
    const fake = createFakeProvider({
      // `timeout` carries no honourRetryAfter in the mapping.
      script: [
        { type: 'fail', kind: 'timeout', retryAfterSeconds: 5 },
        { type: 'success' },
      ],
    })
    const decorated = withResilience(
      fake,
      policy({ maxAttempts: 3, baseDelayMs: 10, maxDelayMs: 8_000 }),
      { ...clock, random: () => 1 },
    )

    await drain(decorated.stream(request, context))
    expect(clock.sleeps[0]).toBe(10)
  })
})

// ---------------------------------------------------------------------------
// Cancellation
// ---------------------------------------------------------------------------

describe('cancellation', () => {
  it('rejects without calling the adapter when already aborted', async () => {
    const fake = createFakeProvider({ script: [{ type: 'success' }] })
    const decorated = withResilience(fake, policy(), fakeClock())
    const controller = new AbortController()
    controller.abort()

    const error = await capture(() =>
      drain(decorated.stream(request, { ...context, signal: controller.signal })),
    )

    expect(fake.callCount).toBe(0)
    expect((error as ProviderError).kind).toBe('timeout')
  })

  it('aborts a pending backoff instead of waiting it out', async () => {
    const fake = createFakeProvider({ script: [{ type: 'fail', kind: 'unavailable' }] })
    const controller = new AbortController()

    // A real sleep here would take 5 s; aborting must end it immediately.
    const decorated = withResilience(
      fake,
      policy({
        maxAttempts: 3,
        baseDelayMs: 5_000,
        maxDelayMs: 8_000,
        totalBudgetMs: 60_000,
      }),
      {
        now: () => 0,
        sleep: (ms, signal) =>
          new Promise<void>((resolve, reject) => {
            if (signal?.aborted) {
              reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))
              return
            }
            const timer = setTimeout(resolve, ms)
            signal?.addEventListener('abort', () => {
              clearTimeout(timer)
              reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))
            })
          }),
        random: () => 1,
      },
    )

    const started = Date.now()
    const promise = capture(() =>
      drain(decorated.stream(request, { ...context, signal: controller.signal })),
    )
    setTimeout(() => controller.abort(), 10)
    const error = await promise

    expect(Date.now() - started).toBeLessThan(2_000)
    expect((error as ProviderError).kind).toBe('timeout')
    expect(fake.callCount).toBe(1)
  })
})

// ---------------------------------------------------------------------------
// Policy validation
// ---------------------------------------------------------------------------

describe('policy validation', () => {
  it('rejects a maxAttempts below one', () => {
    const fake = createFakeProvider({ script: [{ type: 'success' }] })
    expect(() => withResilience(fake, policy({ maxAttempts: 0 }))).toThrow(RangeError)
  })

  it('rejects a negative delay or budget', () => {
    const fake = createFakeProvider({ script: [{ type: 'success' }] })
    expect(() => withResilience(fake, policy({ baseDelayMs: -1 }))).toThrow(RangeError)
    expect(() => withResilience(fake, policy({ totalBudgetMs: -1 }))).toThrow(RangeError)
  })

  it('exposes the specified defaults', () => {
    expect(DEFAULT_RESILIENCE_POLICY).toEqual({
      maxAttempts: 3,
      baseDelayMs: 250,
      maxDelayMs: 8_000,
      totalBudgetMs: 60_000,
    })
  })
})

// ---------------------------------------------------------------------------
// Offline guarantee
// ---------------------------------------------------------------------------

describe('the suite needs no provider', () => {
  it('never touches the network', async () => {
    let fetched = false
    const fake = createFakeProvider({ script: [{ type: 'success', deltas: ['x'] }] })
    const decorated = withResilience(fake, policy(), fakeClock())

    await drain(
      decorated.stream(request, {
        ...context,
        fetch: (() => {
          fetched = true
          return Promise.reject(new Error('no network'))
        }) as typeof fetch,
      }),
    )

    expect(fetched).toBe(false)
  })
})
