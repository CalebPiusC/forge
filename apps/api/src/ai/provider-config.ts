import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod/v4'
import { requireLoopbackAddress, UnsafeBindError } from '@forge/security'
import type { AppConfig } from '../config.js'

/**
 * The provider configuration file: **selection only, and nothing secret.**
 *
 * Provider configuration is three different facts with three different
 * lifetimes (ai-provider-architecture §7.1):
 *
 * | Fact        | Example                      | Here?                            |
 * | ----------- | ---------------------------- | -------------------------------- |
 * | Selection   | "drafts use ollama/qwen3:8b" | **Yes** — this file              |
 * | Credential  | a provider API key           | **Never** (ADR-0026 §1)          |
 * | Runtime     | health, rate-limit window    | No — process memory, rebuilt     |
 *
 * Conflating the first two is how a key ends up in a `.json` file, so the
 * separation is enforced by code rather than by convention — see
 * `assertNoCredentialFields`.
 */

/** The file name inside `FORGE_DATA_DIR`. */
export const PROVIDER_CONFIG_FILENAME = 'provider-config.json'

/** Where an unparseable file is moved so it can be inspected after a refusal. */
export const PROVIDER_CONFIG_INVALID_FILENAME = 'provider-config.invalid.json'

/** The only schema version this build understands. */
export const PROVIDER_CONFIG_VERSION = 1

/**
 * A loopback host.
 *
 * `requireLoopbackAddress` is the rule already used for the API's own bind, and
 * it accepts only `127.0.0.1` and `::1` — explicitly **not** `localhost`, which
 * resolves through the system resolver and cannot be verified (ADR-0026 §2.8).
 * It returns a bare host, never a URL, which is why the config stores host and
 * port separately: a developer cannot smuggle a scheme, path or remote host into
 * a field that only takes an address.
 */
const loopbackHostSchema = z.string().superRefine((value, ctx) => {
  try {
    requireLoopbackAddress(value, 'baseUrls.ollama.host')
  } catch (error) {
    if (error instanceof UnsafeBindError) {
      ctx.addIssue({ code: 'custom', message: error.message })
      return
    }
    throw error
  }
})

/**
 * A TCP port.
 *
 * Bounded rather than merely integral: `0` asks the OS for an ephemeral port,
 * which is meaningless for a client, and anything above 65535 is not a port.
 */
const portSchema = z.number().int().min(1).max(65_535)

/**
 * The Ollama endpoint, as address plus port.
 *
 * `strictObject` so an attempt to add `url` (and with it a scheme or a remote
 * host) is rejected instead of ignored.
 */
const ollamaBaseUrlSchema = z.strictObject({
  host: loopbackHostSchema,
  port: portSchema.default(11_434),
})

/**
 * One provider/model pair, referenced by id.
 *
 * Ids are plain non-empty strings, not `z.enum`, because the registry — not the
 * schema — decides which providers exist. Encoding the registry in the schema
 * would mean a new provider needed a schema edit, and the schema would then be
 * able to disagree with the registry at runtime.
 */
const selectionSchema = z.strictObject({
  providerId: z.string().min(1),
  modelId: z.string().min(1),
})

/**
 * The configuration document.
 *
 * `strictObject` at every level (A3): an unknown field is a startup error, not
 * something silently retained. Forward compatibility is bought with the
 * explicit `version` field instead, so a newer file is rejected with a clear
 * message rather than half-understood.
 */
export const providerConfigSchema = z.strictObject({
  version: z.literal(PROVIDER_CONFIG_VERSION),
  /**
   * The developer's selection for the settings UI and for a future "use my
   * default" action. **Not a routing tier** — see `routing.ts`. Absent is the
   * normal first-run state (ADR-0028 §1).
   */
  defaults: selectionSchema.partial().optional(),
  /**
   * Per-task routes, keyed by `MentorTask`. The key set is deliberately a
   * `record` rather than an object with fixed properties: adding a mentor task
   * must not require a config-schema change. Unknown task keys are rejected in
   * `validateConfig`, where the task list is available.
   */
  tasks: z.record(z.string().min(1), selectionSchema).optional(),
  /** The one place a developer-supplied address may appear, and only Ollama. */
  baseUrls: z
    .strictObject({
      ollama: ollamaBaseUrlSchema.optional(),
    })
    .optional(),
})

export type ProviderConfig = z.infer<typeof providerConfigSchema>

