import type { NextConfig } from 'next'

/**
 * The marketing site.
 *
 * This application is exported as static HTML (`output: 'export'`). There is no
 * server runtime, no database and no API: every route is a file generated at
 * build time. That is what makes it deployable to any static host, Vercel
 * included, without a backend or secrets — and it is why it cannot drift into
 * claiming functionality it does not have.
 *
 * The workspace lives in `apps/web` and stays local. See ADR-0022.
 */
const config: NextConfig = {
  output: 'export',
  reactStrictMode: true,
  poweredByHeader: false,
  // The dev badge sits over the page and obscures content during review.
  devIndicators: false,
  // Workspace packages are consumed as source where they have no build step.
  transpilePackages: ['@forge/ui', '@forge/types'],
  images: {
    // The static export has no image optimisation server.
    unoptimized: true,
  },
  // Emit `docs/index.html` rather than `docs.html`, so the export works on
  // hosts that do not rewrite extensionless paths.
  trailingSlash: true,
}

export default config
