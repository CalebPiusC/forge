import type { NextConfig } from 'next'

const config: NextConfig = {
  reactStrictMode: true,
  // The workspace packages are consumed as TypeScript source, so Next compiles
  // them. Avoids a build step in packages that have none.
  transpilePackages: ['@forge/ui', '@forge/types'],
  poweredByHeader: false,
  // The dev overlay is not part of the interface under review.
  devIndicators: false,
}

export default config
