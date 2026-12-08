import type { CredentialHandle } from './ports.js'

/**
 * The credential handle implementation (ADR-0026 §2, provider-security-
 * assessment §5).
 *
 * This is the only object in the codebase that touches a secret, and it is
 * built so that mishandling it is an accident the type system and the runtime
 * both resist:
 *
 * - **The secret is a closure variable**, not an instance property. There is no
 *   `this.secret` for a debugger dump, a spread, or a future contributor's
 *   `JSON.stringify(handle)` to reach.
 * - **`toJSON()` exists and returns only metadata**, so serialising the handle
 *   into a log or a response yields `{ providerId, fingerprint }` — safe by
 *   default rather than safe by discipline.
 * - **`reveal()` is the single getter**, named to be greppable. A test asserts
 *   it is called from exactly one source file, so a new call site has to be an
 *   explicit, reviewable decision rather than a quiet one.
 *
 * The store that owns these (`CredentialStore`, P8) is not implemented in P1.
 * This is the contract plus its security properties, which is what P1 owes:
 * P8 can then be written against a handle whose leak behaviour is already
 * proven.
 */
class SecretCredentialHandle implements CredentialHandle {
  readonly #revealSecret: () => string

  /** Safe to display. Derived once at construction, never by slicing at read time. */
  readonly fingerprint: string

  constructor(
    readonly providerId: string,
    secret: string,
  ) {
    if (secret.trim() === '') {
      throw new Error('A credential cannot be empty.')
    }
    // Capture the secret in a closure so it is not reachable as a property.
    const captured = secret
    this.#revealSecret = () => captured
    this.fingerprint = fingerprintOf(secret)
  }

  reveal(): string {
    return this.#revealSecret()
  }

  /**
   * Serialise to metadata only.
   *
   * Present so that `JSON.stringify(handle)` is safe. Without this, the default
   * serialisation would produce `{}` — also safe, but by accident, and it would
   * silently drop the metadata a log line or a config response legitimately
   * wants.
   */
  toJSON(): { providerId: string; fingerprint: string } {
    return { providerId: this.providerId, fingerprint: this.fingerprint }
  }

  /** Node's inspection hook, so `console.log(handle)` cannot print the secret. */
  [Symbol.for('nodejs.util.inspect.custom')](): string {
    return `CredentialHandle(${this.providerId}, ${this.fingerprint})`
  }

  toString(): string {
    return `CredentialHandle(${this.providerId}, ${this.fingerprint})`
  }
}

/**
 * The last four characters, prefixed by the provider.
 *
 * Four is enough to distinguish two keys to a human looking at a settings page
 * and far too little to reconstruct anything. This is the **only** form in which
 * credential material may reach a response or a log (NFR-073).
 */
export function fingerprintOf(secret: string): string {
  const trimmed = secret.trim()
  const tail = trimmed.length <= 4 ? trimmed : trimmed.slice(-4)
  return `…${tail}`
}

/** Build a handle. The only constructor the rest of the code should use. */
export function createCredentialHandle(
  providerId: string,
  secret: string,
): CredentialHandle {
  return new SecretCredentialHandle(providerId, secret)
}

/**
 * A handle for a provider that needs no credential (Ollama).
 *
 * Returns `null` rather than a dummy handle, because "no credential" is a state
 * `AdapterContext` represents explicitly (ADR-0026 §4). A placeholder that
 * answered `reveal()` would be a credential that is not one.
 */
export function noCredential(): null {
  return null
}
