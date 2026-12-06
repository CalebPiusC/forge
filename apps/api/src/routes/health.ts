import type { FastifyPluginAsync } from 'fastify'
import type { HealthResponse } from '@forge/types'

const startedAt = Date.now()

/**
 * Liveness endpoint. Deliberately unauthenticated and cheap: there is no
 * user data here, and it must work before anything else does.
 */
export const healthRoutes: FastifyPluginAsync = async (app) => {
  app.get('/health', async (): Promise<HealthResponse> => {
    return {
      status: 'ok',
      version: process.env.npm_package_version ?? '0.0.0',
      uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
    }
  })
}
