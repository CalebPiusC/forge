import { useId, type ReactNode } from 'react'

/**
 * Shared furniture for the stage screens.
 *
 * Every stage beyond the project record is specified in the product
 * documentation but not implemented. These components keep that distinction
 * visible and consistent: a status band at the top, the stage's record beside
 * its explanation, and empty tables that say what is missing rather than
 * inventing rows.
 */

export function StageStatus({
  status = 'Specified, not built',
  children,
}: {
  status?: string
  children: ReactNode
}) {
  return (
    <aside className="stage-status" aria-label="Stage status">
      <p className="stage-status__label">Status</p>
      <p className="stage-status__value">{status}</p>
      <p className="stage-status__body">{children}</p>
    </aside>
  )
}

export function StageLayout({
  aside,
  children,
}: {
  aside: ReactNode
  children: ReactNode
}) {
  return (
    <div className="stage-layout">
      <div className="stage-layout__main">{children}</div>
      <aside className="stage-layout__aside" aria-label="Stage record">
        <p className="record__heading">Stage record</p>
        {aside}
      </aside>
    </div>
  )
}

export function StageRecord({
  items,
}: {
  items: ReadonlyArray<{ label: string; value: string }>
}) {
  return (
    <dl className="record">
      {items.map((item) => (
        <div key={item.label} className="record__item">
          <dt className="record__label">{item.label}</dt>
          <dd className="record__value">{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}

/**
 * An empty specification table.
 *
 * `caption` names the table for assistive technology; it is required, because
 * a page can hold more than one table and "table, four columns" identifies
 * none of them.
 *
 * On a narrow screen the table is wider than its container and scrolls
 * sideways. A scrolling box that cannot take focus cannot be scrolled from the
 * keyboard, so the wrapper is a focusable, named region — the columns that
 * start off-screen are then reachable with the arrow keys.
 */
export function SpecTable({
  caption,
  columns,
  empty,
}: {
  caption: string
  columns: readonly string[]
  empty: string
}) {
  const captionId = useId()

  return (
    <div className="table-scroll" role="region" aria-labelledby={captionId} tabIndex={0}>
      <table className="spec-table">
        <caption id={captionId} className="visually-hidden">
          {caption}
        </caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <td colSpan={columns.length} className="spec-table__empty">
              {empty}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  )
}

export function StageSteps({
  steps,
}: {
  steps: ReadonlyArray<{ title: string; body: string }>
}) {
  return (
    <ol className="steps">
      {steps.map((step, index) => (
        <li key={step.title} className="steps__item">
          <span className="steps__no" aria-hidden="true">
            {String(index + 1).padStart(2, '0')}
          </span>
          <div>
            <h3 className="steps__title">{step.title}</h3>
            <p className="steps__body">{step.body}</p>
          </div>
        </li>
      ))}
    </ol>
  )
}

export function RuleList({ rules }: { rules: readonly string[] }) {
  return (
    <ul className="rules">
      {rules.map((rule) => (
        <li key={rule} className="rules__item">
          {rule}
        </li>
      ))}
    </ul>
  )
}
