import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { STAGES } from '@forge/types'
import { getProject } from '@/lib/api'

export const dynamic = 'force-dynamic'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const { id } = await params
  const project = await getProject(id)
  return { title: project?.name ?? 'Project' }
}

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const project = await getProject(id)

  if (!project) notFound()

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
          href="/projects"
          style={{
            fontSize: 'var(--forge-text-sm)',
            color: 'var(--forge-text-subtle)',
            textDecoration: 'none',
          }}
        >
          ← Projects
        </Link>
      </nav>

      <header style={{ maxWidth: '46rem' }}>
        <h1 style={{ fontSize: 'var(--forge-text-2xl)' }}>{project.name}</h1>
        <p
          style={{
            marginTop: 'var(--forge-space-4)',
            padding: 'var(--forge-space-4)',
            borderLeft: '2px solid var(--forge-accent)',
            background: 'var(--forge-surface-raised)',
            color: 'var(--forge-text-muted)',
            whiteSpace: 'pre-wrap',
          }}
        >
          {project.seedIdea}
        </p>
      </header>

      <section aria-labelledby="journey" style={{ marginTop: 'var(--forge-space-12)' }}>
        <h2 id="journey" style={{ fontSize: 'var(--forge-text-lg)' }}>
          Journey
        </h2>
        <ol
          style={{
            listStyle: 'none',
            padding: 0,
            margin: 'var(--forge-space-4) 0 0',
            display: 'grid',
            gap: '1px',
            border: '1px solid var(--forge-border)',
            borderRadius: 'var(--forge-radius-lg)',
            overflow: 'hidden',
            background: 'var(--forge-border)',
          }}
        >
          {STAGES.map((stage) => {
            const isCurrent = stage === project.currentStage
            return (
              <li
                key={stage}
                aria-current={isCurrent ? 'step' : undefined}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 'var(--forge-space-4)',
                  padding: 'var(--forge-space-4) var(--forge-space-6)',
                  background: 'var(--forge-surface)',
                }}
              >
                <span
                  style={{
                    fontFamily: 'var(--forge-font-mono)',
                    fontSize: 'var(--forge-text-sm)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    color: isCurrent ? 'var(--forge-text)' : 'var(--forge-text-subtle)',
                  }}
                >
                  {stage}
                </span>
                <span
                  style={{
                    fontSize: 'var(--forge-text-xs)',
                    color: isCurrent
                      ? 'var(--forge-text-muted)'
                      : 'var(--forge-text-subtle)',
                  }}
                >
                  {isCurrent ? 'Current stage' : 'Not started'}
                </span>
              </li>
            )
          })}
        </ol>
        <p
          style={{
            marginTop: 'var(--forge-space-4)',
            fontSize: 'var(--forge-text-sm)',
            color: 'var(--forge-text-subtle)',
          }}
        >
          Stage guidance and approvals arrive with the mentor increment.
        </p>
      </section>
    </main>
  )
}
