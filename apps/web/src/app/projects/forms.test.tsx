import { describe, expect, it, vi } from 'vitest'
import { projectFixture, renderToHtml, textOf } from '@/test-support/render'
import { EXPERIENCE_UNSET_LABEL } from '@/lib/stages'
import { CreateProjectForm } from './create-project-form'
import { ProjectSettings } from './[id]/project-settings'

/**
 * The initial markup of the two project forms.
 *
 * Only what exists before any interaction can be asserted here — there is no
 * DOM to type into or press keys in. The interactive fixes (focus on Cancel
 * when the delete confirmation opens, Escape to close it, focus returning to
 * the trigger, focus moving to a refused field) are not covered by these tests
 * and were verified in a browser.
 */

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
}))

function firstOption(html: string, selectId: string): string {
  const select = new RegExp(`<select[^>]*id="${selectId}"[^>]*>(.*?)</select>`, 's').exec(
    html,
  )
  return textOf(/<option[^>]*>(.*?)<\/option>/s.exec(select?.[1] ?? '')?.[1] ?? '')
}

describe('experience level', () => {
  it('has one name for "not recorded" across both forms', async () => {
    // It was "Prefer not to say" when creating and "Not set" everywhere else,
    // for the same stored value.
    const create = await renderToHtml(<CreateProjectForm />)
    const settings = await renderToHtml(<ProjectSettings project={projectFixture()} />)

    expect(firstOption(create, 'experience-level')).toBe(EXPERIENCE_UNSET_LABEL)
    expect(firstOption(settings, 'experience-level-setting')).toBe(EXPERIENCE_UNSET_LABEL)
  })
})

describe('CreateProjectForm', () => {
  it('marks no field invalid before the API has refused anything', async () => {
    const html = await renderToHtml(<CreateProjectForm />)

    expect(html).not.toContain('aria-invalid')
    expect(html).not.toContain('field__error')
    expect(html).not.toContain('role="alert"')
  })

  it('keeps each hint attached to its control', async () => {
    const html = await renderToHtml(<CreateProjectForm />)

    expect(html).toMatch(/<textarea[^>]*aria-describedby="seed-idea-hint"/)
    expect(html).toMatch(/<select[^>]*aria-describedby="experience-level-hint"/)
    // No hint, no error: the attribute is omitted rather than left empty.
    expect(html).not.toMatch(/<input[^>]*id="project-name"[^>]*aria-describedby/)
  })

  it('offers Cancel as a link back to the register while idle', async () => {
    const html = await renderToHtml(<CreateProjectForm />)

    expect(html).toMatch(/<a[^>]*href="\/projects"[^>]*>Cancel<\/a>/)
  })
})

describe('ProjectSettings', () => {
  it('starts with the delete trigger and no confirmation', async () => {
    const html = await renderToHtml(<ProjectSettings project={projectFixture()} />)

    expect(textOf(html)).toContain('Delete project')
    expect(html).not.toContain('role="group"')
    expect(textOf(html)).not.toContain('Yes, delete it')
  })

  it('keeps Save disabled until something has changed', async () => {
    const html = await renderToHtml(<ProjectSettings project={projectFixture()} />)

    expect(html).toMatch(/<button[^>]*type="submit"[^>]*disabled=""[^>]*>Save details/)
  })
})
