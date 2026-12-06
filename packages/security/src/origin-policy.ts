/**
 * Host and Origin validation for the local application.
 *
 * Three separate attacks are in scope, and they need three separate checks
 * because they fail in different ways:
 *
 * 1. **DNS rebinding.** An attacker's domain resolves to 127.0.0.1, so the
 *    browser sends the attacker's *name* in `Host` to your local server. The
 *    server answers, and the attacker's page reads the response because it is
 *    same-origin with the name it controls. Checking `Host` against an explicit
 *    allowlist defeats this: the attacker cannot make their domain name equal
 *    `127.0.0.1`.
 *
 * 2. **Cross-site request forgery.** Another site makes the browser POST to the
 *    local server. The browser attaches the real `Origin`, so checking it
 *    defeats the attack.
 *
 * 3. **Proxy and header confusion.** `X-Forwarded-Host`, duplicate headers and
 *    absolute-form request targets can make a server validate one value while
 *    acting on another. Each is rejected outright rather than reconciled.
 *
 * The policy is deny-by-default: an absent `Host` is a failure, not an
 * exemption.
 */

export class PolicyViolation extends Error {
  readonly statusCode: number
  readonly code: string
  /** Whether the violation was the Host header (rebinding) or Origin (CSRF). */
  readonly kind: 'host' | 'origin' | 'request'

  constructor(
    message: string,
    options: { statusCode?: number; code?: string; kind: 'host' | 'origin' | 'request' },
  ) {
    super(message)
    this.name = 'PolicyViolation'
    this.statusCode = options.statusCode ?? 403
    this.code = options.code ?? 'FORBIDDEN'
    this.kind = options.kind
  }
}

export interface OriginPolicyOptions {
  /** Ports the local application is served on. At least one is required. */
  readonly allowedPorts: readonly number[]
  /**
   * Extra hostnames to accept, for development tooling only. Any entry that is
   * a wildcard, a bare public domain, or a non-loopback IP is refused at
   * construction time — the allowlist is not configurable into permissiveness.
   */
  readonly extraHosts?: readonly string[]
}

interface ParsedAuthority {
  readonly hostname: string
  readonly port: number | null
}

const HOSTNAME_PATTERN = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/i

/** Hostnames that resolve to the loopback interface and nothing else. */
const LOOPBACK_HOSTNAMES = new Set(['localhost', '127.0.0.1', '::1'])

function parseAuthority(value: string): ParsedAuthority | null {
  const trimmed = value.trim()
  if (trimmed === '') return null

  // Bracketed IPv6, optionally with a port: [::1] or [::1]:3000
  if (trimmed.startsWith('[')) {
    const end = trimmed.indexOf(']')
    if (end === -1) return null
    const hostname = trimmed.slice(1, end)
    const rest = trimmed.slice(end + 1)
    if (rest === '') return { hostname, port: null }
    if (!rest.startsWith(':')) return null
    return build(hostname, rest.slice(1))
  }

  const colonCount = (trimmed.match(/:/g) ?? []).length

  // A bare IPv6 address without brackets cannot carry a port; anything else
  // with more than one colon is ambiguous and rejected rather than guessed at.
  if (colonCount > 1) {
    return HOSTNAME_PATTERN.test(trimmed) || /^[0-9a-f:]+$/i.test(trimmed)
      ? { hostname: trimmed, port: null }
      : null
  }

  if (colonCount === 1) {
    const index = trimmed.lastIndexOf(':')
    return build(trimmed.slice(0, index), trimmed.slice(index + 1))
  }

  return build(trimmed, null)
}

function build(hostname: string, portText: string | null | ''): ParsedAuthority | null {
  if (hostname === '') return null
  if (portText === null) return { hostname, port: null }

  if (portText === '' || !/^\d{1,5}$/.test(portText)) return null
  const port = Number(portText)
  if (port < 1 || port > 65535) return null

  return { hostname, port }
}

export class OriginPolicy {
  private readonly ports: ReadonlySet<number>
  private readonly hosts: ReadonlySet<string>

  constructor(options: OriginPolicyOptions) {
    if (options.allowedPorts.length === 0) {
      throw new Error('OriginPolicy requires at least one allowed port.')
    }

    for (const port of options.allowedPorts) {
      if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error(`OriginPolicy received an invalid port: ${port}`)
      }
    }
    this.ports = new Set(options.allowedPorts)

