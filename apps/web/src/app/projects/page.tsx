import Link from 'next/link'
import type { Metadata } from 'next'
import { listProjects } from '@/lib/api'
import { CreateProjectForm } from './create-project-form'

export const metadata: Metadata = { title: 'Projects' }

// Always read the current local state; there is nothing to cache.
export const dynamic = 'force-dynamic'

export default async function ProjectsPage() {
  const projects = await listProjects()

  return (
    <main
      style={{
        maxWidth: 'var(--forge-content-max)',
        margin: '0 auto',
        padding: 'var(--forge-space-12) var(--forge-space-6)',
      }}
    >
      <nav style={{ marginBottom: 'var(--forge-space-8)' }}>
        <Link
          href="/"
          style={{
            fontSize: 'var(--forge-text-sm)',
            color: 'var(--forge-text-subtle)',
            textDecoration: 'none',
          }}
        >
          ← FORGE
        </Link>
      </nav>

      <header style={{ marginBottom: 'var(--forge-space-8)' }}>
        <h1 style={{ fontSize: 'var(--forge-text-2xl)' }}>Projects</h1>
        <p
          style={{
            marginTop: 'var(--forge-space-2)',
            color: 'var(--forge-text-muted)',
            fontSize: 'var(--forge-text-sm)',
          }}
        >
          One project per product. A project holds its idea, and everything you decide
          about it.
        </p>
      </header>

      <CreateProjectForm />

      <section aria-labelledby="existing" style={{ marginTop: 'var(--forge-space-12)' }}>
        <h2 id="existing" style={{ fontSize: 'var(--forge-text-lg)' }}>
          Your projects
        </h2>

        {projects.length === 0 ? (
          <p
            style={{
              marginTop: 'var(--forge-space-4)',
              padding: 'var(--forge-space-8)',
              border: '1px dashed var(--forge-border-strong)',
              borderRadius: 'var(--forge-radius-lg)',
              color: 'var(--forge-text-muted)',
              fontSize: 'var(--forge-text-sm)',
              textAlign: 'center',
            }}
          >
            No projects yet. Start with an idea above.
          </p>
        ) : (
          <ul
            style={{
              listStyle: 'none',
              padding: 0,
              margin: 'var(--forge-space-4) 0 0',
              display: 'grid',
              gap: 'var(--forge-space-2)',
            }}
          >
            {projects.map((project) => (
              <li key={project.id}>
                <Link
                  href={`/projects/${project.id}`}
                  style={{
                    display: 'block',
                    padding: 'var(--forge-space-4)',
                    border: '1px solid var(--forge-border)',
                    borderRadius: 'var(--forge-radius-md)',
                    textDecoration: 'none',
                    color: 'inherit',
                  }}
                >
                  <span style={{ fontWeight: 'var(--forge-weight-medium)' }}>
                    {project.name}
                  </span>
                  <span
                    style={{
                      display: 'block',
                      marginTop: 'var(--forge-space-1)',
                      fontFamily: 'var(--forge-font-mono)',
                      fontSize: 'var(--forge-text-xs)',
                      color: 'var(--forge-text-subtle)',
                      textTransform: 'uppercase',
                      letterSpacing: '0.06em',
                    }}
                  >
                    {project.currentStage}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  )
}
