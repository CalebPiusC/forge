# 0019 — User-controlled retention with explicit deletion

- **Status:** Proposed — supersedes the "open" status of D8
- **Date:** 2026-12-06
- **Related:** ADR-0004, ADR-0014, ADR-0019 complements ADR-0012
- **Founder-approved inputs:** users control project deletion and retention.

## Context

D8 asked what FORGE retains, for how long, and what it discloses. The founder
has approved the principle — users control deletion and retention — but the
concrete mechanics still need to be specified, because "user-controlled" can
mean anything from "a delete button" to "configurable retention windows with
verifiable erasure".

Two deployments complicate this: local data is the user's own file, while
hosted data lives on FORGE infrastructure under privacy obligations.

## Decision

**Deletion is available, explained, and honest about what it removes.**

### Project deletion

| Aspect | Decision |
| --- | --- |
| Initiating | The user deletes a project from the workspace, with a confirmation naming the project |
| Effect | The project and its artefacts become inaccessible immediately |
| Recoverability | A **30-day recovery window** during which the user can restore it; the window is stated in the confirmation |
| After the window | The project and its content are permanently removed in the next purge cycle |
| Audit events | Retained without project content (event type, actor, timestamp) so the record shows a deletion occurred |
| Exports | Already-downloaded exports are outside FORGE's control and the UI says so |

### Account deletion (hosted)

- Deleting an account deletes all owned projects, subject to the same
  recovery window, and revokes stored provider keys immediately.
- The confirmation states plainly what is removed and what is retained.
- Account deletion does not require contacting support.

### What is retained and why

| Data | Retained | Reason |
| --- | --- | --- |
| Project content | Until deleted, then 30-day window, then purge | User authority over their own data |
| Audit events (no content) | Indefinitely, or per account deletion | Integrity of the project record |
| Provider keys | Until revoked or account deleted; revoked immediately on deletion | Security |
| Request metadata (tokens, model, outcome) | 90 days | Cost visibility and debugging, without content |
| Server logs | 30 days, no project content | Operations |

### Guarantees that must hold in implementation

1. **Deletion is real**, not a hidden flag that leaves content in a backup
   forever. Backup retention is stated explicitly where it applies.
2. **Recovery is possible within the window** and impossible after it.
3. **No content is ever used for training** by FORGE; there is no FORGE model.
4. **The disclosure is one sentence in the UI**, not a policy page: what is
   sent to the provider, and that the user controls deletion.

## Consequences

**Positive**

- Meets the approved user-authority principle with concrete, testable
  behaviour.
- Recovery window prevents the most common and most damaging mistake.
- Retention table gives implementation and privacy review a single reference.

**Negative**

- A 30-day window requires soft-delete plumbing and a purge job — small but
  real work in M2.
- Hosted backup retention means "permanently deleted" is true of live systems
  immediately and of backups within the stated window; the UI must say so
  honestly rather than implying instantaneous erasure everywhere.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| **Immediate hard delete** | Simple, but one mis-click destroys months of work; contradicts user-authority in spirit. |
| **Indefinite retention with a delete flag** | Dishonest and a privacy liability. |
| **User-configurable retention windows in the MVP** | Decision fatigue for a benefit no user has asked for yet. |

## Revisit when

- Regulatory requirements demand a specific policy.
- Users ask for configurable retention.
