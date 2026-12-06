import { describe, expect, it } from 'vitest'
import {
  OriginPolicy,
  PolicyViolation,
  assertNoForwardedAuthority,
  assertOriginFormTarget,
  isStateChanging,
} from '../origin-policy.js'

const policy = new OriginPolicy({ allowedPorts: [3000] })

/** Assert a call throws the right kind of violation, and return it. */
function violation(fn: () => void): PolicyViolation {
  try {
    fn()
  } catch (error) {
    if (error instanceof PolicyViolation) return error
    throw error
  }
  throw new Error('Expected a PolicyViolation, but nothing was thrown.')
}

describe('construction', () => {
  it('requires at least one port', () => {
    expect(() => new OriginPolicy({ allowedPorts: [] })).toThrow()
  })

  it('rejects invalid ports', () => {
    expect(() => new OriginPolicy({ allowedPorts: [0] })).toThrow()
    expect(() => new OriginPolicy({ allowedPorts: [70000] })).toThrow()
    expect(() => new OriginPolicy({ allowedPorts: [3000.5] })).toThrow()
  })

  it('refuses wildcard host entries', () => {
    // The allowlist must never be configurable into permissiveness.
    expect(
      () => new OriginPolicy({ allowedPorts: [3000], extraHosts: ['*.localhost'] }),
    ).toThrow(/wildcard/)
  })

  it('refuses routable hostnames', () => {
    expect(
      () => new OriginPolicy({ allowedPorts: [3000], extraHosts: ['evil.example.com'] }),
    ).toThrow(/only loopback names/)
  })

  it('permits loopback subdomains for development tooling', () => {
    expect(
      () => new OriginPolicy({ allowedPorts: [3000], extraHosts: ['app.localhost'] }),
    ).not.toThrow()
  })
})

describe('Host validation', () => {
  it('accepts the loopback forms a browser actually sends', () => {
    for (const host of ['127.0.0.1:3000', 'localhost:3000', '[::1]:3000']) {
      expect(() => policy.assertValidHost(host, 3000)).not.toThrow()
    }
  })

  it('is case-insensitive about the hostname', () => {
    expect(() => policy.assertValidHost('LocalHost:3000', 3000)).not.toThrow()
  })

  it('rejects a foreign hostname — the DNS rebinding case', () => {
    const error = violation(() => policy.assertValidHost('evil.example.com:3000', 3000))
    expect(error.code).toBe('HOST_NOT_ALLOWED')
    expect(error.kind).toBe('host')
  })

  it('rejects a foreign hostname even on the right port', () => {
    expect(() => policy.assertValidHost('attacker.test:3000', 3000)).toThrow(
      /not an allowed/,
    )
  })

  it('rejects a non-loopback IP address', () => {
    for (const host of ['192.168.1.10:3000', '10.1.2.3:3000', '[::ffff:8.8.8.8]:3000']) {
      expect(() => policy.assertValidHost(host, 3000)).toThrow(PolicyViolation)
    }
  })

  it('rejects a sockety-looking hostname that merely contains 127.0.0.1', () => {
    for (const host of ['127.0.0.1.evil.com:3000', 'evil.com#127.0.0.1:3000']) {
      expect(() => policy.assertValidHost(host, 3000)).toThrow(PolicyViolation)
    }
  })

  it('rejects a missing Host header', () => {
    const error = violation(() => policy.assertValidHost(undefined, 3000))
    expect(error.code).toBe('HOST_REQUIRED')
    // A missing Host is a protocol failure, so it is a 400 rather than a 403.
    expect(error.statusCode).toBe(400)
  })

  it('rejects duplicate Host headers', () => {
    // Node keeps the first value, so an attacker putting theirs first would
    // otherwise pass a check that only read the retained value.
    const error = violation(() => policy.assertValidHost(['evil.com', '127.0.0.1'], 3000))
    expect(error.code).toBe('HOST_DUPLICATED')
  })

  it('rejects a port that does not match the server', () => {
    const error = violation(() => policy.assertValidHost('127.0.0.1:3001', 3000))
    expect(error.code).toBe('HOST_PORT_MISMATCH')
  })

  it('rejects a Host that omits the port on a non-default port', () => {
    expect(() => policy.assertValidHost('127.0.0.1', 3000)).toThrow(PolicyViolation)
  })

  it('rejects unparseable and ambiguous values', () => {
    for (const host of [
      '',
      ' ',
      '127.0.0.1:notaport',
      '127.0.0.1:99999',
      'a b c',
      '127.0.0.1:',
    ]) {
      expect(() => policy.assertValidHost(host, 3000)).toThrow(PolicyViolation)
    }
  })
})

