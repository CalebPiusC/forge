# MVP recommendation: which providers, and why

This is the recommendation the brief asks for — the answer, not the reasoning
behind the design. The reasoning is in ADR-0025; the options rejected are listed
there too. One page, so it can be approved or refused without reading the
seven documents behind it.

**Status:** proposed, awaiting approval. Nothing here is implemented.

## The recommendation

**Ship Ollama and OpenAI in the first increment. Add Groq and OpenRouter as
configuration. Schedule Anthropic and Gemini after the contract is stable.**

| Phase                   | Providers                 | What it costs to add                       |
| ----------------------- | ------------------------- | ------------------------------------------ |
| **A — first increment** | **Ollama**, **OpenAI**    | Two adapters, two protocols                |
| **B — near-free**       | **Groq**, **OpenRouter**  | Two registry entries on the OpenAI adapter |
| **C — later**           | **Anthropic**, **Gemini** | One adapter each                           |
| Out of scope            | Any provider not listed   | —                                          |

## Why this pair, in one paragraph each

**Ollama first** because it is the only provider that makes the product's
central claim true: a local-first AI engineering tool that works with no
account, no key and no network. Without it, "local-first" describes the database
and not the mentor. It is also the harshest test of the abstraction — no auth, a
different stream format, a different schema field, no cost — so an abstraction
that works for Ollama and OpenAI will work for the rest. And it is free to test
in CI from recorded fixtures, which means the first increment can be reviewed
and merged before any secret exists.

**OpenAI first among cloud providers** because it is the cheapest _protocol_
decision, not because it is the best model. Groq and OpenRouter speak the same
wire format, so the second and third cloud providers become configuration
entries rather than adapters. Choosing Anthropic or Gemini first would mean
writing a second adapter before the third provider works at all.

**Groq and OpenRouter next** because at that point they cost almost nothing, and
they add two things the first pair cannot: Groq's rate-limit headers and low
latency (useful for the small "explain this term" operations), and OpenRouter's
machine-readable pricing and model catalogue, which is the only provider where
FORGE can show an estimate without asking the developer to type in prices.

**Anthropic and Gemini later** because each needs a distinct protocol adapter and
neither teaches the design anything the first two do not. Both are worth having;
neither is worth delaying the first working mentor operation for.

## Why not all six

Six protocols and six conformance suites, written before a single mentor
operation has run, would be an abstraction designed against imagined needs. The
port has been specified against two real protocols and three more providers
served by one of them; that is the smallest set that proves it generalises.

## What the first increment can demonstrate

If approved, the first increment can be demonstrated with:

1. A fresh checkout, **no API key**, Ollama installed.
2. `pnpm dev`, a project created, one mentor operation.
3. A validated, schema-checked draft showing `provider: ollama`, `model`,
   token counts and no API cost.
4. A test suite that proves the same path with recorded fixtures and no network.
5. The same operation switched to OpenAI by setting one environment variable —
   no code change.

Point 5 is the whole argument. If that works, the architecture is right.

## What it will not demonstrate, and should not claim

- Streaming to the browser.
- Any mentor capability beyond the wired operation (discovery, requirements,
  architecture and roadmap are M3-T3…T6).
- Anthropic or Gemini.
- Quality. The provider layer makes quality _measurable_; it does not create it.

## Decisions this needs from the founder

| #   | Decision                                      | Recommendation                                      | If refused                                                                                        |
| --- | --------------------------------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| 1   | Provider scope (ADR-0025)                     | Ollama + OpenAI, then Groq/OpenRouter               | Any other pair works; the design does not change                                                  |
| 2   | Credential storage (ADR-0026)                 | Two modes, no at-rest persistence                   | Encrypted store is implementable with `node:crypto`; it defends against a threat ADR-0021 removed |
| 3   | Adapter contract (ADR-0027)                   | The four-member port as specified                   | —                                                                                                 |
| 4   | Absent/failing behaviour (ADR-0028)           | No default model; tokens always, dollars when known | —                                                                                                 |
| 5   | Wire-contract strategy (spec §5)              | Author in `zod/v4`, derive JSON Schema              | Hand-write the schema beside the Zod one                                                          |
| 6   | Where `modelMeta` lives (architecture §13 Q2) | Inside `content` now; column in Phase 4             | Defer until drafts are written                                                                    |

Items 1 and 2 are the ones that change the work. Items 3 and 4 are refinements of
already-approved direction. Items 5 and 6 are technical and reversible.

## Recommended first implementation task

**P1 — port types, error taxonomy and dialect projection**, with **P2 — the
outbound HTTP client** immediately after.

Not an adapter. The two components every adapter depends on, both fully testable
with no network, no key and no new dependency. If those two are wrong, every
adapter built on them is wrong; if they are right, the first adapter (P4, Ollama,
zero setup) is a day of translation work.
