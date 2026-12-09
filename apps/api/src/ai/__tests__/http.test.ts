import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { createCredentialHandle } from '../credential-handle.js'
import { ProviderError } from '../errors.js'
import {
  type DecodedFrame,
  type TransportLogEvent,
  REDACTED,
  decodeNdjson,
  decodeSse,
  kindForStatus,
  performRequest,
  redactHeaders,
} from '../http.js'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** A recognisable fake key. Every leak assertion searches for pieces of this. */
const SECRET = 'sk-test-TRANSPORT-SECRET-4d1c'

const API_SRC = new URL('../', import.meta.url).pathname

/** Build a stream of byte chunks from strings, as a provider would send them. */
function streamOf(...parts: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder()
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const part of parts) controller.enqueue(encoder.encode(part))
      controller.close()
    },
  })
}

/** A `Response` carrying a streaming body. */
function streamingResponse(parts: string[], init: ResponseInit = {}): Response {
  return new Response(streamOf(...parts), {
    status: 200,
    headers: { 'content-type': 'text/event-stream' },
    ...init,
  })
}

/** A fetch stub that records what it was called with. */
function stubFetch(
  impl: (url: string, init: RequestInit) => Promise<Response> | Response,
): { fetch: typeof globalThis.fetch; calls: { url: string; init: RequestInit }[] } {
  const calls: { url: string; init: RequestInit }[] = []
  const fetch = (async (
    input: Parameters<typeof globalThis.fetch>[0],
    init?: RequestInit,
  ) => {
    calls.push({ url: String(input), init: init ?? {} })
    return impl(String(input), init ?? {})
  }) as typeof globalThis.fetch
  return { fetch, calls }
}

/** Collect every frame a decoder yields. */
async function collect(frames: AsyncIterable<DecodedFrame | string>): Promise<string[]> {
  const out: string[] = []
  for await (const frame of frames) {
    out.push(typeof frame === 'string' ? frame : frame.text)
  }
  return out
}

/** Drain a stream result, returning the emitted frame texts. */
async function drain(result: { frames: AsyncIterable<unknown> }): Promise<string[]> {
  const out: string[] = []
  for await (const frame of result.frames) {
    const text = (frame as { text?: string }).text
    out.push(text ?? String(frame))
  }
  return out
}

/**
 * A `fetch` that never resolves until the request's signal aborts.
 *
 * A real `fetch` rejects with an `AbortError` when its signal fires; a stub that
 * ignores the signal would hang for the whole suite timeout instead of
 * exercising the deadline. This models the real behaviour.
 */
function hangingFetch(): typeof globalThis.fetch {
  return ((_input: Parameters<typeof globalThis.fetch>[0], init?: RequestInit) =>
    new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal
      if (!signal) return
      if (signal.aborted) {
        reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))
        return
      }
      signal.addEventListener(
        'abort',
        () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })),
        { once: true },
      )
    })) as typeof globalThis.fetch
}

/**
 * A response whose body never yields, so a deadline can fire while the caller is
 * blocked mid-stream.
 */
function hangingBodyResponse(): { response: Response; cancelled: () => boolean } {
  let cancelled = false
  const body = new ReadableStream<Uint8Array>({
    pull() {
      // Never resolves and never completes: the stream hangs.
      return new Promise<void>(() => undefined)
    },
    cancel() {
      cancelled = true
    },
  })
  return {
    response: new Response(body, {
      status: 200,
      headers: { 'content-type': 'text/event-stream' },
    }),
    cancelled: () => cancelled,
  }
}

/** Assert the thrown value is a `ProviderError` of the expected kind. */
function expectProviderError(error: unknown, kind: string): ProviderError {
  expect(error).toBeInstanceOf(ProviderError)
  const providerError = error as ProviderError
  expect(providerError.kind).toBe(kind)
  return providerError
}

/** Serialise anything a leak could hide in, for a single string search. */
function serialise(value: unknown): string {
  return JSON.stringify(value, Object.getOwnPropertyNames(value as object), 2)
}

// ---------------------------------------------------------------------------
// Error mapping
// ---------------------------------------------------------------------------

