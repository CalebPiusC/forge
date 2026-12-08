# Brand

The brand of FORGE: what it stands for, how it looks, how it speaks.

## Status

**The brand identity is specified, not implemented.** These documents describe
an intended direction for review. The application UI is frozen for this work:
no page, component, layout, colour, typeface, animation or style has been
changed, and none should be changed on the strength of these documents alone.

## Contents

| Document                                                 | Contains                                                                                                               | Authority                             |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| [Design Reference v1.0](../design/brand-ui-reference.md) | Approved colours, typography, mascot rules, marketing/application split                                                | **Authoritative** for approved values |
| [brand-identity.md](brand-identity.md)                   | Purpose, positioning, audience, personality, values, voice, tagline, the forge metaphor                                | Proposed; extends the reference       |
| [design-direction.md](design-direction.md)               | Visual principles, colour and type in practice, graphic language, layout, accessibility, future UI contribution policy | Proposed; extends the reference       |

Where a proposed document and the design reference disagree, **the reference
wins**. Disagreements are recorded rather than quietly resolved; see below.

## Approved values

Approved in Brand & UI Design Reference v1.0 and not open for reinterpretation:

- Black and white base with charcoal and the neutral greys between them.
- **No accent colour.** Monochrome only, per
  [ADR-0029](../decisions/0029-brand-monochrome-and-tagline.md); the electric
  blue `#536DFE` accent is superseded.
- Restrained metallic detail in brand imagery — a texture, not an interface
  colour.
- Geist Sans and Geist Mono only. No third display face.
- Hierarchy by weight, scale and contrast — not by hue.
- A working marketing/application split: marketing pages never embed live
  product chrome that implies unimplemented features.
- Mascot usage rules as recorded in the reference.

## Open items

| #   | Open                                                                           | Owner                |
| --- | ------------------------------------------------------------------------------ | -------------------- |
| 1   | What carries focus and interactive state with no accent colour (must meet 3:1) | Design — ADR-0029 B1 |
| 2   | Whether the metallic treatment is a token or imagery only                      | Design — ADR-0029 B2 |
| 3   | Canonical brand asset directory                                                | Owner                |
| 4   | Logo variants to be committed                                                  | Owner                |
| 5   | Mascot artwork and poses                                                       | Owner                |
| 6   | Spacing scale values                                                           | Design               |
| 7   | Semantic status colours                                                        | Design               |
| 8   | Corner radii and elevation                                                     | Design               |

Details: [brand-identity §12](brand-identity.md#12-identity-decisions)
and [design-direction §10](design-direction.md#10-what-is-not-decided).

## Assets

**Canonical location: `assets/branding/`.** Two directories exist:

| Directory          | Purpose                                                        | Status                          |
| ------------------ | -------------------------------------------------------------- | ------------------------------- |
| `assets/branding/` | **All identity imagery** — logo, README banner, social preview | **Artwork committed, approved** |
| `assets/mascot/`   | The mascot specifically                                        | README only                     |

`assets/branding/README.md` already defines its own scope as "logo files and any
other identity assets", which includes the banner and the social preview. The
separate `assets/brand/` directory proposed earlier in this work has been
dropped: it duplicated that scope, and nothing had to be moved.

Front-page imagery lives in `assets/branding/`:

| File                            | Size        | Status                                |
| ------------------------------- | ----------- | ------------------------------------- |
| `forge-brand-artwork.png`       | 1536 × 1536 | **Approved 2026-12-06**               |
| `forge-readme-banner.png`       | 2048 × 1024 | **Approved 2026-12-06** (dark theme)  |
| `forge-readme-banner-light.png` | 2048 × 1024 | **Approved 2026-12-06** (light theme) |
| `forge-social-preview.png`      | 1280 × 640  | **Approved 2026-12-06**               |

The artwork was **generated** rather than supplied: the source is a generated
image, kept unmodified in `assets/branding/_master/`, with the banner and social
preview composited from it by a checked-in build script so the typography is
real Geist rather than model-drawn lettering. It was approved by the owner on
2026-12-06. It sets no token and changes no UI.

Full description, dimensions and the build process:
[`assets/branding/README.md`](../../assets/branding/README.md).

## Decisions recorded

Resolved by [ADR-0029](../decisions/0029-brand-monochrome-and-tagline.md)
(founder-confirmed, 2026-12-06):

1. **Tagline.** _From an idea to an engineered product._ is the single approved
   tagline. _"Shape ideas into software."_ is not a primary tagline.
2. **Accent colour.** The identity is monochrome. `#536DFE` is superseded, and no
   bright accent is approved. This changed a v1.0 value, so it was recorded as a
   decision rather than edited quietly.
3. **Implementation is deferred.** The design tokens and the surfaces that use
   them still contain `#536DFE`. The UI is frozen: changing them restyles the
   application and is a separate, owner-approved change. See
   [ADR-0029 §4](../decisions/0029-brand-monochrome-and-tagline.md).

Still open:

- **The focus and interaction colour.** With no accent, something must carry
  focus. It must meet the 3:1 requirement in NFR-030. ADR-0029 open question B1.

## Using the brand

- Read the documents before producing anything public-facing.
- Do not introduce a new accent colour, typeface or logo without a decision.
- Do not use literal fire, anvils or sparks (see
  [brand-identity §7](brand-identity.md)).
- Do not describe planned work in the present tense.
- For UI changes, follow the
  [future UI contribution policy](design-direction.md#future-ui-contribution-policy).
