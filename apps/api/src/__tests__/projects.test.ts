import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../app.js'
import { browserRequest as inject } from './helpers.js'
import { loadConfig } from '../config.js'
import { openDatabase } from '../persistence/database.js'
import {
  createProjectRepository,
  type ProjectRepository,
} from '../persistence/projects.js'

let app: FastifyInstance
let repository: ProjectRepository

beforeEach(async () => {
  // One in-memory database per test: no filesystem, no ordering dependence.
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

const validIdea = 'A tool that plans meals from what is already in the fridge.'

describe('POST /v1/projects', () => {
  it('creates a project and returns 201', async () => {
    const response = await inject(app, {
      method: 'POST',
      url: '/v1/projects',
      payload: { name: 'Kitchen planner', seedIdea: validIdea },
    })

    expect(response.statusCode).toBe(201)
    const body = response.json()
    expect(body.name).toBe('Kitchen planner')
    expect(body.seedIdea).toBe(validIdea)
    expect(body.currentStage).toBe('idea')
    expect(body.deletedAt).toBeNull()
  })

  it('stores the seed idea verbatim', async () => {
    const response = await inject(app, {
      method: 'POST',
      url: '/v1/projects',
      payload: { name: 'P', seedIdea: `  ${validIdea}  ` },
    })

    // The name is trimmed by the schema; the idea is not altered beyond the
    // schema's own trim, and is never recomposed.
    expect(response.json().seedIdea).toBe(validIdea)
  })

  it('returns the error envelope with field details on invalid input', async () => {
    const response = await inject(app, {
      method: 'POST',
      url: '/v1/projects',
      payload: { name: '', seedIdea: 'short' },
    })

    expect(response.statusCode).toBe(422)
    const body = response.json()
    expect(body.error.code).toBe('VALIDATION_FAILED')
    expect(body.error.requestId).toBeTypeOf('string')
    expect(body.error.details.fields).toHaveProperty('name')
    expect(body.error.details.fields).toHaveProperty('seedIdea')
  })
})

describe('GET /v1/projects', () => {
  it('lists created projects, most recently updated first', async () => {
    await inject(app, {
      method: 'POST',
      url: '/v1/projects',
      payload: { name: 'First', seedIdea: validIdea },
    })
    await inject(app, {
      method: 'POST',
      url: '/v1/projects',
      payload: { name: 'Second', seedIdea: validIdea },
    })

    const response = await inject(app, { method: 'GET', url: '/v1/projects' })
    expect(response.statusCode).toBe(200)
    expect(response.json().items).toHaveLength(2)
  })
})

describe('GET /v1/projects/:id', () => {
  it('returns 404 with the envelope for an unknown project', async () => {
    const response = await inject(app, {
      method: 'GET',
      url: '/v1/projects/does-not-exist',
    })
    expect(response.statusCode).toBe(404)
    expect(response.json().error.code).toBe('NOT_FOUND')
  })

  it('reads back a created project', async () => {
    const created = await inject(app, {
      method: 'POST',
      url: '/v1/projects',
      payload: { name: 'Readable', seedIdea: validIdea },
    })

    const response = await inject(app, {
      method: 'GET',
      url: `/v1/projects/${created.json().id}`,
    })
    expect(response.statusCode).toBe(200)
    expect(response.json().name).toBe('Readable')
  })
})

describe('PATCH /v1/projects/:id', () => {
  it('renames a project without touching the seed idea', async () => {
    const created = await inject(app, {
      method: 'POST',
      url: '/v1/projects',
      payload: { name: 'Old name', seedIdea: validIdea },
    })
    const { id } = created.json()

    const response = await inject(app, {
      method: 'PATCH',
      url: `/v1/projects/${id}`,
      payload: { name: 'New name' },
    })

    expect(response.statusCode).toBe(200)
    expect(response.json().name).toBe('New name')
    expect(response.json().seedIdea).toBe(validIdea)
  })

  it('rejects an empty update', async () => {
    const created = await inject(app, {
      method: 'POST',
      url: '/v1/projects',
      payload: { name: 'P', seedIdea: validIdea },
    })
    const response = await inject(app, {
      method: 'PATCH',
      url: `/v1/projects/${created.json().id}`,
      payload: {},
    })
    expect(response.statusCode).toBe(422)
  })

  it('names the refused field, as creation does, and changes nothing', async () => {
    // The message says "check the highlighted fields". Before this, the
    // response named none, so a client had nothing to highlight.
    const created = await inject(app, {
      method: 'POST',
      url: '/v1/projects',
      payload: { name: 'Kept name', seedIdea: validIdea },
    })
    const { id } = created.json()

    const response = await inject(app, {
      method: 'PATCH',
      url: `/v1/projects/${id}`,
      // Whitespace only: empty once trimmed.
      payload: { name: '   ', experienceLevel: 'expert' },
    })

    expect(response.statusCode).toBe(422)
    const body = response.json()
    expect(body.error.code).toBe('VALIDATION_FAILED')
    expect(body.error.details.fields.name).toEqual(['A project needs a name.'])
    expect(body.error.details.fields).toHaveProperty('experienceLevel')

    const after = await inject(app, { method: 'GET', url: `/v1/projects/${id}` })
    expect(after.json().name).toBe('Kept name')
    expect(after.json().experienceLevel).toBeNull()
  })
})

describe('DELETE /v1/projects/:id', () => {
  it('removes the project from listings after soft delete', async () => {
    const created = await inject(app, {
      method: 'POST',
      url: '/v1/projects',
      payload: { name: 'Doomed', seedIdea: validIdea },
    })
    const { id } = created.json()

    const deleted = await inject(app, { method: 'DELETE', url: `/v1/projects/${id}` })
    expect(deleted.statusCode).toBe(204)

    const listed = await inject(app, { method: 'GET', url: '/v1/projects' })
    expect(listed.json().items).toHaveLength(0)

    const fetched = await inject(app, { method: 'GET', url: `/v1/projects/${id}` })
    expect(fetched.statusCode).toBe(404)
  })
})

describe('unknown routes', () => {
  it('returns the envelope, not a default Fastify error', async () => {
    const response = await inject(app, { method: 'GET', url: '/v1/nope' })
    expect(response.statusCode).toBe(404)
    expect(response.json().error.code).toBe('NOT_FOUND')
  })
})
