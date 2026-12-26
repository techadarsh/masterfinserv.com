import { existsSync } from 'node:fs'
import { defineConfig, devices } from '@playwright/test'

if (existsSync('.env')) process.loadEnvFile('.env')
const baseURL = process.env.E2E_BASE_URL || 'http://localhost:3100'

/** Needs a migrated, seeded database with the ADMIN_EMAIL login. Uses a running server, or starts the last build. */
export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: !!process.env.CI,
  // Every file signs in as the same admin, and Payload can lose a session when one login is used twice at the same moment.
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'line' : 'list',
  use: { baseURL, trace: 'on-first-retry' },
  projects: [
    { name: 'api', testMatch: /.*\.api\.spec\.ts/ },
    { name: 'mobile', testIgnore: /.*\.api\.spec\.ts/, use: { ...devices['Pixel 7'] } },
    { name: 'desktop', testIgnore: /.*\.api\.spec\.ts/, use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: 'pnpm start', url: `${baseURL}/api/health`, reuseExistingServer: true, timeout: 60_000 },
})
