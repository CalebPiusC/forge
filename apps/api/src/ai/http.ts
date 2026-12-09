import { ProviderError, type ProviderErrorKind } from './errors.js'
import type { CredentialHandle } from './ports.js'

/**
 * The outbound HTTP transport (P2 of the provider implementation plan).
 *
 * This file is a **transport, not an adapter**. It knows how to send a request
 * with a deadline, how to read a response as JSON or as a stream of frames, and
 * how to turn a failure into the closed provider error taxonomy. It knows
 * nothing about any provider: there is no brand name here, no branching on
 * provider identity, and no per-provider header shape. A source-level test in
 * `__tests__/http.test.ts` enforces that, because the failure mode of a shared
 * transport is that it quietly grows provider-specific behaviour.
 *
 * Three decisions worth stating explicitly:
 *
 * 1. **Credentials are revealed in exactly one place — `applyCredential`,
 *    below.** The transport does not know what an `authorization` header looks
 *    like for any provider; the adapter supplies that shape as a pure function
 *    from secret to headers. This keeps the single-`reveal()` invariant true
 *    (ADR-0026 §2) without teaching the transport a provider's vocabulary.
 *
 * 2. **Response bodies are never exposed on failure.** A provider error body can
 *    echo the request, which contains project content, and it can echo headers.
 *    Non-2xx responses are drained for connection reuse and then discarded; the
 *    thrown `ProviderError` carries a fixed sentence chosen from the kind.
 *
 * 3. **The transport never retries.** Retry is a decorator (ADR-0027 §5), and it
 *    owns the budget, the backoff and the retry-after handling. A transport that
 *    also retried would multiply attempts and make the decorator's limits a lie.
 */

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

/** How the response body should be read. Selected by the caller, never inferred. */
export type ResponseKind = 'json' | 'sse' | 'ndjson'

/**
 * One outbound request, fully described.
 *
 * `responseKind` replaces what would otherwise be a per-provider branch: the
 * caller states the framing it expects and the transport decodes that framing.
 */
export interface TransportRequest {
  readonly url: string
  readonly method: 'GET' | 'POST'
  /** Caller-supplied headers. Never logged without `redactHeaders`. */
  readonly headers: Readonly<Record<string, string>>
  /** Serialised request body. Absent for GET. */
  readonly body?: string
  /** Deadline for the whole operation, including body consumption. */
  readonly timeoutMs: number
  /** Caller cancellation, in addition to the deadline. */
  readonly signal?: AbortSignal
  readonly responseKind: ResponseKind
  /** The credential to reveal, or `null` for a provider that needs none. */
  readonly credential?: CredentialHandle | null
  /**
   * Builds the authentication headers from the revealed secret.
   *
   * The adapter owns this because header placement is provider knowledge
   * (`authorization: Bearer`, `x-api-key`, `x-goog-api-key`). The transport only
   * calls it with the secret, once, and merges the result.
   */
  readonly auth?: (secret: string) => Readonly<Record<string, string>>
}

/** A successful JSON response. */
export interface JsonTransportResult {
  readonly kind: 'json'
  readonly status: number
  readonly body: unknown
}

/** A successful streamed response. Decoded lazily; the caller must consume or abandon it. */
export interface StreamTransportResult<Frame> {
  readonly kind: 'stream'
  readonly status: number
  readonly frames: AsyncIterable<Frame>
}

export type TransportResult<Frame> = JsonTransportResult | StreamTransportResult<Frame>

/**
 * A log event from the transport.
 *
 * Deliberately narrow: no headers, no body, no URL query, no provider text.
 * This is the shape a future contributor is forced into if they add logging,
 * which is the point — the safe logging is the only logging available.
 */
export interface TransportLogEvent {
  readonly event: 'transport-request-failed'
  readonly method: string
  readonly origin: string
  readonly errorKind: ProviderErrorKind
  readonly status?: number
}

/** Injected for tests; production passes the global `fetch` and a real logger. */
export interface TransportDependencies {
  readonly fetch: typeof globalThis.fetch
  readonly log?: (event: TransportLogEvent) => void
}

