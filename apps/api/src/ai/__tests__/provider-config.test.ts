import {
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
  existsSync,
  mkdirSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  assertKnownTasks,
  assertNoCredentialFields,
  ConfigurationError,
  emptyProviderConfig,
  loadProviderConfig,
  ollamaBaseUrl,
  PROVIDER_CONFIG_FILENAME,
  PROVIDER_CONFIG_INVALID_FILENAME,
  providerConfigPath,
  saveProviderConfig,
  validateConfig,
} from '../provider-config.js'
import { MENTOR_TASKS } from '../types.js'

/**
 * The configuration file is the one place where a credential could accidentally
 * be persisted, so most of these tests are about what is *refused*.
 */

let dir: string

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'forge-provider-config-'))
})

afterEach(() => {
  rmSync(dir, { recursive: true, force: true })
})

function writeConfig(content: unknown): string {
  const path = join(dir, PROVIDER_CONFIG_FILENAME)
  writeFileSync(
    path,
    typeof content === 'string' ? content : JSON.stringify(content),
    'utf8',
  )
  return path
}

// ---------------------------------------------------------------------------
// The credential guard — the test that makes "no keys on disk" true
// ---------------------------------------------------------------------------

describe('assertNoCredentialFields', () => {
  const forbidden = [
    'apiKey',
    'api_key',
    'API_KEY',
    'secret',
    'clientSecret',
    'token',
    'accessToken',
    'password',
    'PASSWORD',
    'openaiApiKey',
  ]

  it.each(forbidden)('refuses a top-level field named %s', (field) => {
    expect(() => assertNoCredentialFields({ [field]: 'x' })).toThrow(ConfigurationError)
  })

  it('refuses a credential field nested inside an object', () => {
    expect(() =>
      assertNoCredentialFields({ version: 1, defaults: { apiKey: 'sk-...' } }),
    ).toThrow(ConfigurationError)
  })

  it('refuses a credential field at the deepest supported nesting', () => {
    let node: Record<string, unknown> = { apiKey: 'sk-...' }
    for (let i = 0; i < 8; i += 1) node = { nested: node }
    expect(() => assertNoCredentialFields(node)).toThrow(ConfigurationError)
  })

  it('refuses a credential field inside an array', () => {
    expect(() => assertNoCredentialFields({ tasks: [{ token: 'abc' }] })).toThrow(
      ConfigurationError,
    )
  })

  it('names the offending field path in the error', () => {
    const error = catchError(() =>
      assertNoCredentialFields({ version: 1, defaults: { apiKey: 'x' } }),
    )
    expect(error.message).toContain('apiKey')
  })

  it('never echoes the credential value into the error', () => {
    const error = catchError(() =>
      assertNoCredentialFields({ token: 'sk-live-DO-NOT-LOG-THIS' }),
    )
    expect(error.message).not.toContain('sk-live-DO-NOT-LOG-THIS')
    expect(error.message).toContain('token')
  })

  it('accepts a document with no credential-shaped field', () => {
    expect(() =>
      assertNoCredentialFields({
        version: 1,
        defaults: { providerId: 'ollama', modelId: 'qwen3:8b' },
        baseUrls: { ollama: { host: '127.0.0.1', port: 11434 } },
      }),
    ).not.toThrow()
  })

  it('refuses a document nested beyond the depth cap', () => {
    let node: Record<string, unknown> = { leaf: true }
    for (let i = 0; i < 40; i += 1) node = { nested: node }
    expect(() => assertNoCredentialFields(node)).toThrow(/nested too deeply/)
  })

  it('ignores primitives, null and undefined at the top level', () => {
    expect(() => assertNoCredentialFields(null)).not.toThrow()
    expect(() => assertNoCredentialFields('text')).not.toThrow()
    expect(() => assertNoCredentialFields(42)).not.toThrow()
  })
})

// ---------------------------------------------------------------------------
// Schema validation
// ---------------------------------------------------------------------------