/**
 * Field names that could hold a credential, refused at any depth.
 *
 * This is a **schema-level guard, not a review convention** (ADR-0026 §1). The
 * threat is not a developer deliberately storing a key; it is a future
 * contributor adding `apiKey` to the file because it was convenient, and nobody
 * noticing. A test proves the guard fires.
 *
 * Matched case-insensitively as a substring, so `api_key`, `apiKey`,
 * `openaiSecret` and `accessToken` are all refused. The cost is a false
 * positive on an innocent name (a `maxTokens` field would be refused); that cost
 * is accepted, because a refused save is a one-line error message and a
 * persisted key is a security incident.
 */
const CREDENTIAL_FIELD = /key|secret|token|password/i

/** Depth cap, so a pathological document cannot exhaust the stack. */
const MAX_DEPTH = 32

/**
 * Throw `ConfigurationError` if any field name at any depth looks like a
 * credential, or if the document is nested beyond `MAX_DEPTH`.
 *
 * Runs on **load and save** (A3). On load it catches a file written by an older
 * or hand-edited build; on save it catches a field that bypassed the schema
 * because someone changed a `strictObject` to `passthrough`. Neither check alone
 * is sufficient, which is why both exist.
 */
export function assertNoCredentialFields(value: unknown, path = '$', depth = 0): void {
  if (depth > MAX_DEPTH) {
    throw new ConfigurationError(`${path} is nested too deeply to validate.`)
  }
  if (Array.isArray(value)) {
    for (const [index, entry] of value.entries()) {
      assertNoCredentialFields(entry, `${path}[${index}]`, depth + 1)
    }
    return
  }
  if (value === null || typeof value !== 'object') return

  for (const [field, entry] of Object.entries(value)) {
    if (CREDENTIAL_FIELD.test(field)) {
      // The field *name* is reported, never its value: the value is the thing
      // that must not reach a log.
      throw new ConfigurationError(
        `${path}.${field} looks like a credential. Provider configuration stores ` +
          'selections only; credentials come from the environment or session ' +
          'memory and are never written to disk (ADR-0026 §1).',
      )
    }
    assertNoCredentialFields(entry, `${path}.${field}`, depth + 1)
  }
}

function parseJsonDocument(text: string, source: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    throw new ConfigurationError(`${source} is not valid JSON.`)
  }
}

const defaultOllamaBaseUrl = (): { host: string; port: number } => ({
  host: '127.0.0.1',
  port: 11_434,
})

/**
 * An empty configuration: no provider selected, no task routed.
 *
 * This is the first-run state (ADR-0028 §1), and it is **valid**, not an error.
 * Every task resolves to `not-configured` until the developer chooses a model,
 * which is the honest description of a system nobody has configured yet.
 */
export function emptyProviderConfig(): ProviderConfig {
  return { version: PROVIDER_CONFIG_VERSION }
}

/**
 * Validate a parsed document and normalise it.
 *
 * Validation is two passes on purpose: the credential guard runs **first**, so a
 * document carrying `apiKey` is refused with "that looks like a credential"
 * rather than the less useful "unrecognized key: apiKey" a strict schema would
 * produce. The guard is the more important message.
 */
export function validateConfig(document: unknown): ProviderConfig {
  assertNoCredentialFields(document)

  const parsed = providerConfigSchema.safeParse(document)
  if (!parsed.success) {
    const fields = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('; ')
    throw new ConfigurationError(`Provider configuration is invalid — ${fields}`)
  }

  // Unknown task keys are a typo, and a typo silently ignored is a route that
  // never fires. The task list lives in `types.ts`; importing it here would
  // couple the loader to the domain, so the check is done by the caller that
  // owns both.
  return parsed.data
}

/**
 * Reject task keys that are not mentor tasks.
 *
 * Separated from `validateConfig` so the schema stays domain-free and the check
 * can be called by anything that has the task list to hand.
 *
 * Callers that have no task list pass `undefined` to skip the check; passing an
 * empty array would mean "no task is valid", which is never what is intended.
 */
export function assertKnownTasks(
  config: ProviderConfig,
  knownTasks: readonly string[],
): void {
  for (const task of Object.keys(config.tasks ?? {})) {
    if (!knownTasks.includes(task)) {
      throw new ConfigurationError(
        `Provider configuration names an unknown mentor task "${task}". ` +
          `Known tasks: ${knownTasks.join(', ')}.`,
      )
    }
  }
}