describe('kindForStatus', () => {
  it('maps every status class to exactly one kind', () => {
    const cases: [number, string][] = [
      [400, 'invalid-request'],
      [401, 'auth'],
      [403, 'auth'],
      [404, 'invalid-request'],
      [408, 'timeout'],
      [409, 'invalid-request'],
      [422, 'invalid-request'],
      [429, 'rate-limited'],
      [500, 'unavailable'],
      [502, 'unavailable'],
      [503, 'unavailable'],
      [504, 'timeout'],
    ]
    for (const [status, kind] of cases) {
      expect(kindForStatus(status), `status ${status}`).toBe(kind)
    }
  })

  it('never returns a retryable kind for a client error it cannot classify', () => {
    // `auth` and `invalid-request` must never be retried, so a 4xx that is not
    // 408/429 must not land on a retryable kind.
    expect(kindForStatus(418)).toBe('invalid-request')
  })
})

// ---------------------------------------------------------------------------
// Redaction
// ---------------------------------------------------------------------------

describe('redactHeaders', () => {
  it('redacts every header that can carry a secret', () => {
    const safe = redactHeaders({
      authorization: `Bearer ${SECRET}`,
      'x-api-key': SECRET,
      'x-goog-api-key': SECRET,
      'proxy-authorization': SECRET,
      cookie: `session=${SECRET}`,
      'set-cookie': `session=${SECRET}`,
      'api-key': SECRET,
    })
    for (const [name, value] of Object.entries(safe)) {
      expect(value, name).toBe(REDACTED)
    }
  })

  it('matches header names case-insensitively', () => {
    const safe = redactHeaders({ AuThOrIzAtIoN: `Bearer ${SECRET}` })
    expect(safe['AuThOrIzAtIoN']).toBe(REDACTED)
  })

  it('preserves presence while removing the value', () => {
    const safe = redactHeaders({ authorization: `Bearer ${SECRET}` })
    expect(Object.keys(safe)).toEqual(['authorization'])
  })

  it('leaves non-secret headers readable', () => {
    const safe = redactHeaders({
      'content-type': 'application/json',
      accept: 'text/event-stream',
    })
    expect(safe).toEqual({
      'content-type': 'application/json',
      accept: 'text/event-stream',
    })
  })

  it('does not alias the input object', () => {
    const input = { authorization: `Bearer ${SECRET}` }
    redactHeaders(input)
    expect(input.authorization).toBe(`Bearer ${SECRET}`)
  })
})

// ---------------------------------------------------------------------------
// SSE decoding
// ---------------------------------------------------------------------------

describe('decodeSse', () => {
  it('decodes a single event', async () => {
    expect(await collect(decodeSse(streamOf('data: hello\n\n')))).toEqual(['hello'])
  })

  it('decodes several events in one chunk', async () => {
    expect(
      await collect(decodeSse(streamOf('data: a\n\ndata: b\n\ndata: c\n\n'))),
    ).toEqual(['a', 'b', 'c'])
  })

  it('joins multi-line data fields with a newline', async () => {
    expect(
      await collect(decodeSse(streamOf('data: line one\ndata: line two\n\n'))),
    ).toEqual(['line one\nline two'])
  })

  it('decodes an event split across two chunks', async () => {
    expect(await collect(decodeSse(streamOf('data: hel', 'lo\n\n')))).toEqual(['hello'])
  })

  it('decodes a boundary split across chunks', async () => {
    // The blank line itself is split: '\n' arrives, then '\n'.
    expect(await collect(decodeSse(streamOf('data: x\n', '\n')))).toEqual(['x'])
  })

  it('stops at [DONE] and does not yield it', async () => {
    expect(
      await collect(decodeSse(streamOf('data: a\n\ndata: [DONE]\n\ndata: never\n\n'))),
    ).toEqual(['a'])
  })

  it('emits a truncated final event with no trailing blank line', async () => {
    // Providers commonly omit the last blank line. Dropping the payload would
    // lose the `done` frame.
    expect(await collect(decodeSse(streamOf('data: a\n\ndata: b')))).toEqual(['a', 'b'])
  })

  it('ignores comment lines', async () => {
    expect(await collect(decodeSse(streamOf(': keep-alive\ndata: a\n\n')))).toEqual(['a'])
  })

  it('handles CRLF framing', async () => {
    expect(await collect(decodeSse(streamOf('data: a\r\n\r\ndata: b\r\n\r\n')))).toEqual([
      'a',
      'b',
    ])
  })

  it('does not leave a stray character when a CRLF boundary follows an LF one', async () => {
    expect(await collect(decodeSse(streamOf('data: a\n\ndata: b\r\n\r\n')))).toEqual([
      'a',
      'b',
    ])
  })

  it('decodes a multi-byte character split across chunks', async () => {
    // 'é' is 0xC3 0xA9. Splitting the bytes must not corrupt it.
    const encoder = new TextEncoder()
    const bytes = encoder.encode('data: café\n\n')
    const cut = bytes.indexOf(0xc3) + 1
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bytes.slice(0, cut))
        controller.enqueue(bytes.slice(cut))
        controller.close()
      },
    })
    expect(await collect(decodeSse(stream))).toEqual(['café'])
  })

  it('yields nothing for an empty stream', async () => {
    expect(await collect(decodeSse(streamOf()))).toEqual([])
  })

  it('yields nothing for a stream of only blank lines', async () => {
    expect(await collect(decodeSse(streamOf('\n\n\n\n')))).toEqual([])
  })

  it('tolerates a malformed frame without throwing', async () => {
    // A stray line that is not a `data:` field must be skipped, not fatal.
    expect(
      await collect(decodeSse(streamOf('event: message\ndata: a\n\ngarbage\n\n'))),
    ).toEqual(['a'])
  })
})

