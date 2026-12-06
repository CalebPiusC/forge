import type { Project } from '@forge/types'

/**
 * Server-side access to the FORGE API.
 *
 * The browser never calls the API directly: it calls `/api/*` on this
 * application, which proxies to the local API process. That keeps the browser
 * same-origin (no CORS, cookies stay `SameSite`) and means the API is never
 * exposed to the browser at all (ADR-0021, security architecture §3).
 */
const API_BASE = process.env.FORGE_API_URL ?? 'http://127.0.0.1:3001/v1'

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { 'content-type': 'application/json', ...init?.headers },
    cache: 'no-store',
  })

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      error?: { message?: string }
    } | null
    throw new Error(body?.error?.message ?? `Request failed with ${response.status}.`)
  }

  return (await response.json()) as T
}

export async function listProjects(): Promise<Project[]> {
  try {
    const body = await request<{ items: Project[] }>('/projects')
    return body.items
  } catch {
    // The API may not be running yet; the page still renders so the user sees
    // guidance rather than a stack trace.
    return []
  }
}

export async function getProject(id: string): Promise<Project | null> {
  try {
    return await request<Project>(`/projects/${id}`)
  } catch {
    return null
  }
}
