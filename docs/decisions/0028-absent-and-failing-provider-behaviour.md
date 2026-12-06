# 0028 — What the developer sees when a provider is absent, unconfigured or failing

- **Status:** Proposed
- **Date:** 2026-12-06
- **Related:** ADR-0007, ADR-0017, ADR-0021, ADR-0025, ADR-0026, ADR-0027
- **Resolves:** open AI decisions 1, 2 and 3 in
  [ai-architecture.md §12](../architecture/ai-architecture.md#12-open-ai-decisions)
- **Requirements:** NFR-020, NFR-062, FR-081

## Context

The provider layer's behaviour is only as honest as what the developer is told.
Four states exist and each needs defined wording and defined behaviour, because
the alternative — a spinner, a generic "AI error", or a silent model change —
contradicts the product's central promise that the developer retains authority.

The UI is frozen for this phase, so this record specifies **the state model and
the text**, not components. Implementation of any view is a later increment.

Two of the open AI decisions in `ai-architecture.md` are resolved here as well:
the default provider configuration model, the default model tier and the cost
disclosure posture.

## Decision

### 1. First run: unconfigured is a normal, explained state

There is **no default provider and no default model**. On first launch the
mentor shows:

> **No AI provider is configured.**
> FORGE does not choose a model for you, and nothing is sent anywhere until you
> choose one.
> — **Run a local model** (free, private, no account; needs Ollama installed)
> — **Use a cloud provider** (enter your own API key; content for each mentor
> operation is sent to that provider)

No model is ever used that the developer did not select. This is ADR-0017's "no
hidden default that silently spends money", applied to the first launch rather
than only to later ones.

### 2. Default model tier: the cheaper model, stated

When a provider is selected, its registry default is the **cheaper capable
model**, and the UI names it: "Using _<model>_. Larger models cost more per
operation and are available in settings."

Rationale: the developer can always opt into the stronger model, but cannot
un-spend money they did not choose to spend. A strongest-by-default posture
makes the first operation the most expensive one, before the developer knows
whether the mentor is useful.

### 3. Cost disclosure: tokens always, dollars only when known

- Token counts are shown for every operation, from the provider's own report.
- A dollar estimate is shown **only** when the model has a configured or
  discovered price, and is labelled "estimated".
- When no price is known, no currency figure appears. A local model shows
  "local model — no API cost", which is a fact, not a zero.
- The per-project rolling total follows the same rule.

### 4. Failure: what is said, and what is not

| State                      | Developer sees                                                                                 | Never sees                                         |
| -------------------------- | ---------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| No provider configured     | §1 text; workspace fully usable manually                                                       | A disabled editor, a blocking modal                |
| Key rejected               | "The key for _<provider>_ was refused. Check it in provider settings." + link                  | The provider's raw error body                      |
| Rate limited               | "Rate limited by _<provider>_. Try again in N seconds." (when `retry-after` exists)            | A silent retry loop, a spinner that never resolves |
| Provider unreachable       | "Could not reach _<provider>_. Your approved work is unaffected."                              | A partial draft                                    |
| Model out of output budget | "The response was cut off before it was complete. Nothing was saved."                          | A schema error message                             |
| Output failed validation   | "The model's response did not pass FORGE's checks. Nothing was saved." + retry once            | The raw JSON                                       |
| Content filtered           | "The provider declined to answer this request."                                                | Speculation about why                              |
| Provider needs > context   | "This operation needs more context than the selected model can hold." + suggest a larger model | Silent truncation                                  |

**Every failure states that nothing was saved**, because that is the property the
developer most needs to trust (NFR-011). And every failure is visible and final;
there is no toast-and-continue that leaves the developer unsure whether
something was written.

### 5. The permanent disclosure

Every mentor surface carries, permanently and non-dismissibly (NFR-020):

> When you use the mentor, the active project context is sent to _<provider>_
> (_<model>_). Your provider's terms govern what happens to it.

Not a settings page, not a dismissible banner. The phrase "sent to" is required;
"processed by" is not an acceptable softening.

### 6. Model identity is always visible (FR-081)

Any drafted artefact shows the provider and model that produced it, and where it
came from:

- _Generated by_ provider / model / prompt version
- _Edited by you_ when a draft has been changed after generation
- _Produced without AI_ for manual content

"If you edited it, it is yours" is the distinction that makes the label
trustworthy rather than decorative.

## Consequences

**Positive**

- The unconfigured state is a real, explained state rather than an error, which
  is what makes Ollama's zero-setup path usable.
- Cost and quality are visibly the developer's choice.
- Failure wording is specified once, so six providers do not produce six voices.

**Negative**

- First-run friction is higher than a product that ships a default model. This
  is deliberate and consistent with BYOK.
- Requiring the disclosure on every surface costs vertical space and will be
  proposed for removal. The record exists so that removal is a decision, not a
  tidy-up.

## Alternatives considered

| Alternative                                     | Why not chosen                                                                     |
| ----------------------------------------------- | ---------------------------------------------------------------------------------- |
| **Ship a default cloud model**                  | Spends the developer's money without consent; contradicts ADR-0017 and ADR-0021    |
| **Strongest model by default**                  | Makes the first operation the most expensive; the developer cannot un-spend it     |
| **A dismissible privacy banner**                | NFR-020 requires permanent disclosure; a dismissed banner is no disclosure         |
| **Silent fallback to another model on failure** | Explicitly forbidden (ADR-0007 rule 4); it also breaks FR-080's accountability     |
| **Hide model identity behind a details toggle** | FR-081 says the developer _can_ see it; making it a click away defeats the purpose |

## Revisit when

- A packaged desktop app makes an OS-keychain setup possible, which would change
  the first-run flow but not the "no default model" rule.
- A managed-key commercial model is approved, which would supersede ADR-0017.
