'use client'

import Link from 'next/link'
import { useEffect } from 'react'

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div className="page">
      <div className="empty empty--state" role="alert">
        <p className="empty__index" aria-hidden="true">
          500
        </p>
        <h1 className="empty__title">Something went wrong.</h1>
        <p className="empty__body">
          The workspace hit an unexpected error. Projects are stored on this machine, so
          the record is not lost. Try the same page again, or return to the dashboard.
        </p>
        <div className="form__actions">
          <button type="button" className="button button--secondary" onClick={reset}>
            Try again
          </button>
          <Link href="/" className="button button--quiet">
            Back to dashboard
          </Link>
        </div>
      </div>
    </div>
  )
}
