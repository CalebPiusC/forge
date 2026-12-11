import {
  getMentorResponseCanonicalSchema,
  mentorResponseSchema,
  traceabilityViolations,
  type CanonicalSchema,
  type MentorResponse,
} from '@forge/types'
import { assertDialectCompatible } from './dialects.js'
import {
  CapabilityError,
  ProviderError,
  toProviderError,
  type ProviderErrorKind,
} from './errors.js'
import { findModel } from './registry.js'
import type {
  AdapterContext,
  Completion,
  ProviderAdapter,
  ProviderEvent,
  ProviderRequest,
} from './ports.js'
import type { ModelDefinition, ProviderDefinition, RouteResolution } from './types.js'

/**
 * The AI orchestrator (ADR-0006).
 *
 * ## What it owns
 *
 * ADR-0006 fixes a seven-step pipeline. This module implements **steps 3–5**
 * and nothing else:
 *
 * ```
 * 1. assemble context     — not here (needs approved artefacts from the database)
 * 2. build request        — not here (prompt templates are versioned files)
 * 3. call provider        — here
 * 4. validate output      — here (schema + structural traceability)
 * 5. reject if invalid    — here (nothing is written)
 * 6. stage as a draft     — not here (no persistence in this increment)
 * 7. await developer      — not here (approval is a separate endpoint)
 * ```
 *
 * The boundary is deliberate. Steps 1 and 2 need project data, and step 6 needs
 * the artefact tables; implementing them here would mean inventing a storage
 * decision (architecture §13 Q2 is still open) inside a module whose job is to
 * call a provider and check what came back.
 *
 * ## What it refuses to do
 *
 * - **No routing.** It receives an already-resolved `RouteResolution` (A4). A
 *   resolver bug must not be able to hide behind a provider test.
 * - **No retry.** The adapter it is given may be decorated; retry is a
 *   decorator's job (ADR-0027 §5), so the orchestrator never loops.
 * - **No re-prompt on validation failure.** `ai-architecture` §6.3 specifies one
 *   bounded retry on validation failure; that is a semantic re-prompt with no
 *   decided contract, and it is explicitly out of scope (A2). The gap is real
 *   and recorded rather than half-implemented.
 * - **No provenance.** `modelMeta` is unresolved (G12 / architecture §13 Q2), so
 *   this returns the `Completion` alongside the response and lets the caller
 *   decide what to record. Nothing here depends on the answer.
 */

/** Everything the orchestrator needs for one call, already resolved. */
export interface MentorCall {
  /** Resolved provider and model. Routing happened before this point. */
  readonly route: RouteResolution
  /** Rendered from a versioned template. */
  readonly systemPrompt: string
  readonly messages: ProviderRequest['messages']
  /** Hard output ceiling. Omitted means "use the model's registry ceiling". */
  readonly maxOutputTokens?: number
  readonly temperature?: number
}

/** A validated mentor response plus what the provider reported about it. */
export interface MentorResult {
  readonly response: MentorResponse
  readonly completion: Completion
  /** Present so a caller can log provenance without the orchestrator owning it. */
  readonly route: RouteResolution
}

/** Raised when the provider answered and the answer failed validation. */
export class MentorOutputInvalidError extends Error {
  readonly code = 'MENTOR_OUTPUT_INVALID' as const
  readonly status = 422
  /** Which stage rejected it, per ADR-0008. */
  readonly stage: 'parse' | 'schema' | 'traceability' | 'truncated'
  /** Field-level reasons. Never contains the model's output verbatim. */
  readonly violations: readonly string[]

  constructor(stage: MentorOutputInvalidError['stage'], violations: readonly string[]) {
    super(MENTOR_OUTPUT_MESSAGES[stage])
    this.name = 'MentorOutputInvalidError'
    this.stage = stage
    this.violations = violations
  }
}

/**
 * Messages safe to show a developer (ADR-0028 §4).
 *
 * Each says that nothing was saved, because that is the fact a developer most
 * needs after a failed generation. None quotes the model's output: a rejected
 * response can contain project content.
 */
const MENTOR_OUTPUT_MESSAGES = {
  parse: "The model's response was not valid JSON. Nothing was saved.",
  schema: "The model's response did not pass FORGE's checks. Nothing was saved.",
  traceability: "The model's response did not pass FORGE's checks. Nothing was saved.",
  truncated: 'The response was cut off before it was complete. Nothing was saved.',
} as const

export interface OrchestratorDependencies {
  /** The adapter to call. May be decorated with retry; this never retries. */
  readonly adapter: ProviderAdapter
  /** Supplied by the caller; injected here so tests need no real context. */
  readonly context: Omit<AdapterContext, 'timeoutMs'> & { readonly timeoutMs: number }
  /** Overridable for tests; defaults to the canonical mentor envelope. */
  readonly schema?: CanonicalSchema
  /** Structural check, overridable so a test can force a violation. */
  readonly checkTraceability?: (response: MentorResponse) => readonly string[]
  /**
   * Catalogue lookup, overridable for the same reason as the two above.
   *
   * The capability gate can only be exercised with a model the registry
   * describes as incapable, and every registered model is capable — the
   * registry refuses to carry unverified metadata. Injecting the lookup lets a
   * test drive the refusal without adding a fictional model to production data,
   * which would otherwise be the only way to reach the branch.
   */
  readonly findModel?: (
    providerId: string,
    modelId: string,
  ) =>
    { readonly provider: ProviderDefinition; readonly model: ModelDefinition } | undefined
}

export interface MentorOrchestrator {
  mentor(call: MentorCall): Promise<MentorResult>
}

