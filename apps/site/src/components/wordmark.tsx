import Link from 'next/link'

/**
 * The wordmark.
 *
 * FORGE's identity is typographic: black and white at its core, with hierarchy
 * carried by weight and spacing rather than hue (brand reference §1). No
 * graphical logo has been approved yet, so this is set in Geist Mono with a
 * tracked-out wordmark — a deliberate placeholder that is already correct
 * rather than an invented mark.
 */
export function Wordmark({ href = '/' }: { href?: string }) {
  return (
    <Link href={href} className="wordmark" aria-label="FORGE home">
      <span aria-hidden="true" className="wordmark__mark" />
      <span className="wordmark__text">FORGE</span>
    </Link>
  )
}
