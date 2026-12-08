# 0029 — Brand direction: monochrome accent, and one canonical tagline

- **Status:** Accepted — founder-confirmed on 2026-12-06
- **Date:** 2026-12-06
- **Amends:** [Brand & UI Design Reference v1.0](../design/brand-ui-reference.md),
  §2 (accent colour) and §"Tagline"
- **Supersedes:** the electric-blue accent value and the supporting tagline
  wording previously recorded as approved
- **Related:** ADR-0022, ADR-0023, ADR-0025, NFR-030, NFR-032
- **Changes:** NFR-032 in [requirements.md §3.4](../product/requirements.md#34-accessibility)
  is restated — see §5
- **Scope:** brand, design and **requirements** documentation. Application
  implementation is deferred and the UI is frozen; see §4.

## Context

Brand & UI Design Reference v1.0 approved two values that the owner has now
revisited:

1. **Accent colour.** v1.0 approved electric blue `#536DFE` as the single
   accent, reserved for interaction and state. In review the owner directed a
   monochrome identity instead: black, white, charcoal and neutral greys, with
   restrained metallic detail where appropriate.
2. **Tagline.** This repository's branding work had adopted _"Shape ideas into
   software."_ as a working headline. The owner has confirmed the v1.0 line,
   _"From an idea to an engineered product."_, as the single approved tagline.

The design reference states that an approved value "requires the owner's
approval, recorded in [docs/decisions](../decisions/README.md)". This record is
that approval. It exists so the repository has one authoritative account of the
change, rather than documentation that quietly contradicts the code.

## Decision

### 1. The accent is monochrome

The approved palette is black, white, charcoal and neutral greys. There is **no
bright accent colour**, and specifically **`#536DFE` is no longer the approved
accent**.

| Role      | Approved                                                                       |
| --------- | ------------------------------------------------------------------------------ |
| Base      | Black and white                                                                |
| Structure | Charcoal and the neutral grey ramp                                             |
| Accent    | **None approved.** Emphasis comes from weight, scale, contrast and rule weight |
| Metallic  | Permitted as restrained detail in brand imagery, not as an interface colour    |

**What replaces the accent's function.** The accent previously distinguished
two things: interactive state (focus rings, interactive borders) and decoration.
Interaction and state must now be carried by means that survive a monochrome
palette — weight, fill inversion, rule weight, and underline. This is a design
decision for whoever implements it, not one taken here; see §4.

### 1a. Electric blue is prohibited

**Electric blue `#536DFE` is not the approved FORGE brand accent and must not be
used as one.** It was approved in Brand & UI Design Reference v1.0 and has been
superseded by this record.

Concretely, this prohibits:

- presenting `#536DFE` as the brand accent in documentation, decks, the
  marketing site, or new artwork;
- using it in new components, or reintroducing it under another token name;
- describing it as "the accent" in any future discussion.

**It does not prohibit the existing token from existing.** `--forge-accent` is
still in `packages/ui/src/tokens.css`, because removing it is a UI change that
this record does not authorise. See §4.

**No new bright accent colour may be introduced without a further record.** A
substitute accent would be the same decision, made badly, without the review.

### 2. One tagline

**Approved primary tagline: _From an idea to an engineered product._**

_"Shape ideas into software."_ is **not** the primary tagline and must not be
presented as one. It may appear as supporting copy, if it appears at all, but
nothing in the repository should present the two as interchangeable.

### 3. Personality and visual direction

Confirmed, and consistent with what the brand documents already state:

- Precise, not complicated. Powerful, not intimidating. Intelligent, not
  pretentious. Minimal, not generic. Open and approachable.
- Industrial engineering combined with a premium modern developer-tool identity.
- Technical grids, geometric structures, architectural references and strong
  typography are welcome.
- Generic AI aesthetics are out: neural nodes, glowing brains, particle fields.
- Excessive blacksmith imagery is out: fire, anvils, hammers, sparks.

### 4. Implementation is deliberately not part of this decision

**The application UI is frozen.** This record changes the approved _direction_;
it does not change a single rendered pixel. The following still contain the old
value and must be updated in a separately reviewed, owner-approved change:

| Location                                  | Contains                                     | Why not changed here                                                   |
| ----------------------------------------- | -------------------------------------------- | ---------------------------------------------------------------------- |
| `packages/ui/src/tokens.css`              | `--forge-accent: #536dfe` and two companions | Design tokens are UI. Changing them restyles the application.          |
| `apps/web/src/app/projects/[id]/page.tsx` | A 2 px `var(--forge-accent)` left border     | A visual change to a page.                                             |
| `apps/site/src/app/site.css`              | `background: var(--forge-accent)`            | A visual change to the marketing site.                                 |
| `packages/ui/src/tokens.css`              | `--forge-focus-color: var(--forge-accent)`   | The focus ring. **See below.**                                         |
| `docs/product/requirements.md`            | NFR-032 named `#536DFE`                      | **Changed by §5** — the requirement was restated; no code was touched. |

**The focus ring is the substantive risk in this change.** Under ADR-0021 the
application is local-first and single-user, but it is still keyboard-operable
and NFR-030 requires a 3:1 contrast focus indicator. Removing the accent
removes the focus colour. Whatever replaces it must meet 3:1 against both the
page surface and the component it surrounds. **A monochrome accent is not
automatically an accessible one**, and this was not evaluated here.

### 5. NFR-032 is restated, not withdrawn

NFR-032 named one specific colour: _"The accent `#536DFE` is not used for
normal-size text on white"_, justified by its measured 4.21:1 contrast. With the
accent superseded, a requirement describing only that colour no longer says
anything about the product.

**It is restated rather than deleted**, because requirement identifiers are
never reused and a withdrawn requirement must be marked rather than removed
([requirements.md, preamble](../product/requirements.md)).

|            | Original NFR-032                     | Restated NFR-032                                      |
| ---------- | ------------------------------------ | ----------------------------------------------------- |
| Kind       | Brand assertion + accessibility rule | Accessibility rule, generalised                       |
| Scope      | One named colour                     | Every colour pair used for text, focus or interaction |
| Test       | That accent is not used on white     | Every pair is measured against NFR-030's ratios       |
| Assumption | That the accent is the only risk     | None — no colour is exempt, including monochrome      |

**The accessibility requirement was strengthened, not weakened.** The original
rule was satisfied by not using one colour in one place. The restatement
requires a measurement for whatever carries text, focus or interactive
boundaries — which is what stops a monochrome palette from being waved through
on the assumption that grey text on white must be fine.

**What was explicitly preserved:**

- **NFR-030 is unchanged.** WCAG 2.2 AA, 4.5:1 for text, 3:1 for UI components
  and focus indicators.
- **Focus indicators are not removed or weakened.** NFR-031 (keyboard
  operability) and NFR-030's 3:1 focus requirement both stand. The visual
  carrier of focus is undecided (open question B1), but the requirement that a
  visible, high-contrast focus indicator exists is not.
- **No claim that the implementation complies.** The shipped tokens still use
  `#536DFE`; the frozen surfaces have not been re-verified against the restated
  requirement.

**This is a requirements change, and it is recorded as one.** It does not
authorise any change to `packages/ui`, `apps/web` or `apps/site`.

## Alternatives considered

- **Change the tokens now, since the direction is decided.** Rejected. It
  restyles the application and the marketing site, which the UI freeze forbids,
  and it would put an unapproved visual change in front of reviewers as a
  presumed brand fix.
- **Keep `#536DFE` and treat this as a preference.** Rejected: the owner
  directed otherwise, and the reference's own rule is that a change needs an
  approval on record.
- **Choose a monochrome accent value here.** Rejected. Selecting the
  replacement for the focus ring is a design decision with an accessibility
  obligation, and it belongs with the implementation.

## Consequences

**Becomes easier**

- The identity has one unambiguous description across README, vision, overview
  and brand documents.
- A future UI change has a recorded decision to implement against, rather than
  a contradiction to resolve.
- The repository no longer claims an approved value that the owner has rejected.

**Becomes harder**

- **The repository is temporarily inconsistent.** Code says `#536DFE`; the
  approved direction says monochrome. ADR-0028 already faced this and recorded
  the state model without building the components; this is the same pattern.
- The next UI increment inherits an accessibility question it did not ask for:
  what carries focus and interactive state in a monochrome interface.
- NFR-032 has been restated (§5). The _requirement_ is now consistent; the
  _implementation_ is still stale, and the next UI task inherits measuring the
  frozen surfaces against it.

**Constraints**

- No new bright accent without a superseding record.
- No UI change on the strength of this record alone.
- The tagline is fixed. Any new tagline is a brand decision, not a copy edit.

## Open questions

| #   | Open                                                                       | Blocked on                                    |
| --- | -------------------------------------------------------------------------- | --------------------------------------------- |
| B1  | What carries interactive state and focus in a monochrome palette?          | Design; must satisfy NFR-030 at 3:1           |
| B2  | Is the metallic treatment a token, or imagery only?                        | Design                                        |
| B3  | Does the marketing site adopt the monochrome treatment in the same change? | Follows B1                                    |
| B4  | ~~How is NFR-032 restated once `#536DFE` is gone?~~ **Resolved in §5.**    | Decisions recorded; implementation follows B1 |
