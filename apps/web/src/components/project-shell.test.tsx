import { describe, expect, it } from 'vitest'
import { projectFixture, renderToHtml, textOf } from '@/test-support/render'
import { PROJECT_NAV_ITEMS } from './project-nav'
import { ProjectShell } from './project-shell'

/**
 * The frame every project surface shares: breadcrumb and surface navigation.
 *
 * The breadcrumb defects guarded here: the arrow was part of the link's name
 * ("leftwards arrow Projects"), and on every surface but the overview the
 * trail stopped at the project, with nothing marking where the reader was.
 */

const project = projectFixture({ name: 'Kitchen planner' })

function breadcrumb(html: string): string {
  return /<nav[^>]*aria-label="Breadcrumb"[^>]*>(.*?)<\/nav>/s.exec(html)?.[1] ?? ''
}

function currentItems(fragment: string): string[] {
  return [...fragment.matchAll(/<(\w+)[^>]*aria-current="page"[^>]*>(.*?)<\/\1>/gs)].map(
    (match) => textOf(match[2] ?? ''),
  )
}

describe('ProjectShell breadcrumb', () => {
  it('hides the decorative arrow from assistive technology', async () => {
    const html = await renderToHtml(
      <ProjectShell project={project} active="overview" eyebrow="Project" title="T">
        <p>content</p>
      </ProjectShell>,
    )
    const trail = breadcrumb(html)

    expect(trail).toContain('<span aria-hidden="true">← </span>')
    // The arrow must not appear anywhere it would be read.
    expect(trail.replace(/<span aria-hidden="true">.*?<\/span>/g, '')).not.toContain('←')
  })

  it('ends at the project on the overview', async () => {
    const html = await renderToHtml(
      <ProjectShell project={project} active="overview" eyebrow="Project" title="T">
        <p>content</p>
      </ProjectShell>,
    )

    expect(currentItems(breadcrumb(html))).toEqual(['Kitchen planner'])
  })

  it.each(PROJECT_NAV_ITEMS.filter((item) => item.key !== 'overview'))(
    'ends at the current surface on $label, with the project as a link',
    async ({ key, label }) => {
      const html = await renderToHtml(
        <ProjectShell project={project} active={key} eyebrow="Stage" title="T">
          <p>content</p>
        </ProjectShell>,
      )
      const trail = breadcrumb(html)

      expect(currentItems(trail)).toEqual([label])
      expect(trail).toContain(`href="/projects/${project.id}"`)
    },
  )
})

describe('ProjectShell surface navigation', () => {
  it.each(PROJECT_NAV_ITEMS)(
    'marks only $label as the current page',
    async ({ key, label }) => {
      const html = await renderToHtml(
        <ProjectShell project={project} active={key} eyebrow="Stage" title="T">
          <p>content</p>
        </ProjectShell>,
      )
      const nav = /<nav[^>]*aria-label="Project"[^>]*>(.*?)<\/nav>/s.exec(html)?.[1] ?? ''

      expect(currentItems(nav)).toEqual([label])
    },
  )

  it('renders exactly one top-level heading', async () => {
    const html = await renderToHtml(
      <ProjectShell project={project} active="roadmap" eyebrow="Stage" title="Roadmap">
        <p>content</p>
      </ProjectShell>,
    )

    expect(html.match(/<h1[\s>]/g)).toHaveLength(1)
  })
})
