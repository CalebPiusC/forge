import { cache } from 'react'
import type { Project } from '@forge/types'

/**
 * Server-side access to the FORGE API.
 *
 * The browser never calls the API directly: it calls `/api/*` on this
 * application, which proxies to the local API process. That keeps the browser
 * same-origin and means the API's address is never exposed to the browser.
 *
 * Since the security correction, the API validates `Host` and `Origin` on
 * every request. These calls therefore have to present the API's own host and
 * an Origin naming this application — exactly what a browser would send. That
 * is deliberate: the internal path is held to the same standard as the public
 * one, so there is no privileged caller that could be forged into.
 */
const API_BASE = process.env.FORGE_API_URL ?? 'http://127.0.0.1:3001/v1'

/** Host the API sees for these requests; must be one of its allowed hosts. */
const API_HOST = process.env.FORGE_API_HOST ?? '127.0.0.1:3001'

/** Origin the API must accept on state-changing requests. */
export const WEB_ORIGIN = process.env.FORGE_WEB_ORIGIN ?? 'http://127.0.0.1:3000'

export class ApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(message: string, status: number, code: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'content-type': 'application/json',
      // The API validates these; omitting them is a 403 by design.
      host: API_HOST,
      origin: WEB_ORIGIN,
      ...init?.headers,
    },
    cache: 'no-store',
  })

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      error?: { message?: string; code?: string }
    } | null
    throw new ApiError(
      body?.error?.message ?? `Request failed with ${response.status}.`,
      response.status,
      body?.error?.code ?? 'UNKNOWN',
    )
  }

  return (await response.json()) as T
}

/**
 * The outcome of a read.
 *
 * `unavailable` is deliberately separate from "no records": a page must be
 * able to tell the difference between an empty workspace and an API that did
 * not answer. Collapsing both into an empty list would present a failure as
 * data.
 */
export type LoadResult<T> =
  { data: T; unavailable: false } | { data: null; unavailable: true }

export async function loadProjects(): Promise<LoadResult<Project[]>> {
  try {
    const body = await request<{ items: Project[] }>('/projects')
    return { data: body.items, unavailable: false }
  } catch {
    return { data: null, unavailable: true }
  }
}

/**
 * Load one project. Cached per request so a page and its metadata do not make
 * the same call twice. A 404 is a real answer (the project does not exist); any
 * other failure means the API could not be reached.
 */
export const loadProject = cache(
  async (id: string): Promise<LoadResult<Project | null>> => {
    try {
      const project = await request<Project>(`/projects/${encodeURIComponent(id)}`)
      return { data: project, unavailable: false }
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        return { data: null, unavailable: false }
      }
      return { data: null, unavailable: true }
    }
  },
)

/**
 * Forward a state-changing request from the browser to the API.
 *
 * The caller's Origin is *not* passed through. The API should see this
 * application as the origin of the request because that is what it is: the
 * browser's request terminated here, and this process made a new one.
 * Forwarding the browser's headers would let a crafted request carry a
 * rejected Origin into a context that trusts it.
 */
export async function proxyMutation(
  path: string,
  init: RequestInit,
): Promise<{ status: number; body: unknown }> {
  try {
    const headers: Record<string, string> = {
      host: API_HOST,
      origin: WEB_ORIGIN,
    }

    // Fastify rejects `application/json` with an empty body, so a DELETE must
    // not claim to carry JSON. Only set the type when there is a body.
    if (init.body !== undefined) headers['content-type'] = 'application/json'

    const response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: { ...headers, ...init.headers },
      cache: 'no-store',
    })

    const payload = await response.json().catch(() => null)
    return { status: response.status, body: payload }
  } catch {
    return {
      status: 502,
      body: {
        error: {
          code: 'UPSTREAM_UNAVAILABLE',
          message: 'Could not reach the FORGE API. Is it running on port 3001?',
          requestId: crypto.randomUUID(),
        },
      },
    }
  }
}
