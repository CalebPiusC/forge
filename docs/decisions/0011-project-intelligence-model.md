# 0011 — Relational project intelligence, no knowledge graph or vector store in the MVP

- **Status:** Proposed
- **Date:** 2026-12-06
- **Related:** ADR-0004, ADR-0005, [data architecture](../architecture/data-architecture.md)
- **Product requirements:** FR-031, FR-042, FR-051, FR-052, FR-070

## Context

"Project Intelligence" is one of FORGE's three named capabilities: structured
project context, requirements, decisions and the relationships between them,
maintained across the lifecycle.

There is a strong temptation to reach for a knowledge graph or a vector
database, because the domain is relational and the mentor needs retrieval.
Both would be premature at MVP scale, where a project holds tens of
requirements and decisions, not millions of nodes.

The real questions are: what entities exist, what relations must be
queryable, and what retrieval the mentor actually needs.

## Decision

Model Project Intelligence as a **normalised relational schema with explicit,
typed relations and one denormalised retrieval index**. No graph database, no
vector store.

1. **Entities:** project, artefact, artefact version, requirement, decision,
   milestone, task, assumption, risk, open question, approval event, and
   citation.
2. **Relations are explicit rows** with a type (`derives_from`,
   `depends_on`, `satisfies`, `supersedes`, `blocks`), so traceability queries
   are plain SQL and are testable without an AI call.
3. **Every AI-visible reference is a citation** — a row pointing from a
   generated draft to a specific artefact version. Citations are what
   ADR-0008 validates.
4. **Retrieval for the mentor is deterministic and bounded:** traverse the
   relation graph from the current stage's artefacts to a token budget.
   This is a context pack, computed by the application, not by a model.
5. **A single full-text index** (SQLite FTS5) provides search across project
   text. This satisfies "find that decision about caching" without embeddings.
6. **Vector search is explicitly deferred** and should only be added with a
   measured retrieval failure it would fix — for example a project large
   enough that graph traversal plus full-text search misses relevant context.

## Consequences

**Positive**

- Traceability is exact and queryable: a requirement can be traced to the
  decisions and tasks that depend on it with one join (the explicit
  requirement in the brief).
- Context packs are reproducible: the same project state yields the same
  prompt context, which makes evaluation meaningful.
- No embedding pipeline, no drift between index and truth, no extra service.

**Negative**

- Context selection is hand-designed per stage rather than semantic, so a
  poorly chosen traversal could omit relevant material. Mitigated by
  evaluation fixtures per stage.
- Full-text search is lexical: synonyms and paraphrase are missed.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| **Graph database (Neo4j and similar)** | Optimises for deep traversal across millions of nodes. A project has tens. Adds a service and a query language for no measurable gain. |
| **Vector database with embeddings** | Adds an embedding provider, cost, index drift and non-determinism; retrieval quality is unproven as the bottleneck at MVP scale. Premature. |
| **Whole-project context in every prompt** | Simplest, and correct for small projects, but fails as projects grow and inflates cost (NFR-060). The bounded context pack degrades gracefully instead. |
| **Document store with embedded references** | Flexible, but traceability queries become application-side scans and referential integrity is lost. |

## Revisit when

- Evaluation shows retrieval misses are a measurable cause of poor mentor
  output.
- Projects regularly exceed the context budget such that graph traversal plus
  FTS cannot select a useful pack.
