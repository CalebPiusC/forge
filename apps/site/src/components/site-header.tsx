import Link from 'next/link'
import { Wordmark } from './wordmark'
import { NAV, SITE } from '@/lib/content'

/**
 * Marketing navigation: one masthead with the wordmark, section links and the
 * repository. There is no application navigation here — stage navigation
 * belongs to the workspace. The primary action lives in the opening plate,
 * where it is in context.
 */
export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="shell site-header__inner">
        <Wordmark />

        <nav aria-label="Primary" className="site-header__nav">
          <ul className="site-header__links">
            {NAV.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="site-header__link">
                  {item.label}
                </Link>
              </li>
            ))}
            <li>
              <a
                href={SITE.repository}
                className="site-header__link"
                rel="noreferrer noopener"
                target="_blank"
              >
                Source
                <span className="visually-hidden"> (opens in a new tab)</span>
              </a>
            </li>
          </ul>
        </nav>
      </div>
    </header>
  )
}
