import type { ModelDefinition, ProviderDefinition, ProviderId } from './types.js'

/**
 * The provider registry: which providers FORGE can be configured to use, and
 * what each one's models can do.
 *
 * **This is configuration, not user data.** It is a typed constant rather than a
 * database table (ai-provider-architecture §6) because it changes with the
 * release and is code-reviewed, it must be readable without a database handle,
 * and adding a row must not be a migration.
 *
 * Three rules shaped what is in here:
 *
 * 1. **No invented metadata.** A context window or a price is a fact about a
 *    model, and a wrong `contextWindow` causes the exact failure the field
 *    exists to prevent: silent truncation. A row is only added once its figures
 *    have been checked against a primary source. The OpenAI catalogue is
 *    therefore **empty** in this change — its rows arrive with the adapter that
 *    can verify them. An empty catalogue is a deliberate, reviewable state.
 * 2. **Absent pricing means unknown; zero pricing means free.** An unpriced
 *    cloud model omits `pricing`. A local model carries an explicit `0`, so
 *    "free" and "we do not know" stay distinguishable by construction
 *    (ADR-0027 §Cost, ADR-0028 §3).
 * 3. **No provider-specific behaviour.** This file is data. Adding a provider is
 *    a row plus an adapter, never an edit to `routing.ts`.
 */

/**
 * Ollama's default base URL.
 *
 * This is the *default*. A developer may override host and port through
 * `provider-config.json`, but only with a loopback address, validated at load
 * (ADR-0026 §2.8). A remote Ollama endpoint is not representable by design:
 * sending work off the machine would break the local-first guarantee the
 * zero-setup path rests on.
 */
const OLLAMA_DEFAULT_BASE_URL = 'http://127.0.0.1:11434'

/**
 * Qwen3 8B, the model named in the architecture document's configuration
 * example.
 *
 * **Figures and their source.** Qwen's model card states a native context of
 * 32,768 tokens. Its `config.json` reports `max_position_embeddings: 40960`,
 * but that figure *reserves* roughly 32k for generation and 8k for prompts; it
 * is not an input window, so using it here would over-state how much context
 * FORGE may pack. `contextWindow` is therefore 32,768.
 *
 * **A trap this entry documents but cannot fix.** Ollama defaults `num_ctx` to
 * 4,096 on machines with under 24 GiB of VRAM, regardless of what the model
 * supports. A request that fits the registry's 32,768 will be silently
 * truncated to the server's window. `contextWindow` records what the *model*
 * can hold; making the server actually honour it is the adapter's job, and the
 * Ollama adapter (P4) must send `options.num_ctx` explicitly. Recorded here
 * because it is the difference between this field being useful and being a
 * number that gives false confidence.
 */
const QWEN3_8B: ModelDefinition = {
  id: 'qwen3:8b',
  label: 'Qwen3 8B',
  contextWindow: 32_768,
  /**
   * A conservative ceiling FORGE requests, not the model's physical maximum
   * (Qwen's card recommends up to 32,768 output tokens). Kept well below the
   * context window so a generation cannot crowd out its own prompt. Raising it
   * is a data change once the adapter's context accounting exists.
   */
  maxOutputTokens: 8_192,
  structuredOutput: true,
  /** Ollama accepts full JSON Schema via `format`, with no strict subset. */
  schemaDialect: 'ollama-format',
  streaming: true,
  /** Free, and stated as such rather than omitted (ADR-0028 §3). */
  pricing: { inputPerMillionUsd: 0, outputPerMillionUsd: 0 },
}

const ollama: ProviderDefinition = {
  id: 'ollama',
  label: 'Ollama',
  wire: 'ollama',
  defaultBaseUrl: OLLAMA_DEFAULT_BASE_URL,
  /**
   * First-class absence, not an error state (ADR-0026 §4). A provider with
   * `credential: 'none'` must have no env vars, which a test enforces so the
   * two facts cannot drift apart.
   */
  credential: 'none',
  envVars: [],
  /** Preselected in settings. Never a routing fallback (ADR-0030). */
  defaultModelId: 'qwen3:8b',
  catalogue: [QWEN3_8B],
}

const openai: ProviderDefinition = {
  id: 'openai',
  label: 'OpenAI',
  wire: 'openai-compatible',
  defaultBaseUrl: 'https://api.openai.com/v1',
  credential: 'required',
  /**
   * The convention named in provider-security-assessment §3. The store that
   * reads these (P8) does not exist yet; this is metadata describing it.
   */
  envVars: ['FORGE_OPENAI_API_KEY'],
  /**
   * Empty on purpose. Verification of OpenAI model identifiers, context windows
   * and prices is deferred to the adapter that can confirm them against the
   * provider. Registering a plausible-looking row now would put an unverified
   * number behind a field whose whole purpose is correctness. The registry is
   * proven to work with an empty catalogue by the tests, so nothing here is
   * blocking.
   */
  catalogue: [],
}

/**
 * Every provider FORGE can be configured to use, in registration order.
 *
 * `anthropic`, `gemini`, `groq` and `openrouter` are members of `ProviderId` but
 * are **not** registered, because no adapter exists for them. Registering a
 * provider without an adapter would let the resolver return a route that cannot
 * be executed, which is a worse failure than reporting it as not configured.
 */
export const PROVIDER_REGISTRY: readonly ProviderDefinition[] = [ollama, openai]

/** O(1) lookup by id, built once. */
const BY_ID: ReadonlyMap<ProviderId, ProviderDefinition> = new Map(
  PROVIDER_REGISTRY.map((provider) => [provider.id, provider]),
)

/**
 * Look up one provider, or `undefined` when it is not registered.
 *
 * Returns `undefined` rather than throwing: an unregistered provider is a
 * configuration state (`PROVIDER_NOT_CONFIGURED`), not a programming error, and
 * the caller decides how to report it.
 */
export function findProvider(id: string): ProviderDefinition | undefined {
  return BY_ID.get(id as ProviderId)
}

/**
 * Look up one model within a provider.
 *
 * An un-catalogued model is not necessarily invalid — a developer may type an
 * identifier the registry does not know — but it carries no capability
 * metadata, so a caller that needs a context window must handle its absence.
 * That distinction is why this returns `undefined` rather than throwing.
 */
export function findModel(
  providerId: string,
  modelId: string,
):
  { readonly provider: ProviderDefinition; readonly model: ModelDefinition } | undefined {
  const provider = findProvider(providerId)
  if (!provider) return undefined
  const model = provider.catalogue.find((entry) => entry.id === modelId)
  if (!model) return undefined
  return { provider, model }
}
