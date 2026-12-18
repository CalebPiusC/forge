'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Wordmark } from './wordmark'

const REPOSITORY = 'https://github.com/CalebPiusC/forge'

/**
 * The workspace masthead: one black bar, the same wordmark as the site, and
 * only the destinations that exist. There is no account menu, no search and no
 * notification tray, because there is no account, no search and nothing that
 * notifies.
 */
export function AppBar() {
  const pathname = usePathname()
  const projectsActive = pathname === '/projects' || pathname.startsWith('/projects/')
  const settingsActive = pathname === '/settings' || pathname.startsWith('/settings/')

  return (
    <header className="app-bar">
      <div className="app-bar__inner">
        <Wordmark />
        <span className="app-bar__divider" aria-hidden="true" />
        <span className="app-bar__section">Workspace</span>

        <div className="app-bar__end">
          <nav aria-label="Workspace" className="app-bar__nav">
            <ul className="app-bar__links">
              <li>
                <Link
                  href="/projects"
                  className="app-bar__link"
                  aria-current={projectsActive ? 'page' : undefined}
                >
                  Projects
                </Link>
              </li>
              <li>
                <Link
                  href="/settings"
                  className="app-bar__link"
                  aria-current={settingsActive ? 'page' : undefined}
                >
                  Settings
                </Link>
              </li>
              <li>
                <a
                  href={REPOSITORY}
                  className="app-bar__link app-bar__link--source"
                  rel="noreferrer noopener"
                  target="_blank"
                >
                  Source
                  <span className="visually-hidden"> (opens in a new tab)</span>
                </a>
              </li>
            </ul>
          </nav>

          <span className="app-bar__divider" aria-hidden="true" />
          <p className="app-bar__local">
            <span className="app-bar__dot" aria-hidden="true" />
            Local
          </p>
        </div>
      </div>
    </header>
  )
}
