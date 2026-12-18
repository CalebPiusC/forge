import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { STAGES } from '@forge/types'
import { loadProject } from '@/lib/api'
import {
  EXPERIENCE_LABEL,
  EXPERIENCE_UNSET_LABEL,
  STAGE_DESCRIPTION,
  STAGE_LABEL,
  STAGE_SCREEN,
} from '@/lib/stages'
import { ApiUnavailable } from '@/components/api-unavailable'
import { ProjectShell } from '@/components/project-shell'
import { ProjectSettings } from './project-settings'

export const dynamic = 'force-dynamic'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const { id } = await params
  const { data: project } = await loadProject(id)
  return { title: project?.name ?? 'Project' }
}

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(iso))
}

function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso))
}

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const { data: project, unavailable } = await loadProject(id)

  if (unavailable) {
    return (
      <div className="page">
        <nav className="crumbs" aria-label="Breadcrumb">
          <Link href="/projects" className="crumbs__link">
            <span aria-hidden="true">← </span>
            Projects
          </Link>
        </nav>
        <header className="page-head">
          <p className="eyebrow">Project</p>
          <h1 className="page-title">Project</h1>
        </header>
        <ApiUnavailable context="project" />
      </div>
    )
  }

  if (!project) notFound()

  return (
    <ProjectShell
      project={project}
      active="overview"
      eyebrow="Project"
      title={project.name}
      lede="The record of one engineering effort: the idea as it was written, the facts that anchor it, and the stages it will pass through."
    >
      <section className="seed" aria-labelledby="seed-idea">
        <div className="seed__head">
          <h2 id="seed-idea" className="seed__label">
            Seed idea
          </h2>
          <span className="seed__tag">Stored verbatim</span>
        </div>
        <p className="seed__text">{project.seedIdea}</p>
      </section>

      <dl className="facts">
        <div className="facts__item">
          <dt className="facts__label">Created</dt>
          <dd className="facts__value">{formatDate(project.createdAt)}</dd>
        </div>
        <div className="facts__item">
          <dt className="facts__label">Last updated</dt>
          <dd className="facts__value">{formatDateTime(project.updatedAt)}</dd>
        </div>
        <div className="facts__item">
          <dt className="facts__label">Current stage</dt>
          <dd className="facts__value">{STAGE_LABEL[project.currentStage]}</dd>
        </div>
        <div className="facts__item">
          <dt className="facts__label">Experience</dt>
          <dd className="facts__value">
            {project.experienceLevel
              ? EXPERIENCE_LABEL[project.experienceLevel]
              : EXPERIENCE_UNSET_LABEL}
          </dd>
        </div>
        <div className="facts__item">
          <dt className="facts__label">Identifier</dt>
          <dd className="facts__value facts__value--mono">{project.id}</dd>
        </div>
      </dl>

      <section className="app-section" aria-labelledby="journey">
        <div className="section-head">
          <h2 id="journey" className="section-head__title">
            The journey
          </h2>
          <p className="section-head__meta">Seven stages</p>
        </div>

        <ol className="journey">
          {STAGES.map((stage, index) => {
            const isCurrent = stage === project.currentStage
            const screen = STAGE_SCREEN[stage]
            const row = (
              <>
                <span className="journey__no" aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span className="journey__body">
                  <span className="journey__name">{STAGE_LABEL[stage]}</span>
                  <span className="journey__desc">{STAGE_DESCRIPTION[stage]}</span>
                </span>
                <span className="journey__state">
                  {isCurrent ? 'Current stage' : 'Not started'}
                </span>
                <span className="journey__arrow" aria-hidden="true">
                  {screen && !isCurrent ? '→' : ''}
                </span>
              </>
            )

            return (
              <li key={stage} className="journey__item">
                {screen && !isCurrent ? (
                  <Link
                    href={`/projects/${project.id}/${screen}`}
                    className="journey__row journey__row--link"
                  >
                    {row}
                  </Link>
                ) : (
                  <div
                    className="journey__row"
                    aria-current={isCurrent ? 'step' : undefined}
                  >
                    {row}
                  </div>
                )}
              </li>
            )
          })}
        </ol>

        <p className="footnote">
          This build implements the project record only. The stage screens describe the
          specified workflow; discovery, requirements, architecture, the roadmap, the
          decision log, build guidance, reviews and the mentor are not implemented.
        </p>
      </section>

      <ProjectSettings
        project={{
          id: project.id,
          name: project.name,
          experienceLevel: project.experienceLevel,
        }}
      />
    </ProjectShell>
  )
}
