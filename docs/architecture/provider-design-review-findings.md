# Provider design: review findings and proposed corrections

This document records the issues found while preparing the provider design for
formal review, and the corrections proposed for each. It is deliberately
**separate from the design documents** so that accepted decisions are not edited
in place to hide a disagreement.

**Status:** proposed, pending approval. **Nothing in this document changes a
decision.** Items marked _fixed_ were internal inconsistencies in the new
documents, corrected before review. Items marked _proposed_ need a decision.

**Reviewed at:** commits `2324399` and `2dbeae0` on `arena/d76c1f63-forge`,
against main `3330c18`. Fixes applied in the review commit that follows. Design under review: ADR-0025 to ADR-0028 and the seven architecture
documents added by this branch.

## How this review was done

1. Full diff against `main` reviewed file by file.
2. Each new decision checked against ADR-0006, 0007, 0008, 0017, 0021 and
   against the four new records.
3. The implementation plan challenged on five specific questions (§3), with the
   adversarial answer stated first.
4. Every claim my own documents make about coverage was traced to a task.
   Two claims did not survive that trace (§2, F1 and F2).

## 1. Git and scope verification

| Check                      | Result                                                       |
| -------------------------- | ------------------------------------------------------------ |
| Branch                     | `arena/d76c1f63-forge`                                       |
| Head commit                | `2dbeae0` (two commits on top of `3330c18`)                  |
| Based on latest `main`     | Yes — `3330c18` is an ancestor; 0 behind, 2 ahead            |
| Application code changed   | **None** (`apps/api`, `apps/web`, `packages/**` untouched)   |
| Database schema changed    | **None** (no `schema.ts`, no migration, no persistence file) |
| Dependencies changed       | **None** (no `package.json`, no lockfile)                    |
| UI changed                 | **None** — only the docs _nav list_ gained seven links       |
| Accidentally modified docs | Two found and corrected; see §2 F3 and F4                    |

### The one non-doc change, and why it is safe

`apps/site/src/lib/decisions.ts` is generated. It changed because four records
were added and two statuses were amended. **Verified**: running
`node scripts/generate-decisions.mjs --check` reproduces the committed file
byte for byte, so no hand edits exist. The site's decision page therefore cannot
show a status a record does not have.

`apps/site/src/app/docs/page.tsx` is a static list of GitHub links. The diff is
seven added entries and nothing else.

## 2. Findings

### F1 — Per-project usage and limits have no home (proposed, **material**)

**What is wrong.** NFR-060 requires _"per-project and per-user request limits"_
and NFR-061 requires _"a project's estimated AI usage is visible"_. Neither is
delivered by any task in the plan, and `ai-provider-architecture.md` §14 claims
NFR-060 is satisfied by §9 and ADR-0027. That claim is **false**: §9 specifies a
per-_provider_ sliding window and per-_call_ usage. There is no per-project
accumulation, and no place to store it.

**Why it happened.** The design stayed inside its own boundary — provider
transport — and per-project accounting lives one layer up, in the orchestrator.
The boundary is right; the coverage claim was wrong.

**Why it is not a blocker.** It cannot be implemented in this layer anyway: a
project's rolling usage needs persistence, and **schema changes are forbidden in
this phase**. So the plan could not have delivered it.

**Proposed correction.**

1. Remove the NFR-060 and NFR-061 rows from
   `ai-provider-architecture.md` §14, replacing them with an explicit
   "deferred, with owner" note.
2. Add task **P12 — per-project usage accounting** to the plan, marked
   _blocked on a schema decision_ (it needs a `usage_events` table or a
   `modelMeta.usage` field), and assign it to M3-T8, where the roadmap already
   places cost controls.
3. Keep what this layer does provide: per-call token counts, per-provider rate
   limiting, and the `Usage` type that P12 will consume unchanged.

**Decision needed:** confirm that per-project accounting is M3-T8's, not this
layer's. **Recommendation:** yes — and say so in the plan rather than implying
coverage.

### F2 — Dialect projection may be premature for the MVP provider set (proposed, **material**)

**The adversarial case.** If the canonical schema is authored to the strictest
rules — all properties required, `additionalProperties: false`, no `allOf`/
`not`/`if`, optionality as required-with-`null` — then for the entire MVP set it
is already valid, and projection is the identity function:

| Dialect          | MVP?                                                   | Projection needed if canonical is already strict    |
| ---------------- | ------------------------------------------------------ | --------------------------------------------------- |
| `openai-strict`  | Yes (OpenAI, and Groq/OpenRouter via the same adapter) | **None** — it _is_ the canonical form               |
| `ollama-format`  | Yes                                                    | **None** — full JSON Schema accepts a strict subset |
| `anthropic-json` | No (Phase C)                                           | None needed until Phase C                           |
| `gemini-json`    | No (Phase C)                                           | None needed until Phase C                           |

So under the current local-first, four-provider scope, **no projection is
required**. The machinery in P1 exists to serve two providers that are
explicitly deferred.

