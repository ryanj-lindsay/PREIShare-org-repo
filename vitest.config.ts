// Vitest config for unit tests (run by `npm run test` locally and in PR CI).
// Kept separate from vite.config.ts so the TanStack Start / Nitro build plugins don't load for tests.
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
    // Unit tests never reach the network or Supabase; fetch is stubbed per test.
    restoreMocks: true,
    unstubEnvs: true,
    unstubGlobals: true,
  },
})
