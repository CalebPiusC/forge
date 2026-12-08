# AI architecture

This document specifies how FORGE uses AI models: the orchestration pipeline,
provider abstraction, context assembly, output validation, cost control and
failure handling. It is the implementation reference for the mentor
behaviour specified in
[mentor-experience.md](../product/mentor-experience.md).

**Status:** proposed, pending founder approval. Implements ADR-0006
(orchestration boundary), ADR-0007 (provider abstraction) and ADR-0008
(structured output contract).

**Amendment note (2026-12-06).** This document was written before the local-first
decision (ADR-0021) and before any provider research. Two sections are narrowed
by later records: the configuration table in §4.1 by
[ADR-0026](../decisions/0026-provider-credential-storage.md) (two modes, no
at-rest persistence), and the provider roadmap in §4.2 by
[ADR-0025](../decisions/0025-provider-scope.md) (Ollama is in the first
increment, not post-MVP). The provider-level detail this document defers —
adapter contract, model metadata, resilience, dialects — is specified in
[ai-provider-architecture.md](ai-provider-architecture.md) and the
[interface spec](provider-interface-spec.md). Sections 1–3 and 5–11 below are
unchanged and remain the specification.

## 1. The governing principle

> The model proposes; the application validates; the developer approves.

Everything below exists to make that sentence true in code. No model output
reaches approved project state except through a human approval event.

## 2. Separation of concerns

| Concern | Owner | Determinism |
| --- | --- | --- |
| Context selection (what the model sees) | Application | Deterministic |
| Prompt construction | Application | Deterministic |
| Generation | Provider | Non-deterministic |
| Schema validation | Application | Deterministic |
| Citation and traceability checks | Application | Deterministic |
| Staging as draft | Application | Deterministic |
| Approval | Human | Explicit |

Only one row is non-deterministic. Everything that guards correctness is
ordinary code, testable without a model.

## 3. Orchestration pipeline

```mermaid
flowchart TD
    A["Operation request<br/>(stage + intent)"] --> B["Context assembler"]
    B --> C{"Token budget ok?"}
    C -->|no| C1["Shrink context:<br/>drop lowest-priority citations"]
    C1 --> C
    C -->|yes| D["Prompt builder<br/>(versioned template)"]
    D --> E["Provider adapter"]
    E --> F{"Transport ok?"}
    F -->|no| R1["Classify error<br/>retry policy"]
    R1 -->|retryable, attempts left| E
    R1 -->|exhausted| X["Structured failure<br/>nothing stored"]
    F -->|yes| G["Parse envelope"]
    G --> H{"Schema valid?"}
    H -->|no| X
    H -->|yes| I{"Citations resolve<br/>to approved versions?"}
    I -->|no| X
    I -->|yes| J{"Every claim cited<br/>or marked assumption?"}
    J -->|no| X
    J -->|yes| K{"Invariants hold?<br/>no approvals, no mutation"}
    K -->|no| X
    K -->|yes| L["Stage as DRAFT"]
    L --> M["Developer reviews and edits"]
    M --> N["Developer approves<br/>(separate endpoint)"]
```

The pipeline is a pure function of its inputs plus one external call. That
makes the whole thing testable with a recorded adapter.

## 4. Provider abstraction

Interface (from ADR-0007), reduced to what FORGE uses:

```text
interface ProviderAdapter {
  readonly capabilities: {
    streaming: boolean
    structuredOutput: boolean
    maxContextTokens: number
  }
  stream(req: ProviderRequest): AsyncIterable<ProviderEvent>
  usage(completion: Completion): Usage
  classifyError(e: unknown): ProviderErrorKind
}
```

Request shape kept deliberately small:

```text
ProviderRequest {
  systemPrompt: string        // from a versioned template
  messages: Message[]         // assembled context + developer input
  responseSchema: JsonSchema  // the envelope contract (ADR-0008)
  maxOutputTokens: number
  temperature: number
  model: string
}
```

Design rules:

1. **No SDK types cross the adapter.** The domain sees `ProviderEvent` and
   `Completion` only.
2. **Capability negotiation is explicit.** If a provider cannot emit
   structured output natively, the adapter is responsible for extraction and
   must still produce a candidate envelope for validation.
