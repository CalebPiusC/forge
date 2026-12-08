# FORGE Brand & UI Design Reference

This document is the authoritative in-repository summary of the approved
**FORGE Brand & UI Reference v1.0**. It records the agreed visual direction
and how it applies to the repository, and separates what is **approved** from
what is still an **implementation recommendation** or an **open question**.

## How to read this document

| Marker | Meaning |
| --- | --- |
| **Approved** | Agreed in Brand & UI Reference v1.0. Treat as a constraint: any change requires the owner's approval, recorded in [docs/decisions](../decisions/README.md). |
| **Recommended** | Implementation guidance derived from the approved direction. Practical, but may be refined as UI work begins. |
| **Open** | Not yet decided. Do not implement as if settled, and do not invent a value. |

The v1.0 reference is approved. Where v1.0 specified a value, this document
repeats it exactly. Where v1.0 did not specify a value, this document says so
rather than filling the gap.

## Status

| | |
| --- | --- |
| Brand & UI Reference v1.0 | Approved |
| Visual identity, typefaces | Approved — recorded below |
| Accent colour | **Amended** — monochrome, per [ADR-0029](../decisions/0029-brand-monochrome-and-tagline.md); `#536DFE` superseded |
| Spacing system | Approved as a systematic spacing system; step values are recommended below pending confirmation |
| Component guidelines, navigation, marketing/application split, mascot usage | Approved as direction; detailed specifications recorded below as recommendations |
| Logo and mascot asset files | Open — not yet committed to `assets/` |
| Implementation | Partially implemented — application shell and project views exist; see the [roadmap](../roadmap.md) |

## Approved brand identity

- **Name:** FORGE
- **Tagline:** From an idea to an engineered product. _Confirmed as the single
  approved tagline by [ADR-0029](../decisions/0029-brand-monochrome-and-tagline.md)._
  "Shape ideas into software" is **not** a primary tagline.
- **Positioning:** An open-source, AI-powered software engineering companion
  that helps developers transform ideas into properly engineered software
  through discovery, requirements, architecture, roadmaps, implementation
  guidance, and continuous learning.

## Approved visual identity

### 1. Black and white identity

**Approved.** FORGE's visual identity is black and white at its core. Black,
white, and the greys between them carry the interface: structure, hierarchy,
surfaces, text, and borders.

Consequences, applied as rules:

- No decorative colour outside the approved accent. Illustrations, icons, and
  charts use the monochrome scale plus the accent, not an additional palette.
- Hierarchy is expressed through weight, scale, and contrast — not hue.
- The identity must work in pure black on white and in pure white on black.
  Any asset that only works in one mode is incomplete.

### 2. Accent colour

> **Amended by [ADR-0029](../decisions/0029-brand-monochrome-and-tagline.md)
> (founder-confirmed, 2026-12-06).** The owner has directed a **monochrome**
> identity — black, white, charcoal and neutral greys, with restrained metallic
> detail in imagery. **`#536DFE` is no longer the approved accent, and no bright
> accent colour is approved.**
>
> The subsection below is preserved unedited because an approved value is not
> deleted, only superseded. Read it as historical.
>
> **Implementation is deferred.** The tokens in `packages/ui/src/tokens.css`
> still contain `#536DFE`; the UI is frozen and no restyling was done under this
> amendment. What carries interaction and focus in a monochrome interface is
> open question B1 in ADR-0029, and it has an accessibility obligation attached.

**Superseded (electric blue accent) — kept for context.** The single accent
colour was electric blue:

| Token | Value |
| --- | --- |
| Accent / electric blue | `#536DFE` |

Rules for its use:

- The accent marks **interaction and state**: primary actions, selection,
  focus indicators, active navigation, links, and progress.
- It is an accent, not a background wash. Large filled accent surfaces are
  avoided; the monochrome base stays dominant.
- One accent can carry meaning only if it stays scarce. Do not use
  `#536DFE` for decoration or emphasis that is not interactive or stateful.

### 3. Typography

**Approved.** FORGE uses the Geist type family.

| Face | Role |
| --- | --- |
| **Geist Sans** | Interface text, headings, body copy, labels, and navigation |
| **Geist Mono** | Code, identifiers, file paths, terminal output, and tabular/numeric data |

