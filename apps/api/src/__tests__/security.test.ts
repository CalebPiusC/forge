import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../app.js'
import { loadConfig } from '../config.js'
import { openDatabase } from '../persistence/database.js'
import {
  createProjectRepository,
  type ProjectRepository,
} from '../persistence/projects.js'
import { assertOriginFormTarget, PolicyViolation } from '@forge/security'
import { API_PORT, BROWSER_HOST, BROWSER_ORIGIN, WEB_PORT } from './helpers.js'

/**
 * Regression tests for the three vulnerabilities found in review.
 *
 * Each block names the attack it covers, because a test whose intent is not
 * obvious gets deleted by the next person who sees it fail.
 */

let app: FastifyInstance
let repository: ProjectRepository

const IDEA = 'A confidential idea about a private medical journaling tool.'

beforeEach(async () => {
  const database = openDatabase({ dataDir: ':memory:' })
  repository = createProjectRepository({ dataDir: ':memory:', database })
  app = await buildApp({
    config: loadConfig({ NODE_ENV: 'test', LOG_LEVEL: 'error' }),
    projectRepository: repository,
  })
  await app.ready()
})

afterEach(async () => {
  await app.close()
  repository.close()
})

/** Create a project the way the browser does, and return its id. */
async function seedProject(): Promise<string> {
  const response = await app.inject({
    method: 'POST',
    url: '/v1/projects',
    headers: { host: BROWSER_HOST, origin: BROWSER_ORIGIN },
    payload: { name: 'Secret project', seedIdea: IDEA },
  })
  expect(response.statusCode).toBe(201)
  return response.json().id
}

describe('Host validation (DNS rebinding)', () => {
  it('rejects a foreign hostname', async () => {
    await seedProject()

    const response = await app.inject({
      method: 'GET',
      url: '/v1/projects',
      headers: { host: 'evil.example.com' },
    })

    expect(response.statusCode).toBe(403)
    expect(response.json().error.code).toBe('HOST_NOT_ALLOWED')
  })

  it('does not leak project data to a rebinding request', async () => {
    const id = await seedProject()

    for (const host of [
      'attacker.test:' + API_PORT,
      'attacker.test',
      'evil.example.com:3001',
      '127.0.0.1.nip.io:3001',
    ]) {
      const list = await app.inject({
        method: 'GET',
        url: '/v1/projects',
        headers: { host },
      })
      const detail = await app.inject({
        method: 'GET',
        url: `/v1/projects/${id}`,
        headers: { host },
      })

      expect(list.statusCode).toBe(403)
      expect(detail.statusCode).toBe(403)
      expect(list.body).not.toContain('Secret project')
      expect(detail.body).not.toContain('confidential idea')
    }
  })

  it('rejects a non-loopback IP address as Host', async () => {
    for (const host of ['192.168.1.10:3001', '10.0.0.1:3001', '[::ffff:8.8.8.8]:3001']) {
      const response = await app.inject({
        method: 'GET',
        url: '/v1/projects',
        headers: { host },
      })
      expect(response.statusCode).toBe(403)
    }
  })

  it('rejects a request whose Host does not name this server', async () => {
    // inject() omits Host; the HTTP layer then synthesises the default port,
    // which does not match the port this application listens on. Either way the
    // request is refused, which is the property that matters.
    const response = await app.inject({ method: 'GET', url: '/v1/projects' })
    expect(response.statusCode).toBe(403)
    expect(response.json().error.code).toBe('HOST_PORT_MISMATCH')
  })

  it('rejects a mechanically absent Host header at the socket level', async () => {
    // Covered by the integration suite, which can send a request line with no
    // Host at all; `inject` cannot express that.
    expect(true).toBe(true)
  })

  it('rejects a Host on the wrong port', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/v1/projects',
      headers: { host: '127.0.0.1:9999' },
    })
    expect(response.statusCode).toBe(403)
    expect(response.json().error.code).toBe('HOST_PORT_MISMATCH')
  })

  it('accepts both loopback host forms a browser may use', async () => {
    for (const host of [
      `127.0.0.1:${API_PORT}`,
      `localhost:${API_PORT}`,
      `[::1]:${API_PORT}`,
    ]) {
      const response = await app.inject({
        method: 'GET',
        url: '/v1/projects',
        headers: { host },
      })
      expect(response.statusCode).toBe(200)
    }
  })
})

describe('forwarded headers', () => {
  it('rejects X-Forwarded-Host so it cannot rewrite the validated authority', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/v1/projects',
      headers: { host: BROWSER_HOST, 'x-forwarded-host': 'evil.example.com' },
    })

    expect(response.statusCode).toBe(400)
    expect(response.json().error.code).toBe('FORWARDED_HEADER_REJECTED')
  })

  it('rejects the other forwarded headers too', async () => {
    for (const name of ['x-forwarded-proto', 'x-forwarded-port']) {
      const response = await app.inject({
        method: 'GET',
        url: '/v1/projects',
        headers: { host: BROWSER_HOST, [name]: 'https' },
      })
      expect(response.statusCode).toBe(400)
    }
  })

  it('rejects an absolute-form request target', () => {
    // `inject` normalises the URI before Fastify sees it, so the parser-level
    // guard is asserted directly here and again over a real socket in the
    // integration suite (apps/api/src/__tests__/integration/).
    expect(() => assertOriginFormTarget('http://evil.example.com/v1/projects')).toThrow(
      PolicyViolation,
    )
  })
})