describe('validateConfig', () => {
  it('accepts a minimal valid document', () => {
    const config = validateConfig({ version: 1 })
    expect(config.version).toBe(1)
  })

  it('accepts a fully populated document', () => {
    const config = validateConfig({
      version: 1,
      defaults: { providerId: 'ollama', modelId: 'qwen3:8b' },
      tasks: { 'requirements.draft': { providerId: 'ollama', modelId: 'qwen3:8b' } },
      baseUrls: { ollama: { host: '127.0.0.1', port: 11434 } },
    })
    expect(config.tasks?.['requirements.draft']?.modelId).toBe('qwen3:8b')
  })

  it('rejects an unknown version rather than silently upgrading', () => {
    expect(() => validateConfig({ version: 2 })).toThrow(ConfigurationError)
  })

  it('rejects a missing version', () => {
    expect(() => validateConfig({})).toThrow(ConfigurationError)
  })

  it('rejects an unknown top-level field (strict, A3)', () => {
    expect(() => validateConfig({ version: 1, extra: true })).toThrow(ConfigurationError)
  })

  it('rejects an unknown field inside defaults', () => {
    expect(() =>
      validateConfig({ version: 1, defaults: { providerId: 'ollama', temperature: 1 } }),
    ).toThrow(ConfigurationError)
  })

  it('rejects an empty provider or model id', () => {
    expect(() =>
      validateConfig({ version: 1, defaults: { providerId: '', modelId: 'x' } }),
    ).toThrow(ConfigurationError)
  })

  it('reports the offending field path', () => {
    const error = catchError(() =>
      validateConfig({ version: 1, baseUrls: { ollama: { host: 5 } } }),
    )
    expect(error.message).toMatch(/baseUrls|ollama/)
  })
})

// ---------------------------------------------------------------------------
// Loopback validation of the Ollama endpoint
// ---------------------------------------------------------------------------

describe('the Ollama base URL', () => {
  const urls = (host: string, port = 11434) => ({
    version: 1,
    baseUrls: { ollama: { host, port } },
  })

  it('accepts 127.0.0.1', () => {
    expect(() => validateConfig(urls('127.0.0.1'))).not.toThrow()
  })

  it('accepts the IPv6 loopback ::1', () => {
    expect(() => validateConfig(urls('::1'))).not.toThrow()
  })

  it('rejects localhost, which resolves through the system resolver', () => {
    expect(() => validateConfig(urls('localhost'))).toThrow(ConfigurationError)
  })

  it.each(['192.168.1.10', '0.0.0.0', '10.0.0.1', 'api.example.com', 'example.com'])(
    'rejects the non-loopback host %s',
    (host) => {
      expect(() => validateConfig(urls(host))).toThrow(ConfigurationError)
    },
  )

  it('rejects a full URL in the host field, so no scheme or path can be smuggled in', () => {
    expect(() => validateConfig(urls('http://127.0.0.1'))).toThrow(ConfigurationError)
    expect(() => validateConfig(urls('127.0.0.1/path'))).toThrow(ConfigurationError)
  })

  it('rejects an unknown field in the Ollama object', () => {
    expect(() =>
      validateConfig({
        version: 1,
        baseUrls: { ollama: { host: '127.0.0.1', url: 'http://x' } },
      }),
    ).toThrow(ConfigurationError)
  })

  it('rejects a non-integer or out-of-range port', () => {
    expect(() => validateConfig(urls('127.0.0.1', 1.5))).toThrow(ConfigurationError)
    expect(() => validateConfig(urls('127.0.0.1', 0))).toThrow(ConfigurationError)
    expect(() => validateConfig(urls('127.0.0.1', 70000))).toThrow(ConfigurationError)
  })

  it('defaults the port when only a host is given', () => {
    const config = validateConfig({
      version: 1,
      baseUrls: { ollama: { host: '127.0.0.1' } },
    })
    expect(config.baseUrls?.ollama?.port).toBe(11434)
  })
})