Rules:

- Geist Sans and Geist Mono are the only typefaces for product UI and
  marketing surfaces. Do not introduce a third face for display or brand
  copy.
- Geist Mono signals "this is literal, exact content" — code, paths,
  commands, identifiers. It is not used for body copy.
- Both faces ship as variable fonts from a single family; licensing and
  self-hosting are settled at implementation time (see Open questions).

## Approved spacing system

**Approved:** FORGE uses a systematic spacing scale rather than ad-hoc
margins. Spacing is a design decision expressed through tokens, so layouts do
not drift between screens.

**Recommended:** implement the scale on a **4 px base unit** with the
following steps. These values are a starting proposal for owner confirmation,
not a v1.0-specified set:

| Token (proposed) | Value | Typical use |
| --- | --- | --- |
| `space-1` | 4 px | Hairline separation, icon-to-label |
| `space-2` | 8 px | Inside compact controls |
| `space-3` | 12 px | Control groups |
| `space-4` | 16 px | Default gap, card padding (compact) |
| `space-6` | 24 px | Card padding, section internals |
| `space-8` | 32 px | Group separation |
| `space-12` | 48 px | Section separation |
| `space-16` | 64 px | Page-level blocks |
| `space-24` | 96 px | Marketing section spacing |

Rules:

- Use tokens, never raw pixel values, in components.
- Spacing is applied consistently for the same relationship (for example,
  label-to-field is always `space-2`).
- Layout gaps and internal padding scale with viewport only at defined
  breakpoints — not continuously — so rhythm stays predictable.

## Approved component guidelines

**Approved direction:** components are monochrome by default, use the accent
only for interaction and state, and are built once in `packages/ui` so
`apps/web` does not re-implement them.

**Recommended** conventions for the component library:

| Element | Convention |
| --- | --- |
| Primary action | Black fill with white text in light mode; white fill with black text in dark mode. The accent is reserved for focus, active state, and links — not for every button. |
| Secondary action | Transparent surface, 1 px border in the neutral scale, text in foreground colour. |
| Focus | A visible focus ring is mandatory on every interactive element, in the accent colour, at least 2 px, with offset so it is not clipped. Focus must never be removed without a replacement. |
| Borders | 1 px, drawn from the neutral scale; borders define structure, shadows do not. Elevation is expressed through borders and contrast rather than blur. |
| Code and data | Geist Mono, monochrome surface with a subtle neutral background, no syntax rainbow — token colouring is limited and never introduces colours beyond the approved palette. |
| Status | Do not invent semantic colours. Distinguish status by label, icon, and weight in the monochrome scale; if colour is required, it is an open question, not a default. |
| Density | Default density is comfortable (16 px control height increments via the spacing scale); compact variants are opt-in, not the default. |
| Motion | Short, functional transitions only (state changes, reveals). No decorative animation; respect `prefers-reduced-motion`. |

Any component that introduces a new colour, radius, or shadow value outside
this document requires an update to this reference first.

## Approved navigation direction

**Approved direction:** navigation reflects the engineering journey FORGE
supports. A user should always be able to see where they are in the
discovery → requirements → architecture → roadmap → build → learn sequence,
and move between stages without losing context.

**Recommended** structure:

- **Marketing surface** — a single top bar: wordmark, product, docs, GitHub,
  and one primary call to action. No stage navigation.
- **Application surface** — a persistent left rail listing the project's
  journey stages in order, with the current stage marked by the accent and a
  state indicator (not started, in progress, complete). A top bar holds the
  project switcher, search, and account controls.
- Navigation never hides a completed stage behind a collapsed menu; the
  journey is the primary mental model and stays visible.
- Breadth is not depth: the rail lists stages, not every document, so the
  structure survives growth.

## Approved marketing vs application distinction

**Approved:** the marketing surface and the application surface are
deliberately different in tone, and must not be merged into one layout.

