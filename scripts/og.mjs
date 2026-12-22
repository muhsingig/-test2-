/**
 * Open Graph image (1200×630) from a real render: the enamel guilloché dial at the complications
 * stage, framed with the name. Needs `npm run preview`. Writes public/og.png.
 */
import { person, workshop } from '../src/content/site.ts';
import { arg, launch, worldReady } from './browser.mjs';

const BASE = arg('base', 'http://localhost:4188');
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
// watches are photographed at ten past ten: the hands frame the dial instead of crossing it
await page.addInitScript(() => {
  const Real = Date;
  const ten = new Real();
  ten.setHours(10, 9, 24, 0);
  const shift = ten.getTime() - Real.now();
  globalThis.Date = class extends Real {
    constructor(...a) {
      if (a.length) super(...a);
      else super(Real.now() + shift);
    }
    static now() {
      return Real.now() + shift;
    }
  };
});
await page.goto(`${BASE}/?skip&tier=high`);
await worldReady(page);
await page.waitForTimeout(2500);
await page.evaluate(() => {
  const el = document.getElementById('complications');
  window.scrollTo(0, el.getBoundingClientRect().top + scrollY + 0.3 * innerHeight);
});
await page.waitForTimeout(3500);
// keep the dial and the type; hide the interface chrome
await page.addStyleTag({
  content: `.hud, .reserve, [data-cursor], .focus-bracket, .crown-ctl, .s-cx__control, .s-cx__info, .s-cx__head { visibility: hidden !important; }
  .og-plate { position: fixed; left: 64px; top: 50%; transform: translateY(-50%); z-index: 9999; color: #c9cdd2; }
  .og-plate b { display: block; font: 600 15px/1 'Hanken Grotesk Variable'; letter-spacing: .34em; text-transform: uppercase; color: #c8a24a; margin-bottom: 22px; }
  .og-plate span { display: block; font: 400 84px/.86 'Bodoni Moda Variable'; letter-spacing: -.03em; }
  .og-plate i { display: block; font: italic 400 84px/.9 'Bodoni Moda Variable'; letter-spacing: -.03em; }
  .og-plate small { display: block; margin-top: 26px; font: 500 13px/1 'Geist Mono'; letter-spacing: .12em; color: #8a8f96; }`,
});
await page.evaluate(
  ([name, role, foot]) => {
    const [first, ...rest] = role.split(' ');
    const d = document.createElement('div');
    d.className = 'og-plate';
    d.innerHTML = `<b>${name}</b><span>${first}</span><i>${rest.join(' ')}</i><small>${foot}</small>`;
    document.body.append(d);
    const dial = document.querySelector('.s-cx__watch');
    dial.style.cssText +=
      ';position:fixed;left:auto;right:64px;top:50%;width:470px;margin:0;transform:translateY(-50%);';
  },
  [person.name, person.role, `${workshop.calibre} · ${person.city}`.toUpperCase()],
);
await page.waitForTimeout(1500);
await page.screenshot({ path: 'public/og.png' });
console.log('wrote public/og.png');
await browser.close();
