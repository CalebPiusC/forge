import type { Metadata } from 'next'
import Link from 'next/link'
import { ProjectPageFrame } from '@/components/project-page-frame'
import { RuleList, StageLayout, StageRecord, StageStatus } from '@/components/stage'

export const metadata: Metadata = { title: 'Mentor' }

export default async function MentorPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  return (
    <ProjectPageFrame
      id={id}
      active="mentor"
      eyebrow="AI mentor"
      title="Mentor"
      lede="A working surface that questions, explains and records — never one that decides for you."
    >
      <StageStatus status="Not connected">
        The mentor is specified but not connected in this build. There is no provider
        adapter, no model configured and no credentials stored, so no message can be sent.
      </StageStatus>

      <StageLayout
        aside={
          <StageRecord
            items={[
              { label: 'Reads', value: 'Approved artefacts and the current stage' },
              { label: 'Writes', value: 'Proposals and questions' },
              { label: 'Approval', value: 'Every consequential decision' },
              { label: 'Provider', value: 'Not configured' },
            ]}
          />
        }
      >
        <section className="stage-block" aria-labelledby="mentor-panel">
          <div className="section-head">
            <h2 id="mentor-panel" className="section-head__title">
              Conversation
            </h2>
            <p className="section-head__meta">Offline</p>
          </div>
          <div className="mentor-panel">
            <p className="mentor-panel__status">
              <span className="mentor-panel__lights" aria-hidden="true" />
              OFFLINE
            </p>
            <p className="mentor-panel__body">
              The mentor cannot be used yet. When it is connected, it will begin from this
              project&rsquo;s approved artefacts and current stage rather than from a
              blank conversation, and it will say which of them it used.
            </p>
            <p className="mentor-panel__actions">
              <Link className="inline-link" href="/settings#ai-provider">
                View provider status
              </Link>
            </p>
          </div>
        </section>

        <section className="stage-block" aria-labelledby="mentor-behaviour">
          <div className="section-head">
            <h2 id="mentor-behaviour" className="section-head__title">
              Specified behaviour
            </h2>
            <p className="section-head__meta">Not yet implemented</p>
          </div>
          <RuleList
            rules={[
              'Loads approved artefacts before answering, and says which ones it used.',
              'Explains the reasoning behind every recommendation.',
              'Challenges with a question rather than a verdict.',
              'Never invents a requirement, decision or constraint.',
              'Never decides on your behalf; approval stays with the developer.',
              'States uncertainty plainly and small steps over large leaps.',
            ]}
          />
        </section>

        <section className="stage-block" aria-labelledby="mentor-boundary">
          <div className="section-head">
            <h2 id="mentor-boundary" className="section-head__title">
              Where the boundary is
            </h2>
            <p className="section-head__meta">Specified</p>
          </div>
          <p className="prose">
            The mentor is guidance, not authorship. It may propose and question; the
            record only changes when you approve a change. Nothing is written to this
            project automatically.
          </p>
        </section>
      </StageLayout>
    </ProjectPageFrame>
  )
}
