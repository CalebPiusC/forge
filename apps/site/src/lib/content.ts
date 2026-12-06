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
    'An open-source, local-first AI software engineering companion. FORGE helps you understand the problem, state what must be true, choose an architecture you can defend, and plan the work — with every decision recorded.',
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
    produces: 'A stated problem',
    body: 'Articulate what you want to build and who it is for, in your own words. Nothing is generated yet — the first job is to be clear about the starting point.',
  },
  {
    id: 'discovery',
    name: 'Discovery',
    produces: 'Understood context',
    body: 'Interrogate the problem: who has it, what they do today, and what would make the work worth doing. Assumptions get surfaced while they are still cheap to change.',
  },
  {
    id: 'requirements',
    name: 'Requirements',
    produces: 'Checkable requirements',
    body: 'Turn the settled problem into requirements that can be verified, each traceable back to the problem that justified it. MoSCoW priority keeps scope honest.',
  },
  {
    id: 'architecture',
    name: 'Architecture',
    produces: 'Justified structure',
    body: 'Choose a design deliberately. Alternatives and trade-offs are recorded next to the decision, so the reasoning survives longer than your memory of it.',
  },
  {
    id: 'roadmap',
    name: 'Roadmap',
    produces: 'Ordered work',
    body: 'Sequence the work by dependency and risk, so every task serves a requirement rather than an intuition about what to do next.',
  },
  {
    id: 'build',
    name: 'Build',
    produces: 'Guided implementation',
    body: 'Implement against the plan with the requirements and decisions in view, instead of relying on a model to infer intent from a prompt.',
  },
  {
    id: 'review',
    name: 'Review',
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
    title: 'A mentor that asks before it answers',
    body: 'FORGE is built to develop engineers, not to replace the thinking. It challenges assumptions, asks for the reasoning behind a decision, and declines to hand you an architecture you cannot defend.',
  },
  {
    title: 'Decisions that keep their reasons',
    body: 'Requirements, architectural choices and their trade-offs are recorded as you make them, and traceable afterwards. Six months later, the why is still there.',
  },
  {
    title: 'Quality checked against criteria',
    body: 'Every artefact is assessed against six criteria — traceable, checkable, justified, planned, understood and honest — rather than a vague sense that it looks complete.',
  },
  {
    title: 'Your machine, your data',
    body: 'Projects are stored in a SQLite file on your own computer. There are no accounts, no cloud sync and no hosted copy of your work.',
  },
  {
    title: 'Bring your own model',
    body: 'FORGE is designed to work with multiple AI providers using your own key, so the tool is not tied to one vendor and your key never leaves your machine.',
  },
  {
    title: 'Open source, and stays that way',
    body: 'MIT licensed. Read the code, run it yourself, change it for how you work. The decisions behind it are written down in the repository.',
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
