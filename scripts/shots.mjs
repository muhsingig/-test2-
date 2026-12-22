/**
 * Screenshots of every section at 1440×900, 768×1024 and 375×812 on each backend.
 * Needs `npm run preview` (http://localhost:4188). Usage:
 *   node scripts/shots.mjs [--base=…] [--backends=webgpu,webgl,none] [--sizes=1440,768,375] [--only=crown] [--tier=high] [--out=shots]
 * Writes <out>/<backend>/<size>/<nn-section>.png; exits 1 if any page logged an error or warning.
 */
import { mkdirSync } from 'node:fs';
import { arg, launch, worldReady } from './browser.mjs';

const BASE = arg('base', 'http://localhost:4188');
const OUT = arg('out', 'shots');
const list = (k, d) => arg(k, d).split(',').filter(Boolean);
const ONLY = list('only', '');
const SIZES = { 1440: [1440, 900], 768: [768, 1024], 375: [375, 812] };
// [file name, section id, fraction of a viewport scrolled into the section, action]
const HOME = [
  ['01a-exploded', 'exploded', 0],
  ['01b-assembling', 'exploded', 0.45, 'track'],
  ['01c-assembled', 'exploded', 1, 'track'],
  ['02-escapement', 'escapement', 0.02],
  ['02b-spec-sheet', 'escapement', 1.3],
  ['03-complications', 'complications', 0.3],
  ['03b-wheel-3', 'complications', 1.6],
  ['05-gear-train', 'gear-train', 0],
  ['06-calendar', 'calendar', 0.3],
  ['06b-calendar-late', 'calendar', 2.5],
  ['07-parts-tray', 'parts-tray', 0],
  ['07b-part-picked', 'parts-tray', 0.25, 'pick'],
  ['08-crown', 'crown', 0],
  ['08b-wound', 'crown', 0, 'wind'],
];
const wanted = (name) => !ONLY.length || ONLY.some((o) => name.includes(o));
let bad = 0;

const browser = await launch();
for (const backend of list('backends', 'webgpu,webgl,none')) {
  for (const size of list('sizes', '1440,768,375')) {
    const [width, height] = SIZES[size];
    const dir = `${OUT}/${backend}/${size}`;
    mkdirSync(dir, { recursive: true });
    const mobile = width < 1000;
    const ctx = await browser.newContext({
      viewport: { width, height },
      hasTouch: mobile,
      isMobile: mobile,
      deviceScaleFactor: width < 600 ? 3 : 1,
    });
    const page = await ctx.newPage();
    const problems = [];
    page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(m.text()));
    page.on('pageerror', (e) => problems.push(e.message));
    const q =
      (backend === 'webgpu' ? '' : `&backend=${backend}`) + (arg('tier') ? `&tier=${arg('tier')}` : '');
    const shot = (name) => page.screenshot({ path: `${dir}/${name}.png` });

    if (wanted('00-regulating')) {
      await page.goto(`${BASE}/?${q}`);
      await page.waitForTimeout(1500);
      await shot('00-regulating');
    }
    const home = HOME.filter(([n]) => wanted(n));
    if (home.length) {
      await page.goto(`${BASE}/?skip${q}`);
      await worldReady(page);
      await page.waitForTimeout(6000); // the later sections warm up behind the hero
    }
    for (const [name, id, frac, action] of home) {
      await page.evaluate(
        ([id, f, track]) => {
          const el = document.getElementById(id);
          const r = el.getBoundingClientRect();
          scrollTo(0, r.top + scrollY + f * (track ? r.height - innerHeight : innerHeight));
        },
        [id, frac, action === 'track'],
      );
      await page.waitForTimeout(1600);
      if (action === 'pick') {
        await page.locator('[data-pt-part]').nth(1).click();
        await page.waitForTimeout(2400);
      }
      if (action === 'wind') {
        await page.locator('[data-cr-crown]').focus();
        for (let i = 0; i < 40; i++) await page.keyboard.press('ArrowUp');
        await page.locator('[data-cr-cta]').waitFor({ state: 'visible' });
        await page.waitForTimeout(3600);
      }
      await shot(name);
    }
    if (wanted('04-calibre')) {
      await page.goto(`${BASE}/calibre/vantor-rail?skip${q}`);
      await worldReady(page);
      await page.waitForTimeout(700);
      await shot('04-calibre');
      await page.waitForTimeout(3000);
      await shot('04a-calibre-dial');
      for (const [n, sel] of [
        ['04b-calibre-notes', '.cs-notes'],
        ['04c-calibre-metrics', '.cs-metrics'],
        ['04d-calibre-plaques', '.cs-gallery'],
      ]) {
        await page.evaluate(
          (s) => scrollBy(0, document.querySelector(s).getBoundingClientRect().top - 90),
          sel,
        );
        await page.waitForTimeout(1600);
        await shot(n);
      }
    }
    const real = await page.evaluate(() => document.documentElement.dataset.backend ?? 'none');
    bad += problems.length;
    console.log(
      `${backend}/${size} [${real}] ${problems.length ? `PROBLEMS\n  ${[...new Set(problems)].join('\n  ')}` : 'clean'}`,
    );
    await ctx.close();
  }
}
await browser.close();
process.exitCode = bad ? 1 : 0;
