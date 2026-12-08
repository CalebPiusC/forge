import { z } from 'zod/v4'

/**
 * The canonical structured-output contract (ADR-0008, ADR-0027 §3).
 *
 * ## Why Zod 4, and why this file
 *
 * The envelope has to be three things at once: a TypeScript type, a runtime
 * validator, and a JSON Schema to send to a provider. Only one source of truth
 * can support all three without drift.
 *
 * Zod 3.25 ships a `zod/v4` subpath that provides `z.toJSONSchema()` **and** a
 * v4 schema API. A v3-authored schema cannot be converted (it throws
 * `Cannot read properties of undefined (reading 'def')`), so the envelope is
 * authored against `zod/v4` deliberately. This is **not** a dependency upgrade:
 * `apps/api` and `packages/types` already depend on `zod ^3.24.1`, and the v4
 * subpath is part of that same installed package.
 *
 * The existing domain schemas in `project.ts`, `artefact.ts` and `domain.ts`
 * stay on the v3 API and are untouched. They validate stored records; this file
 * validates model output. Two APIs in one package is the accepted cost of not
 * hand-maintaining a parallel JSON Schema (provider-interface-spec §5).
 *
 * ## Why the shape looks constrained
 *
 * Every field is required and non-optional, and optionality is expressed as
 * `.nullable()`. That is not stylistic. OpenAI's `strict` structured-output mode
 * requires that every property be listed in `required` and rejects a property
 * that is merely optional. Authoring the canonical schema to the strictest rules
 * means one schema is accepted by strict providers *and* by permissive ones
 * (Ollama accepts a superset), which is what makes the deferred projection in
 * ADR-0027 §3 safe: for every provider in the MVP scope, the projection is the
 * identity function.
 *
 * Composition keywords that strict mode rejects (`allOf`, `not`, `if`) are
 * avoided for the same reason.
 */

/**
 * Whether the mentor stated a fact from the project record or inferred it
 * (FR-071). An inference that is not marked is a requirement violation, not a
 * style problem, which is why this is in the envelope rather than in prose.
 */
export const CONFIDENCE_LEVELS = ['stated', 'inferred'] as const

export type ConfidenceLevel = (typeof CONFIDENCE_LEVELS)[number]

/** Why generation stopped. `length` means truncation and must surface as such. */
export const FINISH_REASONS = ['stop', 'length', 'content-filter', 'unknown'] as const

export type FinishReason = (typeof FINISH_REASONS)[number]

/**
 * A citation to an artefact version the model was given in the context pack.
 *
 * `versionId` is a UUID because citations resolve against real rows
 * (ai-architecture §6). A citation that does not resolve is rejected before
 * anything is written, so the field cannot be a free-text label.
 */
export const citationSchema = z.object({
  /** The artefact version cited. Resolved and checked before any write. */
  versionId: z.uuid(),
  /** The reference the developer sees, e.g. "R-004". */
  ref: z.string().min(1),
})

export type Citation = z.infer<typeof citationSchema>

/**
 * Something the mentor inferred rather than read from approved content
 * (FR-071). Separated from `citations` because an assumption is an admission,
 * not evidence.
 */
export const assumptionSchema = z.object({
  statement: z.string().min(1),
  /** Why the inference was necessary. Required: an unexplained guess is noise. */
  rationale: z.string().min(1),
})

export type Assumption = z.infer<typeof assumptionSchema>

/**
 * A question the mentor asks the developer (FR-073: at most five, each with a
 * stated purpose).
 */
export const questionSchema = z.object({
  question: z.string().min(1),
  /** FR-073: a question without a stated purpose is not allowed. */
  purpose: z.string().min(1),
})

export type Question = z.infer<typeof questionSchema>

/**
 * The typed content a mentor operation produces.
 *
 * Deliberately a discriminated union over `kind` so adding an artefact type
 * later is additive, and so a response cannot claim a shape its `kind` does not
 * describe. Only two arms exist now because only two are specified; this is not
 * a placeholder for "anything".
 */
export const artefactDraftSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('problem-statement'),
    /** The one-sentence problem the project exists to solve. */
    statement: z.string().min(1),
    /** The audience the problem is stated for. */
    audience: z.string().min(1),
  }),
  z.object({
    kind: z.literal('requirement-set'),
    requirements: z
      .array(
        z.object({
          ref: z.string().regex(/^R-\d{3,}$/, 'Requirement references look like R-004.'),
          statement: z.string().min(1),
          priority: z.enum(['must', 'should', 'could']),
          acceptanceCriterion: z.string().min(1).nullable(),
        }),
      )
      .min(1),
  }),
])

