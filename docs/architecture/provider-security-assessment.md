# Provider credentials: security assessment

This document assesses how FORGE should hold AI provider credentials, what the
options actually protect against, and why one is recommended. It is the security
input to ADR-0026 and it deliberately argues against its own recommendation
before concluding.

**Status:** proposed, pending approval.

**Scope:** credentials only. Transport security generally is specified in
[security-architecture.md](security-architecture.md); what the model may do with
project content is addressed in §7 here and in ADR-0028 §5.

## 1. The requirement, stated honestly

The brief says keys must never appear in logs, in ordinary API responses, or in
the frontend, and must never be committed or stored in plaintext _without
addressing the implications_. The last clause is the interesting one: it
permits plaintext storage if the implications are stated. So the task is not
"encrypt everything"; it is "know exactly what you are protecting and from
whom".

ADR-0021 already decided the context: **single-user, local-first, no hosted
deployment, no accounts.** That removes the entire threat that at-rest
encryption existed to defend against, and it is the reason the correct amount of
encryption here may be _none_.

## 2. Threat model

Who or what could obtain a key, and what would stop them.

| Threat                                    | Realistic for FORGE?                        | Defended by                                                                      |
| ----------------------------------------- | ------------------------------------------- | -------------------------------------------------------------------------------- |
| Key committed to git                      | **Yes** — the most common real-world leak   | `.gitignore`, `.env.example` placeholders, CI secret scanning                    |
| Key logged in an error or debug line      | **Yes**                                     | Redaction at the HTTP client, no body logging, typed errors that exclude secrets |
| Key returned by an API route              | **Yes** — easy mistake in a config endpoint | `toPublicView()` + a test asserting absence                                      |
| Key in the browser bundle or memory       | **Yes** if the browser ever submits one     | Keys are accepted server-side only; the browser never receives one back          |
| Key readable in a process dump / `ps`     | Marginal                                    | Env vars are visible to same-UID processes; documented, not defended             |
| Another local process reading memory      | **No** — explicitly out of scope            | security-architecture §9 states this                                             |
| Attacker with database file access        | Only relevant if keys were in the DB        | Keys are never written to the DB                                                 |
| Malicious provider SDK exfiltrating a key | Not applicable                              | No SDKs; `fetch` to one configured origin                                        |
| Key sent to the wrong host                | **Yes**, via a bad `baseUrl`                | Base URL comes from the registry, not from user input, except for Ollama         |
| Prompt injection exfiltrating a key       | No                                          | Keys never enter prompts, and the model has no tools                             |

The pattern: **every realistic threat is a software mistake in FORGE's own
code**, not an infrastructural attacker. That is what the design should defend
against, and what at-rest encryption would _not_ defend against — a bug that
returns a decrypted key returns it whether or not it was encrypted at rest.

This is the central finding of the assessment and it reframes the question. The
question is not "how do we encrypt the key" but "how do we make it structurally
hard for our own code to mishandle the key". §5 answers that.

## 3. Options assessed

| Option                                                  | What it protects                                                | What it costs                                                                                                                              | Verdict                                                         |
| ------------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------- |
| **A. Environment variable only**                        | Nothing at rest beyond the OS; nothing in memory beyond process | Restart to change; no UI setup; key visible in `/proc/<pid>/environ` to same UID                                                           | **Keep** — the mode for operators who want zero setup friction  |
| **B. Session memory only**                              | Nothing written to disk; dies with the process                  | Key re-entered after restart                                                                                                               | **Keep** — recommended default                                  |
| **C. Encrypted at rest, key derived from a passphrase** | A leaked `.forge-data` directory                                | Passphrase prompt on every start, or a second secret to store; a lost passphrase means a lost key; real cryptographic surface to get wrong | **Reject for MVP**                                              |
| **D. Encrypted at rest, key from OS keychain**          | Same as C, better UX                                            | Platform-specific APIs (`keytar`-class), a native dependency, three platform behaviours, a headless-server story that does not work        | **Reject for MVP** — revisit if FORGE ever ships a packaged app |
| **E. Encrypted at rest, key stored beside the data**    | Nothing — the key sits next to the ciphertext                   | Complexity with no benefit                                                                                                                 | **Reject** — security theatre                                   |
| **F. Plaintext in the database**                        | Nothing                                                         | A key in a file that gets copied, backed up, exported and shared                                                                           | **Reject** — violates NFR-021 in spirit and endangers export    |

