# FORGE design direction

The intended visual feeling of FORGE, and the principles that produce it.

**Status:** proposed, pending owner approval. Extends
[Brand & UI Design Reference v1.0](../design/brand-ui-reference.md), which
remains authoritative for approved values. **This document specifies nothing
that is implemented.** The application UI is frozen; see §9.

## 1. The intended feeling

A precision instrument, not a poster.

Someone opening FORGE should feel that the tool was **built by people who care
how things are made**: measured spacing, deliberate type, nothing decorative
that does not carry information. The feeling is closer to a well-made drawing
instrument or a technical reference manual than to a consumer app.

Three words to hold on to: **measured, structural, quiet.**

And three to avoid: **loud, cosy, playful.**

## 2. Visual principles

1. **Structure over decoration.** Every line, border and rule expresses
   grouping or hierarchy. A rule that separates nothing is removed.
2. **Precision is visible.** Alignment is exact, spacing comes from a scale,
   and a 1 px inconsistency is a defect rather than a preference.
3. **Monochrome carries the interface.** Hierarchy comes from weight, size and
   contrast. Colour is not used to create hierarchy.
4. **The accent means something.** Electric blue marks interaction and state.
   If it appears anywhere else, it stops meaning anything.
5. **Density is a feature on the working surface.** The application is a tool,
   not a landing page. Marketing is generous; the product is efficient.
6. **Nothing moves without a reason.** Motion communicates a state change it
   could not otherwise show. It is never an entrance flourish.
7. **Restraint reads as confidence.** Space left empty is not space wasted.

## 3. Colour

**Approved** (Brand & UI Reference v1.0, §1–2). This section only restates and
applies it.

| Role           | Value                  | Use                                                                           |
| -------------- | ---------------------- | ----------------------------------------------------------------------------- |
| Base           | Black and white        | All structure, text, surfaces, borders                                        |
| Greys          | The scale between them | Secondary text, borders, disabled, surfaces                                   |
| Accent         | **None approved**      | Monochrome; see [ADR-0029](../decisions/0029-brand-monochrome-and-tagline.md) |
| Status colours | **Not approved**       | Open question 5 in the reference                                              |

Rules:

- **There is no accent colour.** [ADR-0029](../decisions/0029-brand-monochrome-and-tagline.md)
  supersedes the electric blue accent. Emphasis comes from weight, scale,
  contrast and rule weight.
- **Do not introduce a bright accent to fill the gap.** A substitute accent is a
  brand decision, not a design choice, and none is approved.
- **Metallic tones are a texture, never a palette.** A restrained metallic
  finish may appear in brand imagery (banner, social preview). It is not a UI
  colour and introduces no new token.
- **Interaction and state still need a visual carrier.** Without colour, focus
  and interactive state must be carried by inversion, rule weight, underline or
  outline. This is open question B1 in ADR-0029, and it carries an accessibility
  obligation — see §7.

### On the README banner

The supplied banner reference is monochrome, with a metallic geometric symbol
and no accent colour. Under the amended direction that is not merely consistent
— it is the whole palette. A banner using a bright accent now would contradict
[ADR-0029](../decisions/0029-brand-monochrome-and-tagline.md).

## 4. Typography

**Approved:** the Geist family.

| Face       | Role                                                            | Not for   |
| ---------- | --------------------------------------------------------------- | --------- |
| Geist Sans | Interface text, headings, body, labels, navigation              | —         |
| Geist Mono | Code, identifiers, file paths, terminal output, tabular numbers | Body copy |

- No third typeface for display or brand copy. The reference forbids it, and the
  banner keeps to the rule by using the approved family.
- Hierarchy through weight and size, not through introducing faces.
- Monospace signals _this is literal, exact content_. Using it for emphasis
  devalues the signal.

## 5. Graphic language

**Appropriate:**

- geometric structures and construction lines;
- technical grids and blueprint-inspired detail;
- architectural and structural diagrams;
- subtle construction marks: dimension lines, alignment ticks, registration
  marks;
- precise rules and measured spacing;
- restrained metallic texture in brand imagery only.

**Inappropriate:**

