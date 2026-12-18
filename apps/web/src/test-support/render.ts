import type { ReactElement } from 'react'
import { prerender } from 'react-dom/static'
import type { Project } from '@forge/types'

/**
 * Render a component tree to HTML on React's server renderer.
 *
 * `prerender` waits for async server components to settle, which the pages
 * here are, so the result is the complete markup a browser would receive. It
 * needs no DOM and no extra dependency: `react-dom` is already what the
 * application ships.
 *
 * What this cannot observe is behaviour: focus, key presses and state changes
 * do not exist in a string. Tests built on it assert the markup contract —
 * names, roles, attributes and wording — and nothing more.
 */
export async function renderToHtml(
  element: ReactElement,
  options: {
    /** Set when the render is expected to throw, to keep the log clean. */
    quiet?: boolean
  } = {},
): Promise<string> {
  const { prelude } = await prerender(
    element,
    options.quiet
      ? {
          onError() {
            // The caller asserts on the rejection; React need not also log it.
          },
        }
      : undefined,
  )
  const html = await new Response(prelude).text()
  // React separates adjacent text nodes with empty comments.
  return html.replace(/<!--.*?-->/g, '')
}

const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#x27;': "'",
  '&#39;': "'",
}

/** The text a reader would get: tags removed, whitespace collapsed. */
export function textOf(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(?:amp|lt|gt|quot|#x27|#39);/g, (entity) => ENTITIES[entity] ?? entity)
    .replace(/\s+/g, ' ')
    .trim()
}

/** A project as the API returns it. Override only what a test is about. */
export function projectFixture(overrides: Partial<Project> = {}): Project {
  return {
    id: '3f2b6c1e-8a4d-4f7b-9c2e-5d1a0b9e7c63',
    name: 'Kitchen planner',
    seedIdea: 'A tool that helps me plan meals from what is already in the fridge.',
    experienceLevel: null,
    currentStage: 'idea',
    createdAt: '2026-12-01T09:00:00.000Z',
    updatedAt: '2026-12-02T10:30:00.000Z',
    deletedAt: null,
    ...overrides,
  }
}
