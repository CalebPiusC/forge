# packages/ui — design tokens and shared components

> **Status: monochrome, per ADR-0029.** The electric blue accent has been
> removed; the tokens now implement the approved black, white and neutral grey
> palette. The marketing site and the workspace shell consume these tokens
> directly.

Design tokens implementing the
[FORGE Brand & UI Design Reference](../../docs/design/brand-ui-reference.md).

## Contents

| Path             | Purpose                                                                                 |
| ---------------- | --------------------------------------------------------------------------------------- |
| `src/tokens.css` | The design tokens: monochrome ramp, 4 px spacing scale, typefaces, radii, focus, motion |
| `src/cn.ts`      | Conditional class-name helper                                                           |

## Rules

- **Components never fetch data.** Data lives in applications; this package renders.
- **No colour outside the approved palette.** Black, white and neutral greys only; state is carried by weight, rule and surface, not hue.
- **Focus is never removed.** Every interactive element keeps a visible focus ring (`--forge-focus-*`).
- **Contrast is measured, not assumed.** Neutral pairs in use meet NFR-032: `--forge-text-subtle` on white is 4.83:1, `--forge-text-muted` is 7.73:1, and inverse muted text is above 6:1 on black. Monochrome is not automatically compliant; re-measure any new pair.

## Consuming tokens

Import the stylesheet once in the application root:

```css
@import '@forge/ui/tokens.css';
```

Components currently style themselves with the custom properties directly.
When a component library is introduced, these variables become its theme source
rather than being redefined.

## What is deliberately missing

There is no component library yet, and no `Button`. An earlier draft of this
package contained one that emitted Tailwind utility classes — but Tailwind is
not installed, so the component would have rendered unstyled, and nothing
imported it. Shipping a component that looks broken is worse than shipping none.
The first real component should arrive with the screen that needs it, styled
with the tokens, and with a test.
