import { describe, expect, it } from 'vitest'
import { ConfigurationError, loadConfig } from '../config.js'

describe('loadConfig', () => {
  it('applies local-first defaults', () => {
    const config = loadConfig({})
    expect(config.host).toBe('127.0.0.1')
    expect(config.port).toBe(3001)
    expect(config.nodeEnv).toBe('development')
    expect(config.dataDir).toBe('.forge-data')
  })

  it('accepts explicit loopback addresses', () => {
    for (const host of ['127.0.0.1', '::1']) {
      expect(loadConfig({ HOST: host }).host).toBe(host)
    }
  })

  it('refuses "localhost", because the resolver decides where it points', () => {
    expect(() => loadConfig({ HOST: 'localhost' })).toThrow(ConfigurationError)
    expect(() => loadConfig({ HOST: 'localhost' })).toThrow(/explicit loopback/)
  })

  it('refuses to bind to a public interface, because there is no auth', () => {
    expect(() => loadConfig({ HOST: '0.0.0.0' })).toThrow(ConfigurationError)
    expect(() => loadConfig({ HOST: '192.168.1.10' })).toThrow(/no authentication/i)
  })

  it('reads the web port used for Origin checks', () => {
    expect(loadConfig({}).webPort).toBe(3000)
    expect(loadConfig({ FORGE_WEB_PORT: '4000' }).webPort).toBe(4000)
    expect(() => loadConfig({ FORGE_WEB_PORT: 'nope' })).toThrow(ConfigurationError)
  })

  it('rejects an invalid port', () => {
    expect(() => loadConfig({ PORT: 'not-a-port' })).toThrow(ConfigurationError)
    expect(() => loadConfig({ PORT: '70000' })).toThrow(ConfigurationError)
  })

  it('rejects an unknown log level', () => {
    expect(() => loadConfig({ LOG_LEVEL: 'verbose' })).toThrow(ConfigurationError)
  })

  it('rejects an unknown environment', () => {
    expect(() => loadConfig({ NODE_ENV: 'staging' })).toThrow(ConfigurationError)
  })
})
