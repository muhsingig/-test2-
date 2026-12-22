/**
 * The visitor's watch in the HUD: real local time, seconds hand advancing on the movement's own
 * beats (8 steps per second). If the movement stops, so does this hand.
 */
import { movement } from '../mechanics/sim';
import { loop } from '../core/loop';

export function initMiniWatch() {
  const root = document.querySelector<HTMLElement>('[data-miniwatch]');
  if (!root) return;
  const ticks = root.querySelector('.mw__ticks')!;
  let html = '';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const major = i % 3 === 0;
    const r1 = major ? 30 : 34;
    html += `<line class="${major ? 'major' : ''}" x1="${(Math.sin(a) * r1).toFixed(2)}" y1="${(-Math.cos(a) * r1).toFixed(2)}" x2="${(Math.sin(a) * 39).toFixed(2)}" y2="${(-Math.cos(a) * 39).toFixed(2)}"/>`;
  }
  ticks.innerHTML = html;
  const hour = root.querySelector<SVGElement>('.mw__hour')!;
  const minute = root.querySelector<SVGElement>('.mw__minute')!;
  const seconds = root.querySelector<SVGElement>('.mw__seconds')!;
  let shown = Date.now();
  let lastBeat = -1;
  let label = '';
  const draw = (ms: number) => {
    const d = new Date(ms);
    const s = d.getSeconds() + Math.floor(d.getMilliseconds() / 125) / 8;
    const m = d.getMinutes() + s / 60;
    const h = (d.getHours() % 12) + m / 60;
    seconds.setAttribute('transform', `rotate(${(s * 6).toFixed(2)})`);
    minute.setAttribute('transform', `rotate(${(m * 6).toFixed(2)})`);
    hour.setAttribute('transform', `rotate(${(h * 30).toFixed(2)})`);
    const l = `Your local time, ${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
    if (l !== label) root.setAttribute('aria-label', (label = l));
  };
  draw(shown);
  loop.add(() => {
    const b = movement.beats;
    if (b === lastBeat) return;
    lastBeat = b;
    // each vibration releases the hand to the current real time, quantised to 1/8 s
    shown = Date.now();
    draw(shown);
  });
}
