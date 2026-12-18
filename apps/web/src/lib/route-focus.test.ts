import { describe, expect, it } from 'vitest'
import { focusRouteTarget, routeFocusTarget, type FocusRoot } from './route-focus'

/**
 * The rule for where focus lands after a client-side navigation.
 *
 * The defect this guards against: after following any link inside the
 * workspace, focus fell to `<body>`, because the link that was activated is
 * unmounted with the old page. These tests pin the choice of target. That the
 * browser then honours `focus()` is verified by hand, not here — there is no
 * DOM in this environment.
 */

interface FakeElement {
  name: string
  tabIndex: number
  attributes: Record<string, string>
  focusCalls: Array<FocusOptions | undefined>
  setAttribute(key: string, value: string): void
  focus(options?: FocusOptions): void
}

function element(name: string, tabIndex = -1): FakeElement {
  return {
    name,
    tabIndex,
    attributes: {},
    focusCalls: [],
    setAttribute(key, value) {
      this.attributes[key] = value
    },
    focus(options) {
      this.focusCalls.push(options)
    },
  }
}

function root(parts: {
  main?: FakeElement
  heading?: FakeElement
  byId?: Record<string, FakeElement>
}): FocusRoot {
  const ids: Record<string, FakeElement> = { ...parts.byId }
  if (parts.main) ids.main = parts.main

  return {
    getElementById: (id) => (ids[id] as unknown as HTMLElement | undefined) ?? null,
    querySelector: (selector) =>
      selector === '#main h1' && parts.heading
        ? (parts.heading as unknown as HTMLElement)
        : null,
  }
}

describe('routeFocusTarget', () => {
  it('chooses the page heading when there is no fragment', () => {
    const heading = element('h1')
    const target = routeFocusTarget(root({ main: element('main'), heading }), '')
    expect(target).toBe(heading)
  })

  it('falls back to <main> while a route has no heading yet', () => {
    // The loading state of the list routes has no <h1>.
    const main = element('main')
    expect(routeFocusTarget(root({ main }), '')).toBe(main)
  })

  it('prefers the element a fragment names over the heading', () => {
    const section = element('section')
    const target = routeFocusTarget(
      root({
        main: element('main'),
        heading: element('h1'),
        byId: { 'ai-provider': section },
      }),
      '#ai-provider',
    )
    expect(target).toBe(section)
  })

  it('uses the heading when the fragment names nothing on the page', () => {
    const heading = element('h1')
    const target = routeFocusTarget(root({ main: element('main'), heading }), '#gone')
    expect(target).toBe(heading)
  })

  it('decodes an escaped fragment before looking it up', () => {
    const section = element('section')
    const target = routeFocusTarget(
      root({ main: element('main'), byId: { 'a b': section } }),
      '#a%20b',
    )
    expect(target).toBe(section)
  })

  it('does not throw on a malformed fragment', () => {
    const heading = element('h1')
    const target = routeFocusTarget(root({ main: element('main'), heading }), '#%E0%A4%A')
    expect(target).toBe(heading)
  })

  it('returns null when the page has no <main>, rather than guessing', () => {
    expect(routeFocusTarget(root({}), '')).toBeNull()
  })
})

describe('focusRouteTarget', () => {
  it('makes a heading focusable by script, then focuses it without scrolling', () => {
    const heading = element('h1')
    focusRouteTarget(root({ main: element('main'), heading }), '')

    // -1: reachable by script, not a stop in the tab order.
    expect(heading.attributes.tabindex).toBe('-1')
    expect(heading.focusCalls).toEqual([{ preventScroll: true }])
  })

  it('leaves an element that is already focusable exactly as it is', () => {
    // Rewriting its tabindex to -1 would remove a real control from the tab order.
    const input = element('input', 0)
    focusRouteTarget(root({ main: element('main'), byId: { field: input } }), '#field')

    expect(input.attributes.tabindex).toBeUndefined()
    expect(input.focusCalls).toHaveLength(1)
  })

  it('does nothing when there is no target', () => {
    expect(focusRouteTarget(root({}), '')).toBeNull()
  })
})
