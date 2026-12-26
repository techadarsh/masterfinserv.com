import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const at = (p: string) => fileURLToPath(new URL(p, import.meta.url))

export default defineConfig({
  resolve: {
    alias: [
      { find: '@payload-config', replacement: at('./src/payload.config.ts') },
      { find: /^@\//, replacement: at('./src/') },
      // "server-only" throws outside a Next server build.
      { find: 'server-only', replacement: at('./tests/empty.ts') },
    ],
  },
  test: { environment: 'node', include: ['src/**/*.test.{ts,tsx}'] },
})
