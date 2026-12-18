import Link from 'next/link'
import { SITE, JOURNEY, FEATURES, PRINCIPLES } from '@/lib/content'

const SPECS = [
  { label: 'Licence', value: 'MIT' },
  { label: 'Data', value: 'SQLite, on your machine' },
  { label: 'Account', value: 'None required' },
  { label: 'Mentor', value: 'Specified, not built' },
] as const

const STATUS = [
  {
    tag: 'Works',
    detail: 'Projects: create, rename and delete, saved to a local SQLite database.',
  },
  {
    tag: 'Next',
    detail: 'The AI provider connection and the screen that configures it.',
  },
  {
    tag: 'Specified',
    detail:
      'Discovery, requirements, architecture and roadmap — written in detail, not implemented.',
  },
  {
    tag: 'Open',
    detail: 'Export and import, and a retention policy for deleted projects.',
  },
] as const

const STEPS = [
  {
    title: 'Check the toolchain',
    body: 'Node.js 22.5 or newer and pnpm 9 or newer. No database server and no Docker.',
  },
  {
    title: 'Clone and install',
    body: 'Install dependencies from the repository root. The database file is created on first run.',
  },
  {
    title: 'Start the workspace',
    body: 'Open http://localhost:3000 and create a project from its seed idea.',
  },
] as const

export default function HomePage() {
  return (
    <>
      {/* ---- Opening plate --------------------------------------------- */}
      <section className="hero" aria-labelledby="hero-title">
        <div className="shell hero__inner">
          <div className="hero__content">
            <p className="hero__status">
              <span className="hero__status-mark" aria-hidden="true" />
              Open source / {SITE.stage}
            </p>

            <h1 className="hero__title" id="hero-title">
              {SITE.tagline}
            </h1>

            <p className="hero__lede">
              A local-first, open-source workspace for planning software properly. Start
              with a stated idea, work through requirements, architecture and a roadmap,
              and keep the reasoning behind every decision in one place.
            </p>

            <div className="hero__actions">
              <Link href="/#get-started" className="button button--inverse">
                Run it locally
              </Link>
              <a
                href={SITE.repository}
                className="button button--ghost"
                rel="noreferrer noopener"
                target="_blank"
              >
                View the source
                <span className="visually-hidden"> (opens in a new tab)</span>
              </a>
            </div>

            <p className="hero__note">
              <span className="hero__note-label">Status</span>
              The project workspace runs today. The mentor and the guided stages are
              specified, not built.
            </p>
          </div>

          {/* The approved brand artwork: an idea drawn as a wireframe resolving
              into a machined solid. It shares the plate's black background, so
              it is set without a frame. */}
          <figure className="hero__figure">
            <picture>
              <source srcSet="/images/forge-brand-artwork.webp" type="image/webp" />
              <img
                src="/images/forge-brand-artwork.png"
                alt=""
                width={1536}
                height={1536}
                className="hero__image"
                loading="eager"
                decoding="async"
              />
            </picture>
            <figcaption className="hero__caption">
              Fig. 1 — an idea resolving into an engineered structure.
            </figcaption>
          </figure>
        </div>

        <div className="shell">
          <dl className="specs">
            {SPECS.map((spec) => (
              <div className="specs__item" key={spec.label}>
                <dt className="specs__label">{spec.label}</dt>
                <dd className="specs__value">{spec.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ---- The process ------------------------------------------------ */}
      <section className="section" id="how-it-works">
        <div className="shell">
          <div className="section__head">
            <h2 className="section-title">A process, not a prompt box.</h2>
            <p className="section__lede">
              Most AI tools begin at the code. FORGE is designed to begin earlier, where
              the expensive mistakes are made, and to carry the reasoning forward so later
              stages have something solid to build on.
            </p>
          </div>

          <div className="process">
            <div className="process__head" aria-hidden="true">
              <span>No.</span>
              <span>Stage</span>
              <span>The question it settles</span>
              <span>What it leaves behind</span>
            </div>

            <ol className="process__list">
              {JOURNEY.map((stage, index) => (
                <li className="process__row" key={stage.id}>
                  <span className="process__index" aria-hidden="true">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <h3 className="process__name">{stage.name}</h3>
                  <p className="process__question">{stage.question}</p>
                  <p className="process__produces">
                    <span className="visually-hidden">Produces: </span>
                    {stage.produces}
                  </p>
                </li>
              ))}
            </ol>
          </div>

          <p className="section__footnote">
            Each stage is specified in the product documentation. None is implemented yet;{' '}
            <Link href="/#status">the status section</Link> is the honest account.
          </p>
        </div>
      </section>

      {/* ---- Design commitments ---------------------------------------- */}
      <section className="section section--tinted" id="features">
        <div className="shell">
          <div className="section__split">
            <div>
              <h2 className="section-title">How it is meant to behave.</h2>
              <p className="section__lede">
                These are design commitments for the mentor that is planned. The workspace
                exists today; the behaviour below does not, yet.
              </p>
            </div>
            <p className="section__aside">
              Six criteria define what “properly engineered” means: traceable, checkable,
              justified, planned, understood and honest.
            </p>
          </div>

          <ul className="commitments">
            {FEATURES.map((feature) => (
              <li className="commitment" key={feature.title}>
                <h3 className="commitment__title">{feature.title}</h3>
                <p className="commitment__body">{feature.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ---- Principles ------------------------------------------------- */}
      <section className="section" id="principles">
        <div className="shell">
          <div className="section__head">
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

      {/* ---- Get started ------------------------------------------------ */}
      <section className="section get-started" id="get-started">
        <div className="shell get-started__grid">
          <div>
            <h2 className="section-title">Run it yourself.</h2>
            <p className="section__lede">
              FORGE runs locally. There is nothing to sign up for, no hosted service and
              no key required to open the workspace.
            </p>

            <ol className="steps">
              {STEPS.map((step, index) => (
                <li className="step" key={step.title}>
                  <span className="step__num" aria-hidden="true">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <div>
                    <h3 className="step__title">{step.title}</h3>
                    <p className="step__body">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div>
            <div className="terminal">
              <div className="terminal__bar" aria-hidden="true">
                <span>Terminal</span>
                <span>zsh</span>
              </div>
              <pre className="terminal__code" aria-label="Commands to run FORGE locally">
                <code>
                  <span className="terminal__comment"># Node 22.5+, pnpm 9+</span>
                  {'\n'}git clone https://github.com/CalebPiusC/forge.git
                  {'\n'}cd forge
                  {'\n'}pnpm install
                  {'\n'}pnpm dev
                  {'\n\n'}
                  <span className="terminal__comment"># web :3000 · api :3001</span>
                </code>
              </pre>
            </div>

            <p className="get-started__note">
              Projects are stored in <code>apps/api/.forge-data/forge.db</code>. Copy that
              file to back them up; delete it to start over. It never leaves your machine.
            </p>
          </div>
        </div>
      </section>

      {/* ---- Honest status ---------------------------------------------- */}
      <section className="section status" id="status">
        <div className="shell status__grid">
          <div>
            <h2 className="section-title">Where the project actually is.</h2>
            <p className="section__lede">
              FORGE is in {SITE.stage}. This page describes the direction and the design;
              the table is what you can rely on today.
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
