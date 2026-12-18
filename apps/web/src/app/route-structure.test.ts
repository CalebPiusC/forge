import { existsSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

/**
 * A structural guard for the HTTP status of a missing project.
 *
 * `loading.tsx` wraps a route segment in a Suspense boundary. With one in
 * place, Next sends the response headers — status 200 — as soon as the loading
 * fallback is ready, before the page has rendered. A page that then calls
 * `notFound()` gets the 404 *screen* inside a response that already said 200.
 * That was the defect: `/projects/<unknown id>` looked like a 404 and was
 * served as a success.
 *
 * The project routes can only discover that a project is missing by asking the
 * API, so no `loading.tsx` may sit above them — in their own folders or any
 * ancestor. This test fails the moment one is added, whether or not anyone
 * remembers why. The behaviour itself is checked against a running server in
 * `__tests__/integration/http-status.test.ts`.
 */

const APP_DIR = dirname(fileURLToPath(import.meta.url))

function pagesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) return pagesUnder(path)
    return entry === 'page.tsx' ? [path] : []
  })
}

/** Every folder from the page's own up to and including `app/`. */
function ancestors(pagePath: string): string[] {
  const dirs: string[] = []
  let dir = dirname(pagePath)
  for (;;) {
    dirs.push(dir)
    if (dir === APP_DIR) return dirs
    dir = dirname(dir)
  }
}

const isDynamic = (pagePath: string) =>
  relative(APP_DIR, pagePath)
    .split(sep)
    .some((segment) => segment.startsWith('['))

describe('route structure', () => {
  const pages = pagesUnder(APP_DIR)
  const dynamicPages = pages.filter(isDynamic)

  it('finds the project routes it is meant to protect', () => {
    // Guards the guard: if the routes move, this test must not pass vacuously.
    const routes = dynamicPages.map((page) =>
      relative(APP_DIR, dirname(page)).split(sep).join('/'),
    )

    expect(routes.sort()).toEqual([
      'projects/[id]',
      'projects/[id]/architecture',
      'projects/[id]/decisions',
      'projects/[id]/mentor',
      'projects/[id]/requirements',
      'projects/[id]/reviews',
      'projects/[id]/roadmap',
    ])
  })

  it('has no loading.tsx above any route that can answer 404', () => {
    const offenders = dynamicPages.flatMap((page) =>
      ancestors(page)
        .map((dir) => join(dir, 'loading.tsx'))
        .filter((file) => existsSync(file))
        .map((file) => relative(APP_DIR, file).split(sep).join('/')),
    )

    expect([...new Set(offenders)]).toEqual([])
  })

  it('still gives the list routes a loading state', () => {
    // The fix moved the loading state; it must not have deleted it.
    expect(existsSync(join(APP_DIR, '(lists)', 'loading.tsx'))).toBe(true)
    expect(existsSync(join(APP_DIR, '(lists)', 'page.tsx'))).toBe(true)
    expect(existsSync(join(APP_DIR, '(lists)', 'projects', 'page.tsx'))).toBe(true)
  })
})
