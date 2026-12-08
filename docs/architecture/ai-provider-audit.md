# AI provider layer: current-state audit

This document records what FORGE already contains for AI providers, what it
does not, and what it says about itself that is now inaccurate. It exists so the
design work does not duplicate or contradict what is already decided, and so
nobody implements a feature that is already specified elsewhere.

**Status:** proposed, pending approval. Audit date: 2026-12-06, at commit
`3330c18`.

## 1. Method

- Full repository tree inspection (source, config, manifests, CI, docs).
- Dependency resolution for every workspace package.
- Grep for provider names, SDK identifiers, key handling and network calls.
- Read of every AI-related document and every ADR that constrains AI.
- Verification of runtime capabilities the design depends on (Node crypto,
  `fetch`, `AbortSignal`, `ReadableStream`, Zod version and subpaths) by
  executing them, not by reading changelogs.

Conclusions marked **verified** were executed. Conclusions marked **read** come
from documentation. Nothing here is inferred from a package name.

## 2. What exists

### 2.1 Decisions

| Record   | Title                           | Status              | Directly constrains this work                                         |
| -------- | ------------------------------- | ------------------- | --------------------------------------------------------------------- |
| ADR-0006 | AI orchestration boundary       | Proposed            | Yes — the pipeline, draft-only writes                                 |
| ADR-0007 | Provider abstraction            | Proposed            | Yes — the interface, no SDK types                                     |
| ADR-0008 | Structured output contract      | Proposed            | Yes — the envelope and four validation stages                         |
| ADR-0017 | Per-user provider configuration | Proposed, **stale** | Yes — BYOK, registry, failure matrix; its storage table is superseded |
| ADR-0021 | Local-first product direction   | **Accepted**        | Yes — two key modes, SQLite only, no accounts                         |

The four AI records are **Proposed**, not Accepted, and ADR-0021 (Accepted)
supersedes part of ADR-0017. That combination means the AI design is coherent in
direction but has never been approved as a whole — which is exactly why this
phase ends with approvals rather than code.

### 2.2 Specification

| Document                                     | Content relevant here                                                                                                                     |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `docs/architecture/ai-architecture.md`       | §4 interface sketch, §4.1 config modes, §4.2 provider roadmap, §8 cost, §9 failure table, §10 prompts, §11 evaluation, §12 open decisions |
| `docs/architecture/system-architecture.md`   | §4 module rules (mentor may write drafts only), §4 diagram places "AI provider adapters" in infrastructure                                |
| `docs/architecture/security-architecture.md` | §5 secrets table, §6 disclosure, §8 AI-specific risks                                                                                     |
| `docs/product/requirements.md`               | FR-070…083, NFR-020…024, NFR-060…062, NFR-073                                                                                             |
| `docs/roadmap.md`                            | M3 tasks M3-T1…T10                                                                                                                        |
| `docs/decisions/README.md`                   | Open question "Default AI provider"                                                                                                       |

### 2.3 Code

**There is no AI code.** Verified by tree inspection and dependency resolution.

| Area              | State                                                                      |
| ----------------- | -------------------------------------------------------------------------- |
| AI package        | None                                                                       |
| Provider adapter  | None                                                                       |
| Provider routes   | None (`/v1/health`, `/v1/projects` only)                                   |
| Key storage       | None                                                                       |
| AI SDK dependency | None, in any package                                                       |
| Network client    | None outbound; the API makes no outbound HTTP call                         |
| Streaming         | None (`text/event-stream`, `ReadableStream`, `EventSource` appear nowhere) |
| AI error codes    | None (`ERROR_CODES` has seven deterministic-domain codes)                  |
| Database tables   | None for AI — one `projects` table, migration id 1                         |
| Tests             | None for AI; 114 tests, all deterministic domain/security                  |

What _does_ anticipate AI, correctly and worth preserving:

- `VERSION_AUTHORS = ['human', 'mentor']` and `VERSION_STATES = ['draft',
'approved', 'superseded']` in `packages/types/src/artefact.ts` — the approval
  model is already data.
- `artefactVersionSchema.schemaVersion` — content shape versioning is already in
  the type, which is what ADR-0008 needs.
- The error envelope is `code: z.string()`, so new AI codes are additive without
  a breaking change (**verified** against the schema).