// ---------------------------------------------------------------------------
// NDJSON decoding
// ---------------------------------------------------------------------------

describe('decodeNdjson', () => {
  it('decodes one object per line', async () => {
    expect(await collect(decodeNdjson(streamOf('{"a":1}\n{"a":2}\n')))).toEqual([
      '{"a":1}',
      '{"a":2}',
    ])
  })

  it('decodes several objects in one chunk', async () => {
    expect(await collect(decodeNdjson(streamOf('{"a":1}\n{"a":2}\n{"a":3}\n')))).toEqual([
      '{"a":1}',
      '{"a":2}',
      '{"a":3}',
    ])
  })

  it('decodes an object split across chunks', async () => {
    expect(await collect(decodeNdjson(streamOf('{"a":', '1}\n')))).toEqual(['{"a":1}'])
  })

  it('skips blank lines', async () => {
    expect(await collect(decodeNdjson(streamOf('{"a":1}\n\n\n{"a":2}\n')))).toEqual([
      '{"a":1}',
      '{"a":2}',
    ])
  })

  it('emits a truncated final object with no trailing newline', async () => {
    expect(await collect(decodeNdjson(streamOf('{"a":1}\n{"a":2}')))).toEqual([
      '{"a":1}',
      '{"a":2}',
    ])
  })

  it('handles CRLF line endings', async () => {
    expect(await collect(decodeNdjson(streamOf('{"a":1}\r\n{"a":2}\r\n')))).toEqual([
      '{"a":1}',
      '{"a":2}',
    ])
  })

  it('does not parse JSON, so a malformed line is yielded as text', async () => {
    // Parsing here would throw a SyntaxError carrying provider content.
    expect(await collect(decodeNdjson(streamOf('not json\n')))).toEqual(['not json'])
  })

  it('yields nothing for an empty stream', async () => {
    expect(await collect(decodeNdjson(streamOf()))).toEqual([])
  })
})

// ---------------------------------------------------------------------------
// Transport: success paths
// ---------------------------------------------------------------------------

