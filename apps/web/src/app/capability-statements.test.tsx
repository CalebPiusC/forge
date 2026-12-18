import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Project } from '@forge/types'
import { loadProject, loadProjects } from '@/lib/api'
import { projectFixture, renderToHtml, textOf } from '@/test-support/render'
import DashboardPage from './(lists)/page'
import ProjectsPage from './(lists)/projects/page'
import NewProjectPage from './projects/new/page'
import ProjectPage from './projects/[id]/page'
import RequirementsPage from './projects/[id]/requirements/page'
import ReviewsPage from './projects/[id]/reviews/page'

/**
 * What the interface says this build can do.
 *
 * FORGE implements the project record and nothing else: no requirements, no
 * architecture, no decision log, no reviews, no mentor. The screens for those
 * stages are specifications. Review found sentences that described them as if
 * they worked — "every decision you record" on a build that records none.
 *
 * These tests pin the corrected wording. They are deliberately about meaning
 * rather than exact copy where that is possible: a sentence may be rewritten
 * freely, but it may not start claiming a capability that does not exist.
 */

vi.mock('@/lib/api', () => ({
  loadProjects: vi.fn(),
  loadProject: vi.fn(),
}))

class NotFoundSignal extends Error {}

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new NotFoundSignal('notFound() was called')
  },
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
  usePathname: () => '/',
}))

const project = projectFixture()
const params = Promise.resolve({ id: project.id })

function projectExists(value: Project = project) {
  vi.mocked(loadProject).mockResolvedValue({ data: value, unavailable: false })
}

/** The text of the element(s) carrying a class, in document order. */
function textByClass(html: string, className: string): string[] {
  const pattern = new RegExp(
    `<(\\w+)[^>]*class="[^"]*\\b${className}\\b[^"]*"[^>]*>(.*?)</\\1>`,
    'gs',
  )
  return [...html.matchAll(pattern)].map((match) => textOf(match[2] ?? ''))
}

/** A stage record's value for one label, e.g. "Approval". */
function recordValue(html: string, label: string): string | undefined {
  const pattern = new RegExp(
    `<dt class="record__label">${label}</dt><dd class="record__value">(.*?)</dd>`,
    's',
  )
  const match = pattern.exec(html)
  return match ? textOf(match[1] ?? '') : undefined
}

beforeEach(() => {
  vi.mocked(loadProjects).mockReset()
  vi.mocked(loadProject).mockReset()
})

describe('dashboard', () => {
  it('describes a project by the fields the record actually holds', async () => {
    vi.mocked(loadProjects).mockResolvedValue({ data: [], unavailable: false })
    const lede = textByClass(await renderToHtml(await DashboardPage()), 'page-lede')[0]

    expect(lede).toContain('seed idea, name, experience level and current stage')
    expect(lede).toContain('specified, not built')
    // The build records no decisions; the screen must not say it does.
    expect(lede).not.toMatch(/every decision|decisions? you record/i)
  })
})

describe('projects register', () => {
  it('does not claim the project holds decisions, or that later stages read the idea', async () => {
    vi.mocked(loadProjects).mockResolvedValue({ data: [], unavailable: false })
    const html = await renderToHtml(await ProjectsPage())
    const text = textOf(html)

    expect(textByClass(html, 'page-lede')[0]).not.toMatch(/everything you decide/i)
    expect(text).not.toMatch(/every later stage reads from it/i)
    expect(text).toContain('Later stages are specified to read from it')
    expect(text).toContain('none is implemented yet')
  })
})

describe('new project', () => {
  it('lists every write the build supports, including the experience level', async () => {
    const text = textOf(await renderToHtml(<NewProjectPage />))

    expect(text).toContain(
      'This build supports creating a project, renaming it, setting its experience level and deleting it.',
    )
    expect(text).not.toMatch(/the only write/i)
  })

  it('ends the breadcrumb at the current page', async () => {
    const html = await renderToHtml(<NewProjectPage />)
    const trail =
      /<nav[^>]*aria-label="Breadcrumb"[^>]*>(.*?)<\/nav>/s.exec(html)?.[1] ?? ''

    expect(trail).toMatch(/<span[^>]*aria-current="page"[^>]*>New project<\/span>/)
    expect(trail).toContain('<span aria-hidden="true">← </span>')
  })
})

describe('project overview', () => {
  it('names the decision log among the surfaces that are not implemented', async () => {
    projectExists()
    const footnote = textByClass(
      await renderToHtml(await ProjectPage({ params })),
      'footnote',
    )[0]

    expect(footnote).toContain('the decision log')
    expect(footnote).toContain('are not implemented')
  })

  it('answers a missing project with notFound(), never an empty record', async () => {
    vi.mocked(loadProject).mockResolvedValue({ data: null, unavailable: false })

    await expect(ProjectPage({ params })).rejects.toBeInstanceOf(NotFoundSignal)
  })

  it('reports an unreachable API as unavailable, not as a missing project', async () => {
    vi.mocked(loadProject).mockResolvedValue({ data: null, unavailable: true })
    const text = textOf(await renderToHtml(await ProjectPage({ params })))

    expect(text).toContain('The local API is not responding.')
  })
})

describe('requirements stage', () => {
  it('requires approval of manually added requirements, as the journey specifies', async () => {
    // docs/product/user-journeys.md §4.3: "the requirements set as a whole; the
    // priority of each must requirement; any requirement the developer adds
    // manually."
    projectExists()
    const html = await renderToHtml(await RequirementsPage({ params }))

    expect(recordValue(html, 'Approval')).toBe(
      'The set, each must-have priority, and any requirement added manually',
    )
    expect(textOf(html)).toContain('and so is any requirement you add manually')
  })

  it('answers a missing project with notFound()', async () => {
    vi.mocked(loadProject).mockResolvedValue({ data: null, unavailable: false })
    const page = await RequirementsPage({ params })

    await expect(renderToHtml(page, { quiet: true })).rejects.toBeInstanceOf(
      NotFoundSignal,
    )
  })
})

describe('reviews stage', () => {
  it('gives one status, and it says the stage is not built', async () => {
    projectExists()
    const html = await renderToHtml(await ReviewsPage({ params }))

    // The band used to say "Not available" — implying reviews would work once
    // the project had prerequisites — while the record beside it said
    // "Specified, not built".
    expect(textByClass(html, 'stage-status__value')).toEqual(['Specified, not built'])
    expect(recordValue(html, 'Status')).toBe('Specified, not built')
    expect(textByClass(html, 'stage-status__body')[0]).toContain(
      'specified but not implemented',
    )
  })

  it('puts words behind each placeholder dash', async () => {
    projectExists()
    const html = await renderToHtml(await ReviewsPage({ params }))
    const values = [...html.matchAll(/<p class="review-block__value">(.*?)<\/p>/gs)].map(
      (match) => match[1] ?? '',
    )

    expect(values).toHaveLength(3)
    for (const value of values) {
      expect(value).toContain('<span aria-hidden="true">—</span>')
      expect(value).toContain('<span class="visually-hidden">Not available</span>')
    }
  })
})
