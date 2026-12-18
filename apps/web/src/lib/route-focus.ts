/**
 * Where keyboard focus should land after a client-side navigation.
 *
 * A full page load starts focus at the top of the document. A client-side
 * navigation does not: the link that was activated is unmounted with the old
 * page, and the browser drops focus to `<body>`, so a keyboard or screen-reader
 * user is left nowhere in particular. This picks the place to put them.
 *
 * In order: the element a `#fragment` names, the page's `<h1>`, then `<main>`
 * itself — the last resort while a route is still showing its loading state
 * and has no heading yet.
 *
 * The parameter is the two lookups this needs rather than a whole `Document`,
 * so the rule can be tested without a browser.
 */
export interface FocusRoot {
  getElementById(id: string): HTMLElement | null
  querySelector(selector: string): HTMLElement | null
}

export const MAIN_ID = 'main'

function fragmentId(hash: string): string {
  if (!hash.startsWith('#') || hash.length === 1) return ''
  try {
    return decodeURIComponent(hash.slice(1))
  } catch {
    // A malformed escape is not an element id; fall through to the heading.
    return ''
  }
}

export function routeFocusTarget(root: FocusRoot, hash: string): HTMLElement | null {
  const id = fragmentId(hash)
  const anchor = id ? root.getElementById(id) : null

  return anchor ?? root.querySelector(`#${MAIN_ID} h1`) ?? root.getElementById(MAIN_ID)
}

/**
 * Move focus to the route's target without scrolling: the router has already
 * positioned the page, and a second scroll would fight it.
 */
export function focusRouteTarget(root: FocusRoot, hash: string): HTMLElement | null {
  const target = routeFocusTarget(root, hash)
  if (!target) return null

  // Headings and sections are not focusable by default. `-1` makes them a
  // valid target for script without adding a stop to the tab order. An element
  // that is already focusable (tabIndex >= 0) is left exactly as it is.
  if (target.tabIndex < 0) target.setAttribute('tabindex', '-1')

  target.focus({ preventScroll: true })
  return target
}
