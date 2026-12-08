<!--
Thanks for contributing to FORGE. Fill this in rather than deleting it: review
is much faster when the description answers these questions. See CONTRIBUTING.md
for the standards a pull request is expected to meet.
-->

## Summary

What changed, and why? Link the issue if there is one.

Closes #

## Type of change

- [ ] Feature
- [ ] Bug fix
- [ ] Documentation
- [ ] Maintenance / tooling
- [ ] Refactoring
- [ ] Tests only
- [ ] Visual or brand change (follows `docs/brand/design-direction.md`)

## How this was verified

State **honestly** what you ran and the result. Replace the placeholder with real
output or a real statement; do not leave it as-is.

```text
pnpm run format:check   # pass / fail / not run
pnpm run typecheck      # pass / fail / not run
pnpm run test           # pass / fail / not run
pnpm run test:scripts   # pass / fail / not run
pnpm run build          # pass / fail / not run
```

If something could not be run, say which and why. A truthful "not run, because
…" is acceptable; an unverified tick is not.

## Checklist

- [ ] The change is focused, and contains no unrelated work.
- [ ] Tests were added or updated (or this is documentation-only).
- [ ] Documentation was updated where behaviour, structure or conventions changed.
- [ ] Significant decisions are recorded in `docs/decisions/`, not only argued here.
- [ ] No secrets, credentials, tokens or local environment files are included.
- [ ] No new dependency was added without a stated reason.
- [ ] I have read and understood the full change submitted under my name.
- [ ] No AI agent is listed as a co-author (see `CONTRIBUTING.md`, "AI co-authorship").

## Visual changes

Complete only if this change affects appearance.

- [ ] It follows the approved brand values in `docs/design/brand-ui-reference.md`.
- [ ] It works in both white-on-black and black-on-white modes.
- [ ] Contrast meets WCAG AA, and colour is not the only signal for any state.
- [ ] It respects `prefers-reduced-motion` for any motion.
- [ ] Screenshots are attached, before and after, at more than one viewport.
- [ ] A significant redesign was proposed and approved in an issue first.

## Notes for reviewers

Anything reviewers should know: trade-offs, alternatives rejected, or areas
where you are unsure. Pointing at the part you are least confident about is
useful, not a weakness.
