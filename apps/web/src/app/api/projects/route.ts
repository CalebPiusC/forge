import { NextResponse } from 'next/server'
import { proxyMutation } from '@/lib/api'

/**
 * Proxy for `POST /v1/projects`.
 *
 * The browser posts here, same-origin. `middleware.ts` has already rejected any
 * request whose Host or Origin is not this application, so reaching this
 * handler means the request came from the local UI — but the API applies its
 * own checks again rather than trusting that. See `src/lib/api.ts`.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const body = await request.json().catch(() => null)

  // A body of `null` is forwarded as-is so the API produces the validation
  // error, rather than this layer inventing one.
  const { status, body: payload } = await proxyMutation('/projects', {
    method: 'POST',
    body: JSON.stringify(body),
  })

  return NextResponse.json(payload, { status })
}
