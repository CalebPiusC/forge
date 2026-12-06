import type { FastifyInstance, InjectOptions } from 'fastify'

/** Ports used by the in-process test application. */
export const API_PORT = 3001
export const WEB_PORT = 3000

/** The Host a browser on this machine would send for the API. */
export const BROWSER_HOST = `127.0.0.1:${API_PORT}`

/** The Origin a page served by the local web application would send. */
export const BROWSER_ORIGIN = `http://127.0.0.1:${WEB_PORT}`

/**
 * Inject a request the way a local browser would.
 *
 * `app.inject()` sends no Host at all, which the security policy correctly
 * refuses. Every test that is not specifically about the policy should go
 * through this helper so that a rejection means the endpoint misbehaved, not
 * that the test forgot a header.
 */
export function browserRequest(
  app: FastifyInstance,
  options: InjectOptions & { method: 'GET' | 'HEAD' | 'POST' | 'PATCH' | 'DELETE' },
) {
  return app.inject({
    ...options,
    headers: {
      host: BROWSER_HOST,
      ...(options.method === 'GET' || options.method === 'HEAD'
        ? {}
        : { origin: BROWSER_ORIGIN }),
      ...options.headers,
    },
  })
}