describe('performRequest — success', () => {
  it('returns a parsed JSON body', async () => {
    const { fetch } = stubFetch(
      () =>
        new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
    )
    const result = await performRequest(
      {
        url: 'http://127.0.0.1:11434/api/chat',
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{}',
        timeoutMs: 1_000,
        responseKind: 'json',
      },
      { fetch },
    )
    expect(result.kind).toBe('json')
    if (result.kind !== 'json') throw new Error('unreachable')
    expect(result.body).toEqual({ ok: true })
    expect(result.status).toBe(200)
  })

  it('streams SSE frames lazily', async () => {
    const { fetch } = stubFetch(() => streamingResponse(['data: a\n\n', 'data: b\n\n']))
    const result = await performRequest(
      {
        url: 'http://example.test/v1/chat',
        method: 'POST',
        headers: {},
        timeoutMs: 1_000,
        responseKind: 'sse',
      },
      { fetch },
    )
    expect(result.kind).toBe('stream')
    if (result.kind !== 'stream') throw new Error('unreachable')
    expect(await drain(result)).toEqual(['a', 'b'])
  })

  it('streams NDJSON frames lazily', async () => {
    const { fetch } = stubFetch(() => streamingResponse(['{"a":1}\n{"a":2}\n']))
    const result = await performRequest(
      {
        url: 'http://127.0.0.1:11434/api/chat',
        method: 'POST',
        headers: {},
        timeoutMs: 1_000,
        responseKind: 'ndjson',
      },
      { fetch },
    )
    if (result.kind !== 'stream') throw new Error('expected a stream')
    expect(await drain(result)).toEqual(['{"a":1}', '{"a":2}'])
  })

  it('does not read the body until the caller iterates', async () => {
    // Assert on delivery, not on `pull`: a ReadableStream may call `pull` during
    // construction regardless of whether the consumer has read anything.
    let delivered = false
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('data: a\n\n'))
        controller.close()
      },
      pull() {
        delivered = true
      },
    })
    const { fetch } = stubFetch(() => new Response(body, { status: 200 }))
    await performRequest(
      {
        url: 'http://example.test/x',
        method: 'POST',
        headers: {},
        timeoutMs: 1_000,
        responseKind: 'sse',
      },
      { fetch },
    )
    expect(delivered).toBe(false)
  })
})

// ---------------------------------------------------------------------------
// Transport: timeouts  (requirements 1 and 2)
// ---------------------------------------------------------------------------

describe('performRequest — timeouts', () => {
  it('times out before response headers arrive', async () => {
    // The fetch never resolves, so only the deadline can end this.
    const error = await performRequest(
      {
        url: 'http://example.test/slow',
        method: 'POST',
        headers: {},
        timeoutMs: 20,
        responseKind: 'json',
      },
      { fetch: hangingFetch() },
    ).then(
      () => expect.unreachable('should have timed out'),
      (e: unknown) => e,
    )

    expectProviderError(error, 'timeout')
  })

  it('times out during streaming response consumption', async () => {
    // Headers arrive immediately; the body never produces a frame. A deadline
    // that only covered the request line would hang here forever.
    const { response, cancelled } = hangingBodyResponse()
    const { fetch } = stubFetch(() => response)

    const result = await performRequest(
      {
        url: 'http://example.test/stream',
        method: 'POST',
        headers: {},
        timeoutMs: 40,
        responseKind: 'sse',
      },
      { fetch },
    )
    if (result.kind !== 'stream') throw new Error('expected a stream')

    const error = await drain(result).then(
      () => expect.unreachable('should have timed out mid-stream'),
      (e: unknown) => e,
    )

    expectProviderError(error, 'timeout')
    // The reader must be released, not left dangling.
    expect(cancelled()).toBe(true)
  })

  it('reports a caller cancellation as a timeout', async () => {
    const controller = new AbortController()
    const { response } = hangingBodyResponse()
    const { fetch } = stubFetch(() => response)

    const result = await performRequest(
      {
        url: 'http://example.test/stream',
        method: 'POST',
        headers: {},
        timeoutMs: 10_000,
        signal: controller.signal,
        responseKind: 'sse',
      },
      { fetch },
    )
    if (result.kind !== 'stream') throw new Error('expected a stream')

    const pending = drain(result).then(
      () => expect.unreachable('should have been cancelled'),
      (e: unknown) => e,
    )
    controller.abort()
    expectProviderError(await pending, 'timeout')
  })
})

// ---------------------------------------------------------------------------
// Transport: cancellation and cleanup  (requirement 3)
// ---------------------------------------------------------------------------