**Where the design is still right.** The _canonical schema_ must be authored to
strict rules regardless — that is what makes the envelope valid everywhere, and
it is the durable part. The _per-dialect projection functions_ are the part that
is currently unearned.

**Why this matters beyond tidiness.** Building a projection layer before a
provider needs it is exactly the "unnecessary abstraction" the brief forbids,
and it is the kind of code that rots because nothing exercises it. A projection
that is the identity function has no failing test that can tell it is wrong.

**Proposed correction (preferred).**

1. Keep the canonical schema authored to strict rules. **No change.**
2. In P1, implement **one** function, `assertDialectCompatible(schema, dialect)`,
   that fails loudly when a schema uses a construct the target dialect rejects —
   and no rewriting functions.
3. Add `projectForDialect()` only when Phase C lands and Gemini's narrower
   subset actually demands a rewrite. Its first version will then be written
   against a real failing fixture instead of an imagined one.
4. Record the deferral in ADR-0027 as an amendment rather than leaving it
   implied.

**Alternative considered.** Build the full projection now, on the argument that
retrofitting it later is expensive. Rejected: the assertion function is the same
seam — the call site does not change when the rewrite is added behind it — so
the retrofit cost is a function body, not a refactor.

**Decision needed:** approve deferring projection to Phase C.
**Recommendation:** approve. This weakens no guarantee, because validation
(ADR-0008) is unchanged and the schema still reaches every provider.

### F3 — ADR-0017's title was changed (fixed)

**What was wrong.** I retitled ADR-0017 from "…with BYOK" to "…(narrowed to a
single local user)". The repository's own convention is explicit: do not rewrite
a record after it is accepted; record changes as an **amendment note**. The
title also feeds the generated site index, so a rename silently changes published
history.

**Fixed.** Title restored verbatim; the narrowing is stated in the amendment
note, which is where it belongs.

### F4 — ADR-0004 and ADR-0009 contradicted the index (fixed)

**What was wrong.** To correct pre-existing index drift I moved 0004 and 0009
into the "Accepted" table, but their records still read _"Accepted (amended by
ADR-0014 and ADR-0015)"_ and _"Accepted for local deployment; extended by
ADR-0016 for hosted"_ — citing records ADR-0021 superseded. The index asserted
something the records did not say.

**Fixed.** Both now carry a second amendment note pointing forward to ADR-0021,
and their status lines read "amended by 0014/0015, then by 0021". The index and
the records now agree.

**Why this was in scope.** The index is required to list records, and listing a
superseded scoping as current would mislead the reviewer of _this_ PR. It is a
forward-pointer addition, not a rewrite of reasoning.

### F5 — "Where the code lives" contradicted Q1 (fixed)

**What was wrong.** `ai-provider-architecture.md` §2 presented
`packages/provider-contract` as the design and `packages/types` as the
alternative, while §13 Q1 recommended the opposite. A reader stopping at §2
would implement a package the design does not recommend.

**Fixed.** §2 now shows `packages/types` as the recommended home and states that
Q1 is open.

### F6 — Index corrections included items outside the brief's scope (reported)

The `docs/decisions/README.md` diff also fixes drift that predates this branch:
0021 and 0022 were listed as Proposed though Accepted, 0024 was missing, and
0014/0015/0016 appeared in both Proposed and Superseded. These are factual
corrections to an index whose stated purpose is to be accurate, and leaving them
would have meant adding four records to a table already wrong about seven
others. **Flagged here so the reviewer knows they are not part of the AI
design** and can be split out if preferred.

## 3. The five roadmap questions

### Q1 — Is P1 the right starting point?

**Yes, with one reduction** (F2). P1 is the contract: types, the closed error
taxonomy, and the schema strategy. Everything else depends on it, and it can be
fully tested with no network and no key. Starting with an adapter instead would
bake one provider's shape into the interface before the second provider existed —
the exact failure ADR-0007 exists to prevent.

**The reduction:** P1 ships the dialect _assertion_, not the dialect _rewriting_.
This makes P1 smaller and removes the only part of it with no MVP consumer.

**One thing P1 must not decide by accident:** the Zod strategy (spec §5). P1
should settle it, because it determines whether the canonical schema is derived
or hand-written, and that choice is visible in every later task.

### Q2 — Is dialect projection necessary under local-first?

