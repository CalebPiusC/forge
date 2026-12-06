import { describe, expect, it } from 'vitest'
import { JOURNEY, FEATURES, PRINCIPLES, SITE, NAV } from '../content'
import { DECISIONS, DECISION_COUNTS } from '../decisions'

describe('journey', () => {
  it('lists the seven stages in order', () => {
    expect(JOURNEY.map((s) => s.id)).toEqual([
      'idea',
      'discovery',
      'requirements',
      'architecture',
      'roadmap',
      'build',
      'review',
    ])
  })

  it('says what every stage produces', () => {
    // The site's claim is that each stage leaves something behind. If a stage
    // has no stated output, that claim is unsupported.
    for (const stage of JOURNEY) {
      expect(stage.produces.length).toBeGreaterThan(0)
      expect(stage.body.length).toBeGreaterThan(40)
    }
  })
})

describe('copy', () => {
  it('describes every feature and principle', () => {
    for (const item of [...FEATURES, ...PRINCIPLES]) {
      expect(item.title.length).toBeGreaterThan(0)
      expect(item.body.length).toBeGreaterThan(40)
    }
  })

  it('does not use banned marketing absolutes', () => {
    // "Honest about what it does not know" is a stated principle; the copy has
    // to hold itself to it.
    const text = [
      SITE.description,
      ...FEATURES.map((f) => `${f.title} ${f.body}`),
      ...PRINCIPLES.map((p) => `${p.title} ${p.body}`),
    ]
      .join(' ')
      .toLowerCase()

    for (const banned of ['revolutionary', 'seamless', 'effortless', 'game-changing']) {
      expect(text).not.toContain(banned)
    }
  })

  it('states the project is not yet complete', () => {
    expect(SITE.stage).not.toBe('stable')
  })
})

describe('navigation', () => {
  it('only links to anchors that exist on the landing page', () => {
    const known = new Set([
      '#how-it-works',
      '#features',
      '#principles',
      '#get-started',
      '#status',
    ])

    for (const item of NAV) {
      // A link may be a plain route (like /docs/) rather than an anchor.
      const hashIndex = item.href.indexOf('#')
      if (hashIndex === -1) continue
      expect(known.has(item.href.slice(hashIndex))).toBe(true)
    }
  })
})

describe('decision index', () => {
  it('has an entry per record, with a stable id', () => {
    expect(DECISIONS.length).toBeGreaterThan(0)
    const ids = DECISIONS.map((d) => d.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(id).toMatch(/^\d{4}$/)
  })

  it('counts match the entries', () => {
    for (const status of ['Accepted', 'Proposed', 'Superseded'] as const) {
      expect(DECISION_COUNTS[status]).toBe(
        DECISIONS.filter((d) => d.status === status).length,
      )
    }
  })

  it('every entry points at its own file', () => {
    for (const decision of DECISIONS) {
      expect(decision.path).toContain(`docs/decisions/${decision.id}-`)
      expect(decision.path.endsWith('.md')).toBe(true)
    }
  })

  it('statusDetail is consistent with the classified status', () => {
    // The index shows both a group and the record's own wording; they must not
    // contradict each other.
    for (const decision of DECISIONS) {
      expect(decision.statusDetail.toLowerCase()).toContain(decision.status.toLowerCase())
    }
  })
})