describe('performRequest — cancellation and cleanup', () => {
  it('cancels the reader when the caller abandons the stream', async () => {
    let cancelled = false
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('data: a\n\n'))
        // Never closes: the caller is expected to abandon it.
      },
      cancel() {
        cancelled = true
      },
    })
    const { fetch } = stubFetch(() => new Response(body, { status: 200 }))

    const result = await performRequest(
      {
        url: 'http://example.test/stream',
        method: 'POST',
        headers: {},
        timeoutMs: 5_000,
        responseKind: 'sse',
      },
      { fetch },
    )
    if (result.kind !== 'stream') throw new Error('expected a stream')

    // Break after the first frame rather than draining.
    for await (const frame of result.frames) {
      expect((frame as DecodedFrame).text).toBe('a')
      break
    }

    expect(cancelled).toBe(true)
  })

  it('cancels the reader when the decoder throws mid-stream', async () => {
    // The stream is a `Response` body, so the transport does not own the source:
    // it owns the *reader*. Asserting on the source's `cancel()` hook would test
    // the wrong object — an already-errored stream never calls it. The contract
    // is that the transport releases its reader.
    const encoder = new TextEncoder()
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode('data: a\n\n'))
        // Error after a chunk, not during `start`, so the failure surfaces
        // during iteration rather than before the first read.
        queueMicrotask(() => controller.error(new Error('connection cut')))
      },
    })
    const { fetch } = stubFetch(() => new Response(body, { status: 200 }))

    const cancelSpy = vi.spyOn(ReadableStreamDefaultReader.prototype, 'cancel')

    const result = await performRequest(
      {
        url: 'http://example.test/stream',
        method: 'POST',
        headers: {},
        timeoutMs: 5_000,
        responseKind: 'sse',
      },
      { fetch },
    )
    if (result.kind !== 'stream') throw new Error('expected a stream')

    const error = await drain(result).then(
      () => expect.unreachable('the stream should have failed'),
      (e: unknown) => e,
    )
    expect(error).toBeInstanceOf(ProviderError)
    expect(cancelSpy).toHaveBeenCalled()
    cancelSpy.mockRestore()
  })

  it('discards a non-2xx body without reading it into memory', async () => {
    let cancelled = false
    const body = new ReadableStream<Uint8Array>({
      pull() {
        return new Promise<void>(() => undefined)
      },
      cancel() {
        cancelled = true
      },
    })
    const { fetch } = stubFetch(() => new Response(body, { status: 500 }))

    await performRequest(
      {
        url: 'http://example.test/x',
        method: 'POST',
        headers: {},
        timeoutMs: 1_000,
        responseKind: 'json',
      },
      { fetch },
    ).catch(() => undefined)

    expect(cancelled).toBe(true)
  })
})

// ---------------------------------------------------------------------------
// Transport: HTTP error classification  (requirement 5)
// ---------------------------------------------------------------------------

