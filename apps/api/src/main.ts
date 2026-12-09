import { assertBoundToLoopback, UnsafeBindError } from '@forge/security'
import type { AddressInfo } from 'node:net'
import { buildApp } from './app.js'
import { loadConfig, ConfigurationError } from './config.js'
import { ConfigurationError as ProviderConfigurationError } from './ai/provider-config.js'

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

  let app
  try {
    app = await buildApp({ config })
  } catch (error) {
    // A provider configuration file that cannot be trusted stops the process
    // before it serves a request (NFR-071), rather than failing a mentor
    // operation later. The offending file has already been preserved.
    if (error instanceof ProviderConfigurationError) {
      console.error(`FORGE could not start: ${error.message}`)
      process.exit(1)
    }
    throw error
  }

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

  // Second line of defence: check the address the OS actually gave us. If a
  // runtime ignored the requested host, this stops the process before it can
  // serve a single request.
  try {
    const address = app.server.address() as AddressInfo | string | null
    if (address === null || typeof address === 'string') {
      throw new UnsafeBindError('The API did not report a TCP address after listening.')
    }
    assertBoundToLoopback(address.address, address.port, 'The API')
  } catch (error) {
    app.log.error({ err: error }, 'refusing to serve: bound to a non-loopback address')
    await app.close()
    process.exit(1)
  }
}

void main()
