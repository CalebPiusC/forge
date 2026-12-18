import Link from 'next/link'

/**
 * The wordmark, shared with the marketing site.
 *
 * FORGE's identity is typographic: hierarchy is carried by weight and spacing
 * rather than hue. No graphical logo has been approved, so this is Geist Mono
 * with a square mark — a deliberate placeholder that is already correct rather
 * than an invented identity.
 */
export function Wordmark({ href = '/' }: { href?: string }) {
  return (
    <Link href={href} className="wordmark" aria-label="FORGE workspace">
      <span aria-hidden="true" className="wordmark__mark" />
      <span className="wordmark__text">FORGE</span>
    </Link>
  )
}
