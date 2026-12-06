import { buildApp } from './app.js'
import { loadConfig, ConfigurationError } from './config.js'

async function main(): Promise<void> {
  let config
  try {
    config = loadConfig()
  } catch (error) {
    if (error instanceof ConfigurationError) {
      // Refuse to start rather than fail mid-operation (NFR-071).
      console.error(`FORGE could not start: ${error.message}`)
      process.exit(1)
    }
    throw error
  }

  const app = await buildApp({ config })

  const shutdown = async (signal: string): Promise<void> => {
    app.log.info({ signal }, 'shutting down')
    await app.close()
    process.exit(0)
  }

  process.on('SIGINT', () => void shutdown('SIGINT'))
  process.on('SIGTERM', () => void shutdown('SIGTERM'))

  try {
    await app.listen({ host: config.host, port: config.port })
  } catch (error) {
    app.log.error({ err: error }, 'failed to start')
    process.exit(1)
  }
}

void main()
