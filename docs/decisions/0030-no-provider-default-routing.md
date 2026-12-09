# 0030 — No provider-default routing tier

- **Status:** Proposed
- **Date:** 2026-12-06
- **Related:** ADR-0007, ADR-0017, ADR-0026, ADR-0027, ADR-0028
- **Amends:** ADR-0027 §6 (routing resolution order)
- **Implementation:** `apps/api/src/ai/routing.ts`, `apps/api/src/ai/types.ts`

## Context

ADR-0027 §6 specified a four-tier route resolution: explicit override, then the
task's configured model, then the **provider's default model**, then an error. It
recorded `source` on the result so the interface could explain why a model was
used (FR-081).

ADR-0028 §1, written later, decided that there is **no default provider and no
default model**, and that "no model is ever used that the developer did not
select". Its reasoning is ADR-0017's: a default that silently spends money is a
default that should not exist.

The two rules cannot both hold. A developer who selects a provider has not
thereby selected a model. Falling through to that provider's preferred model is
an implicit selection — it spends money on a model the developer never chose —
which is precisely what ADR-0028 §1 forbids. Nothing in either record says that
the provider-default tier is more important than the no-implicit-selection rule.

This surfaced while implementing P3 (registry and routing), before any adapter
existed, so no behaviour depended on the tier.

## Decision

**The provider-default tier is removed. Route resolution has two tiers and a
refusal.**

1. An explicit request override.
2. The developer's configured default for that task.
3. Otherwise `PROVIDER_NOT_CONFIGURED`.

`RouteSource` is narrowed to `'explicit' | 'task-default'`. The
`provider-default` member is **deleted, not deprecated**: keeping an unreachable
value in a closed union invites code that handles a state that cannot occur, and
a test can then only prove the dead branch is dead.

`ProviderDefinition.defaultModelId` remains, as an **optional presentation
default**. It tells the settings screen which model to preselect so a developer
is not shown an empty picker. It is not consulted by routing, and it does not
participate in resolution. A test asserts that a configured `defaults` provider
with a registry entry carrying `defaultModelId` still fails to resolve an
unrouted task.

## Consequences

**Easier.** The resolver is total over two inputs and has one failure mode. The
rule "no model is used that the developer did not select" is now true by
construction rather than by discipline: there is no code path that could select
one. A test asserts the refusal directly, so a future contributor re-introducing
a fallback fails the build.

**Harder.** A developer who configures a provider must also configure a model per
task before anything works. That is the intended friction — it is the difference
between a system that respects a spending decision and one that makes it for
them — but it does mean an unconfigured installation sends nothing, and the
first-run experience has to explain that (ADR-0028 §1 already specifies the
copy).

**Constrained.** `RouteSource` is a breaking narrowing for anything that
exhaustively matches on it. Nothing outside the AI layer does, and the type is
internal to `apps/api`, so the cost is one edit in `types.ts`.

## Alternatives considered

**Keep the tier and record the tension.** Rejected: a documented contradiction is
still a contradiction, and the tier would silently spend money. ADR-0027 requires
the resolved route to record its source, which means the interface would have to
display "you did not ask for this model" — an admission the feature should not
exist.

**Keep the enum member and never produce it.** Rejected: a `source` value that no
code path emits is a trap for the next reader, who will write a branch for it and
believe it is reachable.

**Treat "provider default" as "the default model within a provider the developer
chose".** This reconciles the letter of both records and was considered
seriously. Rejected because it still selects a model the developer did not pick:
the developer selected a _provider_, and the money is spent on a _model_. The
distinction the product is making is about model choice and cost, so moving the
default up one level does not address it.

**Ask the developer to confirm the provider default on first use.** Rejected for
this increment: it is a UI flow, the UI is frozen, and a confirmation prompt is a
worse answer than having no hidden default to confirm.

## Revisit when

A "suggested model" affordance is designed as an explicit, visible action the
developer takes — at that point the recommendation is a choice, not a fallback,
and it belongs in the interface rather than in `resolveRoute`. Any such change
needs a new record; this one should not be edited after acceptance.
