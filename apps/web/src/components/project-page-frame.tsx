import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'
import { loadProject } from '@/lib/api'
import { ApiUnavailable } from './api-unavailable'
import { ProjectShell } from './project-shell'
import type { ProjectNavKey } from './project-nav'

/**
 * Load the project a stage screen belongs to and wrap the screen in the shared
 * project frame. A missing project is a 404; an unreachable API is an error
 * state, not an empty record.
 */
export async function ProjectPageFrame({
  id,
  active,
  eyebrow,
  title,
  lede,
  children,
}: {
  id: string
  active: ProjectNavKey
  eyebrow: string
  title: string
  lede?: string
  children: ReactNode
}) {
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
          <p className="eyebrow">{eyebrow}</p>
          <h1 className="page-title">{title}</h1>
        </header>
        <ApiUnavailable context="project" />
      </div>
    )
  }

  if (!project) notFound()

  return (
    <ProjectShell
      project={project}
      active={active}
      eyebrow={eyebrow}
      title={title}
      lede={lede}
    >
      {children}
    </ProjectShell>
  )
}
