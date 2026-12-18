import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createServer as createHttpServer, type Server as HttpServer } from 'node:http'
import { connect, createServer as createNetServer } from 'node:net'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

// Real HTTP against a real process; the default five seconds assumes neither.
vi.setConfig({ testTimeout: 20_000 })

/**
 * HTTP status codes of the project routes, against a real server.
 *
 * The defect: `/projects/<id>` for a project that does not exist — never
 * created, or deleted — rendered the "That page does not exist" screen inside a
 * response with status **200**. The screen was right and the protocol was
 * wrong, and only the protocol is visible to logs, caches and anything
 * automated.
 *
 * Nothing short of a real response can observe that. A status code is decided
 * by when Next starts streaming, not by any function a unit test can call, so
 * this starts the compiled application (`next start`) and asks it. The API is
 * replaced by a stub that knows exactly one project, which keeps the test
 * independent of the developer's local database.
 *
 * Like the API's integration suite, this runs against the build output: `turbo
 * run test` builds first. Run on its own, it needs `pnpm --filter @forge/web
 * build` beforehand and says so if the build is missing.
 */

const KNOWN_ID = '3f2b6c1e-8a4d-4f7b-9c2e-5d1a0b9e7c63'
const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000'

const KNOWN_PROJECT = {
  id: KNOWN_ID,
  name: 'Kitchen planner',
  seedIdea: 'A tool that helps me plan meals from what is already in the fridge.',
  experienceLevel: null,
  currentStage: 'idea',
  createdAt: '2026-12-01T09:00:00.000Z',
  updatedAt: '2026-12-02T10:30:00.000Z',
  deletedAt: null,
}

/**
 * How to tell a page from the 404 screen in a response body.
 *
 * Every page here renders its title as this heading, on the server. When a
 * page calls `notFound()`, Next abandons that render: the response carries the
 * 404 status and the not-found screen as serialized data, which the browser
 * then draws. So a rendered page heading means a page was served, and its
 * absence — together with the status — means the 404 screen was.
 *
 * The sentence "That page does not exist." cannot be used to tell them apart:
 * Next ships the not-found screen inside every page's payload, ready for
 * client-side navigation, so the words are in the body of healthy pages too.
 */
const PAGE_HEADING = '<h1 class="page-title">'
const NOT_FOUND_TEXT = 'That page does not exist.'

/** Every project surface, as a path suffix. */
const SURFACES = [
  '',
  '/requirements',
  '/architecture',
  '/roadmap',
  '/decisions',
  '/mentor',
  '/reviews',
]

let api: HttpServer
let web: ChildProcess
let webPort: number
let webOutput = ''
/** Paths the stub API was asked for, to prove a page really consulted it. */
let apiRequests: string[] = []

async function freePort(): Promise<number> {
  const server = createNetServer()
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()))
  const address = server.address()
  const port = typeof address === 'object' && address ? address.port : 0
  await new Promise<void>((resolve) => server.close(() => resolve()))
  return port
}

async function waitForPort(port: number, timeoutMs = 45_000): Promise<void> {
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    const open = await new Promise<boolean>((resolve) => {
      const socket = connect(port, '127.0.0.1')
      socket.once('connect', () => {
        socket.destroy()
        resolve(true)
      })
      socket.once('error', () => {
        socket.destroy()
        resolve(false)
      })
    })
    if (open) return
    await new Promise((resolve) => setTimeout(resolve, 150))
  }
  throw new Error(`The web server did not open port ${port}. Output:\n${webOutput}`)
}

function get(path: string): Promise<Response> {
  return fetch(`http://127.0.0.1:${webPort}${path}`, { redirect: 'manual' })
}

