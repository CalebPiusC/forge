import type { Metadata } from 'next'
import Link from 'next/link'
import { SITE } from '@/lib/content'

export const metadata: Metadata = {
  title: 'Documentation',
  description: 'Product, architecture and design documentation for FORGE.',
}

/**
 * A map of the documentation that lives in the repository.
 *
 * These pages deliberately link to GitHub rather than rendering the Markdown
 * here. Rendering it would mean either duplicating the documents or adding a
 * build-time parser, and both create a second copy that can drift. The
 * repository is the source of truth; this page helps you find the right file.
 */
const GROUPS = [
  {
    heading: 'Product',
    body: 'What FORGE is for, who it serves, and what the first release contains.',
    items: [
      { title: 'Product definition', path: 'docs/product/product-definition.md' },
      { title: 'Product overview', path: 'docs/product/product-overview.md' },
      { title: 'Vision', path: 'docs/product/vision.md' },
      { title: 'User journeys', path: 'docs/product/user-journeys.md' },
      { title: 'MVP scope', path: 'docs/product/mvp-scope.md' },
      { title: 'Requirements', path: 'docs/product/requirements.md' },
      { title: 'Product principles', path: 'docs/product/principles.md' },
      { title: 'Mentor experience', path: 'docs/product/mentor-experience.md' },
    ],
  },
  {
    heading: 'Architecture',
    body: 'How the system is put together and why, including the constraints it is built under.',
    items: [
      {
        title: 'Architecture overview',
        path: 'docs/architecture/architecture-overview.md',
      },
      { title: 'System architecture', path: 'docs/architecture/system-architecture.md' },
      { title: 'Data architecture', path: 'docs/architecture/data-architecture.md' },
      { title: 'AI architecture', path: 'docs/architecture/ai-architecture.md' },
      {
        title: 'AI provider architecture',
        path: 'docs/architecture/ai-provider-architecture.md',
      },
      {
        title: 'Provider interface specification',
        path: 'docs/architecture/provider-interface-spec.md',
      },
      {
        title: 'Provider capability matrix',
        path: 'docs/architecture/provider-capability-matrix.md',
      },
      {
        title: 'Provider security assessment',
        path: 'docs/architecture/provider-security-assessment.md',
      },
      { title: 'AI provider audit', path: 'docs/architecture/ai-provider-audit.md' },
      {
        title: 'AI provider implementation plan',
        path: 'docs/architecture/ai-provider-implementation.md',
      },
      {
        title: 'MVP provider recommendation',
        path: 'docs/architecture/ai-provider-mvp-recommendation.md',
      },
      {
        title: 'Provider design review findings',
        path: 'docs/architecture/provider-design-review-findings.md',
      },
      {
        title: 'P1 implementation notes',
        path: 'docs/architecture/ai-provider-p1-notes.md',
      },
      {
        title: 'Security architecture',
        path: 'docs/architecture/security-architecture.md',
      },
      {
        title: 'Deployment architecture',
        path: 'docs/architecture/deployment-architecture.md',
      },
      { title: 'Technology stack', path: 'docs/architecture/technology-stack.md' },
    ],
  },
  {
    heading: 'Design',
    body: 'The approved visual identity, tokens and interaction conventions.',
    items: [
      { title: 'Brand & UI design reference', path: 'docs/design/brand-ui-reference.md' },
    ],
  },
  {
    heading: 'Process',
    body: 'How the project is planned, and how decisions are recorded and kept.',
    items: [
      { title: 'Decision records', path: 'docs/decisions/README.md' },
      { title: 'Roadmap', path: 'docs/roadmap.md' },
      { title: 'Contributing', path: 'CONTRIBUTING.md' },
    ],
  },
] as const

export default function DocsPage() {
  return (
    <div className="doc">
      <div className="shell">
        <div className="doc__head">
          <p className="mono-label" style={{ marginBottom: 'var(--forge-space-3)' }}>
            Documentation
          </p>
          <h1 className="section-title">The reasoning, written down.</h1>
          <p className="lede" style={{ marginTop: 'var(--forge-space-4)' }}>
            FORGE keeps its decisions in the repository rather than in chat history. Every
            significant product and technical choice has a record explaining what was
            decided, what it cost, and what was rejected.
          </p>
          <p
            style={{
              marginTop: 'var(--forge-space-4)',
              color: 'var(--forge-text-subtle)',
            }}
          >
            These links open the documents on GitHub, where they are maintained.{' '}
            <Link href="/decisions/" style={{ color: 'var(--forge-text)' }}>
              Browse the decision records
            </Link>{' '}
            in a readable form here.
          </p>
        </div>

        <div style={{ display: 'grid', gap: 'var(--forge-space-12)' }}>
          {GROUPS.map((group) => (
            <section key={group.heading}>
              <h2
                style={{
                  fontSize: 'var(--forge-text-xl)',
                  marginBottom: 'var(--forge-space-2)',
                }}
              >
                {group.heading}
              </h2>
              <p
                style={{
                  fontSize: 'var(--forge-text-sm)',
                  color: 'var(--forge-text-muted)',
                  marginBottom: 'var(--forge-space-5)',
                  maxWidth: '40rem',
                }}
              >
                {group.body}
              </p>

              <ul className="doc__grid">
                {group.items.map((item) => (
                  <li key={item.path}>
                    <a
                      className="doc__card"
                      href={`${SITE.repository}/blob/main/${item.path}`}
                      rel="noreferrer noopener"
                      target="_blank"
                    >
                      <span className="doc__card-title">{item.title}</span>
                      <span className="doc__card-meta">{item.path}</span>
                      <span className="visually-hidden"> (opens in a new tab)</span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}
