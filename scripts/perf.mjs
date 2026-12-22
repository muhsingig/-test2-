/**
 * Frame times per section on the real GPU. Usage: node scripts/perf.mjs [--tier=high] [--backend=webgl] [--capped=1] [--base=…]
 * Prints median and 95th-percentile frame time and the tier in use. Runs in well under a minute.
 */
import { arg, launch, worldReady } from './browser.mjs';
const BASE = arg('base', 'http://localhost:4188');
const tier = arg('tier', '');
const backend = arg('backend', '');
// uncapped: measures what the GPU can do, whatever the display or battery saver allows; `--capped=1` keeps
// the display's limit, which is what a visitor gets
const browser = await launch(arg('capped', '') ? [] : ['--disable-gpu-vsync', '--disable-frame-rate-limit']);
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(`${BASE}/?skip&debug${tier && `&tier=${tier}`}${backend && `&backend=${backend}`}`);
const t0 = Date.now();
await worldReady(page);
console.log(`ready ${((Date.now() - t0) / 1000).toFixed(1)}s after load`);
await page.waitForTimeout(+arg('dwell', 0) * 1000); // time on the hero, while later sections warm up
for (const [id, f] of [
  ['exploded', 0.4],
  ['escapement', 0.1],
  ['complications', 1],
  ['gear-train', 0.2],
  ['calendar', 0.5],
  ['parts-tray', 0.2],
  ['crown', 0.2],
]) {
  await page.evaluate(
    ([i, k]) =>
      scrollTo(0, document.getElementById(i).getBoundingClientRect().top + scrollY + k * innerHeight),
    [id, f],
  );
  const r = await page.evaluate(async () => {
    const run = async (ms) => {
      const d = [];
      let last = performance.now();
      const end = last + ms;
      while (last < end) {
        await new Promise(requestAnimationFrame);
        const n = performance.now();
        d.push(n - last);
        last = n;
      }
      return d.sort((a, b) => a - b);
    };
    const settle = await run(1800);
    const d = await run(2200);
    const tier = window.__world.tier();
    return {
      tier,
      hitch: Math.round(settle.at(-1)),
      med: d[d.length >> 1],
      p95: d[Math.floor(d.length * 0.95)],
    };
  });
  console.log(
    `${id.padEnd(14)} median ${r.med.toFixed(1)}ms  p95 ${r.p95.toFixed(1)}ms  worst hitch on arrival ${r.hitch}ms  tier ${r.tier}`,
  );
}
await browser.close();
