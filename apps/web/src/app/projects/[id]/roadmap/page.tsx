import type { Metadata } from 'next'
import { ProjectPageFrame } from '@/components/project-page-frame'
import {
  RuleList,
  SpecTable,
  StageLayout,
  StageRecord,
  StageStatus,
  StageSteps,
} from '@/components/stage'

export const metadata: Metadata = { title: 'Roadmap' }

export default async function RoadmapPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  return (
    <ProjectPageFrame
      id={id}
      active="roadmap"
      eyebrow="Stage 05 · Roadmap"
      title="Roadmap and milestones"
      lede="Order the work by dependency and risk, with every task traceable to a requirement."
    >
      <StageStatus>
        The roadmap stage is specified but not implemented. No milestones or tasks have
        been derived for this project.
      </StageStatus>

      <StageLayout
        aside={
          <StageRecord
            items={[
              { label: 'Reads', value: 'Approved requirements' },
              { label: 'Writes', value: 'Roadmap with milestones and tasks' },
              { label: 'Approval', value: 'The roadmap as a whole' },
              { label: 'Status', value: 'Specified, not built' },
            ]}
          />
        }
      >
        <section className="stage-block" aria-labelledby="milestones">
          <div className="section-head">
            <h2 id="milestones" className="section-head__title">
              Milestones and tasks
            </h2>
            <p className="section-head__meta">Nothing planned</p>
          </div>
          <SpecTable
            caption="Milestones and tasks"
            columns={['Milestone', 'Objective', 'Tasks', 'Acceptance criterion']}
            empty="No milestones recorded. This table fills when an approved requirements set is decomposed into ordered work."
          />
        </section>

        <section className="stage-block" aria-labelledby="roadmap-rules">
          <div className="section-head">
            <h2 id="roadmap-rules" className="section-head__title">
              Coverage rules
            </h2>
            <p className="section-head__meta">Specified</p>
          </div>
          <RuleList
            rules={[
              'Every task traces to at least one approved requirement.',
              'A requirement without a task is flagged as unplanned, not silently dropped.',
              'Risk is sequenced early; ordering follows dependencies rather than convenience.',
              'Adding or dropping a scoped requirement requires explicit approval of the roadmap change.',
            ]}
          />
        </section>

        <section className="stage-block" aria-labelledby="roadmap-how">
          <div className="section-head">
            <h2 id="roadmap-how" className="section-head__title">
              How the stage works
            </h2>
            <p className="section-head__meta">Specified</p>
          </div>
          <StageSteps
            steps={[
              {
                title: 'Decompose the requirements',
                body: 'Turn each approved requirement into one or more actionable tasks with stable identifiers.',
              },
              {
                title: 'Order by dependency',
                body: 'Group tasks into milestones and sequence them so nothing is planned before what it needs.',
              },
              {
                title: 'Trace every task',
                body: 'Link each task back to the requirement it serves and surface anything left unplanned.',
              },
              {
                title: 'Approve the roadmap',
                body: 'The roadmap as a whole requires approval before build guidance can begin.',
              },
            ]}
          />
        </section>
      </StageLayout>
    </ProjectPageFrame>
  )
}