/**
 * Build an orchestrator over one adapter.
 *
 * Kept as a factory rather than a class so the dependency surface is a plain
 * object, matching the rest of the AI layer, and so a test can construct one
 * with a fake in three lines.
 */
export function createOrchestrator(
  dependencies: OrchestratorDependencies,
): MentorOrchestrator {
  const { adapter, context } = dependencies
  const schema = dependencies.schema ?? getMentorResponseCanonicalSchema()
  const checkTraceability = dependencies.checkTraceability ?? traceabilityViolations
  const lookupModel = dependencies.findModel ?? findModel

  return {
    async mentor(call: MentorCall): Promise<MentorResult> {
      const { route } = call

      // ---- refuse before sending, not after (finding F7) ----------------
      const model = requireModel(route, lookupModel)
      assertCapable(model, route)

      /**
       * The dialect gate runs before the request exists.
       *
       * A schema a provider cannot express would be rejected by the provider
       * with a less useful error, after spending a call. Checking here means
       * the failure names the offending schema keyword (ADR-0027 §3).
       */
      assertDialectCompatible(schema.jsonSchema, model.schemaDialect)

      const request: ProviderRequest = {
        model: route.modelId,
        systemPrompt: call.systemPrompt,
        messages: call.messages,
        responseSchema: schema,
        maxOutputTokens: call.maxOutputTokens ?? model.maxOutputTokens,
        ...(call.temperature !== undefined ? { temperature: call.temperature } : {}),
      }

      // ---- one call, no loop --------------------------------------------
      let completion: Completion | undefined
      let text = ''
      try {
        for await (const event of adapter.stream(request, context)) {
          if (event.type === 'text-delta') {
            text += event.text
            continue
          }
          completion = event.completion
        }
      } catch (error) {
        // Already classified by the adapter; rethrow unchanged so the caller
        // sees the kind the mapping chose. A bare error is classified here.
        throw error instanceof ProviderError ? error : toProviderError(error)
      }

      if (!completion) {
        // A stream that ended without `done` violates the port contract. Treat
        // it as a provider fault rather than as empty output, because the two
        // would otherwise be indistinguishable to the caller.
        throw new ProviderError('unknown', {
          providerId: route.providerId,
          modelId: route.modelId,
        })
      }

      /**
       * Truncation is checked before parsing.
       *
       * A response cut off at the token ceiling is usually invalid JSON, and a
       * JSON error would tell the developer their model is broken when in fact
       * it ran out of room. The finish reason is the honest explanation, so it
       * wins (ADR-0028 §4).
       */
      if (completion.finishReason === 'length') {
        throw new MentorOutputInvalidError('truncated', [
          `The model stopped at its ${request.maxOutputTokens}-token ceiling.`,
        ])
      }

      // ---- validate: parse → schema → traceability ----------------------
      const parsed = parseJson(text)
      if (parsed === undefined) {
        throw new MentorOutputInvalidError('parse', [
          'The response body was not valid JSON.',
        ])
      }

      const validated = mentorResponseSchema.safeParse(parsed)
      if (!validated.success) {
        throw new MentorOutputInvalidError(
          'schema',
          validated.error.issues.map(
            (issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`,
          ),
        )
      }

      const violations = checkTraceability(validated.data)
      if (violations.length > 0) {
        throw new MentorOutputInvalidError('traceability', violations)
      }

      return { response: validated.data, completion, route }
    },
  }
}

/**
 * Find the model entry, or explain that the registry does not know it.
 *
 * The route came from `resolveRoute`, which only returns registered providers,
 * but it does not require the model to be catalogued — a developer may type an
 * identifier the registry has no metadata for. Capability checks need that
 * metadata, so its absence is a configuration problem, not a crash.
 */
function requireModel(
  route: RouteResolution,
  lookupModel: NonNullable<OrchestratorDependencies['findModel']>,
) {
  const found = lookupModel(route.providerId, route.modelId)
  if (!found) {
    // `not-configured` is the honest kind: the selected route is unusable as
    // configured, and the developer can fix it in settings.
    throw new ProviderError('not-configured', {
      providerId: route.providerId,
      modelId: route.modelId,
    })
  }
  return found.model
}

/**
 * Refuse a model that cannot do what this pipeline needs.
 *
 * Raised **before** any request (finding F7), and as a distinct `CapabilityError`
 * so it is neither retried nor mistaken for a provider rejection.
 */
function assertCapable(
  model: ReturnType<typeof requireModel>,
  route: RouteResolution,
): void {
  if (!model.structuredOutput) {
    throw new CapabilityError('structuredOutput', route.providerId, route.modelId)
  }
  if (!model.streaming) {
    throw new CapabilityError('streaming', route.providerId, route.modelId)
  }
}

/**
 * Parse the model's text as JSON, or `undefined`.
 *
 * A code fence is stripped first. Models frequently wrap JSON in ```json even
 * when told not to, and treating that as a parse failure would reject otherwise
 * valid output for a formatting habit. This is the only repair performed; a
 * response that needs content changes is rejected, not rewritten (ADR-0008:
 * "never a silent repair").
 */
function parseJson(text: string): unknown {
  const trimmed = text.trim()
  const unfenced = strippedFence(trimmed)
  try {
    return JSON.parse(unfenced)
  } catch {
    return undefined
  }
}

/** Return the body of a fenced block, or the input unchanged. */
function strippedFence(text: string): string {
  const match = /^```(?:json)?\s*\n?([\s\S]*?)\n?```$/i.exec(text)
  return match?.[1]?.trim() ?? text
}

/** Re-exported so a caller can match on kinds without importing errors.ts. */
export type { ProviderErrorKind }
