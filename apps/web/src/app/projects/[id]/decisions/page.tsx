import type { Metadata } from 'next'
import { ProjectPageFrame } from '@/components/project-page-frame'
import {
  RuleList,
  SpecTable,
  StageLayout,
  StageRecord,
  StageStatus,
} from '@/components/stage'

export const metadata: Metadata = { title: 'Decisions' }

export default async function DecisionsPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  return (
    <ProjectPageFrame
      id={id}
      active="decisions"
      eyebrow="Engineering decisions"
      title="Decisions"
      lede="Every consequential choice, recorded with the options it beat and the requirement it serves."
    >
      <StageStatus>
        Decision records are specified but not implemented. This project has no recorded
        decisions because no stage has produced one.
      </StageStatus>

      <StageLayout
        aside={
          <StageRecord
            items={[
              { label: 'Reads', value: 'Approved artefacts' },
              { label: 'Writes', value: 'Append-only decision log' },
              { label: 'Approval', value: 'Each decision, individually' },
              { label: 'Status', value: 'Specified, not built' },
            ]}
          />
        }
      >
        <section className="stage-block" aria-labelledby="decision-log">
          <div className="section-head">
            <h2 id="decision-log" className="section-head__title">
              The decision log
            </h2>
            <p className="section-head__meta">No records</p>
          </div>
          <SpecTable
            caption="Decision log"
            columns={['Ref', 'Decision', 'Status', 'Serves']}
            empty="No decisions recorded. Architecture choices, accepted deviations and scope changes will all appear in this one log."
          />
        </section>

        <section className="stage-block" aria-labelledby="record-anatomy">
          <div className="section-head">
            <h2 id="record-anatomy" className="section-head__title">
              Anatomy of a record
            </h2>
            <p className="section-head__meta">Specified</p>
          </div>
          <dl className="anatomy">
            <div className="anatomy__item">
              <dt className="anatomy__label">Context</dt>
              <dd className="anatomy__body">
                The forces that made a decision necessary, in this project's terms.
              </dd>
            </div>
            <div className="anatomy__item">
              <dt className="anatomy__label">Options</dt>
              <dd className="anatomy__body">
                The alternatives considered, including the one that was not chosen.
              </dd>
            </div>
            <div className="anatomy__item">
              <dt className="anatomy__label">Recommendation</dt>
              <dd className="anatomy__body">
                The choice and the reasoning behind it, linked to what it serves.
              </dd>
            </div>
            <div className="anatomy__item">
              <dt className="anatomy__label">Consequences</dt>
              <dd className="anatomy__body">
                What becomes easier and harder as a result, stated plainly.
              </dd>
            </div>
            <div className="anatomy__item">
              <dt className="anatomy__label">Requirements served</dt>
              <dd className="anatomy__body">
                Stable identifiers of the requirements this decision exists for.
              </dd>
            </div>
          </dl>
        </section>

        <section className="stage-block" aria-labelledby="decision-rules">
          <div className="section-head">
            <h2 id="decision-rules" className="section-head__title">
              Rules of the log
            </h2>
            <p className="section-head__meta">Specified</p>
          </div>
          <RuleList
            rules={[
              'Decisions are superseded, never deleted; the history explains the present.',
              'A decision that serves no requirement is flagged, not silently kept.',
              'The mentor may recommend; only the developer approves.',
              'A change to an approved artefact creates a new version and preserves the old one.',
            ]}
          />
        </section>
      </StageLayout>
    </ProjectPageFrame>
  )
}