// ---------------------------------------------------------------------------
// Redaction
// ---------------------------------------------------------------------------

/**
 * Header names whose values must never reach a log.
 *
 * Matched case-insensitively. `cookie` and `set-cookie` are included because a
 * future provider that authenticates by cookie would otherwise leak silently;
 * the cost of redacting a header that does not carry a secret is zero.
 */
const SECRET_HEADERS = new Set([
  'authorization',
  'proxy-authorization',
  'x-api-key',
  'x-goog-api-key',
  'api-key',
  'cookie',
  'set-cookie',
])

/** The replacement written in place of a secret header value. */
export const REDACTED = '[redacted]'

/**
 * Return a copy of `headers` safe to log.
 *
 * Presence is preserved — knowing that an `authorization` header was sent is a
 * legitimate debugging fact; knowing its value is not.
 */
export function redactHeaders(
  headers: Readonly<Record<string, string>>,
): Record<string, string> {
  const safe: Record<string, string> = {}
  for (const [name, value] of Object.entries(headers)) {
    safe[name] = SECRET_HEADERS.has(name.toLowerCase()) ? REDACTED : value
  }
  return safe
}

// ---------------------------------------------------------------------------
// Frame decoding
// ---------------------------------------------------------------------------

/**
 * A decoded frame. `text` is the raw payload, not parsed JSON.
 *
 * The decoders deliberately do not parse JSON: a JSON parse error thrown from a
 * decoder would carry a fragment of the provider's response in its message,
 * which is exactly what must not escape. Parsing happens in the adapter, where
 * a failure becomes a `ProviderError` with a fixed sentence.
 */
export interface DecodedFrame {
  readonly text: string
}

/** Concatenate byte chunks and decode as UTF-8, tolerating split multi-byte characters. */
async function* decodeText(chunks: AsyncIterable<Uint8Array>): AsyncIterable<string> {
  // `stream: true` keeps a partial multi-byte sequence for the next chunk; a
  // provider is free to split a character across two TCP packets.
  const decoder = new TextDecoder('utf-8')
  for await (const chunk of chunks) {
    const text = decoder.decode(chunk, { stream: true })
    if (text !== '') yield text
  }
  const tail = decoder.decode()
  if (tail !== '') yield tail
}

/**
 * Decode SSE frames (`data:` lines terminated by a blank line).
 *
 * Behaviour at the edges, each covered by a test:
 *
 * - Multi-line `data:` fields are joined with `\n`, per the SSE format.
 * - The `[DONE]` sentinel terminates the stream and is never yielded as
 *   payload. It is a widely-used convention, not a provider-specific rule, so
 *   handling it here keeps every adapter from repeating the check.
 * - Comment lines (`:`) are ignored.
 * - An event split across two chunks is buffered and emitted once.
 * - **A truncated final event (no trailing blank line) is emitted.** The SSE
 *   specification discards it, but providers commonly omit the final blank line
 *   and silently dropping the last payload would lose the `done` frame. Being
 *   forgiving here is safer than being strictly correct.
 */
