import Link from 'next/link'
import type { Metadata } from 'next'
import { loadProjects } from '@/lib/api'
import { STAGE_LABEL } from '@/lib/stages'
import { ApiUnavailable } from '@/components/api-unavailable'

export const metadata: Metadata = { title: 'Projects' }

// Always read the current local state; there is nothing to cache.
export const dynamic = 'force-dynamic'

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(iso))
}

export default async function ProjectsPage() {
  const { data: projects, unavailable } = await loadProjects()

  return (
    <div className="page">
      <header className="page-head page-head--row">
        <div>
          <p className="eyebrow">Workspace</p>
          <h1 className="page-title">Projects</h1>
          <p className="page-lede">
            One project per product. Each holds the original idea, its name, experience
            level and current stage — kept on this machine.
          </p>
        </div>
        <div className="page-head__actions">
          <Link href="/projects/new" className="button button--primary">
            New project
          </Link>
        </div>
      </header>

      <div className="workbench workbench--register">
        <section className="workbench__main" aria-labelledby="project-list">
          <div className="section-head">
            <h2 id="project-list" className="section-head__title">
              Your projects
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
            <ApiUnavailable context="project register" />
          ) : projects.length === 0 ? (
            <div className="empty">
              <p className="empty__index" aria-hidden="true">
                00
              </p>
              <h3 className="empty__title">No projects yet.</h3>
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
            <ol className="ledger">
              <li className="ledger__head" aria-hidden="true">
                <span>No.</span>
                <span>Project</span>
                <span>Stage</span>
                <span>Updated</span>
                <span />
              </li>
              {projects.map((project, index) => (
                <li key={project.id} className="ledger__item">
                  <Link href={`/projects/${project.id}`} className="ledger__row">
                    <span className="ledger__no" aria-hidden="true">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className="ledger__name">{project.name}</span>
                    <span className="ledger__stage">
                      {STAGE_LABEL[project.currentStage]}
                    </span>
                    <span className="ledger__date">{formatDate(project.updatedAt)}</span>
                    <span className="ledger__arrow" aria-hidden="true">
                      →
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </section>

        <aside className="workbench__aside" aria-labelledby="new-project">
          <div className="section-head">
            <h2 id="new-project" className="section-head__title">
              Start a project
            </h2>
            <p className="section-head__meta">Stored locally</p>
          </div>

          <div className="register">
            <p className="register__index" aria-hidden="true">
              01
            </p>
            <h3 className="register__title">Name the idea.</h3>
            <p className="register__body">
              Describe it in a sentence or two. The seed idea is stored exactly as you
              write it and is never edited. Later stages are specified to read from it;
              none is implemented yet.
            </p>
            <p className="section-foot">
              <Link href="/projects/new" className="section-foot__link">
                Create a project →
              </Link>
            </p>
          </div>

          <p className="register__note">
            The workspace runs on your machine. There is no account, and nothing is sent
            anywhere.
          </p>
        </aside>
      </div>
    </div>
  )
}
