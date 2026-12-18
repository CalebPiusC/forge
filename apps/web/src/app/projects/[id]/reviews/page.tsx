import type { Metadata } from 'next'
import { ProjectPageFrame } from '@/components/project-page-frame'
import { RuleList, StageLayout, StageRecord, StageStatus } from '@/components/stage'

export const metadata: Metadata = { title: 'Reviews' }

/**
 * The value a review block would hold. A bare dash is read aloud as nothing, or
 * as "dash", so the dash is decoration and the words carry the meaning.
 */
function NotAvailable() {
  return (
    <p className="review-block__value">
      <span aria-hidden="true">—</span>
      <span className="visually-hidden">Not available</span>
    </p>
  )
}

export default async function ReviewsPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  return (
    <ProjectPageFrame
      id={id}
      active="reviews"
      eyebrow="Stage 07 · Review"
      title="Engineering reviews"
      lede="Compare what was built with what was promised, and carry the lessons forward."
    >
      <StageStatus>
        The review stage is specified but not implemented. It would also have nothing to
        compare: this project has no approved requirements, architecture record or build
        history.
      </StageStatus>

      <StageLayout
        aside={
          <StageRecord
            items={[
              {
                label: 'Reads',
                value: 'Approved requirements, architecture and roadmap',
              },
              { label: 'Writes', value: 'Review report' },
              { label: 'Approval', value: 'Findings and lessons' },
              { label: 'Status', value: 'Specified, not built' },
            ]}
          />
        }
      >
        <section className="stage-block" aria-labelledby="review-report">
          <div className="section-head">
            <h2 id="review-report" className="section-head__title">
              Review report
            </h2>
            <p className="section-head__meta">Nothing to review</p>
          </div>
          <div className="review-grid">
            <div className="review-block">
              <h3 className="review-block__label">Requirement coverage</h3>
              <NotAvailable />
              <p className="review-block__body">
                Which approved requirements were met, partly met or missed, each with
                evidence.
              </p>
            </div>
            <div className="review-block">
              <h3 className="review-block__label">Architecture drift</h3>
              <NotAvailable />
              <p className="review-block__body">
                Where the built system departed from the approved architecture, and
                whether that departure was recorded.
              </p>
            </div>
            <div className="review-block">
              <h3 className="review-block__label">Lessons</h3>
              <NotAvailable />
              <p className="review-block__body">
                What to keep, what to change, and which decisions deserve revisiting.
              </p>
            </div>
          </div>
        </section>

        <section className="stage-block" aria-labelledby="review-rules">
          <div className="section-head">
            <h2 id="review-rules" className="section-head__title">
              What a review must do
            </h2>
            <p className="section-head__meta">Specified</p>
          </div>
          <RuleList
            rules={[
              'Judge the build against approved requirements, not against memory.',
              'Cite evidence for every finding; an unsupported claim is not a finding.',
              'Report drift even when the result is better than the plan.',
              'Carry lessons into decisions rather than leaving them in the report.',
            ]}
          />
        </section>
      </StageLayout>
    </ProjectPageFrame>
  )
}
