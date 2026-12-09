import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  createCredentialHandle,
  fingerprintOf,
  noCredential,
} from '../credential-handle.js'

/** A recognisable fake key. Every leak assertion searches for pieces of this. */
const SECRET = 'sk-test-SECRETVALUE-9f2a'

/** Paths under `src` that are allowed to call `reveal()`. */
const AI_SRC = new URL('../', import.meta.url).pathname

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    const stat = statSync(full)
    if (stat.isDirectory()) {
      if (entry === '__tests__') continue
      walk(full, out)
    } else if (entry.endsWith('.ts')) {
      out.push(full)
    }
  }
  return out
}

/**
 * Prototypes defined by FORGE, excluding JavaScript's built-ins.
 *
 * `Object.prototype` unavoidably contributes `__proto__` and the class's own
 * prototype contributes `constructor`; neither is FORGE's surface. Stopping at
 * the first built-in keeps the walk focused on code this repository wrote.
 */
function ownPrototypesOf(value: object): object[] {
  const protos: object[] = []
  let proto = Object.getPrototypeOf(value) as object | null
  while (proto !== null && proto !== Object.prototype && proto !== Function.prototype) {
    protos.push(proto)
    proto = Object.getPrototypeOf(proto) as object | null
  }
  return protos
}

describe('CredentialHandle does not leak the secret', () => {
  it('reveals the secret to the one caller that needs it', () => {
    const handle = createCredentialHandle('openai', SECRET)
    expect(handle.reveal()).toBe(SECRET)
  })

  it('is safe when JSON-stringified', () => {
    const handle = createCredentialHandle('openai', SECRET)
    const json = JSON.stringify(handle)
    expect(json).not.toContain(SECRET)
    expect(json).not.toContain('SECRETVALUE')
    expect(JSON.parse(json)).toEqual({ providerId: 'openai', fingerprint: '…9f2a' })
  })

  it('is safe when interpolated or stringified', () => {
    const handle = createCredentialHandle('openai', SECRET)
    expect(String(handle)).not.toContain(SECRET)
    expect(`${handle}`).not.toContain(SECRET)
  })

  it('is safe when spread into a new object', () => {
    // A closure-held secret has no enumerable property to copy.
    const handle = createCredentialHandle('openai', SECRET)
    const spread = { ...handle }
    expect(JSON.stringify(spread)).not.toContain(SECRET)
  })

  it('is safe when inspected with Object.keys and entries', () => {
    const handle = createCredentialHandle('openai', SECRET)
    expect(Object.keys(handle)).not.toContain('secret')
    expect(JSON.stringify(Object.entries(handle))).not.toContain(SECRET)
  })

  it('is safe under console inspection', () => {
    // Node calls this hook for console.log; a plain class would print fields.
    const handle = createCredentialHandle('anthropic', SECRET)
    const custom = (handle as unknown as Record<symbol, () => string>)[
      Symbol.for('nodejs.util.inspect.custom')
    ]
    expect(custom).toBeTypeOf('function')
    expect(custom?.call(handle)).not.toContain(SECRET)
  })

  it('has no property whose value is the secret', () => {
    const handle = createCredentialHandle('openai', SECRET)
    for (const value of Object.values(handle as unknown as Record<string, unknown>)) {
      expect(value).not.toBe(SECRET)
    }
  })

  it('exposes no accessor that returns the secret', () => {
    /**
     * A getter lives on the prototype, so it is invisible to `Object.keys`,
     * a spread, `Object.entries` and `JSON.stringify` — every check above would
     * pass while `handle.someGetter` returned the key. This test walks the full
     * prototype chain and invokes every accessor, which is what actually catches
     * a secret smuggled out through a getter.
     */
    const handle = createCredentialHandle('openai', SECRET)

    const accessorNames = new Set<string>()
    for (const proto of ownPrototypesOf(handle)) {
      for (const name of Object.getOwnPropertyNames(proto)) {
        const descriptor = Object.getOwnPropertyDescriptor(proto, name)
        if (descriptor?.get) accessorNames.add(name)
      }
    }

    // There should be none at all: `reveal` is a method, and a getter is the
    // most natural way to accidentally expose a secret (`get secret() {...}`).
    expect([...accessorNames]).toEqual([])

    for (const name of accessorNames) {
      const value = (handle as unknown as Record<string, unknown>)[name]
      if (typeof value === 'function') continue
      expect(value, `accessor "${name}" must not return the secret`).not.toBe(SECRET)
    }
  })

  it('exposes no method other than reveal that returns the secret', () => {
    // Catches a `getSecret()`-style helper added "just this once".
    const handle = createCredentialHandle('openai', SECRET)
    const methods = new Set<string>()
    for (const proto of ownPrototypesOf(handle)) {
      for (const name of Object.getOwnPropertyNames(proto)) {
        const descriptor = Object.getOwnPropertyDescriptor(proto, name)
        if (typeof descriptor?.value === 'function' && name !== 'constructor') {
          methods.add(name)
        }
      }
    }

    for (const name of methods) {
      const fn = (handle as unknown as Record<string, unknown>)[name] as
        (() => unknown) | undefined
      if (typeof fn !== 'function' || fn.length > 0) continue
      const result = fn.call(handle)
      if (name === 'reveal') {
        expect(result).toBe(SECRET)
        continue
      }
      expect(result, `method "${name}" must not return the secret`).not.toBe(SECRET)
      expect(
        String(result),
        `method "${name}" must not stringify the secret`,
      ).not.toContain(SECRET)
    }
  })

  it('exposes only the last four characters in the fingerprint', () => {
    const handle = createCredentialHandle('openai', SECRET)
    expect(handle.fingerprint).toBe('…9f2a')
    // The fingerprint must not contain enough to reconstruct anything.
    expect(handle.fingerprint.length).toBeLessThanOrEqual(5)
  })
})

