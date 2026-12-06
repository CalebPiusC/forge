import Link from 'next/link'
import { Wordmark } from './wordmark'
import { NAV, SITE } from '@/lib/content'

/**
 * Marketing navigation: one top bar with the wordmark, section links, the
 * repository, and a single primary action (brand reference §5). There is no
 * stage navigation here — that belongs to the application surface.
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
                GitHub
                <span className="visually-hidden"> (opens in a new tab)</span>
              </a>
            </li>
          </ul>

          <Link href="/#get-started" className="button button--primary site-header__cta">
            Get started
          </Link>
        </nav>
      </div>
    </header>
  )
}
