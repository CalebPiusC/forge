# FORGE brand artwork

The identity imagery for FORGE: the primary artwork, the README banner and the
GitHub social preview.

**Status:** **approved** by the repository owner on 2026-12-06. The artwork is
the identity imagery for the repository front page and social preview. It is
imagery only: it changes no design token, no component and no architecture
decision, and the application UI does not reference it.

- The tagline and monochrome direction come from
  [ADR-0029](../../docs/decisions/0029-brand-monochrome-and-tagline.md).
- The graphic language follows
  [design-direction §5](../../docs/brand/design-direction.md).
- Approved colour and type values remain owned by
  [Brand & UI Design Reference v1.0](../../docs/design/brand-ui-reference.md).

## The artwork

![The FORGE mark: a structure mid-transformation, drawn as a wireframe on the left and resolving into a machined solid on the right](forge-brand-artwork.png)

The image is a single structure caught between two states. On the left it exists
only as construction lines — a wireframe, dashed dimension marks, registration
ticks: an idea, specified but unbuilt. Moving right, the same lines thicken and
resolve into a solid machined form with cut edges and a restrained brushed
finish. It is one object in the act of becoming a product, which is what the
tagline claims and what the platform does.

It is a **drawing of how something is built**, not a picture of it being hit.
No fire, no anvil, no sparks, no furnace — see
[brand-identity §7](../../docs/brand/brand-identity.md). The metallic treatment
is confined to the finished portion of the form, where it reads as material
rather than decoration, and it introduces no interface colour.

## Assets

| File                                 | Size        | Purpose                                              |
| ------------------------------------ | ----------- | ---------------------------------------------------- |
| `forge-brand-artwork.png`            | 1536 × 1536 | Primary artwork. Social posts, presentations, source |
| `forge-readme-banner.png`            | 2048 × 1024 | Repository front page, dark theme                    |
| `forge-readme-banner-light.png`      | 2048 × 1024 | Repository front page, light theme                   |
| `forge-social-preview.png`           | 1280 × 640  | GitHub social preview (Settings → Social preview)    |
| `_master/forge-brand-master-raw.png` | 1536 × 1536 | Untouched generated master                           |
| `build-brand-assets.sh`              | —           | Reproducible build for every file above              |

Colour is sRGB, 8-bit PNG. All four deliverables are black, white and neutral
grey; a chroma check over each file finds no pixel above a meaningful
saturation threshold and no blue bias. There is no electric blue anywhere in
the set, per ADR-0029.

### Why the banner has two versions

The brand requires that an asset work on both a black and a white background
([design-direction §8](../../docs/brand/design-direction.md)). GitHub's Markdown
renderer honours `prefers-color-scheme`, so the README can serve the correct one
to each reader instead of forcing one theme's artwork on everybody. Using the
`<picture>` element with a `(prefers-color-scheme: dark)` source and a light
`<img>` fallback, verified against
[GitHub's documentation](https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/quickstart-for-writing-on-github),
is the portable form of that.

The light banner is **not** an inverted copy. The artwork is re-tuned — gamma
and a light sharpen — because fine white construction lines on black survive
downsampling while the same lines as grey on white do not. The type colours are
chosen against white independently.

### Typography in the banner and social preview

The display text is set in **Geist Black, Regular and Mono**, rendered from the
same `.ttf` files the application ships, not drawn by the image model. This
keeps the banner to the approved family
([design-direction §4](../../docs/brand/design-direction.md)) and means the
wordmark is spelled and kerned deterministically rather than probabilistically.

The primary artwork itself contains **no text**. That is deliberate: a model
asked to draw a wordmark will produce something almost — but not exactly — the
real logotype, and an almost-correct logo is worse than none.

## Building

```bash
./assets/branding/build-brand-assets.sh
```

Requires ImageMagick 6 and the `geist` package already installed in the
workspace. The build is deterministic: two consecutive runs produce
byte-identical output.

The script does more than compose. It asserts:

- the field is genuinely black after the master is cleaned, by sampling four
  points away from the object — the grid must be gone, not merely dimmed;
- each output is exactly the stated pixel size;
- the type column cannot overflow into the artwork panel; if a font change
  made the tagline wider, the build fails rather than shipping a collision;
- the type block stays inside the canvas.

The master is cleaned with a 12% black-point lift. Measured on the source, the
blueprint grid sits at about 9% luminance and the construction strokes above
25%, so that value erases the grid completely while leaving every dashed guide
line intact. It is a measured threshold, not a taste setting, and it is
commented in the script.

`_master/forge-brand-master-raw.png` is the untouched model output. It is kept
so the delivered assets can be re-derived without regenerating the image, and
so a reviewer can see exactly what the model produced before any processing.

## Using the assets

**Do not** recolour them, add an accent, apply a gradient overlay, crop the
wordmark, or place the artwork on a coloured background. The set works because
it is monochrome.

**Do** use the primary artwork for social posts and presentations, point the
repository's social preview at `forge-social-preview.png`, and reference the
banner pair in the README with the `<picture>` element so each theme gets its
own file.

The README banner is referenced from the repository front page. The block to
use is recorded in
[`README.md`](../../README.md); the HTML comment there that explains why no
banner was shown has been replaced.

## What this artwork does not settle

Approval covers these images as **repository and marketing imagery**. It does
not resolve the following, which remain open:

| Open question                                                         | Where             |
| --------------------------------------------------------------------- | ----------------- |
| Logo variants — wordmark, mark, monochrome, favicon                   | Reference OQ2, I3 |
| Mascot artwork, poses and clear space                                 | Reference OQ1, I4 |
| Whether the metallic treatment is a token or imagery only             | ADR-0029 B2       |
| What carries focus and interaction now that there is no accent colour | ADR-0029 B1       |

The artwork is imagery, not a logo. A logotype drawn from it would be a
separate decision. None of these files is referenced by the application UI.