describe('Origin validation', () => {
  it('accepts the same-origin forms', () => {
    for (const origin of [
      'http://127.0.0.1:3000',
      'http://localhost:3000',
      'http://[::1]:3000',
    ]) {
      expect(() => policy.assertValidOrigin(origin, 3000)).not.toThrow()
    }
  })

  it('rejects a foreign origin', () => {
    const error = violation(() =>
      policy.assertValidOrigin('https://evil.example.com', 3000),
    )
    expect(error.code).toBe('ORIGIN_NOT_ALLOWED')
    expect(error.kind).toBe('origin')
  })

  it('rejects a foreign origin on the local port', () => {
    expect(() => policy.assertValidOrigin('http://evil.example.com:3000', 3000)).toThrow(
      PolicyViolation,
    )
  })

  it('rejects a missing Origin', () => {
    const error = violation(() => policy.assertValidOrigin(undefined, 3000))
    expect(error.code).toBe('ORIGIN_REQUIRED')
  })

  it('rejects the literal "null" origin', () => {
    // Sent by sandboxed frames and file:// documents.
    expect(() => policy.assertValidOrigin('null', 3000)).toThrow(/null/)
  })

  it('rejects a local origin on a different port', () => {
    // Another service on localhost is a different application.
    const error = violation(() => policy.assertValidOrigin('http://127.0.0.1:3001', 3000))
    expect(error.code).toBe('ORIGIN_PORT_MISMATCH')
  })

  it('rejects non-http schemes', () => {
    for (const origin of ['file:///etc/passwd', 'ftp://127.0.0.1:3000']) {
      expect(() => policy.assertValidOrigin(origin, 3000)).toThrow(PolicyViolation)
    }
  })

  it('rejects an origin carrying a path, query or fragment', () => {
    for (const origin of [
      'http://127.0.0.1:3000/admin',
      'http://127.0.0.1:3000/?x=1',
      'http://127.0.0.1:3000/#f',
    ]) {
      expect(() => policy.assertValidOrigin(origin, 3000)).toThrow(PolicyViolation)
    }
  })

  it('rejects an origin with embedded credentials', () => {
    expect(() =>
      policy.assertValidOrigin('http://user:pass@127.0.0.1:3000', 3000),
    ).toThrow(PolicyViolation)
  })

  it('rejects garbage', () => {
    expect(() => policy.assertValidOrigin('not a url', 3000)).toThrow(PolicyViolation)
  })

  it('rejects duplicate Origin headers', () => {
    const error = violation(() =>
      policy.assertValidOrigin(['http://127.0.0.1:3000', 'https://evil.com'], 3000),
    )
    expect(error.code).toBe('ORIGIN_DUPLICATED')
  })
})

describe('forwarded headers', () => {
  it('rejects any X-Forwarded-* header', () => {
    for (const name of ['x-forwarded-host', 'x-forwarded-proto', 'x-forwarded-port']) {
      const error = violation(() => assertNoForwardedAuthority({ [name]: 'evil.com' }))
      expect(error.code).toBe('FORWARDED_HEADER_REJECTED')
    }
  })

  it('accepts a request without them', () => {
    expect(() => assertNoForwardedAuthority({ host: '127.0.0.1:3000' })).not.toThrow()
  })
})

describe('request target', () => {
  it('rejects absolute-form targets', () => {
    // `GET http://evil.com/ HTTP/1.1` puts an authority in the request line.
    expect(() => assertOriginFormTarget('http://evil.com/')).toThrow(PolicyViolation)
    expect(() => assertOriginFormTarget('//evil.com/')).toThrow(PolicyViolation)
  })

  it('accepts origin-form targets', () => {
    for (const target of ['/', '/projects', '/api/projects?x=1', undefined]) {
      expect(() => assertOriginFormTarget(target)).not.toThrow()
    }
  })
})

describe('state-changing classification', () => {
  it('treats reads as safe and writes as state-changing', () => {
    for (const method of ['GET', 'HEAD', 'OPTIONS', 'get']) {
      expect(isStateChanging(method)).toBe(false)
    }
    for (const method of ['POST', 'PATCH', 'PUT', 'DELETE', 'post']) {
      expect(isStateChanging(method)).toBe(true)
    }
  })
})