/** Result of loading: the configuration and whether a file was actually there. */
export interface LoadedProviderConfig {
  readonly config: ProviderConfig
  /** `true` when no file existed and defaults were used. */
  readonly isFirstRun: boolean
  /** Where the configuration came from, for a startup log line. */
  readonly source: string
}

/**
 * Load `provider-config.json` from a data directory.
 *
 * Behaviour at the edges, each covered by a test:
 *
 * - **Absent file** → empty configuration, `isFirstRun: true`. Not an error.
 * - **Unparseable file** → moved to `provider-config.invalid.json`, then
 *   `ConfigurationError`. The original is **renamed, never deleted**, so the
 *   developer can see what was rejected.
 * - **Unknown version** → explicit error naming the version, never a silent
 *   upgrade. A newer file may mean fields this build would discard.
 * - **A credential field anywhere** → refused (ADR-0026 §1).
 *
 * `readFile` is injectable so the tests exercise the real code path without
 * touching a filesystem, and so a future caller can load from anywhere.
 */
export function loadProviderConfig(
  dataDir: string,
  knownTasks?: readonly string[],
  dependencies: { readFile?: (path: string) => string } = {},
): LoadedProviderConfig {
  const path = join(dataDir, PROVIDER_CONFIG_FILENAME)
  const readFile = dependencies.readFile ?? ((p: string) => readFileSync(p, 'utf8'))

  let text: string
  try {
    text = readFile(path)
  } catch (error) {
    if (isMissingFile(error)) {
      return { config: emptyProviderConfig(), isFirstRun: true, source: path }
    }
    throw new ConfigurationError(`Could not read ${path}.`)
  }

  try {
    const config = validateConfig(parseJsonDocument(text, path))
    // An omitted list means "do not check". An *empty* list must not be treated
    // the same way: it would reject every task, so the caller passes `undefined`
    // to opt out rather than `[]`.
    if (knownTasks) assertKnownTasks(config, knownTasks)
    return { config, isFirstRun: false, source: path }
  } catch (error) {
    // Preserve the offending file for inspection. Renaming is safe even if it
    // throws: the caller aborts startup either way, and a leftover original is
    // easier to explain than a lost one.
    try {
      renameSync(path, join(dataDir, PROVIDER_CONFIG_INVALID_FILENAME))
    } catch {
      // A read-only directory must not mask the real error below.
    }
    throw error
  }
}

/**
 * Persist a configuration.
 *
 * Validated and guarded on the way **out** as well as in (A3), so this function
 * cannot be the path by which a credential reaches disk even if a caller
 * constructs the object by hand.
 */
export function saveProviderConfig(
  dataDir: string,
  config: ProviderConfig,
  knownTasks?: readonly string[],
): string {
  assertNoCredentialFields(config)
  const validated = validateConfig(config)
  if (knownTasks) assertKnownTasks(validated, knownTasks)

  const path = join(dataDir, PROVIDER_CONFIG_FILENAME)
  writeFileSync(path, `${JSON.stringify(validated, null, 2)}\n`, 'utf8')
  return path
}

/**
 * Compose the Ollama base URL from configured host and port.
 *
 * The configuration stores an address and a port; the URL is built here so a
 * scheme or path never comes from the file. IPv6 literals are bracketed, which
 * is required for `::1` to parse as a URL host rather than a port separator.
 */
export function ollamaBaseUrl(config: ProviderConfig): URL {
  const { host, port } = config.baseUrls?.ollama ?? defaultOllamaBaseUrl()

  const authority = host.includes(':') ? `[${host}]` : host
  // Re-validate: this function must not be the way an unvalidated host reaches
  // a request, whatever the caller passed.
  requireLoopbackAddress(host, 'baseUrls.ollama.host')
  return new URL(`http://${authority}:${port}`)
}

/**
 * Raised for any configuration fault.
 *
 * Carries `CONFIGURATION_INVALID` (NFR-071). Kept local to the AI layer because
 * `config.ts` already owns the process-level equivalent; the startup path maps
 * this into the same refusal.
 */
export class ConfigurationError extends Error {
  readonly code = 'CONFIGURATION_INVALID' as const
  constructor(message: string) {
    super(message)
    this.name = 'ConfigurationError'
  }
}

/** A missing file is signalled inconsistently across Node versions and APIs. */
function isMissingFile(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === 'ENOENT'
  )
}

/** Convenience for the startup path: the directory a config lives in. */
export function providerConfigPath(config: AppConfig): string {
  return join(config.dataDir, PROVIDER_CONFIG_FILENAME)
}
