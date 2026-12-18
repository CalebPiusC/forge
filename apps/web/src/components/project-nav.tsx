import Link from 'next/link'

export const PROJECT_NAV_ITEMS = [
  { key: 'overview', label: 'Overview', segment: '' },
  { key: 'requirements', label: 'Requirements', segment: '/requirements' },
  { key: 'architecture', label: 'Architecture', segment: '/architecture' },
  { key: 'roadmap', label: 'Roadmap', segment: '/roadmap' },
  { key: 'decisions', label: 'Decisions', segment: '/decisions' },
  { key: 'mentor', label: 'Mentor', segment: '/mentor' },
  { key: 'reviews', label: 'Reviews', segment: '/reviews' },
] as const

export type ProjectNavKey = (typeof PROJECT_NAV_ITEMS)[number]['key']

/**
 * The project's working surfaces. The journey stages remain the mental model;
 * these are the screens that hold their records. The row scrolls rather than
 * collapsing, so no surface is hidden behind a menu.
 */
export function ProjectNav({
  projectId,
  active,
}: {
  projectId: string
  active: ProjectNavKey
}) {
  return (
    <nav className="project-nav" aria-label="Project">
      <ul className="project-nav__list">
        {PROJECT_NAV_ITEMS.map((item) => (
          <li key={item.key}>
            <Link
              href={`/projects/${projectId}${item.segment}`}
              className="project-nav__link"
              aria-current={active === item.key ? 'page' : undefined}
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
