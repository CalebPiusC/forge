import Fastify, { type FastifyInstance } from 'fastify'
import type { AppConfig } from './config.js'
import { AppError, sendError } from './errors.js'
import { healthRoutes } from './routes/health.js'
import { registerSecurityPolicy } from './security.js'
import { projectRoutes } from './routes/projects.js'
import { loadProviderConfig, type ProviderConfig } from './ai/provider-config.js'
import { MENTOR_TASKS } from './ai/types.js'
import {
  createProjectRepository,
  type ProjectRepository,
} from './persistence/projects.js'

export interface BuildAppOptions {
  config: AppConfig
  /** Injected in tests; omitted in production, where the default is used. */
  projectRepository?: ProjectRepository
  /**
   * Provider selection, loaded from `provider-config.json`.
   *
   * Injected rather than read inside `buildApp` so a test can construct the app
   * with a known selection and no filesystem, and so the loader stays a pure
   * function of a directory. Omitted means "load it from `config.dataDir`",
   * which is what production does.
   */
  providerConfig?: ProviderConfig
}

/**
 * Build the API application.
 *
 * Kept as a factory so tests can construct an isolated instance with an
 * in-memory repository and no listening socket.
 */
export async function buildApp(options: BuildAppOptions): Promise<FastifyInstance> {
  const { config } = options

  const app = Fastify({
    logger: {
      level: config.logLevel,
      // NFR-024: never log request bodies, which may contain project content.
      redact: ['req.headers.authorization', 'req.body'],
      serializers: {
        req: (req) => ({ method: req.method, url: req.url, id: req.id }),
        res: (res) => ({ statusCode: res.statusCode }),
      },
    },
    genReqId: () => crypto.randomUUID(),
  })

  const repository =
    options.projectRepository ?? createProjectRepository({ dataDir: config.dataDir })

  /**
   * Load provider selection once, at startup (P3b, ADR-0028 §1).
   *
   * Loading here rather than on first request means an invalid file refuses the
   * process at start (NFR-071) instead of failing a mentor operation later. The
   * load performs no network call: it reads one local file and validates it.
   *
   * An absent file is the normal first-run state and yields an empty
   * configuration, so startup succeeds with nothing configured.
   *
   * `providerConfig` is exposed on the instance for the routes that arrive in
   * P9; nothing reads it yet.
   */
  const providerConfig =
    options.providerConfig ?? loadProviderConfig(config.dataDir, MENTOR_TASKS).config
  app.decorate('providerConfig', providerConfig)

  // ---- Cross-cutting request handling -----------------------------------
  app.decorateRequest('forgeRequestId', '')

  app.addHook('onRequest', async (request) => {
    // A stable identifier for correlation without exposing content.
    request.forgeRequestId = String(request.id)
  })

  // One error envelope for every failure path (ADR-0003).
  app.setErrorHandler((error, request, reply) => {
    const requestId = request.forgeRequestId || String(request.id)

    if (error instanceof AppError) {
      request.log.info(
        { code: error.code, url: request.url },
        'handled application error',
      )
      sendError(
        reply,
        error.statusCode,
        error.code,
        error.message,
        requestId,
        error.details,
      )
      return
    }

    // Fastify signals schema failures with a `validation` array. The handler
    // receives `unknown`, so the shape is checked rather than assumed.
    if (isFastifyValidationError(error)) {
      request.log.info({ url: request.url }, 'request validation failed')
      sendError(
        reply,
        422,
        'VALIDATION_FAILED',
        'The request did not match the expected shape.',
        requestId,
      )
      return
    }

    // Unknown failures are logged in full server-side but never returned.
    request.log.error({ err: error, url: request.url }, 'unhandled error')
    sendError(
      reply,
      500,
      'INTERNAL',
      'Something went wrong handling that request.',
      requestId,
    )
  })

  app.setNotFoundHandler((request, reply) => {
    const requestId = request.forgeRequestId || String(request.id)
    sendError(reply, 404, 'NOT_FOUND', 'That endpoint does not exist.', requestId)
  })

  // ---- Security policy ---------------------------------------------------
  // Before routes, so no endpoint can be added without it.
  registerSecurityPolicy(app, config)

  // ---- Routes -----------------------------------------------------------
  await app.register(healthRoutes, { prefix: '/v1' })
  await app.register(projectRoutes, { prefix: '/v1', repository })

  return app
}

function isFastifyValidationError(error: unknown): error is { validation: unknown[] } {
  return (
    typeof error === 'object' &&
    error !== null &&
    'validation' in error &&
    Array.isArray((error as { validation?: unknown }).validation)
  )
}

declare module 'fastify' {
  interface FastifyRequest {
    forgeRequestId: string
  }
  interface FastifyInstance {
    /** Provider selection loaded at startup (P3b). Read by the P9 routes. */
    providerConfig: import('./ai/provider-config.js').ProviderConfig
  }
}
