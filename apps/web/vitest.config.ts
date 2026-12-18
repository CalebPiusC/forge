import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  // Next compiles JSX itself, so the TypeScript config leaves it untouched
  // ("preserve"). The tests are not built by Next and need it compiled.
  esbuild: { jsx: 'automatic' },
  resolve: {
    // The same `@/` alias the application uses (tsconfig `paths`).
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    // No browser environment: components are rendered to markup on the server
    // renderer, which needs none. Behaviour that only exists in a live DOM —
    // focus movement, key handling — is not covered here; see the pull request
    // that introduced these tests for what was verified by hand instead.
    environment: 'node',
    include: ['scripts/**/*.test.mjs', 'src/**/*.test.{ts,tsx}'],
    globals: false,
  },
})