describe('ollamaBaseUrl', () => {
  it('builds a URL from host and port', () => {
    const url = ollamaBaseUrl(
      validateConfig({
        version: 1,
        baseUrls: { ollama: { host: '127.0.0.1', port: 12345 } },
      }),
    )
    expect(url.href).toBe('http://127.0.0.1:12345/')
  })

  it('brackets an IPv6 literal so it parses as a host, not a port', () => {
    const url = ollamaBaseUrl(
      validateConfig({ version: 1, baseUrls: { ollama: { host: '::1', port: 11434 } } }),
    )
    expect(url.hostname).toBe('[::1]')
    expect(url.port).toBe('11434')
  })

  it('falls back to the documented default when nothing is configured', () => {
    expect(ollamaBaseUrl(emptyProviderConfig()).href).toBe('http://127.0.0.1:11434/')
  })

  it('re-validates the host even when handed a hand-built object', () => {
    // A caller can construct a `ProviderConfig` by hand and skip the schema.
    // This function must not be a way to reach a remote endpoint.
    const forged = {
      version: 1,
      baseUrls: { ollama: { host: 'evil.example.com', port: 11434 } },
    } as unknown as Parameters<typeof ollamaBaseUrl>[0]
    expect(() => ollamaBaseUrl(forged)).toThrow()
  })
})

// ---------------------------------------------------------------------------
// Loading: first run, invalid file, version skew
// ---------------------------------------------------------------------------

describe('loadProviderConfig', () => {
  it('reports first run when no file exists', () => {
    const loaded = loadProviderConfig(dir)
    expect(loaded.isFirstRun).toBe(true)
    expect(loaded.config).toEqual({ version: 1 })
  })

  it('treats a missing file as a valid unconfigured state, not an error', () => {
    expect(() => loadProviderConfig(dir)).not.toThrow()
  })

  it('loads a valid file and preserves task routes', () => {
    writeConfig({
      version: 1,
      tasks: {
        'requirements.draft': { providerId: 'ollama', modelId: 'qwen3:8b' },
        'review.code': { providerId: 'ollama', modelId: 'other' },
      },
    })
    const loaded = loadProviderConfig(dir)
    expect(loaded.isFirstRun).toBe(false)
    expect(loaded.config.tasks).toEqual({
      'requirements.draft': { providerId: 'ollama', modelId: 'qwen3:8b' },
      'review.code': { providerId: 'ollama', modelId: 'other' },
    })
  })

  it('refuses invalid JSON and preserves the original as .invalid.json', () => {
    writeConfig('{ not json')
    expect(() => loadProviderConfig(dir)).toThrow(ConfigurationError)

    expect(existsSync(join(dir, PROVIDER_CONFIG_FILENAME))).toBe(false)
    const preserved = join(dir, PROVIDER_CONFIG_INVALID_FILENAME)
    expect(existsSync(preserved)).toBe(true)
    expect(readFileSync(preserved, 'utf8')).toBe('{ not json')
  })

  it('refuses an invalid document and preserves it for inspection', () => {
    writeConfig({ version: 999 })
    expect(() => loadProviderConfig(dir)).toThrow(ConfigurationError)
    expect(existsSync(join(dir, PROVIDER_CONFIG_INVALID_FILENAME))).toBe(true)
  })

  it('refuses a file containing a credential field and preserves it', () => {
    writeConfig({
      version: 1,
      defaults: { providerId: 'openai', apiKey: 'sk-live-SECRET' },
    })
    const error = catchError(() => loadProviderConfig(dir))
    expect(error).toBeInstanceOf(ConfigurationError)
    // The error must not carry the secret it refused.
    expect(error.message).not.toContain('sk-live-SECRET')
    expect(error.message).toContain('apiKey')
    expect(existsSync(join(dir, PROVIDER_CONFIG_INVALID_FILENAME))).toBe(true)
  })

  it('rejects an unknown mentor task when the task list is supplied', () => {
    writeConfig({
      version: 1,
      tasks: { 'not.a.real.task': { providerId: 'ollama', modelId: 'qwen3:8b' } },
    })
    expect(() => loadProviderConfig(dir, MENTOR_TASKS)).toThrow(/unknown mentor task/)
  })

  it('accepts every real mentor task', () => {
    writeConfig({
      version: 1,
      tasks: Object.fromEntries(
        MENTOR_TASKS.map((task) => [task, { providerId: 'ollama', modelId: 'qwen3:8b' }]),
      ),
    })
    expect(() => loadProviderConfig(dir, MENTOR_TASKS)).not.toThrow()
  })

  it('surfaces a read failure that is not simply a missing file', () => {
    const error = catchError(() =>
      loadProviderConfig(dir, [], {
        readFile: () => {
          throw Object.assign(new Error('denied'), { code: 'EACCES' })
        },
      }),
    )
    expect(error).toBeInstanceOf(ConfigurationError)
    expect(error.message).toMatch(/could not read/i)
  })

  it('accepts an injected reader with no filesystem at all', () => {
    const loaded = loadProviderConfig('/nowhere', [], {
      readFile: () => JSON.stringify({ version: 1 }),
    })
    expect(loaded.isFirstRun).toBe(false)
    expect(loaded.config.version).toBe(1)
  })
})

