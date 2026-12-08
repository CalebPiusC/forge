# FORGE brand identity

What FORGE is as a brand: what it stands for, who it is for, how it speaks, and
the single metaphor its name carries.

**Status:** proposed, pending owner approval. This document **extends**
[Brand & UI Design Reference v1.0](../design/brand-ui-reference.md), which
remains the authority on anything visual. Where the two differ, the reference
wins and this document says so.

**Read with:** [design-direction.md](design-direction.md) for the visual system,
and [the design reference](../design/brand-ui-reference.md) for approved values.

## 1. Purpose

FORGE exists so that a developer's idea becomes software that was **engineered**
rather than merely generated.

The distinction is the whole brand. Tools that generate code optimise for output.
FORGE optimises for understanding: what problem is being solved, what must be
true for the solution to work, what was decided and why, and what the developer
learned on the way. Software produced that way is easier to explain, change and
maintain — which is the actual difficulty of building software, and the one most
tools skip.

## 2. Positioning

FORGE is an open-source, AI-powered software engineering platform. It carries a
project from idea through discovery, requirements, architecture and planning into
implementation guidance, and it develops the developer along the way.

**What it is:**

- an engineering environment with an AI collaborator inside it;
- a structured process — stages, artefacts, decisions, traceability — that the
  AI operates within;
- a tool that keeps the developer in authority over every consequential choice.

**What it is not:**

- not a chatbot that happens to write code;
- not a code-generation wrapper around a model;
- not an autonomous agent that ships changes without a human deciding;
- not a replacement for the developer's judgement.

The positioning statement to quote:

> FORGE is an open-source AI-powered software engineering platform that shapes
> ideas into engineered software — discovery, requirements, architecture,
> planning and implementation guidance, with the developer in authority.

## 3. Intended audience

| Audience                                                       | What they need                                                            | Why FORGE fits                                                                                      |
| -------------------------------------------------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| **Intermediate developers and independent builders** (primary) | A process that keeps a new project from drifting into unmaintainable code | The staged journey is the product; the AI supplies the rigour they may lack in a first solo project |
| **Experienced engineers**                                      | Fast, structured capture of decisions before an implementation hardens    | Decision records and traceability, not hand-holding                                                 |
| **Learners** (welcome, not the launch segment)                 | To understand _why_, not just _what_                                      | Explanations at a chosen depth, attached to real artefacts                                          |

The launch segment is **intermediate developers and independent builders**, per
the founder-approved decision recorded in
[requirements §11.1](../product/requirements.md). Beginners are welcome; the
product is not designed around them, and the brand should not claim otherwise.

## 4. Personality

Six pairs. The left column is the target; the right column is the failure mode
each target is guarding against.

| FORGE is                                          | Not                                                    |
| ------------------------------------------------- | ------------------------------------------------------ |
| **Precise** — says exactly what it means          | Complicated — precise-sounding, hard to follow         |
| **Powerful** — capable of real engineering work   | Intimidating — implying the developer is not qualified |
| **Intelligent** — reasons about the problem       | Pretentious — performing sophistication                |
| **Minimal** — every element earns its place       | Generic — minimal to the point of having no identity   |
| **Approachable** — plain language, no gatekeeping | Childish — playful at the cost of credibility          |
| **Ambitious** — building something serious        | Overclaiming — promising what is not built             |

The middle three are the hardest and the ones reviewers should check hardest. A
developer tool earns trust by being _legible_, not by being impressive.

## 5. Values

1. **The developer decides.** The application proposes; it never approves on
   someone's behalf. This is a product rule before it is a brand rule.
2. **Evidence over assertion.** Decisions carry rationale. Claims carry sources.
   A feature described as working is one that runs.
3. **Correctness is not negotiable for presentation.** A demo that hides a
   failure is worse than a failure.
4. **Clarity is a form of respect.** Dense is fine; confusing is not.
5. **Built in the open.** The reasoning is in the repository: decisions,
   requirements, and the limits of what exists.

## 6. The metaphor

The name is a verb: to **forge** is to shape raw material into something that
holds under load.

```text
idea            raw material, unformed
requirements    the shape the material must take
architecture    the structure that carries the load
decisions       what was chosen, and why it will hold
implementation  the finished object, tested under stress
```

The metaphor is about **process and structure**, not about heat. Its value is
that it explains why the stages exist: you cannot forge by skipping the shaping.

**Use it as:** a sentence of positioning, a heading in an introduction, a way to
explain why requirements precede code.

**Do not use it as:** imagery. That is the next rule.

## 7. The metaphor is not the visual identity