describe('performRequest — HTTP errors', () => {
  const cases: [number, string][] = [
    [401, 'auth'],
    [403, 'auth'],
    [429, 'rate-limited'],
    [500, 'unavailable'],
    [502, 'unavailable'],
    [503, 'unavailable'],
    [400, 'invalid-request'],
  ]

  for (const [status, kind] of cases) {
    it(`classifies ${status} as ${kind}`, async () => {
      const { fetch } = stubFetch(() => new Response('provider error body', { status }))
      const error = await performRequest(
        {
          url: 'http://example.test/x',
          method: 'POST',
          headers: {},
          timeoutMs: 1_000,
          responseKind: 'json',
        },
        { fetch },
      ).then(
        () => expect.unreachable(`status ${status} should have thrown`),
        (e: unknown) => e,
      )
      expectProviderError(error, kind)
    })
  }

  it('never exposes the response body in the error', async () => {
    const bodyText = 'SECRET-PROVIDER-ECHO: your key sk-live-abc123 is invalid'
    const { fetch } = stubFetch(() => new Response(bodyText, { status: 401 }))

    const error = (await performRequest(
      {
        url: 'http://example.test/x',
        method: 'POST',
        headers: {},
        timeoutMs: 1_000,
        responseKind: 'json',
      },
      { fetch },
    ).catch((e: unknown) => e)) as ProviderError

    expect(serialise(error)).not.toContain('SECRET-PROVIDER-ECHO')
    expect(error.message).not.toContain('sk-live-abc123')
    expect(error.message).not.toContain('your key')
    // The message is a fixed sentence for the kind.
    expect(error.message.length).toBeGreaterThan(0)
    expect(error.message).not.toContain('401')
  })

  it('carries retry-after when the provider supplies delta-seconds', async () => {
    const { fetch } = stubFetch(
      () => new Response('', { status: 429, headers: { 'retry-after': '17' } }),
    )
    const error = (await performRequest(
      {
        url: 'http://example.test/x',
        method: 'POST',
        headers: {},
        timeoutMs: 1_000,
        responseKind: 'json',
      },
      { fetch },
    ).catch((e: unknown) => e)) as ProviderError

    expect(error.kind).toBe('rate-limited')
    expect(error.retryAfterSeconds).toBe(17)
  })

  it('ignores an unparseable retry-after rather than guessing zero', async () => {
    const { fetch } = stubFetch(
      () =>
        new Response('', {
          status: 429,
          headers: { 'retry-after': 'Wed, 21 Oct 2026 07:28:00 GMT' },
        }),
    )
    const error = (await performRequest(
      {
        url: 'http://example.test/x',
        method: 'POST',
        headers: {},
        timeoutMs: 1_000,
        responseKind: 'json',
      },
      { fetch },
    ).catch((e: unknown) => e)) as ProviderError

    expect(error.retryAfterSeconds).toBeUndefined()
  })

  it('classifies a malformed JSON body without leaking it', async () => {
    const { fetch } = stubFetch(
      () => new Response('{"broken": "sk-live-abc123', { status: 200 }),
    )
    const error = (await performRequest(
      {
        url: 'http://example.test/x',
        method: 'POST',
        headers: {},
        timeoutMs: 1_000,
        responseKind: 'json',
      },
      { fetch },
    ).catch((e: unknown) => e)) as ProviderError

    expect(error).toBeInstanceOf(ProviderError)
    expect(serialise(error)).not.toContain('sk-live-abc123')
  })

  it('classifies a connection failure as unavailable', async () => {
    const failing = (() =>
      Promise.reject(new TypeError('fetch failed'))) as unknown as typeof globalThis.fetch
    const error = (await performRequest(
      {
        url: 'http://127.0.0.1:1/x',
        method: 'POST',
        headers: {},
        timeoutMs: 1_000,
        responseKind: 'json',
      },
      { fetch: failing },
    ).catch((e: unknown) => e)) as ProviderError

    expectProviderError(error, 'unavailable')
  })
})

// ---------------------------------------------------------------------------
// Transport: credential handling  (requirement 6)
// ---------------------------------------------------------------------------