export async function* decodeSse(
  chunks: AsyncIterable<Uint8Array>,
): AsyncIterable<DecodedFrame> {
  let buffer = ''
  let dataLines: string[] = []

  /**
   * Emit the pending event, except the `[DONE]` sentinel.
   *
   * The sentinel is checked here rather than at the call site because a `[DONE]`
   * line is routinely the last line of a frame: it arrives through the same
   * flush path as real payloads, so filtering only at the loop would let it out.
   */
  const flush = (): DecodedFrame | null => {
    if (dataLines.length === 0) return null
    const text = dataLines.join('\n')
    dataLines = []
    if (text.trim() === '[DONE]') return null
    return { text }
  }

  for await (const text of decodeText(chunks)) {
    buffer += text

    // Frames are separated by a blank line; handle both LF and CRLF.
    let boundary = findFrameBoundary(buffer)
    while (boundary !== -1) {
      const rawFrame = buffer.slice(0, boundary.index)
      buffer = buffer.slice(boundary.index + boundary.length)

      for (const line of rawFrame.split(/\r?\n/)) {
        if (line === '' || line.startsWith(':')) continue
        const field = /^data:\s?(.*)$/.exec(line)
        if (field) dataLines.push(field[1] ?? '')

        // `[DONE]` terminates the stream. It is a sentinel, not payload, so it
        // is never yielded: `flush` drops it.
        if (field && (field[1] ?? '').trim() === '[DONE]') {
          flush()
          return
        }
      }

      const frame = flush()
      if (frame) yield frame
      boundary = findFrameBoundary(buffer)
    }
  }

  // The stream ended without a terminating blank line. Emit what is pending for
  // the remaining lines rather than discarding it.
  if (buffer !== '') {
    for (const line of buffer.split(/\r?\n/)) {
      if (line === '' || line.startsWith(':')) continue
      const field = /^data:\s?(.*)$/.exec(line)
      if (field) dataLines.push(field[1] ?? '')
    }
    buffer = ''
  }
  const trailing = flush()
  if (trailing) yield trailing
}

/**
 * Find the next frame boundary (blank line) and how many characters it spans.
 *
 * CRLF is one boundary of four characters (`\r\n\r\n`), so the two forms are
 * checked longest-first; otherwise a CRLF stream would report a boundary one
 * character short and leave a stray `\n` at the head of the next frame.
 */
function findFrameBoundary(buffer: string): { index: number; length: number } | -1 {
  const crlf = buffer.indexOf('\r\n\r\n')
  const lf = buffer.indexOf('\n\n')
  if (crlf === -1 && lf === -1) return -1
  if (crlf === -1) return { index: lf, length: 2 }
  if (lf === -1) return { index: crlf, length: 4 }
  return crlf < lf ? { index: crlf, length: 4 } : { index: lf, length: 2 }
}

/**
 * Decode newline-delimited JSON frames (one object per line).
 *
 * Behaviour at the edges:
 *
 * - Several objects in one chunk are all emitted.
 * - An object split across chunks is buffered until its newline arrives.
 * - Blank lines are skipped.
 * - **A trailing fragment with no newline at EOF is emitted** if it is
 *   non-empty, for the same reason as the SSE trailing event.
 * - The decoder yields text, not parsed JSON, so a malformed line produces a
 *   clean failure in the adapter rather than a `SyntaxError` carrying provider
 *   content.
 */
export async function* decodeNdjson(
  chunks: AsyncIterable<Uint8Array>,
): AsyncIterable<DecodedFrame> {
  let buffer = ''

  for await (const text of decodeText(chunks)) {
    buffer += text
    let newline = buffer.indexOf('\n')
    while (newline !== -1) {
      const line = buffer.slice(0, newline).replace(/\r$/, '')
      buffer = buffer.slice(newline + 1)
      if (line.trim() !== '') yield { text: line }
      newline = buffer.indexOf('\n')
    }
  }

  const tail = buffer.replace(/\r$/, '')
  if (tail.trim() !== '') yield { text: tail }
}

// ---------------------------------------------------------------------------
// Error mapping
// ---------------------------------------------------------------------------

/**
 * Map an HTTP status onto the closed taxonomy.
 *
 * Pure and total: every status maps to exactly one kind, so this is table-driven
 * and testable by enumeration. The mapping is about **status class**, never
 * about which provider sent it.
 *
 * `content-filter` is absent on purpose: providers signal it in the response
 * body under different names, so only an adapter can recognise it. A transport
 * that guessed would be wrong for the next provider.
 */
export function kindForStatus(status: number): ProviderErrorKind {
  if (status === 401 || status === 403) return 'auth'
  if (status === 429) return 'rate-limited'
  if (status === 408 || status === 504) return 'timeout'
  if (status >= 500) return 'unavailable'
  if (status >= 400) return 'invalid-request'
  return 'unknown'
}

