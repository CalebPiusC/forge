import type { Metadata } from 'next'
import { ProjectPageFrame } from '@/components/project-page-frame'
import {
  SpecTable,
  StageLayout,
  StageRecord,
  StageStatus,
  StageSteps,
} from '@/components/stage'

export const metadata: Metadata = { title: 'Architecture' }

export default async function ArchitecturePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  return (
    <ProjectPageFrame
      id={id}
      active="architecture"
      eyebrow="Stage 04 · Architecture"
      title="Architecture"
      lede="Choose a structure that can carry the requirements, and record the trade-offs behind every significant choice."
    >
      <StageStatus>
        The architecture stage is specified but not implemented. This project has no
        structure record and no architecture decisions.
      </StageStatus>

      <StageLayout
        aside={
          <StageRecord
            items={[
              { label: 'Reads', value: 'Approved requirements' },
              { label: 'Writes', value: 'Architecture record and decision records' },
              { label: 'Approval', value: 'Every decision individually' },
              { label: 'Status', value: 'Specified, not built' },
            ]}
          />
        }
      >
        <section className="stage-block" aria-labelledby="structure-record">
          <div className="section-head">
            <h2 id="structure-record" className="section-head__title">
              The structure record
            </h2>
            <p className="section-head__meta">Nothing recorded</p>
          </div>
          <div className="structure-grid">
            <div className="structure-block">
              <h3 className="structure-block__label">Components</h3>
              <p className="structure-block__body">
                The parts the system is made of, and what each is responsible for.
              </p>
            </div>
            <div className="structure-block">
              <h3 className="structure-block__label">Boundaries</h3>
              <p className="structure-block__body">
                What is inside the system, what is external, and where trust changes.
              </p>
            </div>
            <div className="structure-block">
              <h3 className="structure-block__label">Data flow</h3>
              <p className="structure-block__body">
                How information moves between components, and what is persisted.
              </p>
            </div>
          </div>
          <p className="footnote">
            These are the three parts of the specified record. None has been produced for
            this project.
          </p>
        </section>

        <section className="stage-block" aria-labelledby="architecture-decisions">
          <div className="section-head">
            <h2 id="architecture-decisions" className="section-head__title">
              Decision records
            </h2>
            <p className="section-head__meta">No decisions</p>
          </div>
          <SpecTable
            caption="Architecture decision records"
            columns={['Ref', 'Decision', 'Options considered', 'Serves']}
            empty="No architecture decisions recorded. Each significant choice will appear here with the options it was chosen over."
          />
        </section>

        <section className="stage-block" aria-labelledby="architecture-how">
          <div className="section-head">
            <h2 id="architecture-how" className="section-head__title">
              How the stage works
            </h2>
            <p className="section-head__meta">Specified</p>
          </div>
          <StageSteps
            steps={[
              {
                title: 'Propose a structure',
                body: 'Describe components, boundaries and data flow in terms of the approved requirements.',
              },
              {
                title: 'State the options',
                body: 'For each significant decision, record the alternatives considered and the trade-offs between them.',
              },
              {
                title: 'Link decisions to requirements',
                body: 'Every decision names the requirements it serves. One that serves none is flagged, not quietly kept.',
              },
              {
                title: 'Approve each decision',
                body: 'The mentor may recommend, but no technology or structure is adopted without explicit approval.',
              },
            ]}
          />
        </section>
      </StageLayout>
    </ProjectPageFrame>
  )
}
