/**
 * Provider-independent primitives shared by the port, the registry and the
 * adapters.
 *
 * Everything here is data with no behaviour, so it can be used by a test, a
 * fake or a future CLI without dragging in the HTTP layer.
 *
 * `CanonicalSchema` and `FinishReason` are **not** redeclared here: they are
 * part of the model-output contract and live in `@forge/types`
 * (`mentor-contract.ts`) so the API, the web app and the evaluation harness all
 * validate against one definition (ADR-0027 §3).
 */

import type { SchemaDialect } from './dialects.js'

export type { CanonicalSchema, FinishReason } from '@forge/types'

/**
 * The providers FORGE can be configured to use.
 *
 * This is the union that a registry entry and an adapter declare. It is *not* a
 * list of supported providers — that is the registry's job — and nothing in the
 * domain may branch on it (ADR-0007 rule 1).
 */
export const PROVIDER_IDS = [
  'openai',
  'anthropic',
  'gemini',
  'groq',
  'openrouter',
  'ollama',
] as const

export type ProviderId = (typeof PROVIDER_IDS)[number]

/**
 * The wire protocol an adapter speaks — not the brand.
 *
 * `openai-compatible` serves OpenAI, Groq and OpenRouter. Choosing this seam
 * rather than one adapter per brand is what makes the second and third cloud
 * providers configuration rather than code (ADR-0025 §Why OpenAI).
 */
export const WIRE_PROTOCOLS = [
  'openai-compatible',
  'anthropic',
  'gemini',
  'ollama',
] as const

export type WireProtocol = (typeof WIRE_PROTOCOLS)[number]

/**
 * How a provider authenticates.
 *
 * `none` is a first-class value, not an error state: Ollama needs no credential,
 * and that absence is what makes the zero-setup path work (ADR-0026 §4).
 */
export type CredentialRequirement = 'required' | 'none'

/** The mentor operations that can be routed to a model (ADR-0027 §6). */
export const MENTOR_TASKS = [
  'discovery.problem-statement',
  'requirements.draft',
  'architecture.decisions',
  'roadmap.tasks',
  'explain.term',
  'review.code',
] as const

export type MentorTask = (typeof MENTOR_TASKS)[number]

/**
 * Where a resolved route came from, so the UI can say why a model was used
 * (FR-081).
 *
 * There are exactly two sources, because there are exactly two ways a model can
 * be selected: the developer asked for it on the request, or the developer
 * configured it for that task. A third tier — "the provider's default model" —
 * was proposed in ADR-0027 §6 and is deliberately **absent**: choosing a
 * provider is not choosing a model, and silently substituting that provider's
 * preferred model would select something the developer never picked. That is
 * the behaviour ADR-0028 §1 forbids, so the tier is removed rather than left as
 * an unreachable value (ADR-0030).
 */
export const ROUTE_SOURCES = ['explicit', 'task-default'] as const

export type RouteSource = (typeof ROUTE_SOURCES)[number]

/** A model's per-million-token prices. Absent means unknown, not free. */
export interface ModelPrice {
  readonly inputPerMillionUsd: number
  readonly outputPerMillionUsd: number
  readonly cachedInputPerMillionUsd?: number
}

/**
 * One model's capabilities (ADR-0027 §7).
 *
 * These are per **model**, not per provider, because the capability matrix
 * proves provider-level flags are wrong: two models behind one OpenAI-compatible
 * endpoint have different windows, and Groq's token ceiling differs from
 * OpenAI's.
 */
export interface ModelDefinition {
  /** The exact identifier sent on the wire. */
  readonly id: string
  readonly label: string
  readonly contextWindow: number
  readonly maxOutputTokens: number
  /** Whether *this model* honours a schema — not whether the protocol can carry one. */
  readonly structuredOutput: boolean
  /** Which schema rules apply. See `dialects.ts`. */
  readonly schemaDialect: SchemaDialect
  readonly streaming: boolean
  /** Absent means unknown. A local model is free and says so elsewhere. */
  readonly pricing?: ModelPrice
}

/** A provider FORGE can be configured to use (ADR-0017, ADR-0025). */
export interface ProviderDefinition {
  readonly id: ProviderId
  readonly label: string
  readonly wire: WireProtocol
  readonly defaultBaseUrl: string
  readonly credential: CredentialRequirement
  /** Environment variable names checked in `environment` mode, in order. */
  readonly envVars: readonly string[]
  /**
   * The model the settings UI preselects for this provider.
   *
   * This is a **presentation default, never a routing fallback.** `resolve()`
   * does not consult it and no request is ever sent to it without the developer
   * having selected it (ADR-0028 §1, ADR-0030). It exists so the settings screen
   * can suggest the cheaper model rather than an empty picker.
   */
  readonly defaultModelId?: string
  readonly catalogue: readonly ModelDefinition[]
}

/** A resolved model route. */
export interface RouteResolution {
  readonly providerId: ProviderId
  readonly modelId: string
  readonly source: RouteSource
}
