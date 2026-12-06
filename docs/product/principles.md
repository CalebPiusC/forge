# Product principles

Principles are the values FORGE uses to make product decisions when the
details are not yet decided. They guide proposals; they do not override
confirmed decisions recorded in [docs/decisions](../decisions/README.md).

## Status

The tagline and product description these principles are drawn from are
confirmed. The principles themselves are **proposed** below, pending owner
approval, and should be treated as the working direction until confirmed or
revised.

## Principles

### 1. Engineer first, code second

Discovery, requirements, and architecture come before implementation. FORGE
should help developers understand and plan before it helps them build, so
that code is the result of decisions rather than a substitute for them.

### 2. Properly engineered, not merely generated

The goal is software that is understood, planned, and maintainable — not
just software that exists. Guidance should connect every step back to the
requirements and decisions that justify it.

### 3. A companion, not a replacement

FORGE supports the developer's judgement. It should explain its reasoning,
surface trade-offs, and leave decisions with the developer, rather than
presenting outputs as unquestionable answers.

### 4. The whole journey, in order

Ideas become products through stages — discovery, requirements, architecture,
roadmap, implementation, learning. FORGE should support that sequence and
make progress through it visible, instead of optimising for a single step
(code) at the expense of the rest.

### 5. Learn continuously

Building software is also how developers learn. FORGE should help users
understand *why* choices were made and what to carry forward, so each project
makes the next one better.

### 6. Honest about maturity

Planned is planned, proposed is proposed, and shipped is shipped. FORGE
documentation and communication must never present a future intention as an
existing feature.

### 7. Open by default

FORGE is an open-source project. Its documentation, decisions, and code
should be developed in the open, under the license recorded in
[LICENSE](../../LICENSE), so that contributors can understand and improve the
whole product.

## How to use this document

- When proposing a feature or decision, state which principles it follows
  and acknowledge any it tensions against.
- If a proposal conflicts with a principle, that conflict should be
  discussed explicitly — and, if the principle itself should change, a
  decision record should say so.
- Principles marked proposed here become confirmed only when the repository
  owner approves them and the change is recorded.

## Open questions

- Should any principle be added, removed, or reworded before first release?
- How will these principles be turned into review criteria for contributions?

## Where these principles are applied

[mentor-experience.md](mentor-experience.md) turns principles 2, 3 and 5 into
testable mentor behaviour, and
[requirements.md](requirements.md#3-non-functional-requirements) turns
principle 6 into interface honesty requirements. The principles remain
**proposed**; those documents inherit that status.