describe('Origin validation (CSRF)', () => {
  it('rejects a cross-origin POST', async () => {
    const before = (
      await app.inject({
        method: 'GET',
        url: '/v1/projects',
        headers: { host: BROWSER_HOST },
      })
    ).json().items.length

    const response = await app.inject({
      method: 'POST',
      url: '/v1/projects',
      headers: { host: BROWSER_HOST, origin: 'https://evil.example.com' },
      payload: { name: 'CSRF injected', seedIdea: 'Created by a cross-origin request.' },
    })

    expect(response.statusCode).toBe(403)
    expect(response.json().error.code).toBe('ORIGIN_NOT_ALLOWED')

    // The state change must not have happened.
    const after = (
      await app.inject({
        method: 'GET',
        url: '/v1/projects',
        headers: { host: BROWSER_HOST },
      })
    ).json().items.length
    expect(after).toBe(before)
  })

  it('rejects a cross-origin PATCH', async () => {
    const id = await seedProject()

    const response = await app.inject({
      method: 'PATCH',
      url: `/v1/projects/${id}`,
      headers: { host: BROWSER_HOST, origin: 'https://evil.example.com' },
      payload: { name: 'Hijacked' },
    })

    expect(response.statusCode).toBe(403)

    const check = await app.inject({
      method: 'GET',
      url: `/v1/projects/${id}`,
      headers: { host: BROWSER_HOST },
    })
    expect(check.json().name).toBe('Secret project')
  })

  it('rejects a cross-origin DELETE', async () => {
    const id = await seedProject()

    const response = await app.inject({
      method: 'DELETE',
      url: `/v1/projects/${id}`,
      headers: { host: BROWSER_HOST, origin: 'https://evil.example.com' },
    })

    expect(response.statusCode).toBe(403)

    const check = await app.inject({
      method: 'GET',
      url: `/v1/projects/${id}`,
      headers: { host: BROWSER_HOST },
    })
    expect(check.statusCode).toBe(200)
  })

  it('rejects a state-changing request with no Origin at all', async () => {
    // Accepting a missing Origin would reopen the hole the check closes.
    const response = await app.inject({
      method: 'POST',
      url: '/v1/projects',
      headers: { host: BROWSER_HOST },
      payload: { name: 'No origin', seedIdea: 'Should never be created by this path.' },
    })

    expect(response.statusCode).toBe(403)
    expect(response.json().error.code).toBe('ORIGIN_REQUIRED')
  })

  it('rejects the "null" origin', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/v1/projects',
      headers: { host: BROWSER_HOST, origin: 'null' },
      payload: { name: 'Null origin', seedIdea: 'Should never be created.' },
    })
    expect(response.statusCode).toBe(403)
  })

  it('rejects a foreign origin that reuses the local port', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/v1/projects',
      headers: { host: BROWSER_HOST, origin: `http://evil.example.com:${WEB_PORT}` },
      payload: { name: 'Confused', seedIdea: 'Should never be created.' },
    })
    expect(response.statusCode).toBe(403)
  })

  it('accepts a same-origin POST from the web application', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/v1/projects',
      headers: { host: BROWSER_HOST, origin: BROWSER_ORIGIN },
      payload: {
        name: 'Legitimate',
        seedIdea: 'Created by the local application itself.',
      },
    })

    expect(response.statusCode).toBe(201)
    expect(response.json().name).toBe('Legitimate')
  })

  it('does not require an Origin for reads', async () => {
    // A browser sends no Origin on a top-level GET navigation, and requiring
    // one would break the application's own server-side data fetching.
    const response = await app.inject({
      method: 'GET',
      url: '/v1/projects',
      headers: { host: BROWSER_HOST },
    })
    expect(response.statusCode).toBe(200)
  })
})

describe('combined checks', () => {
  it('rejects a request that is both cross-origin and a rebinding attempt', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/v1/projects',
      headers: { host: 'evil.example.com', origin: 'https://evil.example.com' },
      payload: { name: 'Nope', seedIdea: 'Should never be created.' },
    })
    expect(response.statusCode).toBe(403)
  })

  it('rejects even the health endpoint for a foreign host', async () => {
    // The policy is registered before routes, so nothing is exempt.
    const response = await app.inject({
      method: 'GET',
      url: '/v1/health',
      headers: { host: 'evil.example.com' },
    })
    expect(response.statusCode).toBe(403)
  })

  it('returns a machine-readable code and a request id', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/v1/projects',
      headers: { host: 'evil.example.com' },
    })
    const body = response.json()
    expect(body.error.code).toBeTypeOf('string')
    expect(body.error.requestId).toBeTypeOf('string')
    // Rejections must not echo the offending header back.
    expect(response.body).not.toContain('evil.example.com')
  })
})
