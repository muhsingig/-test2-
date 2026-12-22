/* eslint-disable @typescript-eslint/no-explicit-any */
import { expect, test } from '@playwright/test';
import { open, scrollToSection, watchConsole } from './helpers';

test.describe('MOVEMENT', () => {
  test('home renders with no console errors or warnings', async ({ page }, info) => {
    const problems = watchConsole(page);
    await open(page, info, '/', '');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Tarun');
    for (const id of ['escapement', 'complications', 'gear-train', 'calendar', 'parts-tray', 'crown'])
      await scrollToSection(page, id, 0.2);
    expect(problems).toEqual([]);
  });

  test('keyboard: skip link, reserve navigation and focus', async ({ page }, info) => {
    await open(page, info);
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to content' });
    await expect(skip).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#main')).toBeFocused();
    // the power reserve is a real nav: its stops are links to the sections
    const stop = page.locator('.reserve__stop[data-goto="crown"]');
    await stop.focus();
    await page.keyboard.press('Enter');
    await expect
      .poll(() => page.evaluate(() => document.getElementById('crown')!.getBoundingClientRect().top), {
        timeout: 8000,
      })
      .toBeLessThan(200);
  });

  test('project wheel jumps with the crown keys', async ({ page }, info) => {
    await open(page, info);
    await scrollToSection(page, 'complications', 0.05);
    const crown = page.locator('[data-cx-crown]');
    await crown.focus();
    await expect(crown).toHaveAttribute('aria-valuenow', '1');
    await page.keyboard.press('ArrowRight');
    await expect(crown).toHaveAttribute('aria-valuenow', '2', { timeout: 8000 });
    await expect(page.locator('[data-cx-card="1"]')).toBeVisible();
    await expect(page.locator('[data-cx-card="0"]')).toBeHidden();
  });

  test('the links at the top go to work, about and contact', async ({ page }, info) => {
    await open(page, info);
    const nav = page.getByRole('navigation', { name: 'Main' });
    for (const [name, id] of [
      ['Contact', 'crown'],
      ['About', 'calendar'],
      ['Work', 'complications'],
    ]) {
      await nav.getByRole('link', { name }).click();
      await expect
        .poll(
          () => page.evaluate((x) => Math.abs(document.getElementById(x)!.getBoundingClientRect().top), id),
          { timeout: 8000 },
        )
        .toBeLessThan(200);
    }
  });

  test('dragging the rendered crown upwards winds the movement', async ({ page }, info) => {
    test.skip(info.project.metadata.backend === 'none', 'the drawn crown is turned, not rolled');
    await open(page, info);
    await scrollToSection(page, 'crown', 0);
    const crown = page.locator('[data-cr-crown]');
    const before = Number(await crown.getAttribute('aria-valuenow'));
    const box = (await crown.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, box.y - 200, { steps: 12 });
    await page.mouse.up();
    await expect.poll(async () => Number(await crown.getAttribute('aria-valuenow'))).toBeGreaterThan(before);
  });

  test('case study round trip with back and forward', async ({ page }, info) => {
    const problems = watchConsole(page);
    await open(page, info);
    await scrollToSection(page, 'complications', 0.05);
    await page.locator('.cx-card.is-active .btn').click();
    await expect(page).toHaveURL(/\/calibre\/aurele/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Aurèle');
    await page.locator('.cs-nav__next').click();
    await expect(page).toHaveURL(/\/calibre\/umbra/);
    await page.goBack();
    await expect(page).toHaveURL(/\/calibre\/aurele/);
    await page.goBack();
    await expect(page).toHaveURL(/\/(\?.*)?$/);
    await expect(page.locator('#complications')).toBeVisible();
    await page.goForward();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Aurèle');
    // refresh on a deep link
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Aurèle');
    expect(problems).toEqual([]);
  });

  test('every picture loads and every project links to its code', async ({ page }, info) => {
    await open(page, info, '/calibre/umbra');
    const pictures = page.locator('.cs-shots img');
    await expect(pictures).toHaveCount(3);
    for (const img of await pictures.all()) {
      await img.scrollIntoViewIfNeeded();
      await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBe(1200);
    }
    await expect(page.getByRole('link', { name: 'View the code' })).toHaveAttribute(
      'href',
      /^https:\/\/github\.com\//,
    );
  });

  test('disengaging a gear stops the projects that depend on it', async ({ page }, info) => {
    await open(page, info);
    await scrollToSection(page, 'gear-train', 0.1);
    const twin = page.locator('[data-gt-twin]').first();
    await twin.focus();
    await page.keyboard.press('Enter');
    await expect(twin).toHaveAttribute('aria-valuetext', /disengaged/i);
    await expect(page.locator('[data-gt-state]', { hasText: 'stopped' }).first()).toBeVisible();
    await expect(page.locator('[data-gt-readout]')).not.toContainText('All');
    await page.keyboard.press('Enter');
    await expect(twin).toHaveAttribute('aria-valuetext', /engaged/i);
  });

  test('winding the crown reveals the contact', async ({ page }, info) => {
    await open(page, info);
    await scrollToSection(page, 'crown', 0);
    const cta = page.locator('[data-cr-cta]');
    await expect(cta).toBeHidden();
    const crown = page.locator('[data-cr-crown]');
    await crown.focus();
    for (let i = 0; i < 40 && !(await cta.isVisible()); i++) await page.keyboard.press('ArrowUp');
    await expect(cta).toBeVisible();
    await expect(cta).toContainText('github.com/muhsingig');
    await expect(crown).toHaveAttribute('aria-valuenow', '100');
  });

  test('reduced motion: assembled, words at once, one-press winding', async ({ page }, info) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, info);
    await expect(page.locator('html')).toHaveClass(/is-reduced/);
    await expect(page.locator('[data-assembly-hint]')).toHaveText('The watch is running');
    await scrollToSection(page, 'escapement', 0.1);
    const unlit = await page
      .locator('[data-manifesto] .w')
      .evaluateAll((ws) => ws.filter((w) => getComputedStyle(w).color.includes('0.58)')).length);
    expect(unlit).toBe(0);
    await scrollToSection(page, 'crown', 0);
    await page.locator('[data-cr-button]').click();
    await expect(page.locator('[data-cr-cta]')).toBeVisible();
  });

  test('on a phone nothing is wider than the screen and the projects are one tap away', async ({
    page,
  }, info) => {
    test.setTimeout(120_000); // three page loads
    await page.setViewportSize({ width: 375, height: 812 });
    for (const path of ['/', '/calibre/aurele']) {
      await open(page, info, path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
    }
    await open(page, info);
    await scrollToSection(page, 'complications', 0.05);
    await page.getByRole('button', { name: 'Moonshot', exact: true }).click();
    await expect(page.locator('[data-cx-card="3"]')).toBeVisible({ timeout: 8000 });
  });

  test('ten case-study round trips leave no geometry or texture behind', async ({ page }, info) => {
    test.skip(info.project.metadata.backend === 'none', 'nothing on the GPU');
    test.setTimeout(180_000); // ten full page changes
    await open(page, info, '/', 'debug&tier=low');
    const world = () =>
      page.evaluate(() => {
        const w = (window as any).__world;
        const m = w.renderer.info.memory;
        return { geometries: m.geometries, textures: m.textures, objects: w.scene.children.length };
      });
    const trip = async () => {
      const before = (await world()).objects;
      await scrollToSection(page, 'complications', 0.05);
      await page.locator('.cx-card.is-active .btn').click();
      await expect(page).toHaveURL(/calibre/);
      await expect.poll(async () => (await world()).objects).toBeGreaterThan(before);
      await page.waitForTimeout(300);
      await page.goBack();
      await expect.poll(async () => (await world()).objects).toBe(before);
    };
    // every home section must be mounted before counting
    await expect.poll(async () => (await world()).objects, { timeout: 30_000 }).toBe(8);
    await trip();
    await trip();
    const first = await world();
    for (let i = 0; i < 8; i++) await trip();
    const last = await world();
    info.annotations.push({ type: 'memory', description: JSON.stringify({ first, last }) });
    expect(last).toEqual(first);
  });

  test('a lost graphics context falls back to the drawing', async ({ page }, info) => {
    test.skip(info.project.metadata.backend !== 'webgl', 'WebGL 2 only');
    await open(page, info);
    await page.evaluate(() =>
      document
        .querySelector<HTMLCanvasElement>('#world')!
        .getContext('webgl2')!
        .getExtension('WEBGL_lose_context')!
        .loseContext(),
    );
    await expect(page.locator('html')).toHaveClass(/no-world/);
    await expect(page.locator('#exploded .static-movement')).toBeVisible();
    await expect(page.locator('#escapement .static-movement')).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Tarun');
  });

  test('without graphics every section is drawn, also when the visit starts on a case study', async ({
    page,
  }, info) => {
    test.skip(info.project.metadata.backend !== 'none', 'static only');
    await open(page, info, '/calibre/aurele');
    await page.getByRole('link', { name: 'All work' }).click();
    await expect(page.locator('#complications [data-anchor="dial"] svg')).toBeVisible();
    for (const drawing of ['#exploded .static-movement', '#escapement .static-movement', '.static-portrait'])
      await expect(page.locator(drawing)).toHaveCount(1);
    await expect(page.locator('[data-pt-slot] .static-part')).toHaveCount(12);
  });
});
