/**
 * Shown when the local API did not answer. Kept visually distinct from an
 * empty workspace: a failed read must never look like a workspace with no
 * records.
 */
export function ApiUnavailable({ context = 'workspace' }: { context?: string }) {
  return (
    <div className="empty empty--alert" role="alert">
      <p className="empty__index" aria-hidden="true">
        503
      </p>
      <h2 className="empty__title">The local API is not responding.</h2>
      <p className="empty__body">
        The {context} could not reach the FORGE API on this machine. Start the API
        process, then reload this page. No project data has been changed.
      </p>
    </div>
  )
}
