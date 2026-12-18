import Link from 'next/link'
import type { ReactNode } from 'react'
import type { Project } from '@forge/types'
import { PROJECT_NAV_ITEMS, ProjectNav, type ProjectNavKey } from './project-nav'

/** The surface's name, taken from the navigation so the two cannot drift. */
function surfaceLabel(key: ProjectNavKey): string {
  return PROJECT_NAV_ITEMS.find((item) => item.key === key)?.label ?? ''
}

/**
 * The frame shared by every project surface. The project name stays visible in
 * the breadcrumb and the surface row stays in the same place, so moving between
 * the record and its stages never loses context.
 */
export function ProjectShell({
  project,
  active,
  eyebrow,
  title,
  lede,
  children,
}: {
  project: Project
  active: ProjectNavKey
  eyebrow: string
  title: string
  lede?: string | undefined
  children: ReactNode
}) {
  return (
    <div className="page">
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href="/projects" className="crumbs__link">
          {/* Decoration: read aloud, the arrow is "leftwards arrow Projects". */}
          <span aria-hidden="true">← </span>
          Projects
        </Link>
        <span className="crumbs__sep" aria-hidden="true">
          /
        </span>
        {active === 'overview' ? (
          <span className="crumbs__current" aria-current="page">
            {project.name}
          </span>
        ) : (
          <>
            <Link href={`/projects/${project.id}`} className="crumbs__link">
              {project.name}
            </Link>
            <span className="crumbs__sep" aria-hidden="true">
              /
            </span>
            {/* The trail ends where the reader is, on every surface. */}
            <span className="crumbs__current" aria-current="page">
              {surfaceLabel(active)}
            </span>
          </>
        )}
      </nav>

      <header className="page-head">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="page-title">{title}</h1>
        {lede ? <p className="page-lede">{lede}</p> : null}
      </header>

      <ProjectNav projectId={project.id} active={active} />

      {children}
    </div>
  )
}