/**
 * Read `retry-after` as a whole number of seconds.
 *
 * Only the delta-seconds form is understood. The HTTP-date form is valid but no
 * provider in scope sends it, and parsing a date to a wait time invites a clock
 * skew bug. An unparseable value yields `undefined`, which the decorator treats
 * as "no hint" rather than "zero".
 */
function retryAfterSeconds(headers: Headers): number | undefined {
  const raw = headers.get('retry-after')
  if (raw === null) return undefined
  const seconds = Number(raw.trim())
  if (!Number.isInteger(seconds) || seconds < 0) return undefined
  return seconds
}

/** True for the abort shapes a deadline or a caller cancellation produces. */
function isAbortLike(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false
  const name = (error as { name?: unknown }).name
  return name === 'AbortError' || name === 'TimeoutError'
}

// ---------------------------------------------------------------------------
// The transport
// ---------------------------------------------------------------------------

/**
 * Apply the caller's credential to the caller's headers.
 *
 * This is the only place `reveal()` is called in the codebase. It is called at
 * most once per request, and only when the caller supplied both a credential and
 * a formatter — a provider without a credential is a normal state, not an error
 * (ADR-0026 §4).
 */
function applyCredential(
  headers: Readonly<Record<string, string>>,
  credential: CredentialHandle | null | undefined,
  auth: ((secret: string) => Readonly<Record<string, string>>) | undefined,
): { headers: Record<string, string>; revealed: boolean } {
  const merged: Record<string, string> = { ...headers }
  if (!credential || !auth) return { headers: merged, revealed: false }
  Object.assign(merged, auth(credential.reveal()))
  return { headers: merged, revealed: true }
}

/**
 * Emit a failure event, if the caller supplied a logger.
 *
 * Three deliberate constraints:
 *
 * - The event shape carries no header, body or query, so a secret has nothing
 *   to hide in. Redaction is a property of the shape, not of a filter that a
 *   future edit could forget to apply.
 * - A logger that throws must not turn a handled provider failure into an
 *   unhandled crash, so the call is contained.
 * - `origin` is taken from the parsed URL and excludes path and query, which can
 *   both carry credentials.
 */
function emitFailure(
  log: TransportDependencies['log'],
  request: TransportRequest,
  errorKind: ProviderErrorKind,
  status?: number,
): void {
  if (!log) return
  let origin: string
  try {
    origin = new URL(request.url).origin
  } catch {
    origin = '(unparseable)'
  }
  try {
    log({
      event: 'transport-request-failed',
      method: request.method,
      origin,
      errorKind,
      ...(status !== undefined ? { status } : {}),
    })
  } catch {
    // A failing logger is the caller's concern, not a transport failure.
  }
}

/**
 * Perform one HTTP request. Exactly one network attempt, ever.
 *
 * The returned stream is lazy: the response body is not read until the caller
 * iterates it. If the caller abandons the iteration — breaks out of a `for await`
 * or throws — the reader is cancelled and the connection is released.
 */
