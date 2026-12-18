import { describe, expect, it } from 'vitest'
import { renderToHtml, textOf } from '@/test-support/render'
import { SpecTable } from './stage'

/**
 * The specification table's accessibility contract.
 *
 * Two defects are guarded here. The table had no accessible name, so a screen
 * reader announced "table, five columns" on a page with nothing to say which
 * table. And on a narrow screen the table scrolls sideways inside a box that
 * could not take focus, so the columns that start off-screen could not be
 * reached from the keyboard at all.
 */
describe('SpecTable', () => {
  const render = () =>
    renderToHtml(
      <SpecTable
        caption="Decision log"
        columns={['Ref', 'Decision', 'Status', 'Serves']}
        empty="No decisions recorded."
      />,
    )

  it('names the table with a caption', async () => {
    const html = await render()
    const caption = /<caption[^>]*>(.*?)<\/caption>/.exec(html)

    expect(caption?.[1]).toBe('Decision log')
  })

  it('wraps the table in a focusable region named by that caption', async () => {
    const html = await render()

    const region = /<div[^>]*class="table-scroll"[^>]*>/.exec(html)?.[0] ?? ''
    expect(region).toContain('role="region"')
    // A scrolling box must take focus to be scrolled with the arrow keys.
    expect(region).toContain('tabindex="0"')

    const labelledBy = /aria-labelledby="([^"]+)"/.exec(region)?.[1]
    const captionId = /<caption[^>]*id="([^"]+)"/.exec(html)?.[1]
    expect(labelledBy).toBeTruthy()
    expect(labelledBy).toBe(captionId)
  })

  it('gives each table on a page its own caption id', async () => {
    const html = await renderToHtml(
      <>
        <SpecTable caption="First" columns={['A']} empty="None." />
        <SpecTable caption="Second" columns={['A']} empty="None." />
      </>,
    )
    const ids = [...html.matchAll(/<caption[^>]*id="([^"]+)"/g)].map((match) => match[1])

    expect(ids).toHaveLength(2)
    expect(new Set(ids).size).toBe(2)
  })

  it('keeps column headers and the empty row intact', async () => {
    const html = await render()

    expect(html.match(/<th scope="col">/g)).toHaveLength(4)
    expect(html).toContain('colSpan="4"')
    expect(textOf(html)).toContain('No decisions recorded.')
  })
})