// ---------------------------------------------------------------------------
// Saving: guarded on the way out as well as in
// ---------------------------------------------------------------------------

describe('saveProviderConfig', () => {
  it('writes a file that loads back identically', () => {
    const config = validateConfig({
      version: 1,
      defaults: { providerId: 'ollama', modelId: 'qwen3:8b' },
      tasks: { 'requirements.draft': { providerId: 'ollama', modelId: 'qwen3:8b' } },
    })
    saveProviderConfig(dir, config)
    expect(loadProviderConfig(dir).config).toEqual(config)
  })

  it('writes valid JSON with a trailing newline', () => {
    saveProviderConfig(dir, emptyProviderConfig())
    const text = readFileSync(join(dir, PROVIDER_CONFIG_FILENAME), 'utf8')
    expect(text.endsWith('\n')).toBe(true)
    expect(() => JSON.parse(text)).not.toThrow()
  })

  it('refuses to write a document carrying a credential field', () => {
    const forged = {
      version: 1,
      defaults: { providerId: 'openai', apiKey: 'sk-live-SECRET' },
    } as unknown as Parameters<typeof saveProviderConfig>[1]
    expect(() => saveProviderConfig(dir, forged)).toThrow(ConfigurationError)
    expect(existsSync(join(dir, PROVIDER_CONFIG_FILENAME))).toBe(false)
  })

  it('refuses to write an invalid document', () => {
    const forged = { version: 7 } as unknown as Parameters<typeof saveProviderConfig>[1]
    expect(() => saveProviderConfig(dir, forged)).toThrow(ConfigurationError)
  })
})

describe('assertKnownTasks', () => {
  it('accepts an empty task map', () => {
    expect(() => assertKnownTasks({ version: 1 }, MENTOR_TASKS)).not.toThrow()
  })

  it('names the unknown task in the error', () => {
    const error = catchError(() =>
      assertKnownTasks(
        { version: 1, tasks: { bogus: { providerId: 'ollama', modelId: 'm' } } },
        MENTOR_TASKS,
      ),
    )
    expect(error.message).toContain('bogus')
  })
})

describe('paths', () => {
  it('puts the config inside the data directory', () => {
    expect(providerConfigPath({ dataDir: '/tmp/x' } as never)).toBe(
      join('/tmp/x', PROVIDER_CONFIG_FILENAME),
    )
  })

  it('does not require the data directory to exist to compute the path', () => {
    expect(() => providerConfigPath({ dataDir: '/nope/nope' } as never)).not.toThrow()
  })
})

/** Read a thrown error's message/message properties without a try/catch ladder. */
function catchError(fn: () => unknown): Error {
  try {
    fn()
  } catch (error) {
    return error as Error
  }
  throw new Error('expected the call to throw')
}
