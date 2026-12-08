# packages/ui — design tokens and shared components

> **Status: implementing a superseded accent.** These tokens still contain the
> electric blue accent `#536DFE`. The approved brand direction is now
> monochrome ([ADR-0029](../../docs/decisions/0029-brand-monochrome-and-tagline.md));
> the tokens have **not** been updated because the UI is frozen. Do not treat
> `--forge-accent` as approved brand direction, and do not change it without an
> approved UI task.

Design tokens implementing the
[FORGE Brand & UI Design Reference](../../docs/design/brand-ui-reference.md).

## Contents

| Path             | Purpose                                                                                                   |
| ---------------- | --------------------------------------------------------------------------------------------------------- |
| `src/tokens.css` | The design tokens: monochrome ramp, `#536DFE` accent, 4 px spacing scale, typefaces, radii, focus, motion |
| `src/cn.ts`      | Conditional class-name helper                                                                             |

## Rules

- **Components never fetch data.** Data lives in applications; this package renders.
- **No colour outside the approved palette.** The committed accent marks interaction and state; it is not decoration. It is scheduled for removal — see the status note above.
- **Focus is never removed.** Every interactive element keeps a visible focus ring (`--forge-focus-*`).
- **Contrast is measured, not assumed.** `#536DFE` on white is 4.21:1, so the accent is not used for normal-size body text (NFR-032). Under the restated NFR-032 this applies to every colour pair, including whatever replaces the accent — monochrome is not automatically compliant.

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
