/**
 * Launches installed Chrome headless, which renders on the real GPU and has a WebGPU adapter.
 * Falls back to Playwright's bundled Chromium (software WebGL 2, no WebGPU, much slower).
 */
import { chromium } from '@playwright/test';

const base = ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--hide-scrollbars'];
export async function launch(extra = []) {
  const args = [...base, ...extra];
  try {
    return await chromium.launch({ channel: 'chrome', args });
  } catch {
    console.log('Chrome not found: using bundled Chromium with software rendering');
    return chromium.launch({ args });
  }
}
export const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
export const worldReady = (page, timeout = 40000) =>
  page.waitForFunction(
    () => /has-world|no-world/.test(document.documentElement.className) && !document.querySelector('.loader'),
    null,
    { timeout },
  );
