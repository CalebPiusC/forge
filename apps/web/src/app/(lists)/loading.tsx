/**
 * Loading state for the dashboard and the project register only.
 *
 * This file lives in the `(lists)` route group on purpose. A `loading.tsx`
 * makes Next start streaming the response — with a 200 status — before the
 * page has finished rendering. The project routes call `notFound()` once they
 * know whether the project exists, and a status sent before that point cannot
 * be changed, so a missing project was served as 200 while this file sat at
 * the app root. Keep it out of every ancestor of `projects/[id]`.
 */
export default function Loading() {
  return (
    <div className="page route-loading" aria-busy="true">
      <p className="route-loading__status" role="status">
        Loading the workspace…
      </p>
      <div className="route-loading__block" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
    </div>
  )
}
