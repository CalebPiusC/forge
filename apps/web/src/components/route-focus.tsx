'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { focusRouteTarget } from '@/lib/route-focus'

/**
 * Restores a sensible focus position after each client-side navigation.
 *
 * Renders nothing. It compares the path with the one it last saw instead of
 * skipping "the first run", so the initial page load — and React's repeated
 * effect in development — never moves focus; only a real change of route does.
 */
export function RouteFocus() {
  const pathname = usePathname()
  const lastPathname = useRef(pathname)

  useEffect(() => {
    if (lastPathname.current === pathname) return
    lastPathname.current = pathname

    focusRouteTarget(document, window.location.hash)
  }, [pathname])

  return null
}
