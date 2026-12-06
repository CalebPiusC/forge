# 0020 — Backup and recovery are distinct from export

- **Status:** Proposed
- **Date:** 2026-12-06
- **Related:** ADR-0004, ADR-0012, ADR-0014, ADR-0015, [data architecture](../architecture/data-architecture.md)
- **Founder-approved inputs:** SQLite with reliable export and recovery; users
  control deletion and retention.

## Context

The approved direction pairs "SQLite" with "reliable export and recovery".
The M1.2 architecture treated export as the portability guarantee and named
a file-copy backup, but did not define a recovery procedure, nor distinguish
export from backup.

In a hybrid product this matters more than in a local one: hosted users have
no file to copy, local users have no operator to rely on, and both need a
credible answer to "I lost my work — now what?".

## Decision

**Export and backup are different things, and the product says so.**

| | Export | Backup |
| --- | --- | --- |
| What it is | A portable, human-readable snapshot of **project content** | A restorable copy of the **installation's full state** |
| Contains | Project artefacts, versions, relations, approvals, `project.json` | Database, configuration metadata, keys not included |
| Reader | A person, and FORGE on import | The database engine |
| Restores | Individual projects into any installation | The whole installation |
| Frequency | On demand, user-initiated | Scheduled (hosted) or documented (local) |
| Guarantees | Complete or fails loudly (NFR-012) | Point-in-time consistency |

Neither is a substitute for the other. Export keeps the *work*; backup keeps
the *installation*. A user with only exports loses settings and history
timelines; a user with only a backup loses portability if the product is
abandoned.

### Recovery procedures (must be documented in M2)

| Scenario | Recovery path |
| --- | --- |
| **Cleared browser data** | No impact. No authoritative data lives in the browser (ADR-0009, ADR-0010). Re-open the application and sign in or resume the local session. |
| **Reinstalled FORGE (local)** | Restore the data directory from backup, or import project exports. Migrations run forward on startup. |
| **Changed computers (local)** | Import the export bundle. Identifiers, relations and approval history survive (ADR-0012). |
| **Lost access to a local installation** | The export bundle held by the user is the recovery path; the database file is the fallback if it was backed up. This is why export must exist before a user needs it. |
| **Hosted account** | Sign in from any browser; data lives server-side. Account recovery is an authentication concern (ADR-0016). |
| **Hosted data loss** | Managed database backups with a stated point-in-time recovery window (ADR-0019 retention table). |
| **Deleted a project by mistake** | Depends on the recovery period chosen in **D8a** (ADR-0019). If no period is chosen, deletion is permanent and the confirmation must say so. |

### Rules for implementation

1. **Export must be reachable in one action** from the project view and be
   verified by a round-trip test.
2. **Backup must be documented, not assumed.** Local: a documented command and
   data directory. Hosted: automated, with a stated window.
3. **Restore must be documented and tested** — an untested backup is a
   hypothesis, not a guarantee.
4. **The UI must state which mechanism protects which risk**, in one sentence,
   at the point where the user exports or deletes.
5. **Exports never contain provider keys or configuration** (ADR-0017).

## Consequences

**Positive**

- Users have a correct mental model, which is what actually prevents data
  loss: people who understand what protects them take the right action.
- Implementation has a testable contract for both mechanisms.
- Recovery from every scenario in the brief has a named path.

**Negative**

- Two mechanisms to build and document rather than one.
- Local backups depend on the user doing something; the documentation and the
  in-product prompt must be good enough to make that likely.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| **Export as the only mechanism** | Loses installation state and makes whole-installation restore impossible without manual rebuilding. |
| **Backup as the only mechanism** | Not portable between deployments, not human-readable, and useless to a hosted user who wants their work out. |
| **Automatic cloud sync in the MVP** | Adds remote storage, account coupling and conflict resolution — a major scope increase with privacy implications. |

## Revisit when

- Hosted deployment defines its concrete backup window and recovery SLA.
- Collaboration introduces shared project ownership, which changes who may
  restore what.