**Explicit constraint.** Do not represent FORGE with literal fire, anvils,
hammers, sparks, blacksmiths, furnaces, molten metal or forge-workshop scenes.
Those images make the product look like a game or a hobby project, and they
communicate heat rather than engineering.

Where the metaphor appears visually at all, it is expressed as **structure and
precision**: geometric construction, technical grids, measured lines, blueprint
notation. A drawing of how something is built, not a picture of it being hit.

This is a brand rule, not a preference, and it exists because the obvious
interpretation of the name is the wrong one.

## 8. Tagline

**Approved primary tagline: _From an idea to an engineered product._**

Confirmed by the owner and recorded in
[ADR-0029](../decisions/0029-brand-monochrome-and-tagline.md).

| Context                | Line                                       |
| ---------------------- | ------------------------------------------ |
| **Primary — approved** | **From an idea to an engineered product.** |
| Repository one-liner   | Shaping ideas into engineered software.    |

_"Shape ideas into software."_ is **not** the primary tagline. It may appear as
supporting copy, but nothing should present the two as interchangeable, and it
must never displace the approved line on the banner, the social preview, or the
repository front page.

**Where not to use the tagline:** as a substitute for explaining what FORGE
does. It states an outcome, not a mechanism. A reader who only sees the tagline
should still understand FORGE builds software deliberately rather than
generating it.

## 9. Voice

| Trait                          | Sounds like                                     | Does not sound like                           |
| ------------------------------ | ----------------------------------------------- | --------------------------------------------- |
| Direct                         | "FORGE records why a decision was made."        | "FORGE revolutionises decision intelligence." |
| Specific                       | "Requirements link to the idea they came from." | "Powerful AI-driven synergy."                 |
| Honest about state             | "Not implemented yet."                          | Omitting that it is not implemented           |
| Calm                           | "This operation failed. Nothing was saved."     | "Oops! Something went wrong 😅"               |
| Technical without jargon walls | "SQLite, one local file."                       | "A polyglot persistence substrate."           |

**Person.** Second person for the developer ("your project"), third person for
the product ("FORGE records…"). Never "we" for the product; "we" is reserved for
the maintainers speaking about the project.

**Tense.** Present for what exists. Future or explicitly-labelled _planned_ for
what does not.

## 10. Communication principles

1. **Never claim a capability is available when it is specified.** Use
   _planned_, _specified_, _in progress_, or state the milestone.
2. **Say what it does not do.** A limitation stated up front costs less trust
   than one discovered later.
3. **Do not use AI as a value proposition by itself.** "AI-powered" describes a
   mechanism; the benefit is the engineering process it supports.
4. **No superlatives without a measurable.** "Fast" needs a number or it goes.
5. **Prefer the concrete example.** One real command output beats a paragraph.
6. **Respect the reader's time.** Short paragraphs, informative headings, no
   filler.

## 11. Visual identity at a glance

Approved values are owned by the
[design reference](../design/brand-ui-reference.md); summarised here so the
brand documents are readable without switching files.

| Element   | Approved value                                                         |
| --------- | ---------------------------------------------------------------------- |
| Base      | Black and white, with the greys between them                           |
| Accent    | **None approved** — monochrome; emphasis by weight, scale and contrast |
| Type      | Geist Sans (interface, headings, body); Geist Mono (code, identifiers) |
| Hierarchy | Weight, scale and contrast — not hue                                   |
| Modes     | Must work white-on-black and black-on-white                            |

Anything beyond this table — spacing, components, layout, imagery — is in
[design-direction.md](design-direction.md).

## 12. Identity decisions

Resolved by [ADR-0029](../decisions/0029-brand-monochrome-and-tagline.md):

| #   | Decision                                                    | Outcome                                                                                |
| --- | ----------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| I1  | Canonical tagline                                           | **Resolved** — _From an idea to an engineered product._ is the single approved tagline |
| I2  | Whether the banner's monochrome treatment fits the identity | **Resolved** — it does; the identity is now monochrome                                 |

Still open:

| #   | Question                                                                    | Blocked on                        |
| --- | --------------------------------------------------------------------------- | --------------------------------- |
| I3  | Which logo variants (wordmark, mark, monochrome) are committed to `assets/` | Open question 2 in the reference  |
| I4  | Mascot artwork, poses and clear space                                       | Open question 1 in the reference  |
| I5  | What carries interaction and focus now that there is no accent colour       | Design; ADR-0029 open question B1 |
| I6  | Whether the metallic treatment is a design token or imagery only            | Design; ADR-0029 open question B2 |
