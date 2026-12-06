import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import {
  OriginPolicy,
  PolicyViolation,
  assertNoForwardedAuthority,
  assertOriginFormTarget,
  isStateChanging,
} from '@forge/security'
import type { AppConfig } from './config.js'

/**
 * Apply the local-application security policy to every request.
 *
 * Order matters. The checks run cheapest-and-most-fundamental first, and each
 * one that fails produces a specific code so a rejection can be diagnosed
 * without guessing which control fired.
 *
 *   1. No forwarded authority headers — they rewrite what "this server" means.
 *   2. Origin-form request target — no authority in the request line.
 *   3. Host is an allowed local hostname on the expected port (DNS rebinding).
 *   4. Origin is this application (CSRF), for state-changing methods only.
 *
 * The policy itself lives in `@forge/security` and is unit-tested there. This
 * function only wires it into Fastify.
 */
export function registerSecurityPolicy(app: FastifyInstance, config: AppConfig): void {
  const policy = new OriginPolicy({ allowedPorts: [config.port, config.webPort] })

  app.addHook('onRequest', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      assertNoForwardedAuthority(request.headers as Record<string, unknown>)
      assertOriginFormTarget(request.raw.url)

      policy.assertValidHost(request.headers.host, config.port)

      if (isStateChanging(request.method)) {
        policy.assertValidOrigin(request.headers.origin, config.webPort)
      }
    } catch (error) {
      if (error instanceof PolicyViolation) {
        // Logged without the body, which may contain project content.
        request.log.warn(
          {
            code: error.code,
            kind: error.kind,
            method: request.method,
            url: request.url,
          },
          'request rejected by security policy',
        )

        await reply
          .status(error.statusCode)
          .header('cache-control', 'no-store')
          .send({
            error: {
              code: error.code,
              message: error.message,
              requestId: String(request.id),
            },
          })
        return reply
      }
      throw error
    }
    return undefined
  })
}