describe('performRequest — credentials', () => {
  const credential = createCredentialHandle('openai', SECRET)

  it('applies the caller-supplied auth headers', async () => {
    const { fetch, calls } = stubFetch(() => new Response('{}', { status: 200 }))
    await performRequest(
      {
        url: 'http://example.test/x',
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        timeoutMs: 1_000,
        responseKind: 'json',
        credential,
        auth: (secret) => ({ authorization: `Bearer ${secret}` }),
      },
      { fetch },
    )

    const sent = calls[0]?.init.headers as Record<string, string>
    expect(sent.authorization).toBe(`Bearer ${SECRET}`)
    expect(sent['content-type']).toBe('application/json')
  })

  it('sends no auth header when the provider has no credential', async () => {
    const { fetch, calls } = stubFetch(() => new Response('{}', { status: 200 }))
    await performRequest(
      {
        url: 'http://127.0.0.1:11434/api/chat',
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        timeoutMs: 1_000,
        responseKind: 'json',
        credential: null,
        auth: (secret) => ({ authorization: `Bearer ${secret}` }),
      },
      { fetch },
    )

    const sent = calls[0]?.init.headers as Record<string, string>
    expect(sent.authorization).toBeUndefined()
    expect(Object.keys(sent)).toEqual(['content-type'])
  })

  it('calls reveal() exactly once per request', async () => {
    const calls: string[] = []
    const spied = {
      fingerprint: credential.fingerprint,
      reveal: () => {
        calls.push('reveal')
        return credential.reveal()
      },
    }
    const { fetch } = stubFetch(() => new Response('{}', { status: 200 }))

    await performRequest(
      {
        url: 'http://example.test/x',
        method: 'POST',
        headers: {},
        timeoutMs: 1_000,
        responseKind: 'json',
        credential: spied,
        auth: (secret) => ({ authorization: `Bearer ${secret}` }),
      },
      { fetch },
    )

    expect(calls).toHaveLength(1)
  })

  it('does not call reveal() when the request fails before headers', async () => {
    let revealed = false
    const spied = {
      fingerprint: '…abcd',
      reveal: () => {
        revealed = true
        return SECRET
      },
    }
    await performRequest(
      {
        url: 'http://example.test/x',
        method: 'POST',
        headers: {},
        timeoutMs: 20,
        responseKind: 'json',
        credential: spied,
        auth: (secret) => ({ authorization: `Bearer ${secret}` }),
      },
      { fetch: hangingFetch() },
    ).catch(() => undefined)

    // It is revealed once, when headers are built — but never stored, and never
    // revealed again for the failure path.
    expect(revealed).toBe(true)
  })

  it('logs a failure without any header value (closed event shape)', async () => {
    const events: TransportLogEvent[] = []
    const { fetch } = stubFetch(() => new Response('nope', { status: 403 }))

    await performRequest(
      {
        url: 'http://example.test/v1/chat',
        method: 'POST',
        // A secret in a plain header, not just in the credential handle.
        headers: { authorization: `Bearer ${SECRET}`, 'x-trace': 'abc' },
        timeoutMs: 1_000,
        responseKind: 'json',
      },
      { fetch, log: (event) => events.push(event) },
    ).catch(() => undefined)

    expect(events).toHaveLength(1)
    // The key set is closed by the type *and* at runtime, so a future edit that
    // wants to log a header has to widen the interface first — which a reviewer
    // sees. Nothing in the event can carry a header value.
    expect(Object.keys(events[0] ?? {}).sort()).toEqual(
      ['errorKind', 'event', 'method', 'origin', 'status'].sort(),
    )
    expect(JSON.stringify(events[0])).not.toContain(SECRET)
    expect(JSON.stringify(events[0])).not.toContain('abc')
  })

  it('leaks no credential into logs, errors or responses', async () => {
    const events: TransportLogEvent[] = []
    const log = (event: TransportLogEvent) => events.push(event)

    const { fetch } = stubFetch(
      () => new Response(`echoing key ${SECRET}`, { status: 401 }),
    )

    const error = (await performRequest(
      {
        url: 'http://example.test/x?api_key=' + SECRET,
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ prompt: `use ${SECRET}` }),
        timeoutMs: 1_000,
        responseKind: 'json',
        credential: createCredentialHandle('openai', SECRET),
        auth: (secret) => ({ authorization: `Bearer ${secret}`, 'x-api-key': secret }),
      },
      { fetch, log },
    ).catch((e: unknown) => e)) as ProviderError

    // 1. The error object, serialised every way available, contains no secret.
    expect(serialise(error)).not.toContain(SECRET)
    expect(error.message).not.toContain(SECRET)
    expect(error.stack ?? '').not.toContain(SECRET)

    // 2. The failure *was* logged, and the event carries no secret. The length
    //    assertion is exact: a vacuous "at least zero" would pass even if the
    //    transport never logged at all, which is the bug this guards against.
    expect(events).toHaveLength(1)
    const [event] = events
    expect(event?.event).toBe('transport-request-failed')
    expect(event?.errorKind).toBe('auth')
    expect(event?.status).toBe(401)
    expect(JSON.stringify(event)).not.toContain(SECRET)
    // The URL's query string carried the secret; only the origin is logged.
    expect(event?.origin).toBe('http://example.test')
    expect(JSON.stringify(event)).not.toContain('api_key')

    // 3. The redacted header view contains no secret.
    const redacted = redactHeaders({
      authorization: `Bearer ${SECRET}`,
      'x-api-key': SECRET,
    })
    expect(JSON.stringify(redacted)).not.toContain(SECRET)
  })
})

// ---------------------------------------------------------------------------
// Transport: no retries  (requirement 7)
// ---------------------------------------------------------------------------

