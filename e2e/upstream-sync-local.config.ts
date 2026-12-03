import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';

const projectRoot = fileURLToPath(new URL('..', import.meta.url));
const runtimePath = resolve(projectRoot, '.deploy-validation/upstream-sync/local-runtime.json');
process.env.FSPH_UPSTREAM_SYNC_LOCAL = 'true';
const runtime = JSON.parse(readFileSync(runtimePath, 'utf8')) as { apiUrl: string };
const api = new URL(runtime.apiUrl);
if (api.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(api.hostname)) {
  throw new Error('A validação exige uma API HTTP local com banco isolado.');
}

export default defineConfig({
  testDir: '.',
  testMatch: 'upstream-sync-local.spec.ts',
  workers: 1,
  retries: 0,
  timeout: 60_000,
  reporter: [['list']],
  outputDir: '../.deploy-validation/upstream-sync/browser-results',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: 'http://127.0.0.1:5187',
    trace: 'off',
    video: 'off',
    screenshot: 'off',
    timezoneId: 'America/Fortaleza',
  },
  webServer: {
    cwd: projectRoot,
    command: `"${process.execPath}" node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5187`,
    url: 'http://127.0.0.1:5187',
    reuseExistingServer: false,
    env: { VITE_API_PROXY_TARGET: api.origin, VITE_API_URL: '/api' },
  },
});
