import { defineConfig } from 'vitest/config'

export default defineConfig({
  // Vite 5 predates `node:sqlite` (added in Node 22.5) and strips the `node:`
  // prefix, then fails to resolve a package called "sqlite". Marking it
  // external keeps it as a real Node builtin import.
  ssr: { external: ['node:sqlite'] },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    testTimeout: 45_000,
    hookTimeout: 45_000,
    globals: false,
  },
})
