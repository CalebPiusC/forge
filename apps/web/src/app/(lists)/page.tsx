import Link from 'next/link'
import type { Metadata } from 'next'
import { loadProjects } from '@/lib/api'
import { STAGE_LABEL } from '@/lib/stages'
import { ApiUnavailable } from '@/components/api-unavailable'

export const metadata: Metadata = { title: 'Dashboard' }

// Always read the current local state; there is nothing to cache.
export const dynamic = 'force-dynamic'

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(iso))
}

/**
 * The workspace dashboard.
 *
 * It reports the state of the local record — projects, last activity, and what
 * is connected — rather than inventing metrics for stages that do not exist.
 * The project register remains the primary way in.
 */
export default async function DashboardPage() {
  const { data: projects, unavailable } = await loadProjects()
  const recent = projects?.slice(0, 5) ?? []
  const latest = projects?.[0]?.updatedAt

  return (
    <div className="page">
      <header className="page-head page-head--row">
        <div>
          <p className="eyebrow">Workspace</p>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-lede">
            The state of the work on this machine. Each project holds its seed idea, name,
            experience level and current stage; requirements, architecture and decisions
            are specified, not built. Nothing here is synced anywhere.
          </p>
        </div>
        <div className="page-head__actions">
          <Link href="/projects/new" className="button button--primary">
            New project
          </Link>
        </div>
      </header>

      <div className="workbench">
        <section className="workbench__main" aria-labelledby="recent-projects">
          <div className="section-head">
            <h2 id="recent-projects" className="section-head__title">
              Recent projects
            </h2>
            <p className="section-head__meta">
              {unavailable
                ? 'Unavailable'
                : projects.length === 0
                  ? 'None yet'
                  : `${projects.length} ${projects.length === 1 ? 'project' : 'projects'}`}
            </p>
          </div>

          {unavailable ? (
            <ApiUnavailable context="dashboard" />
          ) : projects.length === 0 ? (
            <div className="empty">
              <p className="empty__index" aria-hidden="true">
                00
              </p>
              <h3 className="empty__title">The workspace is empty.</h3>
              <p className="empty__body">
                Start with the idea you keep coming back to. Name it, describe it in a
                sentence, and it becomes the first durable record of the work.
              </p>
              <div className="form__actions">
                <Link href="/projects/new" className="button button--primary">
                  Create the first project
                </Link>
              </div>
            </div>
          ) : (
            <>
              <ol className="ledger">
                <li className="ledger__head" aria-hidden="true">
                  <span>No.</span>
                  <span>Project</span>
                  <span>Stage</span>
                  <span>Updated</span>
                  <span />
                </li>
                {recent.map((project, index) => (
                  <li key={project.id} className="ledger__item">
                    <Link href={`/projects/${project.id}`} className="ledger__row">
                      <span className="ledger__no" aria-hidden="true">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <span className="ledger__name">{project.name}</span>
                      <span className="ledger__stage">
                        {STAGE_LABEL[project.currentStage]}
                      </span>
                      <span className="ledger__date">
                        {formatDate(project.updatedAt)}
                      </span>
                      <span className="ledger__arrow" aria-hidden="true">
                        →
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
              {projects.length > recent.length ? (
                <p className="section-foot">
                  <Link href="/projects" className="section-foot__link">
                    All {projects.length} projects →
                  </Link>
                </p>
              ) : null}
            </>
          )}
        </section>

        <aside className="workbench__aside" aria-labelledby="workspace-status">
          <div className="section-head">
            <h2 id="workspace-status" className="section-head__title">
              Workspace
            </h2>
            <p className="section-head__meta">Local</p>
          </div>

          <dl className="record">
            <div className="record__item">
              <dt className="record__label">Projects</dt>
              <dd className="record__value">
                {unavailable ? 'Unavailable' : projects.length}
              </dd>
            </div>
            <div className="record__item">
              <dt className="record__label">Last activity</dt>
              <dd className="record__value">
                {latest ? formatDate(latest) : 'None yet'}
              </dd>
            </div>
            <div className="record__item">
              <dt className="record__label">API</dt>
              <dd className="record__value">
                {unavailable ? 'Not responding' : 'Connected'}
              </dd>
            </div>
            <div className="record__item">
              <dt className="record__label">Mentor</dt>
              <dd className="record__value">Not connected</dd>
            </div>
            <div className="record__item">
              <dt className="record__label">Stage screens</dt>
              <dd className="record__value">Specified, not built</dd>
            </div>
          </dl>

          <p className="register__note">
            Storage, provider status and data policy live in{' '}
            <Link href="/settings" className="inline-link">
              settings
            </Link>
            .
          </p>
        </aside>
      </div>
    </div>
  )
}
