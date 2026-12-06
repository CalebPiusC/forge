import { NextResponse } from 'next/server'

/**
 * Proxy for `POST /v1/projects`.
 *
 * The browser posts here, same-origin; this forwards to the local API. See
 * `src/lib/api.ts` for why the API is not exposed to the browser directly.
 */
const API_BASE = process.env.FORGE_API_URL ?? 'http://127.0.0.1:3001/v1'

export async function POST(request: Request): Promise<NextResponse> {
  const body = await request.json().catch(() => null)

  try {
    const upstream = await fetch(`${API_BASE}/projects`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      cache: 'no-store',
    })

    const payload = await upstream.json().catch(() => null)
    return NextResponse.json(payload, { status: upstream.status })
  } catch {
    return NextResponse.json(
      {
        error: {
          code: 'INTERNAL',
          message: 'Could not reach the FORGE API. Is it running on port 3001?',
          requestId: crypto.randomUUID(),
        },
      },
      { status: 502 },
    )
  }
}