- `registerSecurityPolicy` runs before routes by construction, so new AI routes
  inherit the local security policy automatically. This is a real advantage and
  the design does not need to re-solve it.

### 2.4 Platform capabilities verified

| Capability                                              | Result                                                             | Consequence for the design                                                                                                        |
| ------------------------------------------------------- | ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| `globalThis.fetch`                                      | function                                                           | No HTTP client dependency                                                                                                         |
| `AbortSignal.timeout`                                   | function                                                           | Deadlines without a library                                                                                                       |
| `ReadableStream`                                        | function                                                           | SSE/NDJSON parsing without a library                                                                                              |
| `node:crypto` `scrypt`, `createCipheriv('aes-256-gcm')` | available                                                          | Encryption is possible _without_ a dependency, so rejecting encryption is a judgement, not a constraint (see security assessment) |
| Zod                                                     | 3.25.76                                                            | Pinned major matters — see below                                                                                                  |
| `z.toJSONSchema`                                        | **undefined** on the `zod` root; **function** on `zod/v4`          | The wire contract cannot be derived from existing v3 schemas                                                                      |
| v4 converter on a v3-authored schema                    | **Throws** (`Cannot read properties of undefined (reading 'def')`) | Confirmed: a schema cannot be shared across the two APIs                                                                          |
| Node                                                    | 22.22.3                                                            | Matches `@types/node` 22.x                                                                                                        |

The Zod finding is the most consequential technical fact in this audit. It
forces an explicit choice (interface spec §5) rather than an assumption that the
domain schema can be projected for free.

## 3. What is incomplete

Not "missing" — specified but not detailed enough to implement without inventing.

| #   | Gap                       | Detail needed                                                                                           | Where proposed                          |
| --- | ------------------------- | ------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| G1  | Model registration        | ADR-0007 records `model`; nothing says where models come from or how capabilities are known             | architecture §6                         |
| G2  | Capability metadata       | ADR-0007 has three wire-level flags; per-model context window, schema dialect and pricing are undefined | architecture §6, interface spec §7      |
| G3  | Resilience                | ai-architecture §9 has a failure table; no timeout values, retry counts, backoff or budget              | interface spec §6                       |
| G4  | Error taxonomy            | Failure table is prose; no closed set, no mapping to `ERROR_CODES`                                      | interface spec §4                       |
| G5  | Streaming mechanics       | Interface says `stream()`; no event shape, no framing rules, no decision on server-to-browser streaming | interface spec §2, architecture §8      |
| G6  | Schema dialects           | "Adapter is responsible" is stated; the six dialects and their restrictions are not                     | capability matrix §5, interface spec §5 |
| G7  | Credential mechanics      | Two modes named; no handle, no fingerprint, no leak tests                                               | security assessment §5, ADR-0026        |
| G8  | Task routing              | "Tasks may map to different models" is product intent; no task list, resolution order, or record of why | interface spec §8                       |
| G9  | Health checks             | No definition of "available" or how it is checked                                                       | architecture §9                         |
| G10 | Provider scope            | "One initial cloud provider" undefined; Ollama deferred, which contradicts ADR-0021                     | ADR-0025                                |
| G11 | Conformance testing       | ADR-0007 says "tests per adapter"; no suite is specified                                                | interface spec §9                       |
| G12 | `modelMeta` storage       | Required by FR-080 and ai-architecture §6; no field exists and the schema is frozen this phase          | architecture §13 Q2                     |
| G13 | Configuration persistence | Nothing says where a non-secret provider selection is stored; a table would need a migration            | architecture §7.1                       |

## 4. What is missing

No specification anywhere, or contradicted:

| #   | Missing                                      | Why it matters                                                                         |
| --- | -------------------------------------------- | -------------------------------------------------------------------------------------- |
| M1  | Provider scope decision                      | Which providers ship first is an open question in three documents and answered by none |
| M2  | The adapter contract as a document           | ADR-0007 is four lines of pseudo-code; an implementer cannot build from it             |
| M3  | Credential decision for local-first          | ADR-0017's table is superseded; nothing replaces it                                    |
| M4  | Configuration surface                        | No env var names, no route shape, no first-run flow                                    |
| M5  | Requirement coverage for provider operations | FR-080…083 cover artefacts; nothing covers "configure a provider"                      |
| M6  | `.env.example`                               | Referenced by security-architecture §5; does not exist                                 |

