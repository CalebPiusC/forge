import Link from 'next/link'
import { SITE, JOURNEY, FEATURES, PRINCIPLES } from '@/lib/content'

const PROOF = [
  { value: 'MIT', label: 'Licensed, no strings' },
  { value: 'Local-first', label: 'Your data stays on your machine' },
  { value: 'No account', label: 'Nothing to sign up for' },
  { value: 'Open source', label: 'Read and change the code' },
] as const

const STATUS = [
  {
    tag: 'Works',
    detail: 'Project creation and management, stored in a local SQLite database.',
  },
  {
    tag: 'Next',
    detail: 'AI provider configuration, so you can bring your own model.',
  },
  {
    tag: 'Designed',
    detail:
      'The discovery, requirements, architecture and roadmap stages are specified, not yet built.',
  },
  {
    tag: 'Open',
    detail: 'Export and import, and the retention policy for deleted projects.',
  },
] as const

export default function HomePage() {
  return (
    <>
      {/* ---- Hero ------------------------------------------------------ */}
      <section className="hero">
        <div className="shell hero__grid">
          <div>
            <p className="hero__eyebrow">
              <span className="hero__dot" aria-hidden="true" />
              Open source · {SITE.stage}
            </p>

            <h1 className="display hero__title">
              Don&rsquo;t just generate software.
              <br />
              <span style={{ color: 'var(--forge-text-subtle)' }}>
                Develop better software engineers.
              </span>
            </h1>

            <p className="lede hero__lede">
              FORGE is an open-source AI companion that guides you from an idea to
              properly engineered software: understanding the problem, stating what must
              be true, choosing an architecture you can defend, and planning the work —
              with every decision recorded and explained.
            </p>

            <div className="hero__actions">
              <Link href="/#get-started" className="button button--primary">
                Get started
              </Link>
              <a
                href={SITE.repository}
                className="button button--secondary"
                rel="noreferrer noopener"
                target="_blank"
              >
                View on GitHub
                <span className="visually-hidden"> (opens in a new tab)</span>
              </a>
            </div>

            <p className="hero__note">
              Runs on your machine. Start with{' '}
              <code>pnpm install &amp;&amp; pnpm dev</code>.
            </p>
          </div>

          {/* The journey, shown as the product's spine rather than decoration. */}
          <div>
            <div className="journey">
              <div className="journey__head">
                <span className="mono-label">The engineering journey</span>
                <span className="mono-label">7 stages</span>
              </div>
              <ol className="journey__list">
                {JOURNEY.map((stage, index) => (
                  <li className="journey__item" key={stage.id}>
                    <span className="journey__index" aria-hidden="true">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className="journey__name">{stage.name}</span>
                    <span className="journey__produces">{stage.produces}</span>
                  </li>
                ))}
              </ol>
              <div className="journey__foot">
                Each stage produces something the next one reads. Nothing is thrown away.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---- Proof ----------------------------------------------------- */}
      <section className="proof" aria-label="At a glance">
        <div className="shell proof__grid">
          {PROOF.map((item) => (
            <div key={item.label}>
              <div className="proof__value">{item.value}</div>
              <div className="proof__label">{item.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ---- How it works ---------------------------------------------- */}
      <section className="section" id="how-it-works">
        <div className="shell">
          <div className="section__head">
            <p className="mono-label section__eyebrow">How it works</p>
            <h2 className="section-title">A process, not a prompt box.</h2>
            <p className="lede section__lede">
              Most AI coding tools begin at the code. FORGE begins earlier, where the
              expensive mistakes actually happen, and carries the reasoning forward so
              later stages have something solid to build on.
            </p>
          </div>

          <ol className="stages">
            {JOURNEY.map((stage) => (
              <li className="stage" key={stage.id}>
                <div className="stage__head">
                  <h3 className="stage__name">{stage.name}</h3>
                  <span className="stage__produces">{stage.produces}</span>
                </div>
                <p className="stage__body">{stage.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <hr className="rule" />

      {/* ---- Features -------------------------------------------------- */}
      <section className="section" id="features">
        <div className="shell">
          <div className="section__head">
            <p className="mono-label section__eyebrow">What makes it different</p>
            <h2 className="section-title">Built to leave you more capable.</h2>
            <p className="lede section__lede">
              FORGE is opinionated about where it helps. It is a thinking partner for the
              parts of engineering that are hard to get right, and it keeps a record of
              why.
            </p>
          </div>

          <ul className="features">
            {FEATURES.map((feature) => (
              <li className="feature" key={feature.title}>
                <h3 className="feature__title">{feature.title}</h3>
                <p className="feature__body">{feature.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ---- Principles ------------------------------------------------ */}
      <section className="section" id="principles" style={{ paddingTop: 0 }}>
        <div className="shell">
          <div className="section__head">
            <p className="mono-label section__eyebrow">Principles</p>
            <h2 className="section-title">The constraints it is built under.</h2>
          </div>

          <ul className="principles">
            {PRINCIPLES.map((principle) => (
              <li className="principle" key={principle.title}>
                <h3 className="principle__title">{principle.title}</h3>
                <p className="principle__body">{principle.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ---- Get started ----------------------------------------------- */}
      <section className="section get-started" id="get-started">
        <div className="shell get-started__grid">
          <div>
            <p className="mono-label section__eyebrow">Get started</p>
            <h2 className="section-title">Run it yourself.</h2>
            <p className="lede section__lede">
              FORGE runs locally. There is nothing to sign up for, no hosted service, and
              no key required to try the workspace.
            </p>

            <ol className="steps" style={{ marginTop: 'var(--forge-space-8)' }}>
              <li className="step">
                <span className="step__num">01</span>
                <div>
                  <h3 className="step__title">Check your toolchain</h3>
                  <p className="step__body">
                    Node.js 22.5 or newer and pnpm 9 or newer. No database server, no
                    Docker.
                  </p>
                </div>
              </li>
              <li className="step">
                <span className="step__num">02</span>
                <div>
                  <h3 className="step__title">Clone and install</h3>
                  <p className="step__body">
                    Install dependencies from the repository root. The database file is
                    created on first run.
                  </p>
                </div>
              </li>
              <li className="step">
                <span className="step__num">03</span>
                <div>
                  <h3 className="step__title">Start the workspace</h3>
                  <p className="step__body">
                    Open <code>http://localhost:3000</code> and create your first project
                    from its idea.
                  </p>
                </div>
              </li>
            </ol>
          </div>

          <div>
            <pre className="code" aria-label="Terminal commands to run FORGE locally">
              <code>
                <span className="code__comment"># Node 22.5+, pnpm 9+</span>
                {'\n'}git clone https://github.com/CalebPiusC/forge.git
                {'\n'}cd forge{'\n'}
                pnpm install{'\n'}
                pnpm dev{'\n\n'}
                <span className="code__comment"># → http://localhost:3000</span>
              </code>
            </pre>

            <p className="get-started__requirements">
              Your projects are stored in <code>apps/api/.forge-data/forge.db</code>. Back
              it up by copying that file; delete it to start over. It never leaves your
              machine.
            </p>
          </div>
        </div>
      </section>

      {/* ---- Honest status --------------------------------------------- */}
      <section className="section status" id="status" aria-labelledby="status-heading">
        <div className="shell status__inner">
          <div>
            <p className="mono-label section__eyebrow">Status</p>
            <h2 className="section-title" id="status-heading">
              Where the project actually is.
            </h2>
            <p className="lede section__lede">
              FORGE is in {SITE.stage}. This page describes the direction and the design;
              the list below is what you can rely on today.
            </p>
          </div>

          <ul className="status__list">
            {STATUS.map((item) => (
              <li className="status__item" key={item.tag}>
                <span className="status__tag">{item.tag}</span>
                <span className="status__detail">{item.detail}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  )
}
