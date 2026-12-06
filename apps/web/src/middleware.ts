import { NextResponse, type NextRequest } from 'next/server'
import {
  OriginPolicy,
  PolicyViolation,
  assertTrustedForwarding,
  isStateChanging,
} from '@forge/security'

/**
 * Security policy for the browser-facing application.
 *
 * The API refuses to bind anywhere but loopback, but that does not protect
 * *this* server: it is the process a browser actually talks to, and before this
 * correction it was reachable on every interface. The same checks therefore
 * apply here as at the API boundary, and this file is the only place they can
 * be applied to every route — pages, route handlers and Next's own assets.
 *
 * Two things are deliberately *not* done here, having been checked against the
 * running server:
 *
 * - `X-Forwarded-*` headers are validated rather than rejected. Next populates
 *   them on every request it serves and preserves a client-supplied value, so
 *   rejecting them would break the application while ignoring them would let a
 *   client describe this server as something else.
 * - The request target is not checked for absolute form. Next normalises
 *   `request.url` to an absolute URL before middleware runs, so the check would
 *   reject every request. The API applies it, where the raw target is visible.
 */

function allowedPorts(): number[] {
  const ports = new Set<number>([Number(process.env.PORT ?? 3000)])

  // Only when explicitly configured; never by pattern.
  const extra = process.env.FORGE_EXTRA_PORT
  if (extra !== undefined && /^\d{1,5}$/.test(extra)) ports.add(Number(extra))

  return [...ports]
}

function reject(error: PolicyViolation): NextResponse {
  // The offending value is not echoed: a rejection must not reflect
  // attacker-controlled input back to the caller.
  return new NextResponse(
    JSON.stringify({
      error: {
        code: error.code,
        message: error.message,
        requestId: crypto.randomUUID(),
      },
    }),
    {
      status: error.statusCode,
      headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
    },
  )
}

export function middleware(request: NextRequest): NextResponse | undefined {
  const port = Number(process.env.PORT ?? 3000)

  try {
    const policy = new OriginPolicy({ allowedPorts: allowedPorts() })

    // `request.headers.get` returns one value; duplicate Host headers are
    // rejected by Node's HTTP parser before a request reaches this point.
    policy.assertValidHost(request.headers.get('host') ?? undefined, port)

    assertTrustedForwarding(
      Object.fromEntries(request.headers.entries()) as Record<string, string>,
      policy,
      port,
    )

    if (isStateChanging(request.method)) {
      policy.assertValidOrigin(request.headers.get('origin') ?? undefined, port)
    }
  } catch (error) {
    if (error instanceof PolicyViolation) {
      console.warn(
        JSON.stringify({
          level: 'warn',
          msg: 'request rejected by security policy',
          code: error.code,
          kind: error.kind,
          method: request.method,
          path: request.nextUrl.pathname,
        }),
      )
      return reject(error)
    }
    throw error
  }

  return undefined
}

export const config = {
  /*
   * Every request, including Next's static assets and route handlers.
   * Excluding paths would create a bypass: an attacker does not have to
   * request a page.
   */
  matcher: '/:path*',
}
