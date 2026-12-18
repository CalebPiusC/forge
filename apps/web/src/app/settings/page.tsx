import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = { title: 'Settings' }

const REPOSITORY = 'https://github.com/CalebPiusC/forge'

/**
 * Workspace settings.
 *
 * Every row states what is true of this build. There are no provider fields to
 * fill in, because no provider adapter exists and nothing would read a
 * credential; showing an empty form would imply a capability that is not there.
 */
export default function SettingsPage() {
  return (
    <div className="page">
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href="/" className="crumbs__link">
          <span aria-hidden="true">← </span>
          Workspace
        </Link>
        <span className="crumbs__sep" aria-hidden="true">
          /
        </span>
        <span className="crumbs__current" aria-current="page">
          Settings
        </span>
      </nav>

      <header className="page-head">
        <p className="eyebrow">Workspace</p>
        <h1 className="page-title">Settings</h1>
        <p className="page-lede">
          What this build stores, what it connects to, and what it does not yet do. There
          are no accounts and no remote services.
        </p>
      </header>

      <div className="settings-page">
        <section className="settings-section" aria-labelledby="settings-workspace">
          <div className="section-head">
            <h2 id="settings-workspace" className="section-head__title">
              Workspace
            </h2>
            <p className="section-head__meta">Local</p>
          </div>
          <dl className="detail-list">
            <div className="detail-list__row">
              <dt className="detail-list__label">Storage</dt>
              <dd className="detail-list__value">
                One SQLite database on this machine. It holds project records and nothing
                else yet.
              </dd>
            </div>
            <div className="detail-list__row">
              <dt className="detail-list__label">Accounts</dt>
              <dd className="detail-list__value">
                None. FORGE runs as a single-user local application with no sign-in.
              </dd>
            </div>
            <div className="detail-list__row">
              <dt className="detail-list__label">Network</dt>
              <dd className="detail-list__value">
                The browser talks only to this app; the app talks only to its local API.
                Nothing is synced.
              </dd>
            </div>
          </dl>
        </section>

        {/* The mentor screen links to this section by fragment. `tabIndex={-1}`
            lets focus follow the link here without adding a tab stop. */}
        <section
          className="settings-section"
          id="ai-provider"
          aria-labelledby="settings-provider"
          tabIndex={-1}
        >
          <div className="section-head">
            <h2 id="settings-provider" className="section-head__title">
              AI provider
            </h2>
            <p className="section-head__meta">Not connected</p>
          </div>
          <dl className="detail-list">
            <div className="detail-list__row">
              <dt className="detail-list__label">Provider</dt>
              <dd className="detail-list__value">Not configured</dd>
            </div>
            <div className="detail-list__row">
              <dt className="detail-list__label">Model</dt>
              <dd className="detail-list__value">Not configured</dd>
            </div>
            <div className="detail-list__row">
              <dt className="detail-list__label">Credentials</dt>
              <dd className="detail-list__value">None stored</dd>
            </div>
          </dl>
          <p className="footnote">
            The provider port and error taxonomy exist as contracts in the codebase. No
            adapter, model call or credential field is present yet, because nothing in the
            interface would use them. There is deliberately nothing to configure here.
          </p>
        </section>

        <section className="settings-section" aria-labelledby="settings-data">
          <div className="section-head">
            <h2 id="settings-data" className="section-head__title">
              Data
            </h2>
            <p className="section-head__meta">Partial</p>
          </div>
          <dl className="detail-list">
            <div className="detail-list__row">
              <dt className="detail-list__label">Export</dt>
              <dd className="detail-list__value">Not implemented.</dd>
            </div>
            <div className="detail-list__row">
              <dt className="detail-list__label">Retention</dt>
              <dd className="detail-list__value">Not decided yet (open decision D8a).</dd>
            </div>
            <div className="detail-list__row">
              <dt className="detail-list__label">Delete</dt>
              <dd className="detail-list__value">
                Deleting a project is a soft delete in the local database. There is no
                recovery screen yet.
              </dd>
            </div>
          </dl>
        </section>

        <section className="settings-section" aria-labelledby="settings-about">
          <div className="section-head">
            <h2 id="settings-about" className="section-head__title">
              About
            </h2>
            <p className="section-head__meta">FORGE</p>
          </div>
          <dl className="detail-list">
            <div className="detail-list__row">
              <dt className="detail-list__label">Licence</dt>
              <dd className="detail-list__value">MIT.</dd>
            </div>
            <div className="detail-list__row">
              <dt className="detail-list__label">Source</dt>
              <dd className="detail-list__value">
                <a
                  className="inline-link"
                  href={REPOSITORY}
                  rel="noreferrer noopener"
                  target="_blank"
                >
                  github.com/CalebPiusC/forge
                  <span className="visually-hidden"> (opens in a new tab)</span>
                </a>
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  )
}