    const hosts = new Set<string>(['localhost', '127.0.0.1', '::1'])
    for (const extra of options.extraHosts ?? []) {
      const normalised = extra.trim().toLowerCase()
      if (normalised.includes('*')) {
        throw new Error(
          `OriginPolicy refuses wildcard host "${extra}". The allowlist must name hosts explicitly.`,
        )
      }
      if (!LOOPBACK_HOSTNAMES.has(normalised) && !normalised.endsWith('.localhost')) {
        throw new Error(
          `OriginPolicy refuses host "${extra}": only loopback names are permitted. ` +
            'Adding a routable hostname would let a rebinding attack pass.',
        )
      }
      hosts.add(normalised)
    }
    this.hosts = hosts
  }

  /**
   * Decide whether a Host header names this local application.
   *
   * Returns the parsed authority on success and throws `PolicyViolation`
   * otherwise, so callers cannot accidentally treat a rejection as a success
   * by ignoring a boolean.
   */
  assertValidHost(
    headerValue: string | string[] | undefined,
    expectedPort: number,
  ): ParsedAuthority {
    if (headerValue === undefined) {
      throw new PolicyViolation('Request is missing a Host header.', {
        statusCode: 400,
        code: 'HOST_REQUIRED',
        kind: 'host',
      })
    }

    // Node keeps the first of several Host headers, which lets a client put an
    // attacker-controlled value first. A legitimate request never sends more
    // than one, so any duplication is treated as hostile.
    if (Array.isArray(headerValue)) {
      throw new PolicyViolation('Request carried more than one Host header.', {
        statusCode: 400,
        code: 'HOST_DUPLICATED',
        kind: 'host',
      })
    }

    const authority = parseAuthority(headerValue)
    if (!authority) {
      throw new PolicyViolation('Request Host header could not be parsed.', {
        statusCode: 400,
        code: 'HOST_INVALID',
        kind: 'host',
      })
    }

    const hostname = authority.hostname.toLowerCase()

    if (!this.hosts.has(hostname)) {
      // The offending value is deliberately not echoed: a rejection should not
      // reflect attacker-controlled input into a response or a log.
      throw new PolicyViolation(
        'Host is not an allowed local hostname. FORGE only accepts requests ' +
          'addressed to the loopback interface.',
        { code: 'HOST_NOT_ALLOWED', kind: 'host' },
      )
    }

    // A port is optional only when the request came in on the default port for
    // its scheme; the local application always runs on an explicit port.
    if (authority.port === null) {
      if (expectedPort !== 80 && expectedPort !== 443) {
        throw new PolicyViolation(
          `Host header for port ${expectedPort} did not specify a port.`,
          { code: 'HOST_PORT_MISMATCH', kind: 'host' },
        )
      }
    } else if (authority.port !== expectedPort) {
      throw new PolicyViolation(
        `Host header names a different port; this server is on ${expectedPort}.`,
        { code: 'HOST_PORT_MISMATCH', kind: 'host' },
      )
    }

    return authority
  }

  /**
   * Decide whether a state-changing request came from this application.
   *
   * `Origin` is required. A non-browser client that omits it is refused: the
   * local API has no credentials to distinguish a legitimate script from a
   * malicious one, and accepting a missing Origin would reopen the hole this
   * check exists to close.
   */
  assertValidOrigin(origin: string | string[] | undefined, expectedPort: number): void {
    if (origin === undefined || origin === '') {
      throw new PolicyViolation(
        'A state-changing request must include an Origin header.',
        { statusCode: 403, code: 'ORIGIN_REQUIRED', kind: 'origin' },
      )
    }

    if (Array.isArray(origin)) {
      throw new PolicyViolation('Request carried more than one Origin header.', {
        code: 'ORIGIN_DUPLICATED',
        kind: 'origin',
      })
    }

    const value = origin.trim()

    // `Origin: null` comes from sandboxed frames, file:// documents and some
    // redirect chains. None of those are this application.
    if (value === 'null') {
      throw new PolicyViolation('Origin "null" is not accepted.', {
        code: 'ORIGIN_NOT_ALLOWED',
        kind: 'origin',
      })
    }

    let parsed: URL
    try {
      parsed = new URL(value)
    } catch {
      throw new PolicyViolation('Origin header is not a valid URL.', {
        code: 'ORIGIN_INVALID',
        kind: 'origin',
      })
    }

    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new PolicyViolation(`Origin scheme "${parsed.protocol}" is not accepted.`, {
        code: 'ORIGIN_NOT_ALLOWED',
        kind: 'origin',
      })
    }

    // Origin never carries a path; a value that does is malformed or forged.
    if (parsed.pathname !== '/' || parsed.search !== '' || parsed.hash !== '') {
      throw new PolicyViolation(
        'Origin header must not contain a path, query or fragment.',
        {
          code: 'ORIGIN_INVALID',
          kind: 'origin',
        },
      )
    }

    // An "opaque" origin is serialised as a non-special scheme; URLs already
    // reject empty hosts above, so this catches credentials smuggling.
    if (parsed.username !== '' || parsed.password !== '') {
      throw new PolicyViolation('Origin header must not contain credentials.', {
        code: 'ORIGIN_INVALID',
        kind: 'origin',
      })
    }

    // The URL parser keeps IPv6 brackets in `hostname` ("[::1]"), while the
    // Host header parser above strips them. Normalise so both agree.
    const hostname =
      parsed.hostname.startsWith('[') && parsed.hostname.endsWith(']')
        ? parsed.hostname.slice(1, -1).toLowerCase()
        : parsed.hostname.toLowerCase()

    const port =
      parsed.port === '' ? (parsed.protocol === 'https:' ? 443 : 80) : Number(parsed.port)

    if (!this.hosts.has(hostname)) {
      throw new PolicyViolation(
        'Origin is not this application. Cross-origin state changes are refused.',
        { code: 'ORIGIN_NOT_ALLOWED', kind: 'origin' },
      )
    }

    if (port !== expectedPort) {
      throw new PolicyViolation(
        `Origin names a different port; this application is on ${expectedPort}.`,
        { code: 'ORIGIN_PORT_MISMATCH', kind: 'origin' },
      )
    }
  }
}

