# 0018 — BUILD guides and reviews; it never executes or writes code

- **Status:** Accepted (founder-approved scope)
- **Date:** 2026-12-06
- **Related:** ADR-0006, ADR-0008, ADR-0013, [user journeys](../product/user-journeys.md)
- **Founder-approved inputs:** BUILD provides implementation guidance and
  feedback on code shared by the developer; repository integration is deferred
  beyond the MVP.

## Context

BUILD is where a "software engineering platform" most easily drifts into
being an autonomous coding agent. The approved direction is explicit: FORGE
guides and reviews, the developer writes and owns the code.

That boundary needs to be written down precisely, because "assistance" is
elastic and every ambiguity in it will be resolved in favour of more
automation by default.

## Decision

BUILD in the MVP provides **guidance, explanation and review of developer-
shared work**. It has six capabilities and four hard prohibitions.

### In scope

| Capability | Behaviour |
| --- | --- |
| **Understand the plan** | Reads the approved architecture and roadmap and explains what the current task is for |
| **Break work down** | Decomposes a roadmap task into smaller, ordered implementation steps with a definition of done |
| **Explain decisions** | Explains why the approved architecture and requirements imply this approach, citing the decision IDs |
| **Review shared code** | Reviews code the developer pastes or uploads, against the approved requirements and decisions |
| **Compare against requirements** | Reports which requirement the code appears to satisfy and which acceptance criteria look unmet |
| **Flag deviations** | Identifies where the implementation contradicts an approved decision, suggests corrections, and requires developer acceptance to record the deviation |

### Out of scope — prohibited in the MVP

| Prohibition | Reason |
| --- | --- |
| **No repository modification** | FORGE never writes to a user's repository. Repository integration is deferred beyond the MVP. |
| **No code execution** | FORGE does not run the developer's code, tests, or build. Execution is a sandbox and security problem with no MVP justification. |
| **No autonomous agent loop** | There is no plan-act-observe cycle. Each interaction is a single developer-initiated operation. |
| **No pulling code from remote sources** | The developer shares what is reviewed; FORGE does not fetch. This keeps the privacy story true. |

### How code enters BUILD

1. The developer **explicitly** shares a snippet or file. Nothing is read
   implicitly.
2. Shared code is treated as **untrusted input**: it is context, never
   instructions (consistent with the prompt-injection posture in the security
   architecture).
3. Shared code is **not persisted** as project content by default; review
   output is persisted as guidance, the code itself is ephemeral unless the
   developer saves it.
4. Review output follows the same validation contract as every other mentor
   operation (ADR-0008): it is a draft, it cites requirement and decision IDs,
   and it cannot approve or alter approved state.

## Consequences

**Positive**

- The product boundary is unambiguous and reviewable in pull requests.
- No code execution means no sandbox escape surface and no language runtime
  matrix in the MVP.
- No repository access means no OAuth scopes, no webhooks and no write
  permissions — a much smaller security and support burden.
- Review remains accountable: every finding cites the requirement or decision
  it relates to.

**Negative**

- Users expecting an agent that edits files will be disappointed by design;
  the product must say so plainly rather than imply otherwise.
- Reviewing pasted code is a worse experience than reviewing a repository.
  This is a known MVP trade-off resolved by the deferred integration.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| **Read-only repository access in the MVP** | Tempting, but pulls authentication, webhooks, token storage and permission scopes into the MVP, and the founder has deferred repository integration. |
| **Autonomous agent that writes code** | Contradicts the product's core claim: FORGE develops engineers, and the developer owns the implementation. |
| **Code execution sandbox** | Large security surface and infrastructure cost for a benefit that is not validated. |

## Revisit when

- Repository integration is approved (post-MVP). Even then, review and
  guidance remain the product; writes remain explicit and developer-initiated.
- A hosted, sandboxed execution environment is proposed — that requires its
  own security record.
