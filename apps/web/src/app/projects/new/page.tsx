import Link from 'next/link'
import type { Metadata } from 'next'
import { CreateProjectForm } from '../create-project-form'

export const metadata: Metadata = { title: 'New project' }

export default function NewProjectPage() {
  return (
    <div className="page">
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href="/projects" className="crumbs__link">
          <span aria-hidden="true">← </span>
          Projects
        </Link>
        <span className="crumbs__sep" aria-hidden="true">
          /
        </span>
        <span className="crumbs__current" aria-current="page">
          New project
        </span>
      </nav>

      <header className="page-head">
        <p className="eyebrow">Project creation</p>
        <h1 className="page-title">Start a project</h1>
        <p className="page-lede">
          A name and the idea as you would say it. That is enough to open the record;
          everything later builds on this seed and never rewrites it.
        </p>
      </header>

      <div className="workbench workbench--form">
        <section className="workbench__main" aria-labelledby="project-details">
          <div className="section-head">
            <h2 id="project-details" className="section-head__title">
              Project details
            </h2>
            <p className="section-head__meta">Stored locally</p>
          </div>
          <CreateProjectForm />
        </section>

        <aside className="workbench__aside" aria-labelledby="what-is-stored">
          <div className="section-head">
            <h2 id="what-is-stored" className="section-head__title">
              What is stored
            </h2>
            <p className="section-head__meta">The record</p>
          </div>

          <dl className="record">
            <div className="record__item">
              <dt className="record__label">Seed idea</dt>
              <dd className="record__value">Verbatim, and never edited.</dd>
            </div>
            <div className="record__item">
              <dt className="record__label">Experience</dt>
              <dd className="record__value">
                Optional. Asked rather than inferred; editable later.
              </dd>
            </div>
            <div className="record__item">
              <dt className="record__label">Stage</dt>
              <dd className="record__value">
                Begins at Idea. Later stages are specified, not built.
              </dd>
            </div>
            <div className="record__item">
              <dt className="record__label">Storage</dt>
              <dd className="record__value">SQLite on this machine.</dd>
            </div>
          </dl>

          <p className="register__note">
            This build supports creating a project, renaming it, setting its experience
            level and deleting it. Nothing is sent to a model or a remote service.
          </p>
        </aside>
      </div>
    </div>
  )
}
