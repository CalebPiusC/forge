# 0003 — REST-style JSON API with server-side validation

- **Status:** Proposed
- **Date:** 2026-12-06
- **Related:** ADR-0002, [system architecture](../architecture/system-architecture.md)

## Context

The web client is the only first-party consumer in the MVP, but it is not
guaranteed to be the last: a CLI, an editor extension, and integrations are
explicit long-term possibilities. The API must therefore be conventional and
self-describing rather than optimised for one client.

The API carries two qualitatively different kinds of traffic:

1. **Fast, deterministic operations** — read a project, save an artefact,
   approve a version, export.
2. **Long-running, non-deterministic operations** — ask the mentor to draft a
   problem statement, generate requirements, propose an architecture.

Treating these identically is the main design risk.

## Decision

Use a **resource-oriented REST API over JSON**, versioned by path prefix
(`/v1/...`), with three deliberate exceptions to plain CRUD:

1. **Validation at the boundary on both sides.** Every request body and
   response body is validated with a shared Zod schema from
   `packages/types`; Fastify uses JSON Schema generated from those schemas.
   Invalid input is rejected before it reaches domain code.
2. **AI operations are explicit task endpoints.** A mentor operation is a
   `POST` that returns a job identifier immediately, with progress delivered
   as a streamed response (server-sent events) for the MVP. This is the
   mechanism behind NFR-001.
3. **State transitions are named endpoints.** Approval, stage advance and
   deviation acceptance are `POST .../approve`, `.../advance`,
   `.../deviations` — not generic `PATCH` of a status field. The domain
   action is the API action.

Error responses use a single envelope:

```json
{
  "error": {
    "code": "REQUIREMENT_UNTRACED",
    "message": "Requirement R-004 does not trace to the problem statement.",
    "details": { "requirementId": "R-004" },
    "requestId": "req_01H..."
  }
}
```

`code` is a stable machine-readable string, `message` is safe for display,
`details` carries structured context, and `requestId` correlates with server
logs without exposing project content (NFR-024).

## Consequences

**Positive**

- Boring, widely understood, cacheable, and easy to consume from any future
  client.
- Named state transitions make the approval and traceability rules explicit
  in the API surface, which makes them testable (NFR-011, ACC-2 to ACC-6).
- Shared schemas eliminate a whole class of client/server drift.

**Negative**

- REST's resource granularity fits artefacts awkwardly in places; the
  roadmap's nested tasks may need pragmatic sub-resources.
- Streaming over SSE is one-directional. Sufficient for mentor output;
  insufficient if interactive, bidirectional AI editing arrives.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| **GraphQL** | Extra schema layer and resolver complexity for a single first-party client; makes streaming task semantics and named transitions more awkward, not less. |
| **tRPC** | Superb developer experience but couples the API to TypeScript clients. A future CLI, editor extension or integration would have to reimplement the contract. |
| **Server actions only** | See ADR-0001; ties the API to the rendering framework and hides the API as a boundary. |
| **WebSockets for everything** | More machinery than needed; SSE covers mentor streaming with far less complexity. Revisit if true bidirectional interaction is required. |

## Revisit when

- A second first-party client appears and REST granularity causes real
  over-fetching.
- Mentor interaction becomes genuinely bidirectional (for example live
  collaborative outline editing), at which point WebSockets or a
  document-sync protocol should be evaluated.
