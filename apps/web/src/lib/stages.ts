import type { Stage } from '@forge/types'

/** Display names for the journey stages. The stored values stay lowercase. */
export const STAGE_LABEL: Record<Stage, string> = {
  idea: 'Idea',
  discovery: 'Discovery',
  requirements: 'Requirements',
  architecture: 'Architecture',
  roadmap: 'Roadmap',
  build: 'Build',
  review: 'Review',
}

/** One line describing what each stage turns into. */
export const STAGE_DESCRIPTION: Record<Stage, string> = {
  idea: 'The original idea, stored exactly as it was written.',
  discovery: 'Agree the problem, the user, and what success would look like.',
  requirements: 'Turn the problem into requirements that can be checked.',
  architecture: 'Choose a structure and record the trade-offs.',
  roadmap: 'Order milestones and tasks by dependency and risk.',
  build: 'Work through the plan with guidance tied to approved decisions.',
  review: 'Compare what was built with what was promised, and learn from it.',
}

/**
 * The stage screens that exist in this application. Discovery and build are
 * part of the journey model but have no dedicated screen in this build; their
 * status is shown on the project overview.
 */
export const STAGE_SCREEN: Partial<Record<Stage, string>> = {
  requirements: 'requirements',
  architecture: 'architecture',
  roadmap: 'roadmap',
  review: 'reviews',
}

export const EXPERIENCE_LABEL = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  experienced: 'Experienced',
} as const

/**
 * The one name for "no experience level recorded". The creation form, the
 * settings form and the project record all show the same stored value, so they
 * must not call it three different things.
 */
export const EXPERIENCE_UNSET_LABEL = 'Not set'