### 3.1 Why C is not the obvious answer

A passphrase-derived key (`scrypt` + `aes-256-gcm` are all available in
`node:crypto`, verified — no dependency needed) is genuinely implementable here
in maybe 150 lines. The reasons not to:

1. **It defends against a threat that ADR-0021 says does not exist.** There is no
   multi-tenant database, no operator who must be kept ignorant of a user's key,
   no hosted breach scenario. The only attacker who can read `.forge-data` is
   already the machine's user.
2. **It creates a new failure mode worse than the one it fixes.** A forgotten
   passphrase means the developer's provider access is gone and the stored blob
   is undecryptable. That is a support burden and a bad first-run experience in
   exchange for defending against a hypothetical.
3. **It invites storing the derivation key somewhere**, which is how "encrypted
   at rest" quietly becomes "plaintext with extra steps".

ADR-0021 point 4 already reached this conclusion explicitly: _"Provider keys are
environment- or session-scoped only. No at-rest encryption, no per-user key
vault."_ This assessment confirms that decision rather than re-opening it, and
records the reasoning so the next contributor does not propose C again without
new information.

### 3.2 The condition under which this changes

If FORGE ever gains a hosted or shared-machine mode, or ships as a desktop app
with an OS keychain, the answer changes to D. Both are out of scope (ADR-0021),
and the trigger is recorded as ADR-0026's "revisit when" clause.

## 4. The recommendation

**Two modes, both already in `security-architecture.md` §5:**

| Mode          | Storage                    | Set by                 | Lifetime         | In scope     |
| ------------- | -------------------------- | ---------------------- | ---------------- | ------------ |
| `environment` | `FORGE_<PROVIDER>_API_KEY` | Operator, before start | Process lifetime | Yes          |
| `session`     | Process memory             | Developer, via API     | Until restart    | Yes          |
| `none`        | —                          | —                      | —                | Yes (Ollama) |

**Default when nothing is configured: `none`, and that is a valid state.** The
first-run experience is not "enter a key"; it is "the mentor is not configured —
use a local model for free, or add a key". This is ADR-0017's "no hidden default
that silently spends money" applied to the very first launch.

### 4.1 Why `environment` is still worth having in a local-first product

It is the lowest-friction path for the target user: a developer running FORGE on
their own machine who already has an `OPENAI_API_KEY` exported. Re-pasting a key
into a UI on every restart is worse than the alternative for that user. What
makes it acceptable is the security work in §5, which is identical in both modes
and does not depend on storage.

**Observed gap:** `.env.example` does not exist in the repository and nothing
loads `.env` (`apps/api/src` has no dotenv, and the dev script is
`tsx watch src/main.ts`). So "environment mode" today means "exported in the
shell", which is the safer of the two anyway. The roadmap adds `.env.example`
with placeholders and documents both ways of setting a variable; it does not add
a dotenv dependency.

## 5. Making the key structurally hard to leak

This is the real mitigation, and every item is a test rather than a convention.

| Control                                  | Mechanism                                                                                                                                   | Test                                                                                   |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| **No type carries the secret**           | `ProviderRequest` has no key field; the key travels in `AdapterContext.credential` as an opaque handle                                      | Type-level: a request object cannot be constructed with a key                          |
| **One reveal point**                     | `CredentialHandle.reveal()` is called only inside the HTTP client's header builder                                                          | Grep-level test: `reveal()` appears in exactly one source file                         |
| **Safe by default when stringified**     | `CredentialHandle` has no enumerable secret property; `toJSON()` returns `{ provider, fingerprint }`                                        | Unit test: `JSON.stringify(handle)` contains neither the secret nor a prefix of it     |
| **Fingerprint is the only display form** | `sk-…a1b2`-style tail, computed at ingest, never the stored value                                                                           | Unit test: fingerprint of a known key is exactly the last four characters              |
| **Response type cannot hold a secret**   | Config responses are built by `toPublicView()` returning a type with no credential field                                                    | Route test: response body does not contain any 8-character substring of the test key   |
| **Logs redact by allowlist**             | The HTTP client logs `{ providerId, model, status, latencyMs }` and nothing from request or response                                        | Unit test: a thrown provider error whose message contains the key logs a redacted form |
| **Errors never carry the key**           | `ProviderError` is constructed from status + a fixed message; the provider's body is attached only under `debug` and after header redaction | Unit test: `ProviderError` has no field that could hold the key                        |
| **Git cannot see it**                    | `.env` ignored (already), `.env.example` placeholders only, CI secret scanning                                                              | CI job                                                                                 |
| **Base URL is not user-controlled**      | Registry values are `https://` constants; only Ollama accepts a localhost URL, validated as loopback                                        | Unit test: a non-loopback Ollama URL is rejected at startup (NFR-071)                  |

