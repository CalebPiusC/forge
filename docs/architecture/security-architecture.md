# Security architecture

This document defines FORGE's security posture for the first release: what is
protected, from what, and with which mechanisms. It also states what is
deliberately **not** defended, so the boundary is honest.

**Status:** proposed, pending approval. Implements ADR-0009 (installation
identity, local), ADR-0014 (hybrid deployment), ADR-0016 (identity seam) and
ADR-0017 (provider configuration), and satisfies NFR-020 to NFR-024 and
NFR-070 to NFR-074.

**Two postures, one model.** The local deployment's threat model below remains
accurate. The hosted deployment adds the sections marked *hosted only*; it is
the same authorisation model, applied to more users.

## 1. Threat model for a single-user local installation

An honest threat model must start with what the product actually is: software
running on the operator's own machine, holding their own project data, with
one external dependency.

| Asset | Why it matters | Who could threaten it |
| --- | --- | --- |
| Project content (ideas, decisions) | Months of engineering thought; commercially sensitive | Other local users, malware, accidental sharing, the AI provider |
| Provider API key | Financial and reputational cost if leaked | Browser compromise, logs, repository commits |
| Approved artefact integrity | The product's whole proposition | AI output, concurrency bugs, corruption |
| Export bundles | Portable copy of everything | Accidental public sharing |

| Threat | Relevant? | Rationale |
| --- | --- | --- |
| Remote attacker breaching a hosted service | **No** in MVP | There is no hosted service |
| CSRF / drive-by requests against a local server | **Yes** | Local services are reachable by any page in the browser |
| Another local user reading the database | **Yes, partially** | Depends on OS file permissions |
| Malware with local access | **Out of scope** | Cannot be defended by an application |
| Provider retaining project content | **Yes** | A real privacy consideration |
| Secret leakage through logs or commits | **Yes** | Common and preventable |
| AI altering approved data | **Yes, central** | Addressed structurally in ADR-0005 and ADR-0006 |
| Multi-tenant data leakage | **Not yet** | Requires accounts, which do not exist |

## 2. Security boundaries

```mermaid
flowchart TB
    subgraph browser["Browser (untrusted)"]
        ui["apps/web<br/>no secrets, no authority"]
    end

    subgraph local["Operator's machine"]
        subgraph api["apps/api (trust boundary)"]
            routes["HTTP layer<br/>schema validation"]
            domain["Domain<br/>approval rules"]
            secrets["Secret store<br/>env or session memory"]
        end
        db[("SQLite file<br/>OS permissions")]
        cfg[["Environment / .env<br/>never committed"]]
    end

    provider["AI provider"]

    ui -->|"same-origin, HttpOnly cookie"| routes
    routes --> domain
    domain --> db
    secrets --> cfg
    domain -->|"content + key, TLS"| provider

    classDef trust fill:#e8eaff,stroke:#536DFE,stroke-width:2px
    class api trust
```

The trust boundary is the API process. Everything the browser sends is
untrusted input, validated at the edge; everything the browser receives is
data the API has authorised.

## 3. Authentication and identity

Per ADR-0009:

- **No accounts in the MVP.** No registration, no passwords, no sessions to
  phish.
> **Amended 2026-12-06 by [ADR-0024](../decisions/0024-local-application-security-controls.md).**
> The per-install secret and CSRF token described in the first two bullets were
> withdrawn: FORGE has no browser session for them to protect, and the attacks
> they target are blocked by `Origin` and `Host` validation. The bullets below
> are kept to show what was proposed; the implemented controls are in ADR-0024.

- ~~**A per-install secret** is generated at first run and stored in the data
  directory. It signs a session cookie (`HttpOnly`, `SameSite=Strict`,
  `Secure` where HTTPS is available) so that a random web page cannot drive
  the local API.~~
- ~~**A CSRF token** is required on state-changing requests, checked
  server-side. `SameSite` alone is not relied upon.~~
- **Both servers bind to loopback only** (`127.0.0.1` or `::1`). Binding to
  another interface is refused at startup rather than warned about, and the
  address actually assigned is checked after `listen()`. This is enforced, not
  merely the default; see ADR-0024.
- **`Origin` and `Host` checks** reject requests from unknown origins,
  defending against DNS rebinding against a local service. `Origin` is required
  on every state-changing request; duplicates, `null`, and other localhost
  ports are refused.

What this does not do: it does not prevent the operator from reading their own
data, and it does not protect against another process running as the same OS
user. Those are OS-level concerns and pretending otherwise would be dishonest.

## 4. Authorisation

Even single-user software needs internal authorisation, for one reason: the
AI must not be able to do what only a human may do.

| Action | Authorised actor | Enforcement |
| --- | --- | --- |
| Read project | Session holder | Session check |
| Edit draft | Session holder | Session check |
| **Approve artefact** | Human session only | Separate endpoint; no internal caller path from the mentor module |
| Advance stage | Human session only | Same pattern |
| Configure provider | Operator (environment or session UI) | Server-side only |
| Export | Session holder | Session check |

The mentor module is constructed with an interface that exposes
`createDraft()` and read operations, and no approval method. Authorisation is
enforced by the shape of the interface, not by a runtime role check that could
be bypassed.

## 5. Secrets management

