# 0026 — Provider credentials: two modes, no at-rest persistence

- **Status:** Proposed
- **Date:** 2026-12-06
- **Related:** ADR-0007, ADR-0017, ADR-0021, ADR-0025, ADR-0027
- **Supersedes in part:** ADR-0017 (the storage-mode table and its
  encryption requirements); ADR-0007 rule 3 ("stored encrypted at rest if
  persisted at all")
- **Amends:** `ai-architecture.md` §4.1 (the configuration table)
- **Assessment:** [provider-security-assessment.md](../architecture/provider-security-assessment.md)

## Context

ADR-0017 specified four credential storage modes across two deployments,
including envelope-encrypted per-user keys at rest. ADR-0021 then removed the
hosted deployment, accounts and multi-tenancy, and stated explicitly:

> Provider keys are environment- or session-scoped only. No at-rest
> encryption, no per-user key vault.

ADR-0017's table is therefore stale in a way that would mislead an implementer:
it describes encryption work that has no corresponding threat. The brief for this
phase adds a constraint that resolves it in the same direction — keys must never
be stored in plaintext _without addressing the implications_, which asks for
reasoning, not a cipher.

Three questions need answering:

1. Which modes exist, and which is the default?
2. Is any at-rest storage justified?
3. What actually prevents a key from leaking, given that no encryption layer is
   doing that work?

## Decision

**Two credential modes and one absent state. Nothing is ever written to disk,
and the protection comes from structural constraints in code, not from
encryption.**

| Mode          | Storage                      | Set by                 | Lifetime           | Default                             |
| ------------- | ---------------------------- | ---------------------- | ------------------ | ----------------------------------- |
| `environment` | Process environment variable | Operator, before start | Process lifetime   | No                                  |
| `session`     | Process memory only          | Developer, via API     | Until process exit | **Yes**, when a key is supplied     |
| `none`        | Nothing                      | —                      | —                  | **Yes**, when nothing is configured |

### 1. No at-rest persistence

No key is written to SQLite, to a file, to a config export, or to a log. There is
no encrypted store, and therefore no key-derivation, passphrase-prompt or
keychain integration. This is a decision, not an omission: the threat that
at-rest encryption defends against — another party reading a shared database —
does not exist in a single-user local installation (ADR-0021).

### 2. Structural protection replaces cryptographic protection

Because no cipher stands between the key and a bug, the code must make the bug
hard to write. The requirements, each enforced by a test:

1. **No request or domain type carries a secret.** The key travels in a
   separate, non-serialisable `CredentialHandle` passed out of band.
2. **Exactly one call site reveals it** — the outbound HTTP header builder. A
   test asserts `reveal()` appears in one source file.
3. **The handle is safe when stringified.** `JSON.stringify(handle)` yields
   `{ providerId, fingerprint }` and no part of the secret.
4. **The fingerprint is computed at ingest** (last four characters) and is the
   only form the browser ever sees.
5. **Responses are built from a public view type that has no credential field**,
   with a route test asserting the test key's material is absent.
6. **Logs are allowlisted** — provider, model, status, latency — and never
   include request or response bodies (NFR-024).
7. **Provider errors are constructed from status and a fixed message**, never
   from a body that could echo the credential.
8. **Base URLs come from the registry**, not from user input, with one exception:
   the Ollama URL, which is validated as loopback with the existing
   `requireLoopbackAddress` rule.
9. **No route returns a key in any form**, in any mode, including its prefix
   (NFR-073).

### 3. Environment mode is kept, with documented semantics

Precedence is **environment over session**, so a developer who exports a key and
also pastes one sees the exported one, and the UI states which mode is active.
Changing an environment variable requires a restart; the UI says so rather than
silently reading a stale value.

Environment mode is the lowest-friction path for the target user and requires no
storage beyond the OS. Its cost — same-UID processes can read `/proc/<pid>/environ`
— is already accepted in `security-architecture.md` §9, which places same-user
processes out of scope.

`.env.example` will carry placeholder names only, and nothing will load `.env`
automatically (no new dependency). Setting a variable in the shell is documented
as the primary method.

### 4. Ollama has no credential, and that is a normal state

`credential: 'none'` is a first-class registry value. Absence of a key is not an
error condition; it is the state that makes the zero-setup path work. The error
`PROVIDER_NOT_CONFIGURED` is raised only when a provider that requires a key has
none.

## Consequences

**Positive**

- Nothing about a key can be lost, corrupted, backed up, exported or committed,
  because nothing is written.
- The mitigation is testable: every control in §2 is an assertion, not a policy.
- The implementation is small enough to review exhaustively.
- A developer who never wants to persist a key never has to; a developer who does
  has environment mode.

**Negative**

- A session key is re-entered after every restart. Env mode is the escape hatch,
  and the UI must not pretend session mode survives a restart.
- No at-rest protection means a full-memory dump reveals the key. Accepted:
  security-architecture §9 already places a compromised host out of scope.
- A future contributor may read ADR-0017 and reintroduce an encrypted store.
  Mitigated by superseding it explicitly here and by the "revisit when" clause.

## Alternatives considered

| Alternative                                             | Why not chosen                                                                                                                                                                                                  |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Encrypted at rest with a passphrase**                 | Defends against a threat ADR-0021 removed; introduces an undecryptable-key failure mode worse than the risk; `node:crypto` makes it _possible_, which is why it is rejected on judgement rather than capability |
| **Encrypted at rest with an OS keychain**               | Platform-specific native dependency, three behaviours to support, no headless story. The right answer if FORGE ships a desktop app                                                                              |
| **Encrypted at rest with a key stored beside the data** | Security theatre: the ciphertext and its key share a directory                                                                                                                                                  |
| **Plaintext in SQLite**                                 | A key in a file that gets copied, backed up, exported and shared; contradicts NFR-021's intent                                                                                                                  |
| **Session-only, no environment mode**                   | Higher friction for the target user with no security gain, since both modes share every protection in §2                                                                                                        |
| **Keys in the browser, calls from the client**          | Violates NFR-022 and loses server-side validation (ADR-0008)                                                                                                                                                    |

## Revisit when

- FORGE ships a packaged desktop application (revisit OS keychain).
- A hosted or shared-machine mode is approved (ADR-0021 would have to be
  superseded first).
- A second user or a shared installation becomes a requirement.
