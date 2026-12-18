import { NextResponse } from 'next/server'
import { proxyMutation } from '@/lib/api'

/**
 * Proxy for `PATCH` and `DELETE /v1/projects/:id`.
 *
 * As with the create route, the browser stays same-origin and this server
 * makes the call to the API with its own validated host and origin. The API
 * re-applies its checks rather than trusting this layer.
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await params
  const body = await request.json().catch(() => null)

  const { status, body: payload } = await proxyMutation(
    `/projects/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: JSON.stringify(body) },
  )

  return NextResponse.json(payload, { status })
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await params

  const { status, body } = await proxyMutation(`/projects/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })

  // A 204 must not carry a body; the proxy turns the empty response into `null`.
  if (status === 204) return new NextResponse(null, { status })

  return NextResponse.json(body, { status })
}