export type ArtefactDraft = z.infer<typeof artefactDraftSchema>

/**
 * The `MentorResponse` envelope (ADR-0008).
 *
 * The four validation stages in ADR-0008 map onto this type as follows:
 *
 * 1. **Schema** — this schema. A failure rejects the whole response.
 * 2. **Referential** — every `citation.versionId` must exist and be approved.
 *    Not expressible here; it needs the database, so it runs after parsing.
 * 3. **Traceability** — every requirement must carry a citation or an
 *    assumption entry. Partly expressible: see `traceabilityInvariant` below.
 * 4. **Invariant** — no approval events, no targeting an approved version.
 *    Structurally impossible in this type (it has no `state` field), which is
 *    the point: the shape cannot express approval.
 *
 * Stages 2 and 3's referential half need project data and belong to the
 * orchestrator, not to this contract. Stage 3's *structural* half is checked
 * here.
 */
export const mentorResponseSchema = z.object({
  /** Explanatory prose shown to the developer. */
  message: z.string().min(1),
  /** Structured content. */
  artefacts: z.array(artefactDraftSchema),
  /** Every artefact reference the model used. */
  citations: z.array(citationSchema),
  /** Anything inferred, explicitly separated from stated fact. */
  assumptions: z.array(assumptionSchema),
  /** At most five, each with a purpose (FR-073). */
  questions: z.array(questionSchema).max(5),
  confidence: z.enum(CONFIDENCE_LEVELS),
})

export type MentorResponse = z.infer<typeof mentorResponseSchema>

/**
 * Structural part of ADR-0008's stage 3 (traceability).
 *
 * A response that contains artefacts but cites nothing and assumes nothing is
 * ungrounded: every claim in it is unattributed. That is detectable without the
 * database, so it is checked here rather than deferred.
 *
 * What this deliberately does **not** do is decide whether each individual
 * requirement is covered — that needs the citation rows and belongs to the
 * orchestrator. This is the cheap, total check that cannot pass an empty
 * response off as grounded.
 *
 * Returns the reasons the response is ungrounded; empty means it passed.
 */
export function traceabilityViolations(response: MentorResponse): readonly string[] {
  const problems: string[] = []
  const hasArtefacts = response.artefacts.length > 0
  const hasGrounding = response.citations.length > 0 || response.assumptions.length > 0

  if (hasArtefacts && !hasGrounding) {
    problems.push(
      'Artefacts were produced with no citations and no assumptions, so nothing in the response is attributed.',
    )
  }

  if (
    hasArtefacts &&
    response.confidence === 'stated' &&
    response.citations.length === 0
  ) {
    problems.push(
      'Confidence is "stated" but no citation supports it. A response that claims to state project fact must cite one.',
    )
  }

  return problems
}

export type JsonSchemaObject = Record<string, unknown>

/**
 * Derive the JSON Schema for the mentor envelope.
 *
 * **Lazy on purpose, and memoised.** `z.toJSONSchema()` is a comparatively
 * expensive call (milliseconds, and it walks the whole schema). Running it at
 * module scope would mean every consumer of `@forge/types` pays for it on
 * import — including browser code that only wants `STAGES`. Deferring it keeps
 * the import side-effect-free, which is what makes this module safe to
 * re-export from the package index.
 *
 * `io: 'output'` is used because the provider produces output; the difference
 * only shows for transforms, which this schema does not use, but stating it
 * keeps the intent explicit.
 *
 * Verified properties of the result (asserted in tests): every property appears
 * in `required`, `additionalProperties` is `false`, and no `allOf`/`not`/`if`
 * appears — the conditions for OpenAI strict mode.
 */
let cachedJsonSchema: JsonSchemaObject | undefined

export function getMentorResponseJsonSchema(): JsonSchemaObject {
  cachedJsonSchema ??= z.toJSONSchema(mentorResponseSchema, {
    io: 'output',
  }) as JsonSchemaObject
  return cachedJsonSchema
}

/**
 * The canonical schema wrapper (ADR-0027 §3).
 *
 * `name` and `version` travel with the schema because some providers require a
 * name, and ADR-0008 requires the schema version to be recorded with every
 * generated artefact. Without the version, a stored draft cannot be revalidated
 * against the contract it was produced under.
 */
export interface CanonicalSchema {
  readonly name: string
  readonly version: number
  readonly jsonSchema: JsonSchemaObject
}

/** The mentor envelope as a `CanonicalSchema`, ready to hand to an adapter. */
export function getMentorResponseCanonicalSchema(): CanonicalSchema {
  return {
    name: 'mentor_response',
    version: 1,
    jsonSchema: getMentorResponseJsonSchema(),
  }
}