M4 is the one most likely to be underestimated: **there is currently no way to
tell FORGE which provider to use.** The design proposes env configuration first
(Phase 1–2) and a settings endpoint later (Phase 3), and deliberately does not
propose a settings UI, because the UI is frozen this phase and the API is the
honest seam.

## 5. Contradictions found in existing documents

Reported, not silently fixed. Each is resolved by a new record or flagged as
pre-existing drift.

| #   | Where                                | Contradiction                                                                      | Resolution                                                         |
| --- | ------------------------------------ | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| K1  | `ai-architecture.md` §4.2            | Ollama is "Post-MVP", but ADR-0021 makes local-first the product                   | ADR-0025 promotes it; amendment note                               |
| K2  | ADR-0017 + `ai-architecture.md` §4.1 | Four storage modes including hosted encrypted-at-rest, retired by ADR-0021 §3.4    | ADR-0026                                                           |
| K3  | ADR-0007 rule 3                      | "stored encrypted at rest if persisted at all" — no longer possible or needed      | ADR-0026 + amendment note                                          |
| K4  | ADR-0007 interface                   | `usage(completion)` as a separate method; usage arrives with the completion        | ADR-0027 amendment                                                 |
| K5  | ADR-0007 capabilities                | `maxContextTokens` on the adapter, but it is per model                             | ADR-0027 amendment                                                 |
| K6  | `ai-architecture.md` §6              | Drafts get `modelMeta`; no such field exists and the schema is frozen              | Open — architecture §13 Q2                                         |
| K7  | ADR-0008                             | Cites "retry policy (ADR-0007/0009)"; 0009 is identity                             | Cosmetic; retry is in ai-architecture §9 and ADR-0027              |
| K8  | `system-architecture.md` §4          | Diagram says "SQL via Drizzle"; persistence is `node:sqlite` with hand-written SQL | Pre-existing drift, out of scope — reported                        |
| K9  | `security-architecture.md` header    | Implements ADR-0014/0016 (superseded) and claims a hosted posture                  | Pre-existing drift, out of scope — reported; §5/§8 remain accurate |
| K10 | `requirements.md`                    | NFR-070, 072, 074, 075 describe dual-deployment behaviour retired by ADR-0021      | Should be marked retired in a future requirements pass — reported  |
| K11 | `technology-stack.md` §M3            | "Provider adapter SDK for the chosen provider"                                     | ADR-0027 uses no SDK; stack doc is recommendation, not decision    |
| K12 | `ai-architecture.md` §12             | Four open AI decisions, three of which ADR-0021 / ADR-0025 now answer              | Will be closed by the decisions in this phase                      |

K8–K10 are outside this phase's scope and are reported so they are not mistaken
for findings against the provider design. Fixing them would be a docs-only
follow-up.

## 6. What this audit changes about the plan

Three findings altered the intended design:

1. **The Zod split (2.4) forces an explicit schema-strategy decision.** Without
   verifying it, the design would have assumed `z.toJSONSchema` worked and
   discovered the problem mid-implementation.
2. **No outbound HTTP exists anywhere**, so the HTTP layer is genuinely new
   infrastructure and deserves its own task with its own tests — not a helper
   inside the first adapter.
3. **The local security policy already applies to new routes automatically**,
   which means Phase 3 (provider configuration API) is smaller than expected and
   should not be padded with security work that is already done.

The audit also confirms the brief's instruction not to assume features are
missing: the artefact author/state model, the error envelope and the route
security policy are all **already correct for AI** and must not be rebuilt.

## 7. Summary

The recommendation that follows from this audit is in
[MVP recommendation](ai-provider-mvp-recommendation.md).

- **Design: substantial and coherent.** Four ADRs and a 282-line architecture
  document. Not a blank slate.
- **Code: none.** No package, no adapter, no route, no dependency, no table.
- **The gap is implementable detail**, not direction: thirteen gaps, each
  with a proposed home.
- **The blocking decisions are scope and storage**, not technology: both are
  answered by ADR-0025 and ADR-0026 with a recommendation and alternatives.
- **One genuine surprise** (the Zod split) and **four pre-existing documentation
  drifts** unrelated to AI, reported rather than fixed.