| Secret | Storage | Never |
| --- | --- | --- |
| Provider API key (environment mode) | Environment variable, read at startup | Logged, returned by any endpoint, committed |
| Provider API key (session mode) | Process memory only | Written to disk, sent to the browser |
| Session signing secret | Data directory, file permissions 0600 | Committed, exported |
| CSRF tokens | Derived per session | Logged |

Additional rules:

- `.env` is git-ignored; `.env.example` carries placeholders only (NFR-021).
- Startup validation rejects a configuration that places secrets in
  world-readable locations where detectable.
- Secret-scanning runs in CI, and the repository's ignore rules cover
  environment files.
- No secret ever appears in an error message or a log line (NFR-024).

## 6. Data privacy

| Question | MVP position |
| --- | --- |
| Where does project data live? | Operator's machine only (ADR-0010) |
| What leaves the machine? | The assembled context and prompt for an explicit operation, sent only to the configured provider (NFR-020) |
| Is the developer told? | Yes — the operation is explicit, and provider/model are shown |
| Is data used for training by FORGE? | There is no FORGE backend to collect it |
| What does the provider do with it? | Governed by the provider's terms; documented, not assumed |
| Can a project be deleted? | Yes, project-level deletion with stated consequences (NFR-023) |
| Retention policy | **Open (D8)** — the architecture supports any option; the policy needs a product decision |

The honest disclosure the UI must carry: *when you use the mentor, the content
of the active project context is sent to the configured AI provider.* This is
a one-line, permanent notice, not buried settings.

## 7. Browser-side security

- **No authoritative data or secrets in the browser.** `localStorage` holds UI
  preferences only; there is no IndexedDB cache of project data in the MVP.
- **Strict Content Security Policy** for the workspace: no inline scripts
  beyond what the framework requires, no third-party script origins.
- **Rendered content is sanitised.** AI output is rendered as text or through
  a controlled Markdown renderer with HTML disabled. Model output is
  untrusted input and is treated as such.
- **No secret material in the client bundle**, verified by a build-time check
  that fails CI if a key-like value is detected in output assets.
- **Dependency hygiene:** lockfile committed, automated vulnerability alerts,
  and a documented policy for applying security updates.

## 8. AI-specific security

| Risk | Mitigation |
| --- | --- |
| Prompt injection via project content | Project content is data, never instructions; the system prompt declares it as untrusted context; tool use is not available to the model |
| Model output containing executable content | Rendered as text; no code execution, no tool calls in MVP |
| Model output impersonating approval | Structurally impossible: approval is a separate endpoint (ADR-0006) |
| Provider logging sensitive content | Disclosed; no project content in FORGE logs; provider terms documented |
| Cost exhaustion through loops | Bounded retries, per-project budget, rate limits (NFR-060) |
| Key exfiltration through model output | Keys never enter prompts |

Prompt injection deserves the note: in the MVP the model has no tools, no
database access and no ability to write approved state, so the worst outcome of
injection is a bad draft — which a developer reviews and rejects.

## 9. What is explicitly not defended

Stated plainly so nobody assumes protection that does not exist:

- Another process running as the same OS user.
- A compromised operating system or browser extension with local access.
- Physical access to an unlocked machine.
- Multi-user isolation (there is one user).
- Denial of service by the local operator.
- Provider-side security beyond choosing a reputable provider and disclosing
  transmission.

## 9.5 Hosted deployment additions

Hosted access is an approved product goal (ADR-0014). These controls apply
only to that deployment:

| Control | Requirement |
| --- | --- |
| Transport | TLS everywhere, HSTS |
| Sessions | Server-side sessions, rotated on privilege change |
| Account recovery | A documented, abuse-resistant flow |
| Tenant isolation | Tenant predicate on every query, asserted in repository tests |
| Provider keys | Encrypted at rest with envelope encryption; never displayed after entry (ADR-0017) |
| Abuse prevention | Per-account and per-IP rate limits on mentor operations |
| Audit | Approval and deletion events retained without project content (ADR-0019) |

The highest-risk mistake in hosted mode is an authorisation path that drifts
from the local one. ADR-0016 exists to prevent exactly that: one interface,
one authorisation check point, two small implementations.

## 10. Path to accounts and hosting

When hosted deployment moves forward, the following are added — none of which
requires unpicking M2 decisions:

1. Real accounts with a vetted authentication approach (passwordless or
   federated), never hand-rolled cryptography.
2. `tenant_id` becomes a real foreign key (already present, ADR-0009).
3. Per-tenant authorisation on every query.
4. HTTPS termination, HSTS, and secure cookie flags in production.
5. Rate limiting per tenant and per IP.
6. A data processing and retention policy (D8).
7. A security review before any public hosted launch.

## 11. Security review checklist for M2 and M6

- [ ] Binding to loopback by default, with warning when overridden.
- [ ] CSRF token enforced on every state-changing route.
- [ ] Session cookie `HttpOnly`, `SameSite=Strict`.
- [ ] `Origin` and `Host` validation in place.
- [ ] No secret in any response body, log line, or client bundle.
- [ ] Dependency audit in CI.
- [ ] AI output rendered as text with HTML disabled.
- [ ] Approval endpoints unreachable from the mentor module's interface.
- [ ] Export contains no secrets or configuration.
- [ ] Deletion behaviour matches its documented consequence.