| | Marketing | Application |
| --- | --- | --- |
| Purpose | Explain FORGE and convert interest into use | Do engineering work |
| Layout | Generous whitespace, large type, editorial rhythm | Dense, consistent, predictable |
| Colour | Black and white with restrained accent highlights | Monochrome with accent reserved for interaction and state |
| Type | Geist Sans display sizes, occasional Geist Mono for code samples | Geist Sans at UI sizes; Geist Mono for content |
| Motion | Allowed for narrative emphasis, reduced-motion safe | Functional only |
| Mascot | May appear, sparingly, as brand personality | Not used as a UI element |

Rules:

- Marketing pages never embed live product chrome that implies unimplemented
  features.
- Application screens do not adopt marketing-scale typography or hero
  spacing; density is a feature of the product surface.
- Both surfaces share the same tokens, typefaces, and accent so they read as
  one brand.

## Approved mascot usage guidelines

**Approved direction:** FORGE has a mascot as part of its brand personality,
and its use is restrained. The mascot is never the logo, never a required UI
element, and never a substitute for clear writing.

Rules:

- The mascot appears in marketing and community contexts: landing pages,
  documentation illustrations, release notes, onboarding, and empty states.
- The mascot does not appear inside working application UI where it could be
  mistaken for state, and it does not replace icons or status indicators.
- The mascot is not redrawn, recoloured, or given expressions that contradict
  the approved artwork.
- The mascot never carries text or claims; product statements belong to the
  interface, not the character.
- Accessibility: any mascot illustration is decorative — it carries an empty
  `alt` unless it conveys information, in which case it needs a text
  alternative.

**Open:** the mascot artwork itself has not been approved or committed.
`assets/mascot/` stays empty until the approved files are added, and this
section gains specific usage notes (poses, clear space, sizes) at that time.

## Implementation recommendations

These are practical notes for the UI work ahead. They are not v1.0 decisions
and may change.

### Accessibility and contrast

Measured contrast of the approved accent (WCAG 2.1 relative luminance):

| Combination | Ratio | Implication |
| --- | --- | --- |
| `#536DFE` on `#FFFFFF` | 4.21:1 | Passes only for large text (≥ 18.66 px bold / 24 px regular) and for non-text UI components such as focus rings and borders. **Not sufficient for normal-size body text.** |
| `#536DFE` on `#000000` | 4.99:1 | Passes AA for normal text. |
| Black on white | 21:1 | Default text pairing. |

Recommended consequences:

- Use monochrome text for body copy; use the accent for interactive text
  only where it meets contrast (for example, links on dark surfaces, or
  large-size links on light surfaces).
- On light surfaces, pair accent-coloured links with underline or another
  non-colour affordance so meaning is never conveyed by colour alone.
- Target WCAG 2.2 AA for the application and marketing surfaces, including
  3:1 for focus indicators and UI component boundaries.

### Proposed tokens

A starter token set for `packages/config` and `packages/ui`, subject to
confirmation:

```text
colour.base.0    #FFFFFF
colour.base.950  #000000
colour.neutral.* monochrome ramp (values to be derived, no hue)
colour.accent    #536DFE
font.sans        Geist Sans
font.mono        Geist Mono
space.*          4 px base scale (see spacing section)
radius.*         small, consistent increments — values open
focus.ring       accent, 2 px, 2 px offset
```

### Documentation of components

Each component added to `packages/ui` should document its states (default,
hover, focus, active, disabled, loading, error), its accessibility
behaviour, and the tokens it uses. A component without documented states is
not ready to merge.

## Open questions

1. **Mascot artwork** — where are the approved files, and what poses/sizes
   are approved?
2. **Logo files** — which variants (wordmark, mark, monochrome) must be
   committed to `assets/branding/`?
3. **Font delivery** — self-hosted Geist files versus a package/CDN; both
   require the licence to be recorded before shipping.
4. **Spacing step confirmation** — are the 4 px/8 px step values above the
   agreed scale?
5. **Semantic status colour** — if success/warning/error need colour beyond
   monochrome, which hues are approved? None are assumed here.
6. **Radii and elevation** — the v1.0 reference does not specify corner radii
   or shadow values; both need a decision before component work.
7. **Dark mode** — the identity supports it in principle (white on black);
   confirm whether dark mode ships with the first UI release.
