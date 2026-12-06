import Link from 'next/link'
import { Wordmark } from './wordmark'
import { SITE } from '@/lib/content'

const COLUMNS = [
  {
    heading: 'Product',
    links: [
      { href: '/#how-it-works', label: 'How it works' },
      { href: '/#features', label: 'Features' },
      { href: '/#principles', label: 'Principles' },
      { href: '/#get-started', label: 'Get started' },
    ],
  },
  {
    heading: 'Project',
    links: [
      { href: '/docs/', label: 'Documentation' },
      { href: `${SITE.repository}`, label: 'Source code', external: true },
      {
        href: `${SITE.repository}/blob/main/CONTRIBUTING.md`,
        label: 'Contributing',
        external: true,
      },
      { href: `${SITE.repository}/blob/main/LICENSE`, label: 'Licence', external: true },
    ],
  },
  {
    heading: 'Decisions',
    links: [
      { href: '/decisions/', label: 'Decision records' },
      {
        href: `${SITE.repository}/blob/main/docs/roadmap.md`,
        label: 'Roadmap',
        external: true,
      },
      { href: `${SITE.repository}/issues`, label: 'Issues', external: true },
    ],
  },
] as const

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="shell">
        <div className="site-footer__top">
          <div className="site-footer__brand">
            <Wordmark />
            <p className="site-footer__tagline">{SITE.tagline}</p>
            <p className="site-footer__stage">
              Status: {SITE.stage}. Not yet a complete product.
            </p>
          </div>

          <div className="site-footer__columns">
            {COLUMNS.map((column) => (
              <nav key={column.heading} aria-label={column.heading}>
                <h2 className="mono-label site-footer__heading">{column.heading}</h2>
                <ul className="site-footer__links">
                  {column.links.map((link) => (
                    <li key={link.href}>
                      {'external' in link && link.external ? (
                        <a href={link.href} rel="noreferrer noopener" target="_blank">
                          {link.label}
                          <span className="visually-hidden"> (opens in a new tab)</span>
                        </a>
                      ) : (
                        <Link href={link.href}>{link.label}</Link>
                      )}
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        <hr className="rule" />

        <div className="site-footer__bottom">
          <p>FORGE is open source under the {SITE.licence} Licence.</p>
          <p>Built in the open. No accounts, no tracking, no cloud copy of your work.</p>
        </div>
      </div>
    </footer>
  )
}
