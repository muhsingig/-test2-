import { defineConfig } from '@playwright/test';

/**
 * E2E runs against the production build (vite preview), once per backend, in the installed Chrome:
 * it draws on the real GPU and has WebGPU. On a machine without either, run
 * `PW_CHANNEL= npm run test:e2e -- --project=webgl --project=static` to use the bundled Chromium.
 */
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: 3,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4188',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
    channel: process.env.PW_CHANNEL ?? 'chrome',
    launchOptions: { args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist'] },
  },
  projects: [
    {
      name: 'webgpu',
      use: { viewport: { width: 1440, height: 900 } },
      metadata: { backend: 'webgpu' },
    },
    {
      name: 'webgl',
      use: { viewport: { width: 1440, height: 900 } },
      metadata: { backend: 'webgl' },
    },
    {
      name: 'static',
      use: { viewport: { width: 1440, height: 900 } },
      metadata: { backend: 'none' },
    },
  ],
  webServer: {
    command: 'npm run build && npm run preview',
    url: 'http://localhost:4188',
    reuseExistingServer: true,
    timeout: 240_000,
  },
});