export async function performRequest<Frame = DecodedFrame>(
  request: TransportRequest,
  dependencies: Partial<TransportDependencies> = {},
): Promise<TransportResult<Frame>> {
  const fetchImpl = dependencies.fetch ?? globalThis.fetch

  // Headers are built before the request, so the credential is revealed exactly
  // once. Nothing about the failure path can reveal it again.
  const { headers } = applyCredential(request.headers, request.credential, request.auth)

  // One signal covers the headers and the body. A deadline that fires while the
  // caller is mid-stream must abort the body read, not merely the request line.
  const deadline = AbortSignal.timeout(request.timeoutMs)
  const signal = request.signal ? AbortSignal.any([deadline, request.signal]) : deadline

  let response: Response
  try {
    response = await fetchImpl(request.url, {
      method: request.method,
      headers,
      ...(request.body !== undefined ? { body: request.body } : {}),
      signal,
    })
  } catch (error) {
    const transportError = toTransportError(error, undefined)
    emitFailure(dependencies.log, request, transportError.kind)
    throw transportError
  }

  if (!response.ok) {
    // Drain and discard. Draining lets the socket be reused; discarding is what
    // keeps a provider's error body out of our errors, logs and responses.
    await discardBody(response)
    const transportError = toTransportError(new Error('non-2xx'), response)
    emitFailure(dependencies.log, request, transportError.kind, response.status)
    throw transportError
  }

  if (request.responseKind === 'json') {
    let body: unknown
    try {
      body = await response.json()
    } catch (error) {
      // A malformed JSON body is either truncation or a provider that ignored
      // the request. Neither is worth distinguishing to the caller, and neither
      // may carry the body text into the message.
      throw toTransportError(error, response)
    }
    return { kind: 'json', status: response.status, body }
  }

  const frames =
    request.responseKind === 'sse'
      ? decodeSse(chunksOf(response, signal))
      : decodeNdjson(chunksOf(response, signal))

  return {
    kind: 'stream',
    status: response.status,
    frames: frames as AsyncIterable<Frame>,
  }
}

/**
 * Yield the body as byte chunks, releasing the reader on every exit path.
 *
 * The `finally` is the whole point: a caller that breaks out of the loop, a
 * decoder that throws, and a deadline that aborts mid-stream all pass through
 * here, and all must cancel the reader rather than leaving a socket half-read.
 */
async function* chunksOf(
  response: Response,
  signal: AbortSignal,
): AsyncIterable<Uint8Array> {
  const body = response.body
  if (!body) return
  const reader = body.getReader()

  // A body read can block indefinitely. `fetch`'s signal aborts the *request*,
  // but a read already pending on an established response is not guaranteed to
  // reject when the deadline fires — so the deadline is also raced against each
  // read here. Without this, a stalled provider hangs the caller even though a
  // `timeout` error kind exists.
  const aborted = new Promise<never>((_, reject) => {
    const onAbort = () => reject(new ProviderError('timeout'))
    if (signal.aborted) {
      onAbort()
      return
    }
    signal.addEventListener('abort', onAbort, { once: true })
  })
  // Never leave a rejection unhandled when the read wins the race.
  aborted.catch(() => undefined)

  try {
    for (;;) {
      const { done, value } = await Promise.race([reader.read(), aborted])
      if (done) return
      if (value) yield value
    }
  } catch (error) {
    throw toTransportError(error, response)
  } finally {
    // `cancel()` on an already-closed reader is a no-op, so this is safe on the
    // normal path too.
    await reader.cancel().catch(() => undefined)
  }
}

/** Read and discard a body without ever surfacing its content. */
async function discardBody(response: Response): Promise<void> {
  try {
    await response.body?.cancel()
  } catch {
    // A body that cannot be cancelled is not a reason to fail the request; the
    // socket will be reclaimed when the response is garbage collected.
  }
}

/**
 * Turn anything thrown by the transport into a classified `ProviderError`.
 *
 * The `status` is used only to derive the kind and the retry-after value. The
 * provider's own message is never read, so there is no path by which response
 * text reaches an error, a log or a caller.
 */
function toTransportError(error: unknown, response: Response | undefined): ProviderError {
  if (error instanceof ProviderError) return error

  const status = response?.status

  if (status !== undefined) {
    return new ProviderError(kindForStatus(status), {
      ...(response ? retryAfterOf(response) : {}),
    })
  }

  // No response means the request never completed: a deadline, a caller
  // cancellation, or a connection that could not be established.
  if (isAbortLike(error)) return new ProviderError('timeout')

  // `fetch` rejects with a `TypeError` for DNS failure, connection refusal and
  // TLS failure. All three are "the provider is unreachable" to a developer.
  if (error instanceof TypeError) return new ProviderError('unavailable')

  return new ProviderError('unknown')
}

function retryAfterOf(response: Response): { retryAfterSeconds?: number } {
  const seconds = retryAfterSeconds(response.headers)
  return seconds === undefined ? {} : { retryAfterSeconds: seconds }
}