The `reveal()`-in-one-file test is the one that makes this durable. Every
credential leak bug in real systems is a well-meaning call site that needed the
key "just this once". Making the call site countable makes the mistake
reviewable.

### 5.1 The localhost exception, stated

Ollama has no credential and is called at a `baseUrl` the developer can change.
That is the one place a user-supplied URL enters the provider layer, so it is
validated with the same loopback rule already used for the API's own bind
(`requireLoopbackAddress` in `@forge/security`) and refused otherwise. Without
this, a mis-set `FORGE_OLLAMA_URL` would send project content to an arbitrary
host — NFR-020 would be violated by configuration rather than by code.

## 6. What the browser may see

| Field                                     | Shown                                | Why                                       |
| ----------------------------------------- | ------------------------------------ | ----------------------------------------- |
| Provider id and label                     | Yes                                  | Needed to choose                          |
| Whether a key is configured               | Yes (`configured: true`)             | Needed to explain state                   |
| Key fingerprint (last 4)                  | Yes                                  | Confirms _which_ key without revealing it |
| Key mode (`environment`/`session`/`none`) | Yes                                  | Explains why it survives restart          |
| The key                                   | **Never**, in any form, on any route | NFR-073                                   |
| Model list                                | Yes                                  | Needed to choose (FR-081)                 |
| Usage in tokens                           | Yes                                  | NFR-061                                   |
| Cost estimate                             | Only when a price is known           | ADR-0017                                  |

Mixed currencies of trust: a fingerprint is derived at ingest and stored in
memory with the handle; it is not recomputed by slicing the secret at response
time, because that would put the secret back in a response-building code path.

## 7. What is sent to providers (adjacent concern)

Credential security is worthless if project content leaks. The boundary is
already specified in security-architecture §6–8; the provider layer adds three
things:

1. **Origin is fixed by the registry.** The HTTP client constructs a URL from a
   registry `baseUrl` plus a fixed path. There is no dynamic URL building from
   model names or developer input.
2. **Nothing is sent until the developer acts.** There is no background call, no
   prefetch, no health check on page load that transmits content. Health checks
   hit listing endpoints only.
3. **The disclosure is permanent, not a dismissible banner** (NFR-020). Text
   recorded in ADR-0028 §5 so it cannot be softened in implementation.

## 8. Residual risks, stated

| Risk                                                                     | Severity             | Accepted because                                                                                                                                                        |
| ------------------------------------------------------------------------ | -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Env var visible to same-UID processes (`/proc/<pid>/environ`)            | Low                  | security-architecture §9 already places same-user processes out of scope; the alternative is a keychain dependency                                                      |
| Session key lost on restart                                              | None (inconvenience) | Expected; env mode exists for persistence                                                                                                                               |
| A future contributor adds a `key` field to a model and logs it           | Medium               | Mitigated by the one-reveal-point test and by there being no type to add it to                                                                                          |
| Local proxy between FORGE and the provider (corporate MITM) sees the key | Medium               | Inherent to HTTP to any public API; TLS is the control; a proxy that terminates TLS already owns the machine's traffic                                                  |
| User pastes a key into project content                                   | Low                  | Prompt-injection guidance; the key never appears in a mentor prompt by design, but FORGE cannot prevent a developer from typing their own key into a requirements draft |

The last one is worth a UI note: the mentor input field should not be a
suggested place for credentials, and ADR-0028 §5 records the disclosure text.

## 9. Conclusion

- **Two modes, no at-rest persistence.** This is what ADR-0021 requires and what
  the threat model justifies.
- **The mitigation that matters is structural**, not cryptographic: one reveal
  point, no key-bearing types, allowlisted logging, and tests for each.
- **The expensive options (C, D) defend against a threat FORGE does not have**
  and introduce a worse failure mode (an undecryptable key). They are rejected
  with the revisit condition stated.
- **The residual risk is small, enumerable and stated** rather than assumed away.