/**
 * Reject headers that make a server validate one authority while acting on
 * another, and request targets that carry an authority of their own.
 *
 * Next.js and its reverse proxies honour `X-Forwarded-*`; a client that sets
 * these directly can rewrite what the application believes its own address is.
 */
export function assertNoForwardedAuthority(headers: Record<string, unknown>): void {
  for (const name of ['x-forwarded-host', 'x-forwarded-proto', 'x-forwarded-port']) {
    if (headers[name] !== undefined) {
      throw new PolicyViolation(
        `Requests must not set ${name}. Forwarded headers are not trusted by the local application.`,
        { statusCode: 400, code: 'FORWARDED_HEADER_REJECTED', kind: 'host' },
      )
    }
  }
}

/**
 * Reject absolute-form request targets (`GET http://evil.com/ HTTP/1.1`).
 *
 * The request line's authority and the Host header can disagree; only one of
 * them is validated by most stacks. Refusing absolute-form targets removes the
 * ambiguity.
 */
export function assertOriginFormTarget(target: string | undefined): void {
  if (target === undefined) return
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(target) || target.startsWith('//')) {
    throw new PolicyViolation(
      'Absolute-form request targets are not accepted. Send an origin-form path.',
      { statusCode: 400, code: 'TARGET_INVALID', kind: 'request' },
    )
  }
}

/** The set of safe methods, which do not require an Origin check. */
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

export function isStateChanging(method: string): boolean {
  return !SAFE_METHODS.has(method.toUpperCase())
}

/**
 * Build the allowlist from the ports the processes actually use.
 *
 * Development runs the web application on 3000 and the API on 3001. The list is
 * explicit: there is no "any localhost port" rule, because another local
 * service on a different port is a different application.
 */
export const DEFAULT_WEB_PORT = 3000
export const DEFAULT_API_PORT = 3001

/**
 * Validate the forwarded-authority headers a framework may add.
 *
 * The API can reject these outright because nothing on its path adds them. The
 * Next.js server is different: it populates `X-Forwarded-Host`,
 * `X-Forwarded-Proto` and `X-Forwarded-Port` on requests it handles, and it
 * **preserves** a client-supplied value rather than overwriting it. Rejecting
 * them all would break every request; ignoring them would let a client state
 * one authority in `Host` and another in `X-Forwarded-Host`.
 *
 * So each is validated against the same allowlist the `Host` header faces. A
 * forged value fails, the framework's own copy passes, and neither can be used
 * to describe this server as something it is not.
 */
export function assertTrustedForwarding(
  headers: Record<string, string | string[] | undefined>,
  policy: OriginPolicy,
  expectedPort: number,
): void {
  const forwardedHost = headers['x-forwarded-host']
  if (forwardedHost !== undefined) {
    // Validated with the same rules as Host, so it cannot name another port or
    // another machine.
    policy.assertValidHost(forwardedHost, expectedPort)
  }

  const forwardedProto = headers['x-forwarded-proto']
  if (forwardedProto !== undefined) {
    const value = Array.isArray(forwardedProto) ? forwardedProto[0] : forwardedProto
    if (value !== 'http' && value !== 'https') {
      throw new PolicyViolation('X-Forwarded-Proto must be http or https.', {
        statusCode: 400,
        code: 'FORWARDED_HEADER_REJECTED',
        kind: 'host',
      })
    }
  }

  const forwardedPort = headers['x-forwarded-port']
  if (forwardedPort !== undefined) {
    const value = Array.isArray(forwardedPort) ? forwardedPort[0] : forwardedPort
    if (
      value === undefined ||
      !/^\d{1,5}$/.test(value) ||
      Number(value) !== expectedPort
    ) {
      throw new PolicyViolation(
        `X-Forwarded-Port names a different port; this server is on ${expectedPort}.`,
        { statusCode: 400, code: 'FORWARDED_HEADER_REJECTED', kind: 'host' },
      )
    }
  }
}
