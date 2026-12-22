import { expect, type Page, type TestInfo } from '@playwright/test';

/** Written by the browser about its own graphics driver, not by the site. */
const DRIVER = /GL Driver Message|No available adapters/;

/** Collects console errors and warnings; the site must produce none. */
export function watchConsole(page: Page) {
  const problems: string[] = [];
  page.on('console', (m) => {
    if ((m.type() === 'error' || m.type() === 'warning') && !DRIVER.test(m.text()))
      problems.push(`${m.type()}: ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  return problems;
}

/**
 * Open a path with the project's backend and the loader skipped; wait until the movement is ready.
 * Behaviour is tested on the light quality tier; the render test passes '' to get the machine's own.
 */
export async function open(page: Page, info: TestInfo, path = '/', extra = 'tier=low') {
  const backend = (info.project.metadata as { backend: string }).backend;
  const sep = path.includes('?') ? '&' : '?';
  await page.goto(`${path}${sep}skip&backend=${backend}${extra ? `&${extra}` : ''}`);
  await expect(page.locator('html')).toHaveClass(backend === 'none' ? /no-world/ : /has-world/, {
    timeout: 30_000,
  });
  await page
    .waitForFunction(
      () =>
        !document.querySelector('.loader') ||
        document.querySelector('.loader')!.hasAttribute('hidden') ||
        getComputedStyle(document.querySelector('.loader')!).display === 'none' ||
        getComputedStyle(document.querySelector('.loader')!).visibility === 'hidden',
      null,
      { timeout: 30_000 },
    )
    .catch(() => {});
  await page.waitForTimeout(800);
}

export async function scrollToSection(page: Page, id: string, offset = 0) {
  await page.evaluate(
    ([id, offset]) => {
      const el = document.getElementById(id as string)!;
      window.scrollTo(0, el.getBoundingClientRect().top + scrollY + (offset as number) * innerHeight);
    },
    [id, offset],
  );
  await page.waitForTimeout(900);
}
