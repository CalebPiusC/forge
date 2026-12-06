import { requireLoopbackAddress, UnsafeBindError } from '@forge/security'
import { DEFAULT_API_PORT, DEFAULT_WEB_PORT } from '@forge/security'

/**
 * Startup configuration, validated once and refused if invalid.
 *
 * NFR-071: a deployment with an invalid or insecure configuration refuses to
 * start with a clear message rather than failing mid-operation.
 */
export interface AppConfig {
  readonly nodeEnv: 'development' | 'test' | 'production'
  readonly host: string
  readonly port: number
  readonly logLevel: 'debug' | 'info' | 'warn' | 'error'
  /** Where SQLite lives. Unused until persistence lands; validated now. */
  readonly dataDir: string
  /**
   * The port the browser-facing application listens on. State-changing
   * requests to this API are only accepted when their Origin names it, which
   * is one of the ways the CSRF check stays honest.
   */
  readonly webPort: number
}

export class ConfigurationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ConfigurationError'
  }
}

const LOG_LEVELS = ['debug', 'info', 'warn', 'error'] as const

function parsePort(raw: string | undefined, fallback: number, name: string): number {
  if (raw === undefined || raw === '') return fallback
  const port = Number(raw)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new ConfigurationError(
      `${name} must be an integer between 1 and 65535, got "${raw}".`,
    )
  }
  return port
}

function parseLogLevel(raw: string | undefined): AppConfig['logLevel'] {
  const value = raw ?? 'info'
  if (!(LOG_LEVELS as readonly string[]).includes(value)) {
    throw new ConfigurationError(
      `LOG_LEVEL must be one of ${LOG_LEVELS.join(', ')}, got "${value}".`,
    )
  }
  return value as AppConfig['logLevel']
}

function parseNodeEnv(raw: string | undefined): AppConfig['nodeEnv'] {
  const value = raw ?? 'development'
  if (value !== 'development' && value !== 'test' && value !== 'production') {
    throw new ConfigurationError(
      `NODE_ENV must be development, test or production, got "${value}".`,
    )
  }
  return value
}

/**
 * FORGE is local-first (ADR-0021): the API is meant to reach one user on one
 * machine. Binding to a public interface is refused outright rather than
 * warned about, because there is no authentication to protect it.
 *
 * The rule itself lives in `@forge/security` so the web application cannot
 * drift from it; this function only maps the policy's error into the
 * configuration error the rest of the API already understands.
 */
function parseHost(raw: string | undefined): string {
  try {
    return requireLoopbackAddress(raw, 'HOST')
  } catch (error) {
    if (error instanceof UnsafeBindError) {
      throw new ConfigurationError(
        `${error.message} (ADR-0021, security architecture §3).`,
      )
    }
    throw error
  }
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  return {
    nodeEnv: parseNodeEnv(env.NODE_ENV),
    host: parseHost(env.HOST),
    port: parsePort(env.PORT, DEFAULT_API_PORT, 'PORT'),
    logLevel: parseLogLevel(env.LOG_LEVEL),
    dataDir: env.FORGE_DATA_DIR ?? '.forge-data',
    webPort: parsePort(env.FORGE_WEB_PORT, DEFAULT_WEB_PORT, 'FORGE_WEB_PORT'),
  }
}