beforeAll(async () => {
  if (!existsSync('.next/BUILD_ID')) {
    throw new Error(
      'No production build found in apps/web/.next. This suite tests the compiled ' +
        'application: run `pnpm --filter @forge/web build` first (turbo does this ' +
        'for `pnpm run test`).',
    )
  }

  // A stand-in for the FORGE API that knows one project and no other.
  api = createHttpServer((request, response) => {
    const path = request.url ?? ''
    apiRequests.push(path)
    response.setHeader('content-type', 'application/json')

    if (path === '/v1/projects') {
      response.end(JSON.stringify({ items: [KNOWN_PROJECT] }))
    } else if (path === `/v1/projects/${KNOWN_ID}`) {
      response.end(JSON.stringify(KNOWN_PROJECT))
    } else {
      response.statusCode = 404
      response.end(
        JSON.stringify({
          error: {
            code: 'NOT_FOUND',
            message: 'That project does not exist, or has been deleted.',
            requestId: '11111111-1111-4111-8111-111111111111',
          },
        }),
      )
    }
  })
  await new Promise<void>((resolve) => api.listen(0, '127.0.0.1', () => resolve()))
  const apiAddress = api.address()
  const apiPort = typeof apiAddress === 'object' && apiAddress ? apiAddress.port : 0

  webPort = await freePort()
  web = spawn(
    process.execPath,
    [
      'node_modules/next/dist/bin/next',
      'start',
      '-H',
      '127.0.0.1',
      '-p',
      String(webPort),
    ],
    {
      cwd: process.cwd(),
      env: {
        ...process.env,
        NODE_ENV: 'production',
        // The middleware validates Host against this port.
        PORT: String(webPort),
        FORGE_API_URL: `http://127.0.0.1:${apiPort}/v1`,
        FORGE_API_HOST: `127.0.0.1:${apiPort}`,
        FORGE_WEB_ORIGIN: `http://127.0.0.1:${webPort}`,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  )
  web.stdout?.on('data', (chunk) => (webOutput += chunk))
  web.stderr?.on('data', (chunk) => (webOutput += chunk))

  await waitForPort(webPort)

  // The first request to a freshly started server loads the route's code, and
  // on a busy machine — the whole workspace's suites run at once — that alone
  // can outlast a test's time limit. Pay for it here, where it is not measured
  // against any one assertion.
  await get(`/projects/${KNOWN_ID}`)
}, 90_000)

afterAll(async () => {
  web?.kill()
  await new Promise<void>((resolve) => (api ? api.close(() => resolve()) : resolve()))
})

describe('a project that does not exist', () => {
  it.each(SURFACES)('answers 404 at /projects/<unknown>%s', async (surface) => {
    apiRequests = []
    const response = await get(`/projects/${UNKNOWN_ID}${surface}`)
    const body = await response.text()

    expect(response.status).toBe(404)
    // No project page was served under that status...
    expect(body).not.toContain(PAGE_HEADING)
    // ...and the screen the browser will draw came with it.
    expect(body).toContain(NOT_FOUND_TEXT)
    // It is the API's answer, not a guess: the page asked.
    expect(apiRequests).toContain(`/v1/projects/${UNKNOWN_ID}`)
  })

  it('answers 404 for an id that is not even a UUID', async () => {
    const response = await get('/projects/bogus')
    expect(response.status).toBe(404)
  })
})

describe('a project that exists', () => {
  it.each(SURFACES)('answers 200 at /projects/<known>%s', async (surface) => {
    const response = await get(`/projects/${KNOWN_ID}${surface}`)
    const body = await response.text()

    expect(response.status).toBe(200)
    expect(body).toContain(PAGE_HEADING)
    expect(body).toContain('Kitchen planner')
  })
})

describe('the routes around them', () => {
  it.each(['/', '/projects', '/projects/new', '/settings'])(
    'still answers 200 at %s',
    async (path) => {
      // The fix moved the loading state for the first two; they must still load.
      const response = await get(path)
      expect(response.status).toBe(200)
    },
  )

  it('lists the project on the dashboard and the register', async () => {
    for (const path of ['/', '/projects']) {
      const body = await (await get(path)).text()
      expect(body).toContain('Kitchen planner')
    }
  })

  it('answers 404 for a route that was never defined', async () => {
    const response = await get('/does-not-exist')
    expect(response.status).toBe(404)
  })

  it('answers 404 for a project surface that does not exist', async () => {
    const response = await get(`/projects/${KNOWN_ID}/discovery`)
    expect(response.status).toBe(404)
  })
})
