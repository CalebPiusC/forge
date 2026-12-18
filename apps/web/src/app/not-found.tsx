import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="page">
      <div className="empty empty--state">
        <p className="empty__index" aria-hidden="true">
          404
        </p>
        <h1 className="empty__title">That page does not exist.</h1>
        <p className="empty__body">
          The project may have been deleted, or the address may be wrong. The workspace
          lists every project that still exists on this machine.
        </p>
        <div className="form__actions">
          <Link href="/projects" className="button button--secondary">
            Go to projects
          </Link>
          <Link href="/" className="button button--quiet">
            Dashboard
          </Link>
        </div>
      </div>
    </div>
  )
}
