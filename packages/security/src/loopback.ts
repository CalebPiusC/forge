/**
 * Loopback binding policy, shared by both server processes.
 *
 * FORGE has no authentication (ADR-0021). The only thing keeping a project's
 * contents private is that the servers are not reachable from anywhere but the
 * machine they run on. That makes binding a security control, not a
 * preference — so it is enforced by code that refuses to start rather than by
 * a default someone can silently override.
 */

/** Addresses that can only be reached from the local machine. */
export const LOOPBACK_ADDRESSES = ['127.0.0.1', '::1'] as const

export type LoopbackAddress = (typeof LOOPBACK_ADDRESSES)[number]

/** Raised when a process is asked to bind somewhere it must not. */
export class UnsafeBindError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'UnsafeBindError'
  }
}

/**
 * Require a loopback bind address.
 *
 * `localhost` is deliberately not accepted. Node resolves it through the
 * system resolver, which can return a non-loopback address on a badly
 * configured machine, and the address actually bound would then be decided
 * somewhere outside this function. An explicit address is checkable; a name is
 * not.
 */
export function requireLoopbackAddress(
  host: string | undefined,
  variableName = 'HOST',
): LoopbackAddress {
  if (host === undefined || host === '') return '127.0.0.1'

  if (host === 'localhost') {
    throw new UnsafeBindError(
      `${variableName} must be an explicit loopback address (${LOOPBACK_ADDRESSES.join(
        ' or ',
      )}); "localhost" resolves through the system resolver and cannot be verified.`,
    )
  }

  if (!(LOOPBACK_ADDRESSES as readonly string[]).includes(host)) {
    throw new UnsafeBindError(
      `${variableName} must be a loopback address (${LOOPBACK_ADDRESSES.join(
        ' or ',
      )}), got "${host}". FORGE has no authentication; listening on another ` +
        'interface would expose your projects to the network (ADR-0021, ' +
        'security architecture §3).',
    )
  }

  return host as LoopbackAddress
}

/**
 * Check an address that the operating system reports as bound.
 *
 * Used after `listen()` as a second line of defence: if a runtime ignores the
 * requested host, or a future refactor passes the wrong argument, the process
 * finds out the address it actually got and refuses to serve.
 */
export function assertBoundToLoopback(
  address: string,
  port: number,
  service: string,
): void {
  // Node reports IPv4-mapped IPv6 as ::ffff:127.0.0.1 for a dual-stack socket.
  const normalised = address.startsWith('::ffff:') ? address.slice(7) : address

  if (!(LOOPBACK_ADDRESSES as readonly string[]).includes(normalised)) {
    throw new UnsafeBindError(
      `${service} bound to ${address}:${port}, which is not a loopback address. ` +
        'Refusing to serve: the application would be reachable from the network ' +
        'without authentication.',
    )
  }
}
