# 0012 — Markdown export with a structured JSON sidecar

- **Status:** Accepted (founder-approved export format)
- **Date:** 2026-12-06
- **Related:** ADR-0004, ADR-0005, ADR-0014, ADR-0020, [data architecture](../architecture/data-architecture.md)
- **Product decision:** implements D7. Founder-approved: *export is Markdown
  plus a JSON sidecar*.
- **Amendment note:** the original record framed export primarily as
  portability. ADR-0020 now distinguishes **export** (a readable,
  importable snapshot the user owns) from **backup** (restore of the
  installation's full state). Both use this format for the project payload.

## Context

In a local-installation product (ADR-0010) the export bundle carries unusual
weight: it is the user's portability guarantee, the transfer mechanism between
machines, and an escape hatch if the product is abandoned. FR-006 requires a
Markdown bundle; NFR-012 requires that an export is either complete or fails
clearly.

Markdown alone is human-readable but lossy: identifiers, relations and
version history do not survive a round trip. Pure JSON alone preserves
everything but is not readable.

## Decision

Export produces a **single archive containing both**:

```text
forge-export-<project>-<timestamp>/
├── README.md              # what this is, how to read it
├── project.md             # identity, idea, stage, summary
├── 01-discovery.md        # problem statement, assumptions, open questions
├── 02-requirements.md     # requirements with IDs, criteria, priorities
├── 03-architecture.md     # structure and decisions with trade-offs
├── 04-roadmap.md          # milestones and tasks with links
├── 05-build.md            # guidance and progress, if any
└── project.json           # complete structured record incl. relations
```

1. **Markdown is generated from the structured record**, never authored
   separately, so the two cannot diverge.
2. **`project.json` carries the full data model** — artefacts, versions,
   relations, citations, approvals — with a declared `schemaVersion`.
3. **Import accepts the same archive** and validates it before writing
   anything: schema version, referential integrity of citations, and
   identifier collisions. An invalid import is rejected, not partially
   applied.
4. **Identifier preservation is mandatory** (ACC-8): requirement and decision
   IDs survive export and import unchanged.
5. **Export is verified in tests** by round-tripping a project and comparing
   the structured record.

## Consequences

**Positive**

- The bundle is readable by a human and complete for a machine.
- One format serves both human portability and machine re-import, so the user
  does not have to understand the difference to keep their work safe.
- Import/export becomes the transport for moving between installations
  without accounts (ADR-0009), which makes it a load-bearing MVP feature
  rather than a nice-to-have.
- Users are never trapped: the data is theirs in a form that outlives FORGE.

**Negative**

- Two representations to maintain; the generator must be kept honest by the
  round-trip test.
- Version history in Markdown is summarised, not exhaustive; the JSON
  sidecar is the authority.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| **Markdown only** | Lossy, breaks FR-031/FR-042/FR-051 traceability and ACC-8 on re-import. |
| **JSON only** | Complete but not usable by a person, and FORGE's value proposition includes legible engineering documentation. |
| **Repository-ready `docs/` tree** | Attractive (D7 option b) but couples export to repository conventions before those are decided. Deferred to v0.2 as an additional output format. |
| **Proprietary archive format** | Contradicts open-source and portability goals. |

## Revisit when

- D7 is decided in favour of a repository-structured export, which becomes an
  additional target format alongside this one.
