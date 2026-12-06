import Link from 'next/link'
import { STAGES } from '@forge/types'

const CAPABILITIES = [
  {
    title: 'Discovery',
    body: 'Clarify the problem, the people it serves, and what success would mean — before any code exists.',
  },
  {
    title: 'Requirements',
    body: 'Turn a settled problem into requirements that can actually be checked, each tracing back to the problem.',
  },
  {
    title: 'Architecture',
    body: 'Choose structure deliberately, with the alternatives and trade-offs recorded alongside the decision.',
  },
  {
    title: 'Roadmap',
    body: 'Order the work by dependency and risk, so every task serves a requirement rather than a hunch.',
  },
] as const

export default function HomePage() {
  return (
    <main
      style={{
        maxWidth: 'var(--forge-content-max)',
        margin: '0 auto',
        padding: 'var(--forge-space-16) var(--forge-space-6)',
      }}
    >
      <header style={{ display: 'grid', gap: 'var(--forge-space-6)', maxWidth: '46rem' }}>
        <p
          style={{
            fontFamily: 'var(--forge-font-mono)',
            fontSize: 'var(--forge-text-sm)',
            color: 'var(--forge-text-subtle)',
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
          }}
        >
          FORGE
        </p>
        <h1 style={{ fontSize: 'clamp(2rem, 5vw, var(--forge-text-3xl))' }}>
          From an idea to an engineered product.
        </h1>
        <p style={{ fontSize: 'var(--forge-text-lg)', color: 'var(--forge-text-muted)' }}>
          An open-source AI software engineering companion. FORGE helps you understand the
          problem, state what must be true, choose an architecture you can defend, and
          plan the work — with every decision recorded and explained.
        </p>
        <p
          style={{ fontSize: 'var(--forge-text-base)', color: 'var(--forge-text-muted)' }}
        >
          Don&apos;t just generate software. Develop better software engineers.
        </p>

        <div style={{ display: 'flex', gap: 'var(--forge-space-3)', flexWrap: 'wrap' }}>
          <Link href="/projects" style={primaryLink}>
            Open the workspace
          </Link>
          <a
            href="https://github.com/CalebPiusC/forge"
            style={secondaryLink}
            rel="noreferrer noopener"
            target="_blank"
          >
            View the source
          </a>
        </div>
      </header>

      <section aria-labelledby="journey" style={{ marginTop: 'var(--forge-space-16)' }}>
        <h2 id="journey" style={{ fontSize: 'var(--forge-text-2xl)' }}>
          The journey
        </h2>
        <p
          style={{ color: 'var(--forge-text-muted)', marginTop: 'var(--forge-space-2)' }}
        >
          Every stage produces something durable that the next stage reads.
        </p>
        <ol
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 'var(--forge-space-2)',
            listStyle: 'none',
            padding: 0,
            margin: 'var(--forge-space-6) 0 0',
          }}
        >
          {STAGES.map((stage, index) => (
            <li
              key={stage}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 'var(--forge-space-2)',
                fontFamily: 'var(--forge-font-mono)',
                fontSize: 'var(--forge-text-sm)',
                color: 'var(--forge-text-muted)',
              }}
            >
              <span aria-hidden="true" style={{ color: 'var(--forge-text-subtle)' }}>
                {String(index + 1).padStart(2, '0')}
              </span>
              <span style={{ textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                {stage}
              </span>
              {index < STAGES.length - 1 ? (
                <span aria-hidden="true" style={{ color: 'var(--forge-text-subtle)' }}>
                  →
                </span>
              ) : null}
            </li>
          ))}
        </ol>
      </section>

      <section
        aria-labelledby="capabilities"
        style={{ marginTop: 'var(--forge-space-16)' }}
      >
        <h2 id="capabilities" style={{ fontSize: 'var(--forge-text-2xl)' }}>
          What it does
        </h2>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 18rem), 1fr))',
            gap: 'var(--forge-space-4)',
            marginTop: 'var(--forge-space-6)',
          }}
        >
          {CAPABILITIES.map((capability) => (
            <article
              key={capability.title}
              style={{
                border: '1px solid var(--forge-border)',
                borderRadius: 'var(--forge-radius-lg)',
                padding: 'var(--forge-space-6)',
                background: 'var(--forge-surface-raised)',
              }}
            >
              <h3 style={{ fontSize: 'var(--forge-text-lg)' }}>{capability.title}</h3>
              <p
                style={{
                  marginTop: 'var(--forge-space-2)',
                  color: 'var(--forge-text-muted)',
                  fontSize: 'var(--forge-text-sm)',
                }}
              >
                {capability.body}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section
        aria-labelledby="status"
        style={{
          marginTop: 'var(--forge-space-16)',
          padding: 'var(--forge-space-6)',
          border: '1px solid var(--forge-border)',
          borderRadius: 'var(--forge-radius-lg)',
        }}
      >
        <h2 id="status" style={{ fontSize: 'var(--forge-text-lg)' }}>
          Project status
        </h2>
        {/* Honesty is a product requirement (NFR-041): nothing is described
            as available before it is. */}
        <p
          style={{
            marginTop: 'var(--forge-space-2)',
            color: 'var(--forge-text-muted)',
            fontSize: 'var(--forge-text-sm)',
          }}
        >
          FORGE is in early development. The workspace currently supports creating,
          renaming and deleting projects saved to a local database. Discovery,
          requirements, architecture and roadmap are specified but not yet implemented,
          and the AI mentor is not connected.
        </p>
      </section>

      <footer
        style={{
          marginTop: 'var(--forge-space-16)',
          paddingTop: 'var(--forge-space-6)',
          borderTop: '1px solid var(--forge-border)',
          color: 'var(--forge-text-subtle)',
          fontSize: 'var(--forge-text-sm)',
        }}
      >
        FORGE is open source under the MIT License.
      </footer>
    </main>
  )
}

const primaryLink: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  height: '2.5rem',
  padding: '0 var(--forge-space-4)',
  borderRadius: 'var(--forge-radius-md)',
  background: 'var(--forge-text)',
  color: 'var(--forge-text-inverted)',
  textDecoration: 'none',
  fontWeight: 'var(--forge-weight-medium)',
}

const secondaryLink: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  height: '2.5rem',
  padding: '0 var(--forge-space-4)',
  borderRadius: 'var(--forge-radius-md)',
  border: '1px solid var(--forge-border-strong)',
  color: 'var(--forge-text)',
  textDecoration: 'none',
  fontWeight: 'var(--forge-weight-medium)',
}