- generic AI imagery (neural nodes, glowing brains, particle fields);
- gradients used as decoration rather than depth;
- glow, lens flare, chromatic aberration;
- literal fire, anvils, hammers, sparks, blacksmiths (see
  [brand-identity §7](brand-identity.md));
- stock photography of people at laptops;
- decorative elements that communicate nothing.

The test for any graphic: **could you say what it means in one sentence?** If
not, it is decoration.

## 6. Layout

| Surface                  | Rhythm                                     | Notes                                   |
| ------------------------ | ------------------------------------------ | --------------------------------------- |
| Marketing (`apps/site`)  | Generous whitespace, large type, editorial | May use the mascot sparingly            |
| Application (`apps/web`) | Dense, consistent, predictable             | No marketing-scale type or hero spacing |

The split is **approved** (reference, §"Marketing vs application distinction")
and must not be merged. Marketing explains; the application does work.

- Spacing comes from the approved scale, not ad-hoc margins. (Step values are
  recommended, not confirmed — reference open question 4.)
- Alignment is to a grid, not to the eye.
- Reading width is bounded; full-width paragraphs are not used.

## 7. Accessibility

Accessibility is a requirement, not an enhancement.

- **Contrast** meets WCAG AA for body text. The reference records the approved
  contrast treatment; nothing here weakens it.
- **Colour is never the only signal.** Focus, selection and error states carry
  a second cue (border, weight, icon, text). With no accent colour this is no
  longer a preference but the only available mechanism.
- **Motion respects `prefers-reduced-motion`.** Any motion is functional and
  suppressible.
- **Typography scales.** Layout survives 200% zoom and larger base font sizes.
- **Meaning is never carried by colour alone** — which is also why the
  monochrome base is an accessibility asset, not only an aesthetic one.
- Decorative imagery carries empty `alt`; informative imagery needs a text
  alternative.

## 8. Visual consistency

- Tokens, not literals. A colour or spacing value in a component is a defect;
  it belongs in the token set.
- Both modes (white-on-black, black-on-white) are first-class. An asset that
  works in only one is incomplete.
- New surfaces inherit the existing token set before proposing anything new.

## 9. The UI is frozen

**The application UI is not being redesigned, and this document authorises no
change to it.**

This task documents an intended direction so future work has a reference. It
does not modify pages, components, layouts, colours, typography, styling,
animations or application assets. Brand documents describe; they do not
implement.

### Future UI contribution policy

1. **Existing UI stays unchanged unless a visual change is explicitly
   authorised.** Silence is not authorisation.
2. **Read the brand and design documents before proposing visual work.** A
   proposal that contradicts an approved value will be declined.
3. **Significant visual changes require an issue or proposal first** — not a
   pull request that arrives already built.
4. **A proposal explains the problem being solved**, not only the desired
   appearance. "It looks dated" is not a problem statement; "the stage
   navigation is unreadable at 200% zoom" is.
5. **Include screenshots or mockups where appropriate** — before and after, at
   more than one viewport.
6. **Preserve accessibility and usability.** You cannot trade contrast for
   elegance.
7. **Maintainer approval is required before implementing significant
   redesigns.** Approval to _implement_ follows approval of the _proposal_.

**This is a consistency policy, not a creativity ban.** New components, new
surfaces and improvements within the approved direction are welcome and expected.
The rule is that brand-level values (accent, typefaces, the monochrome base) are
decided once and not relitigated per pull request — while everything built _on_
those values is open to contribution.

## 10. What is not decided

Carried from the reference, plus one raised by this work:

| #   | Open                                            | Consequence                                                       |
| --- | ----------------------------------------------- | ----------------------------------------------------------------- |
| D1  | Spacing step values (4/8 px) unconfirmed        | Layout work should not treat them as final                        |
| D2  | Semantic status colours (success/warning/error) | Do not invent hues; use text and weight                           |
| D3  | Corner radii and elevation                      | Unspecified; do not establish a convention by accident            |
| D4  | Dark mode as the first release                  | Identity supports it; shipping is undecided                       |
| D5  | Logo and mascot asset files                     | `assets/branding/` and `assets/mascot/` stay empty until approved |
