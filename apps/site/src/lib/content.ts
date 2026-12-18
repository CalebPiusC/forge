/**
 * Site-wide constants.
 *
 * Every externally visible fact lives here rather than being repeated across
 * pages, so there is one place to correct when it changes.
 */
export const SITE = {
  name: 'FORGE',
  tagline: 'From an idea to an engineered product.',
  description:
    'An open-source, local-first workspace for planning software properly — from idea to requirements, architecture and roadmap, with the reasoning kept. Early development.',
  repository: 'https://github.com/CalebPiusC/forge',
  licence: 'MIT',
  /** The current development stage, stated plainly wherever it matters. */
  stage: 'early development',
} as const

export const NAV = [
  { href: '/#how-it-works', label: 'How it works' },
  { href: '/#principles', label: 'Principles' },
  { href: '/docs/', label: 'Docs' },
] as const

/**
 * The seven stages of the journey, mirroring the domain model in
 * `@forge/types`. Descriptions say what the stage produces, because that is
 * what makes the sequence useful rather than decorative.
 */
export const JOURNEY = [
  {
    id: 'idea',
    name: 'Idea',
    question: 'What are you building, and who is it for?',
    produces: 'A stated problem',
    body: 'Articulate what you want to build and who it is for, in your own words. Nothing is generated yet — the first job is to be clear about the starting point.',
  },
  {
    id: 'discovery',
    name: 'Discovery',
    question: 'Is the problem understood — and worth solving?',
    produces: 'Understood context',
    body: 'Interrogate the problem: who has it, what they do today, and what would make the work worth doing. Assumptions get surfaced while they are still cheap to change.',
  },
  {
    id: 'requirements',
    name: 'Requirements',
    question: 'What must be true for this to work?',
    produces: 'Checkable requirements',
    body: 'Turn the settled problem into requirements that can be verified, each traceable back to the problem that justified it. MoSCoW priority keeps scope honest.',
  },
  {
    id: 'architecture',
    name: 'Architecture',
    question: 'How should it be structured, and why?',
    produces: 'Justified structure',
    body: 'Choose a design deliberately. Alternatives and trade-offs are recorded next to the decision, so the reasoning survives longer than your memory of it.',
  },
  {
    id: 'roadmap',
    name: 'Roadmap',
    question: 'In what order should the work happen?',
    produces: 'Ordered work',
    body: 'Sequence the work by dependency and risk, so every task serves a requirement rather than an intuition about what to do next.',
  },
  {
    id: 'build',
    name: 'Build',
    question: 'Does the implementation match the plan?',
    produces: 'Guided implementation',
    body: 'Implement against the plan with the requirements and decisions in view, instead of relying on a model to infer intent from a prompt.',
  },
  {
    id: 'review',
    name: 'Review',
    question: 'What was actually delivered?',
    produces: 'Honest assessment',
    body: 'Check what was built against what was promised, and record where it diverged. The gap is the most useful artefact the process produces.',
  },
] as const

/**
 * What FORGE does, in the order a reader needs it. Each entry answers a
 * different question: what it is, how it behaves, and what you end up with.
 */
export const FEATURES = [
  {
    title: 'It asks before it answers',
    body: 'FORGE is designed to question the problem before offering a solution, and to decline an architecture you cannot defend.',
  },
  {
    title: 'Decisions keep their reasons',
    body: 'Every choice is meant to record the alternatives and the trade-off, so the reasoning survives longer than your memory of it.',
  },
  {
    title: 'Quality is checked, not asserted',
    body: 'The plan is to assess each artefact against six criteria: traceable, checkable, justified, planned, understood and honest.',
  },
  {
    title: 'Your work stays on your machine',
    body: 'Projects are stored in a local SQLite file. There are no accounts, no cloud sync and no hosted copy of your work.',
  },
  {
    title: 'Your model, your key',
    body: 'The AI layer is designed behind a provider contract, so the tool is not tied to one vendor and a key never becomes part of the project.',
  },
  {
    title: 'Open source throughout',
    body: 'MIT licensed. Read the code, run it yourself and inspect the decisions behind it, which are written down in the repository.',
  },
] as const

/**
 * The principles that constrain the product. These are commitments, so they
 * are stated as such rather than as marketing claims.
 */
export const PRINCIPLES = [
  {
    title: 'Understanding over output',
    body: 'Generating code quickly is not the goal. Leaving with a better grasp of the problem and the design is.',
  },
  {
    title: 'Local by default',
    body: 'Your work lives on your machine. Nothing is uploaded, and there is no account to create.',
  },
  {
    title: 'Honest about what it does not know',
    body: 'A tool that guesses confidently is worse than one that says it is unsure. FORGE is built to mark uncertainty rather than hide it.',
  },
  {
    title: 'Reversible decisions',
    body: 'Nothing important happens without your approval, and the record of why is kept.',
  },
] as const