**Not yet.** See F2. Under the MVP provider set the canonical strict schema is
accepted unchanged by every provider in scope. The necessity only appears at
Phase C (Gemini's narrower subset). Deferring the rewrite costs nothing because
the assertion function occupies the same call site.

What **is** necessary, and must not be deferred: authoring the canonical schema
to strict rules, and asserting in CI that it stays compatible with each
in-scope dialect. That is what keeps the door open.

### Q3 — Can Ollama and OpenAI share transport without an overly generic abstraction?

**Yes, and the sharing is already minimal.** The shared component is `http.ts`:
a `fetch` wrapper with a deadline, redaction and a frame decoder selected by a
flag. It knows nothing about providers, models or schemas, and it is roughly the
size of the two things it replaces.

The abstraction that **must not** be shared is the wire format. Ollama speaks
NDJSON with a `done` object; OpenAI speaks SSE with `[DONE]`. These stay in
separate adapters, which is the correct split: one transport, two protocols.

The risk of over-generality is real but located elsewhere — in the **port**, not
the transport. A port that tried to model every provider feature (tools,
reasoning budgets, prompt caching) would become that generic abstraction. The
four-member port deliberately does not, and ADR-0027 records `tools`,
`reasoningEffort` and `promptCaching` as explicit non-goals.

**Verdict:** transport sharing is sound. The one guard needed is a test that
`http.ts` has no provider-name branch — a small test that keeps it honest.

### Q4 — Are provider-specific capabilities properly isolated?

**Mostly, with one leak worth fixing.** Capability metadata is per _model_
(`contextWindow`, `schemaDialect`, `structuredOutput`, `pricing`), which is
correct — the capability matrix proves provider-level flags are wrong when two
models behind one endpoint differ.

**The leak:** `WireCapabilities` on the adapter carries `structuredOutput` and
`streaming` as **protocol** properties, while `ModelDefinition` carries the same
two as **model** properties. The same fact is represented twice, and they can
disagree: an OpenAI-compatible endpoint supports `response_format` (protocol
true) while a specific Groq model does not (model false). The adapter must never
be asked the model's question.

**Proposed correction:** make the adapter's flags strictly about the _wire_
(can this protocol carry a schema at all) and make the orchestrator consult
**only** the model entry for a decision. Add one test: a model with
`structuredOutput: false` on a protocol with `structuredOutput: true` must be
refused at resolution, not attempted. **Recommendation:** adopt.

### Q5 — Can the interfaces be tested without real credentials?

**Yes, at three levels, and this is the strongest part of the design.**

- **Adapter:** an injected `fetch` returning recorded bytes. No socket, no key.
- **Port:** a `FakeProvider` implementing the interface. No provider at all.
- **Route:** `FakeProvider` through the existing `buildApp` factory.

CI needs no credential, which is why the first increment can be merged before a
key exists. The one exception is the optional Ollama integration test, which is
skipped when no daemon is running.

**One gap:** the plan has no test proving that the **conformance suite itself
fails** a broken adapter. Without it, a misconfigured harness passes everything
and the suite becomes decorative. P11 mentions this; it should be a
precondition of P11 being trusted, not a nice-to-have.

### Q6 — Does the credential strategy satisfy the security requirements?

**Yes against NFR-021/022/024/073 as written, and it is the honest reading of
ADR-0021.** The five explicit requirements are met by structural controls rather
than by encryption, and each control is a test rather than a policy.

Two honest caveats, both already recorded and neither new:

1. **NFR-073 says "in any deployment".** With hosted removed there is one
   deployment, so the requirement is satisfiable — but the wording is stale and
   should be flagged in a future requirements pass (it is one of the drifts
   already reported in the audit).
2. **Rejecting at-rest encryption is a judgement, not a constraint.**
   `node:crypto` makes it implementable. The assessment states the threat it
   defends against does not exist under ADR-0021 and that the passphrase failure
   mode is worse. That reasoning is recorded so it can be overturned on
   evidence rather than by preference.

**One thing I would add:** the `reveal()`-in-one-file test is a source-text test,
which is brittle under refactoring. It should be paired with a runtime assertion
(a spy on the handle) so the guarantee survives a file rename. Minor.

## 4. Summary

| #   | Finding                                                     | Severity     | Status                                         |
| --- | ----------------------------------------------------------- | ------------ | ---------------------------------------------- |
| F1  | Per-project usage/limits unowned; coverage claim false      | Material     | **Proposed** — reassign to M3-T8, remove claim |
| F2  | Dialect projection premature for MVP set                    | Material     | **Proposed** — ship assertion, defer rewrite   |
| F3  | ADR-0017 title altered                                      | Process      | **Fixed**                                      |
| F4  | Index contradicted ADR-0004/0009 records                    | Consistency  | **Fixed**                                      |
| F5  | §2 contradicted §13 Q1                                      | Consistency  | **Fixed**                                      |
| F6  | Index fixes reach outside this branch's scope               | Scope        | **Reported**                                   |
| F7  | `structuredOutput`/`streaming` duplicated protocol vs model | Design       | **Proposed** — protocol = wire only            |
| F8  | `reveal()` test is source-text only                         | Test quality | **Proposed** — add runtime spy                 |

**Nothing here reopens an accepted decision.** F1 and F2 reduce scope; F7
clarifies which layer owns a fact; F3–F5 correct inconsistencies introduced by
this branch; F6 and F8 are hygiene.

**Is P1 ready to implement?** Yes, once F2's reduction is approved — and P1 must
settle the Zod strategy as part of its work, because that decision determines
whether the canonical schema is generated or hand-maintained.