describe('fingerprintOf', () => {
  it('takes the last four characters', () => {
    expect(fingerprintOf('abcdefgh')).toBe('…efgh')
  })

  it('handles a short secret without throwing or revealing it whole', () => {
    expect(fingerprintOf('abc')).toBe('…abc')
    expect(fingerprintOf('a')).toBe('…a')
  })

  it('trims surrounding whitespace so a pasted key fingerprints correctly', () => {
    expect(fingerprintOf('  abcdefgh  ')).toBe('…efgh')
  })

  it('is stable for the same input', () => {
    expect(fingerprintOf(SECRET)).toBe(fingerprintOf(SECRET))
  })

  it('differs for keys that differ only in the middle', () => {
    // The fingerprint is intentionally weak identity; this documents that it is
    // not a discriminator for near-identical keys.
    expect(fingerprintOf('sk-aaa-XYZ1')).toBe(fingerprintOf('sk-bbb-XYZ1'))
  })
})

describe('construction', () => {
  it('rejects an empty secret', () => {
    expect(() => createCredentialHandle('openai', '')).toThrow(/cannot be empty/)
  })

  it('rejects a whitespace-only secret', () => {
    expect(() => createCredentialHandle('openai', '   ')).toThrow(/cannot be empty/)
  })

  it('records the provider id for correlation', () => {
    const handle = createCredentialHandle('groq', SECRET)
    expect(JSON.parse(JSON.stringify(handle)).providerId).toBe('groq')
  })
})

describe('noCredential represents Ollama honestly', () => {
  it('returns null, not a placeholder handle', () => {
    // A dummy handle that answered reveal() would be a credential that is not
    // one; `null` is the state AdapterContext represents explicitly.
    expect(noCredential()).toBeNull()
  })
})

describe('reveal() has exactly one call site', () => {
  /**
   * ADR-0026 §2 and review finding F8.
   *
   * This is a source-level test: it catches a *new* file that starts calling
   * `reveal()`. It is intentionally paired with a runtime assertion in the HTTP
   * layer (P2), because a source test alone breaks under a rename.
   *
   * Three files are excluded besides the test directory: the definition itself
   * (`credential-handle.ts`), the interface that declares it (`ports.ts`), and
   * the outbound transport (`http.ts`) — the single sanctioned call site, added
   * in P2. `http.ts` can only appear here once; any second caller fails.
   */
  it('is called from no source file other than its definition', () => {
    const offenders: string[] = []

    for (const file of walk(AI_SRC)) {
      if (file.endsWith(join('ai', 'credential-handle.ts'))) continue
      if (file.endsWith(join('ai', 'ports.ts'))) continue // the interface declares it
      if (file.endsWith(join('ai', 'http.ts'))) continue // the single call site (P2)
      const source = readFileSync(file, 'utf8')
      // `reveal()` the call, not the declaration or a doc mention.
      if (/\.reveal\(\)/.test(source)) offenders.push(file)
    }

    expect(
      offenders,
      `reveal() must only be called from the outbound HTTP header builder. Found in:\n${offenders.join('\n')}`,
    ).toEqual([])
  })
})
