# 0019 — User-controlled retention: deletion, recovery and permanent removal

- **Status:** Proposed — the **recovery window is not approved**
- **Date:** 2026-12-06
- **Related:** ADR-0004, ADR-0012, ADR-0014, ADR-0020
- **Founder-approved inputs:** users control project deletion and retention.
- **Open decision D8a:** the length of any recovery period, and whether a
  recovery period exists at all.

## Context

D8 asked what FORGE retains and for how long. The founder approved the
principle — users control deletion and retention — but **did not approve a
specific recovery period**. An earlier draft of this record proposed a 30-day
window; that number was a recommendation, and it is withdrawn from the
decision. It is documented below as an option, not a policy.

Three distinct things are often collapsed into the word "deletion", and
collapsing them is how products end up either destroying data by accident or
retaining it dishonestly:

1. **Deletion** — the user asks FORGE to remove a project.
2. **Recovery** — the user reverses that request within some period.
3. **Permanent removal** — the data is irrecoverably gone.

This record defines each separately and leaves the recovery policy open.

## Decision

**Deletion and permanent removal are specified. The recovery period is an open
founder decision.**

### 1. Deletion (specified)

| Aspect | Decision |
| --- | --- |
| Who may delete | The owner of the project; in hosted mode, the authenticated account |
| Confirmation | An explicit confirmation naming the project; the confirmation states exactly what happens next, including the current recovery policy |
| Immediate effect | The project disappears from the workspace and all listings |
| Access during recovery | Not visible in normal navigation; reachable only through a recovery surface |
| Provider keys | Never affected by project deletion; they belong to the account (ADR-0017) |
| Exports already downloaded | Outside FORGE's control; the confirmation says so plainly |

### 2. Recovery (open — decision D8a)

Recovery means a deleted project can be restored by the user without contacting
anyone. Whether this exists, and for how long, is **not decided**.

| Option | Behaviour | Advantages | Costs and risks |
| --- | --- | --- | --- |
| **(a) No recovery period** | Deletion is immediate and final; the confirmation demands explicit acknowledgement | Simplest model; strongest privacy guarantee; no hidden retention to explain | One mis-click destroys months of work; contradicts the "user authority" spirit in practice |
| **(b) Short recovery window** (e.g. 7 days) | Restorable by the user for a stated period | Prevents the most common accident; modest storage cost; defensible privacy story | Small window may be missed; still requires soft-delete plumbing and a purge job |
| **(c) Longer recovery window** (e.g. 30 days) | Restorable for a month | Maximum protection against loss | Longer period during which "deleted" data still exists; requires honest disclosure; must survive in hosted backups too |
| **(d) User-selectable** | The user chooses retention at deletion time | Maximum user control; consistent with the approved principle | Decision fatigue at the worst moment; more UI and more states |

**Recommendation: (b), a short window, with the exact length confirmed by the
founder.** Rationale: it prevents the damaging mistake without a long period
of retained data, and it keeps the disclosure simple. Option (c) is defensible
if the priority is data safety; option (a) is defensible if the priority is
minimal retention. This is a product judgement about which failure the project
prefers, and it is the founder's to make.

**What must not happen:** implementation choosing a number implicitly. No
purge job, retention constant or UI copy may assume a period until D8a is
decided. In M2, deletion and recovery must be built behind a single
configurable retention value so the eventual answer is a configuration change,
not a refactor.

### 3. Permanent removal (specified in intent, gated by D8a)

Once the recovery period ends — or immediately, if no recovery period is
chosen — the following must hold:

- Project content is removed from the live system and is no longer restorable
  by the user or by support.
- Content-bearing backups age out within the stated backup window; the
  disclosure must say this rather than implying instantaneous erasure
  everywhere.
- Audit events **without project content** (event type, actor, timestamp)
  remain, so the record shows that a deletion occurred.
- The removal is verifiable: a test asserts that a purged project cannot be
  read through any API path.

### 4. Account deletion (hosted)

Deleting an account deletes all owned projects under the same recovery policy,
revokes stored provider keys immediately, and does not require contacting
support. The confirmation states what is removed and what is retained.

### 5. Retention of operational data

Independent of the recovery question, and approved in principle:

| Data | Retention | Reason |
| --- | --- | --- |
| Project content | Until deleted; then per D8a | User authority |
| Audit events (no content) | Indefinite, or until account deletion | Record integrity |
| Provider keys | Until revoked or account deleted | Security |
| Request metadata (tokens, model, outcome) | 90 days, no content | Cost visibility and debugging |
| Server logs | 30 days, no project content | Operations |

**No project content is used for training.** There is no FORGE model.

## Consequences

**Positive**

- The three concepts are now distinct, so the eventual policy can be chosen
  without redesigning the data model.
- No policy is silently established; the recovery period is visibly open.
- Implementing behind one configurable value makes the decision cheap when it
  arrives.

**Negative**

- Until D8a is decided, the UI cannot state a recovery period, and a deletion
  confirmation cannot promise one. M2 can implement deletion; recovery copy
  waits on the decision.
- If option (a) is chosen, some of the retention infrastructure is unused.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| **Adopt the earlier 30-day proposal as decided** | It was never approved. Presenting a recommendation as policy is precisely what this correction exists to undo. |
| **Immediate hard delete only** | Legitimate as option (a), but must be chosen deliberately, not by omission. |
| **Indefinite retention with a delete flag** | Dishonest and a privacy liability. Rejected outright. |

## What must be true when D8a is decided

1. The chosen value is recorded in this ADR and in the product requirements.
2. The deletion confirmation names it in plain language.
3. A test asserts the boundary: restorable one moment before, gone one moment
   after.
4. The backup story is consistent with it and stated honestly.
