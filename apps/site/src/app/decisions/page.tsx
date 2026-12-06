import type { Metadata } from 'next'
import { DECISIONS, DECISION_COUNTS } from '@/lib/decisions'
import { SITE } from '@/lib/content'

export const metadata: Metadata = {
  title: 'Decision records',
  description:
    'The product and technical decisions behind FORGE, including what was rejected and why.',
}

const ORDER = ['Accepted', 'Proposed', 'Superseded'] as const

const EXPLANATION: Record<(typeof ORDER)[number], string> = {
  Accepted: 'In effect. Implementation may depend on these.',
  Proposed: 'Written and under review. Not yet binding.',
  Superseded: 'Replaced by a later record. Kept so the earlier reasoning survives.',
}

export default function DecisionsPage() {
  return (
    <div className="doc">
      <div className="shell">
        <div className="doc__head">
          <p className="mono-label" style={{ marginBottom: 'var(--forge-space-3)' }}>
            Decision records
          </p>
          <h1 className="section-title">How the decisions were made.</h1>
          <p className="lede" style={{ marginTop: 'var(--forge-space-4)' }}>
            Each record states what was decided, what it costs, and what was rejected.
            Records are never rewritten after they are accepted — a decision changes by a
            new record superseding the old one, so the reasoning that led here stays
            visible.
          </p>

          <p
            style={{
              marginTop: 'var(--forge-space-4)',
              fontSize: 'var(--forge-text-sm)',
              color: 'var(--forge-text-muted)',
            }}
          >
            {DECISION_COUNTS.Accepted} accepted · {DECISION_COUNTS.Proposed} proposed ·{' '}
            {DECISION_COUNTS.Superseded} superseded. Statuses below are read from the
            records themselves.
          </p>
        </div>

        <div style={{ display: 'grid', gap: 'var(--forge-space-12)' }}>
          {ORDER.map((status) => {
            const items = DECISIONS.filter((d) => d.status === status)
            if (items.length === 0) return null

            return (
              <section key={status} aria-labelledby={`status-${status}`}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'baseline',
                    gap: 'var(--forge-space-3)',
                    marginBottom: 'var(--forge-space-5)',
                    paddingBottom: 'var(--forge-space-3)',
                    borderBottom: '1px solid var(--forge-border)',
                  }}
                >
                  <h2
                    id={`status-${status}`}
                    style={{ fontSize: 'var(--forge-text-lg)', fontWeight: 600 }}
                  >
                    {status}
                  </h2>
                  <span
                    style={{
                      fontSize: 'var(--forge-text-sm)',
                      color: 'var(--forge-text-subtle)',
                    }}
                  >
                    {EXPLANATION[status]}
                  </span>
                </div>

                <ul
                  style={{
                    listStyle: 'none',
                    display: 'grid',
                    gap: '1px',
                    background: 'var(--forge-border)',
                  }}
                >
                  {items.map((decision) => (
                    <li key={decision.id} style={{ background: 'var(--forge-surface)' }}>
                      <a
                        href={`${SITE.repository}/blob/main/${decision.path}`}
                        rel="noreferrer noopener"
                        target="_blank"
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '3.5rem 1fr',
                          gap: 'var(--forge-space-4)',
                          alignItems: 'baseline',
                          padding: 'var(--forge-space-4) var(--forge-space-2)',
                          textDecoration: 'none',
                          color: 'inherit',
                        }}
                      >
                        <span
                          style={{
                            fontFamily: 'var(--forge-font-mono)',
                            fontSize: 'var(--forge-text-xs)',
                            color: 'var(--forge-text-subtle)',
                          }}
                        >
                          {decision.id}
                        </span>
                        <span>
                          <span
                            style={{ display: 'block', fontSize: 'var(--forge-text-sm)' }}
                          >
                            {decision.title}
                          </span>
                          {decision.statusDetail !== decision.status ? (
                            <span
                              style={{
                                display: 'block',
                                marginTop: 'var(--forge-space-1)',
                                fontSize: 'var(--forge-text-xs)',
                                color: 'var(--forge-text-subtle)',
                              }}
                            >
                              {decision.statusDetail}
                            </span>
                          ) : null}
                        </span>
                        <span className="visually-hidden"> (opens in a new tab)</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
        </div>
      </div>
    </div>
  )
}
