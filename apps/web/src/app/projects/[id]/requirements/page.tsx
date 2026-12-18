import type { Metadata } from 'next'
import { ProjectPageFrame } from '@/components/project-page-frame'
import {
  SpecTable,
  StageLayout,
  StageRecord,
  StageStatus,
  StageSteps,
} from '@/components/stage'

export const metadata: Metadata = { title: 'Requirements' }

export default async function RequirementsPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  return (
    <ProjectPageFrame
      id={id}
      active="requirements"
      eyebrow="Stage 03 · Requirements"
      title="Requirements"
      lede="Turn the agreed problem into requirements that can be checked. Each carries an acceptance criterion and a trace back to what it serves."
    >
      <StageStatus>
        The requirements stage is specified in the product documentation but not
        implemented. No problem statement has been approved, so there are no requirements
        to show.
      </StageStatus>

      <StageLayout
        aside={
          <StageRecord
            items={[
              { label: 'Reads', value: 'Approved problem statement' },
              { label: 'Writes', value: 'Requirements set' },
              {
                label: 'Approval',
                value:
                  'The set, each must-have priority, and any requirement added manually',
              },
              { label: 'Status', value: 'Specified, not built' },
            ]}
          />
        }
      >
        <section className="stage-block" aria-labelledby="requirements-set">
          <div className="section-head">
            <h2 id="requirements-set" className="section-head__title">
              The requirements set
            </h2>
            <p className="section-head__meta">No records</p>
          </div>
          <SpecTable
            caption="Requirements set"
            columns={[
              'Ref',
              'Requirement',
              'Acceptance criterion',
              'Priority',
              'Traces to',
            ]}
            empty="No requirements recorded. This table fills when discovery is approved and the requirements artefact is built."
          />
        </section>

        <section className="stage-block" aria-labelledby="requirements-how">
          <div className="section-head">
            <h2 id="requirements-how" className="section-head__title">
              How the stage works
            </h2>
            <p className="section-head__meta">Specified</p>
          </div>
          <StageSteps
            steps={[
              {
                title: 'Derive from the problem',
                body: 'Draft functional and non-functional requirements from the approved problem statement, not from a blank page.',
              },
              {
                title: 'Make each one checkable',
                body: 'Every requirement gets an acceptance criterion. A must-have cannot be approved without one.',
              },
              {
                title: 'Check the edges',
                body: 'Flag requirements that trace to nothing, conflict with each other, or serve no stated goal.',
              },
              {
                title: 'Approve as a set',
                body: 'The set as a whole needs approval. Each must-have priority is confirmed individually, and so is any requirement you add manually.',
              },
            ]}
          />
        </section>
      </StageLayout>
    </ProjectPageFrame>
  )
}
