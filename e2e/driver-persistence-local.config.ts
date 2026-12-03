import { defineConfig, devices } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const port = process.env.FLEET_DRIVERS_WEB_PORT ?? '5191';
export default defineConfig({
  testDir: '.',
  testMatch: 'driver-persistence-local.spec.ts',
  workers: 1,
  retries: 0,
  expect: { timeout: 15_000 },
  reporter: [['list'], ['json', { outputFile: process.env.FLEET_DRIVERS_RESULTS }]],
  use: {
    ...devices['Desktop Chrome'],
    viewport: { width: 1440, height: 1000 },
    baseURL: `http://127.0.0.1:${port}`,
    trace: 'retain-on-failure',
  },
  webServer: {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    command: `"${process.execPath}" node_modules/vite/bin/vite.js --host 127.0.0.1 --port ${port}`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: false,
    env: { VITE_APP_ENV: 'production', VITE_FUEL_CARDS_DEMO: 'false' },
  },
});