3. **Model identity is data, not configuration hidden in code.** Each
   completion records `provider`, `model`, `promptVersion`, token counts.
4. **No silent fallback.** If the configured model is unavailable, the
   operation fails with a clear error rather than switching models behind the
   developer's back.

### 4.1 Provider configuration

> **Amended by [ADR-0026](../decisions/0026-provider-credential-storage.md).**
> The hosted rows below describe storage that ADR-0021 removed. The operative
> configuration is **environment** and **session** modes only, with no at-rest
> persistence. The rules beneath the table are unchanged.

Finalised in ADR-0017. **Bring-your-own-key is the primary model in both
deployments**; FORGE does not resell model access in the MVP.

| Deployment | Mode | Who supplies the key | Persistence |
| --- | --- | --- | --- |
| Local | Environment | Operator | Process lifetime |
| Local | Session | Developer, in UI | Memory only |
| Hosted | Session-only | Developer, in UI | Encrypted in memory, session lifetime |
| Hosted | Persisted | Developer, in UI | Encrypted at rest, revocable |

Rules: keys are server-side in every mode (NFR-022); a submitted key is never
returned to the browser (NFR-073); model selection is explicit and recorded on
every artefact; provider failure never triggers a silent model substitution.
See [ADR-0017](../decisions/0017-ai-provider-configuration.md) for the failure
matrix and cost visibility rules.

### 4.2 Provider roadmap

> **Amended by [ADR-0025](../decisions/0025-provider-scope.md).** Local models are
> promoted from post-MVP into the **first increment**, because a cloud-only
> mentor contradicts the local-first premise of ADR-0021. The phased scope is:
> Ollama + OpenAI first, Groq + OpenRouter as configuration on the same adapter,
> Anthropic + Gemini after the contract is stable.

| Provider class | Status | Note |
| --- | --- | --- |
| Local model (Ollama and similar) | **MVP (first increment)** | Same interface, no cloud dependency, no credential |
| One initial cloud provider (OpenAI) | **MVP (first increment)** | Chosen by configuration, not baked into domain |
| Additional cloud providers (Groq, OpenRouter) | **MVP (cheap addition)** | Registry entries on the OpenAI-compatible adapter |
| Anthropic, Gemini | Post-MVP phase C | One distinct adapter each |
| Self-hosted models | Long-term | Adapter; capability limitations expected |

## 5. Context assembly

Context is computed, not improvised. This is the mechanism that prevents the
mentor from inventing project facts.

```text
assembleContext(project, stage, intent) → ContextPack
```

A context pack contains, in priority order:

| Priority | Content | Why |
| --- | --- | --- |
| 1 | The active stage's artefact head versions | The working material |
| 2 | The approved problem statement | The anchor for all traceability |
| 3 | Requirements relevant to the active stage | Direct dependencies |
| 4 | Decisions and open questions touched by those requirements | Avoids contradiction |
| 5 | Assumptions currently unresolved | Prevents treating them as facts |
| 6 | Project constraints and stage summary | Orientation |

Rules:

- **Only approved versions enter the pack.** A draft never silently becomes
  context for another artefact.
- **Every element carries its identifier and version ID**, so it can be cited
  and validated later.
- **The pack is bounded by a token budget.** When over budget, lower-priority
  content is dropped and the omission is recorded in the request metadata, not
  hidden.
- **The pack is reproducible.** Same project state, same intent, same pack.
  This is what makes evaluation meaningful.
- **Conversation history is not included as fact.** Recent developer messages
  are included as dialogue, clearly labelled as unapproved input. If they
  contradict approved artefacts, the mentor must surface the contradiction
  (FR-075).

## 6. Output contract and validation

Full specification in ADR-0008. The architecture adds the storage rules:

1. **A validated envelope becomes a draft artefact version** with
   `schema_version` and `modelMeta` attached.
2. **Validation failure is a typed error** (`MENTOR_OUTPUT_INVALID`) with the
   failing stage. Nothing is written.
3. **One bounded retry is allowed** on validation failure, with the failure
   reason included in the second request. More than one retry is not; repeated
   failure is information, not noise.
