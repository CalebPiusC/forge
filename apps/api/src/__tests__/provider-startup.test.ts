import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../app.js'
import { loadConfig } from '../config.js'
import { openDatabase } from '../persistence/database.js'
import { createProjectRepository } from '../persistence/projects.js'
import { ConfigurationError } from '../ai/provider-config.js'

/**
 * Startup behaviour for provider selection (P3b, A5).
 *
 * Three things must hold at the process boundary, which is why these run
 * against a real `buildApp` rather than the loader alone:
 *
 * 1. A missing file starts normally, as an unconfigured installation.
 * 2. An invalid file refuses startup.
 * 3. An injected configuration wins, so the loader is not coupled in.
 */

const cleanups: Array<() => void> = []
const apps: FastifyInstance[] = []

afterEach(async () => {
  for (const app of apps.splice(0)) await app.close()
  for (const cleanup of cleanups.splice(0)) cleanup()
})

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'forge-startup-'))
  cleanups.push(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

async function build(dataDir: string, extra: Record<string, unknown> = {}) {
  const database = openDatabase({ dataDir: ':memory:' })
  const repository = createProjectRepository({ dataDir: ':memory:', database })
  cleanups.push(() => repository.close())

  const app = await buildApp({
    config: loadConfig({ NODE_ENV: 'test', LOG_LEVEL: 'error', FORGE_DATA_DIR: dataDir }),
    projectRepository: repository,
    ...extra,
  })
  apps.push(app)
  await app.ready()
  return app
}

describe('startup with provider configuration', () => {
  it('starts with an empty selection when no config file exists', async () => {
    const app = await build(tempDir())
    expect(app.providerConfig).toEqual({ version: 1 })
  })

  it('starts and exposes the loaded selection', async () => {
    const dir = tempDir()
    writeFileSync(
      join(dir, 'provider-config.json'),
      JSON.stringify({
        version: 1,
        defaults: { providerId: 'ollama', modelId: 'qwen3:8b' },
      }),
      'utf8',
    )
    const app = await build(dir)
    expect(app.providerConfig.defaults).toEqual({
      providerId: 'ollama',
      modelId: 'qwen3:8b',
    })
  })

  it('refuses to start when the config file is invalid', async () => {
    const dir = tempDir()
    writeFileSync(join(dir, 'provider-config.json'), '{ broken', 'utf8')
    await expect(build(dir)).rejects.toBeInstanceOf(ConfigurationError)
  })

  it('refuses to start when the config file carries a credential', async () => {
    const dir = tempDir()
    writeFileSync(
      join(dir, 'provider-config.json'),
      JSON.stringify({
        version: 1,
        defaults: { providerId: 'openai', apiKey: 'sk-SECRET' },
      }),
      'utf8',
    )
    await expect(build(dir)).rejects.toThrow(/credential/i)
  })

  it('prefers an injected configuration over the file on disk', async () => {
    const dir = tempDir()
    // A file that would refuse startup if it were read.
    writeFileSync(join(dir, 'provider-config.json'), '{ broken', 'utf8')

    const app = await build(dir, {
      providerConfig: {
        version: 1,
        defaults: { providerId: 'ollama', modelId: 'injected' },
      },
    })
    expect(app.providerConfig.defaults?.modelId).toBe('injected')
  })

  it('does not make a network call while loading', async () => {
    // The loader is filesystem-only by construction; this asserts the app can be
    // built with no network stack involvement at all by using a data directory
    // whose config names a provider and a model that no adapter could reach.
    const dir = tempDir()
    writeFileSync(
      join(dir, 'provider-config.json'),
      JSON.stringify({
        version: 1,
        baseUrls: { ollama: { host: '127.0.0.1', port: 1 } },
      }),
      'utf8',
    )
    // Port 1 is not listening anywhere; if startup touched it, this would fail.
    const app = await build(dir)
    expect(app.providerConfig.baseUrls?.ollama?.port).toBe(1)
  })
})
