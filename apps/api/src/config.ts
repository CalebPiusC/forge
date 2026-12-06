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
}

export class ConfigurationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ConfigurationError'
  }
}

const LOG_LEVELS = ['debug', 'info', 'warn', 'error'] as const

function parsePort(raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw === '') return fallback
  const port = Number(raw)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new ConfigurationError(
      `PORT must be an integer between 1 and 65535, got "${raw}".`,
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
 */
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1'])

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const host = env.HOST ?? '127.0.0.1'

  if (!LOOPBACK_HOSTS.has(host)) {
    throw new ConfigurationError(
      `HOST must be a loopback address (${[...LOOPBACK_HOSTS].join(', ')}), got "${host}". ` +
        'FORGE is local-first and has no authentication; exposing the API on a ' +
        'network interface is not supported (ADR-0021, security architecture §3).',
    )
  }

  return {
    nodeEnv: parseNodeEnv(env.NODE_ENV),
    host,
    port: parsePort(env.PORT, 3001),
    logLevel: parseLogLevel(env.LOG_LEVEL),
    dataDir: env.FORGE_DATA_DIR ?? '.forge-data',
  }
}