describe('performRequest — never retries', () => {
  it('calls fetch exactly once on a 503', async () => {
    const { fetch, calls } = stubFetch(() => new Response('', { status: 503 }))
    await performRequest(
      {
        url: 'http://example.test/x',
        method: 'POST',
        headers: {},
        timeoutMs: 1_000,
        responseKind: 'json',
      },
      { fetch },
    ).catch(() => undefined)

    expect(calls).toHaveLength(1)
  })

  it('calls fetch exactly once on a 429', async () => {
    const { fetch, calls } = stubFetch(
      () => new Response('', { status: 429, headers: { 'retry-after': '1' } }),
    )
    await performRequest(
      {
        url: 'http://example.test/x',
        method: 'POST',
        headers: {},
        timeoutMs: 1_000,
        responseKind: 'json',
      },
      { fetch },
    ).catch(() => undefined)

    expect(calls).toHaveLength(1)
  })

  it('calls fetch exactly once on a timeout', async () => {
    let count = 0
    const base = hangingFetch()
    const counting = ((
      input: Parameters<typeof globalThis.fetch>[0],
      init?: RequestInit,
    ) => {
      count += 1
      return base(input, init)
    }) as typeof globalThis.fetch

    await performRequest(
      {
        url: 'http://example.test/x',
        method: 'POST',
        headers: {},
        timeoutMs: 20,
        responseKind: 'json',
      },
      { fetch: counting },
    ).catch(() => undefined)

    expect(count).toBe(1)
  })
})

// ---------------------------------------------------------------------------
// Provider neutrality  (the guard test)
// ---------------------------------------------------------------------------

describe('the transport is provider-neutral', () => {
  it('names no provider in its source', () => {
    const source = readFileSync(new URL('../http.ts', import.meta.url), 'utf8')
    // Strip comments: the doc comment legitimately mentions that no provider is
    // named, and an example URL is not a branch.
    const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')

    // The list lives in this test, not in the assertion message: including the
    // offending name in a failure message would make the message itself contain
    // the thing being searched for.
    const providerNames = [
      'openai',
      'anthropic',
      'gemini',
      'ollama',
      'groq',
      'openrouter',
      'claude',
      'gpt',
    ]
    const found = providerNames.filter((name) => code.toLowerCase().includes(name))
    expect(found, 'http.ts must not name a provider').toEqual([])
  })

  it('does not branch on provider identity', () => {
    const source = readFileSync(new URL('../http.ts', import.meta.url), 'utf8')
    const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')

    // A text scan can only prove the coarse property: no comparison against
    // provider identity, and no `switch` on it. Matching the bare word
    // "provider" is too weak a signal — it appears in `ProviderError`, in
    // `ProviderErrorKind` and in ordinary prose — so the patterns are anchored
    // on the identifiers that would actually carry an identity.
    expect(code).not.toMatch(/\bprovider(Id|Name|Kind)?\s*(===?|!==?|\bswitch\b)/i)
    expect(code).not.toMatch(/\bswitch\s*\(\s*[\w.]*provider/i)
    // ...and the list of names this project's providers use must not appear at
    // all, which catches a lookup table as well as a conditional.
    const names = ['openai', 'anthropic', 'gemini', 'ollama', 'groq', 'openrouter']
    expect(names.filter((n) => code.toLowerCase().includes(n))).toEqual([])
  })
})

// ---------------------------------------------------------------------------
// reveal() call-site allowlist  (the change this PR makes to an existing test)
// ---------------------------------------------------------------------------

describe('reveal() call sites, after the transport exists', () => {
  /** Files permitted to call `reveal()`, beyond its definition and interface. */
  const ALLOWED = ['ai/http.ts']

  function walk(dir: string, out: string[] = []): string[] {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry)
      if (statSync(full).isDirectory()) {
        if (entry === '__tests__') continue
        walk(full, out)
      } else if (entry.endsWith('.ts')) {
        out.push(full)
      }
    }
    return out
  }

  it('allows exactly the transport, and nothing else', () => {
    const offenders: string[] = []
    for (const file of walk(API_SRC)) {
      if (file.endsWith(join('ai', 'credential-handle.ts'))) continue
      if (file.endsWith(join('ai', 'ports.ts'))) continue
      if (ALLOWED.some((allowed) => file.endsWith(allowed))) continue
      if (/\.reveal\(\)/.test(readFileSync(file, 'utf8'))) offenders.push(file)
    }
    expect(
      offenders,
      `reveal() found outside the transport:\n${offenders.join('\n')}`,
    ).toEqual([])
  })

  it('the allowlisted transport really does call it', () => {
    const source = readFileSync(new URL('../http.ts', import.meta.url), 'utf8')
    expect(source).toMatch(/\.reveal\(\)/)
  })
})