4. **Citations are rows**, not strings, so the traceability module can resolve
   them without parsing prose.

## 7. Preventing invented facts and silent changes

This is the core safety property. It is enforced by four independent
mechanisms, not by instruction wording:

| Mechanism | What it prevents |
| --- | --- |
| Context pack from approved versions only | Model reasoning about data the developer has not approved |
| Mandatory citation or explicit assumption marking | Uncited claims presented as project facts |
| Deterministic citation resolution | Citations to nonexistent or draft artefacts |
| Draft-only writes for AI output | Any silent change to approved state |

Instruction-level rules (in prompt templates) are the *fourth* line of
defence, never the first. A prompt that says "do not invent requirements" is
worthwhile; a pipeline that rejects uncited requirements is what makes it
true.

## 8. Token and cost management

| Control | Mechanism | Requirement |
| --- | --- | --- |
| Per-operation budget | Max input and output tokens per stage operation | NFR-060 |
| Per-project budget | Rolling token allowance visible to the developer | NFR-061 |
| Cost estimate | Token counts × configured prices, shown after each call | NFR-061 |
| Context shrinking | Priority-based trimming with recorded omission | NFR-060 |
| Rate limiting | Per-installation request ceiling | NFR-060 |
| Graceful degradation | Clear message and no partial write on limit | NFR-062 |

Prices are configuration, not hardcoded, because provider pricing changes.

## 9. Failure handling

| Failure | Behaviour |
| --- | --- |
| Transport error before any output | Retry with backoff, up to a bounded count |
| Transport error mid-stream | Discard partial output; report; allow retry |
| Rate limited | Report with retry-after if provided; do not spin |
| Auth failed | Report clearly; point at configuration; never retry |
| Context too large | Shrink context and retry once; if still too large, fail with guidance |
| Schema invalid | One corrective retry; then fail with the validation reason |
| Citation unresolved | Fail without retry (a retry will not fix missing data) |
| Provider unavailable | Fail with a clear message; approved artefacts remain usable |

No failure path writes to the database (NFR-011). Approved artefacts stay
readable and editable manually regardless of provider state.

## 10. Prompt management

- Prompt templates live in the repository, versioned, reviewed in pull
  requests (NFR-052).
- A template version identifier is recorded on every generated artefact
  (FR-080).
- Changing a template requires an evaluation run (FR-083); a regression
  requires justification in the pull request.
- Templates are composed from stage-specific blocks plus a shared behavioural
  preamble that encodes the mentor rules from
  [mentor-experience.md](../product/mentor-experience.md).

## 11. Evaluation

The MVP needs a measurable quality bar, not vibes.

```text
fixtures/                 # realistic developer inputs per stage
  discovery/vague.json
  discovery/contradictory.json
  requirements/untraceable.json
  ...
evaluation/
  run.ts                  # executes fixtures against a configured adapter
  score.ts                # deterministic checks + rubric scoring
  baselines/              # recorded scores per capability
```

Scoring has two layers:

1. **Deterministic checks** — schema validity, citation resolution,
   traceability coverage, absence of approval attempts, question count.
   These must pass 100%.
2. **Rubric scoring** — rationale quality, question usefulness, teaching
   clarity. Scored against a fixed rubric, compared to baseline.

A change to prompts, models or adapters reports a delta. Regression requires
explicit justification (FR-083).

## 12. Open AI decisions

> **Resolved by [ADR-0028](../decisions/0028-absent-and-failing-provider-behaviour.md)**
> except item 4. Decisions 1–3 are answered there: no default provider or model
> (§1), cheaper-model default with the choice stated (§2), and token counts
> always with dollar estimates only when a price is known (§3). Decision 4
> (evaluation depth) remains open and belongs to M3-T7.

Requiring founder input, with options in the final report:

1. **Default provider configuration model** — environment-configured versus
   first-run UI setup, and whether keys may be persisted (encrypted) at all.
2. **Default model tier** — a smaller, cheaper model as default with an opt-in
   for a stronger one, versus strongest-by-default.
3. **Cost disclosure posture** — whether the MVP shows dollar estimates or
   only token counts.
4. **Evaluation depth at MVP** — deterministic checks only, or deterministic
   plus rubric scoring with baselines.
