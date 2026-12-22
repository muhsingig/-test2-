/**
 * 00 REGULATING — the loader is a timegrapher listening to the movement.
 *
 * Every dot is a real vibration of the simulated movement. Its vertical position is the beat's
 * timing deviation: the regulated rate (+2 s/d) and beat error (0.1 ms) of the calibre, plus noise
 * that shrinks as the real loading work (chunk download, renderer init, shader compilation)
 * completes — so the trace settles into two clean parallel lines exactly when the site is ready.
 * SVG, not WebGL: it paints before three.js has downloaded.
 */
import { gsap } from 'gsap';
import { movement } from '../mechanics/sim';
import { loop } from '../core/loop';
import { store } from '../core/store';
import { EASE } from '../core/eases';

const W = 600;
const H = 220;
const WINDOW_S = 7;
const MS_TO_PX = 46;
const RATE_S_PER_DAY = 2;
const BEAT_ERROR_MS = 0.1;

export interface LoaderHandle {
  setProgress(p: number, status?: string): void;
  /** resolves with the visitor's choice (or silently after the timeout) */
  done: Promise<'sound' | 'silent'>;
  close(): Promise<void>;
}

export function startLoader(): LoaderHandle {
  const root = document.getElementById('loader')!;
  const trace = root.querySelector<SVGGElement>('[data-tg-trace]')!;
  const grid = root.querySelector<SVGGElement>('.tg__grid')!;
  const status = root.querySelector<HTMLElement>('[data-tg-status]')!;
  const rate = root.querySelector<HTMLElement>('[data-tg="rate"]')!;
  const amp = root.querySelector<HTMLElement>('[data-tg="amp"]')!;
  const beat = root.querySelector<HTMLElement>('[data-tg="beat"]')!;
  document.documentElement.classList.add('is-loading');

  let g = '';
  for (let i = 1; i < 12; i++) g += `<line x1="${(i * W) / 12}" y1="0" x2="${(i * W) / 12}" y2="${H}"/>`;
  for (let i = 1; i < 6; i++)
    g += `<line class="${i === 3 ? 'axis' : ''}" x1="0" y1="${(i * H) / 6}" x2="${W}" y2="${(i * H) / 6}"/>`;
  grid.innerHTML = g;

  const NS = 'http://www.w3.org/2000/svg';
  const MAX = Math.ceil(WINDOW_S * 8) + 4;
  const dots: { el: SVGCircleElement; t: number; y: number }[] = [];
  let progress = 0;
  let shownProgress = 0;
  const t0 = performance.now() / 1000;
  let seed = 7;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647 - 0.5;
  };

  const off = movement.onBeat((e) => {
    if (e.type !== 'drop') return;
    const t = performance.now() / 1000 - t0;
    const noise = 1 - shownProgress;
    // deviation in ms: rate slope + half the beat error either side + loading noise
    const dev =
      (RATE_S_PER_DAY / 86400) * 1000 * t * 18 +
      (e.pallet === 'entry' ? 1 : -1) * BEAT_ERROR_MS * 0.5 * 6 +
      rand() * 5.5 * noise * noise +
      Math.sin(t * 9.1) * 0.9 * noise;
    const el = document.createElementNS(NS, 'circle');
    el.setAttribute('r', '1.7');
    trace.appendChild(el);
    dots.push({ el, t, y: H / 2 - dev * MS_TO_PX - 30 });
    if (dots.length > MAX) dots.shift()!.el.remove();
  });

  const unloop = loop.add((dt) => {
    shownProgress += (progress - shownProgress) * (1 - Math.exp(-dt * 3));
    const now = performance.now() / 1000 - t0;
    for (const d of dots) {
      const x = W - ((now - d.t) / WINDOW_S) * W;
      d.el.setAttribute('cx', x.toFixed(1));
      d.el.setAttribute('cy', d.y.toFixed(1));
    }
    const noise = 1 - shownProgress;
    rate.textContent = `${noise > 0.05 ? (rand() * 60 * noise + RATE_S_PER_DAY).toFixed(0).replace(/^(?!-)/, '+') : '+2'} s/d`;
    amp.textContent = `${Math.round(movement.amplitudeDeg)}°`;
    beat.textContent = `${(BEAT_ERROR_MS + Math.abs(rand()) * 2.4 * noise).toFixed(1)} ms`;
  });

  let resolveDone!: (v: 'sound' | 'silent') => void;
  const done = new Promise<'sound' | 'silent'>((r) => (resolveDone = r));
  let settled = false;
  const choose = (v: 'sound' | 'silent') => {
    if (settled) return;
    settled = true;
    resolveDone(v);
  };
  root.querySelector('[data-loader="sound"]')!.addEventListener('click', () => choose('sound'));
  root.querySelector('[data-loader="silent"]')!.addEventListener('click', () => choose('silent'));
  // never block: continue silently after 4 s
  const timer = window.setTimeout(() => choose('silent'), 4000);
  if (new URLSearchParams(location.search).has('skip')) choose('silent');

  return {
    setProgress(p, s) {
      progress = Math.max(progress, Math.min(1, p));
      if (s) status.textContent = s;
    },
    done,
    async close() {
      clearTimeout(timer);
      off();
      root.classList.add('is-leaving');
      document.documentElement.classList.remove('is-loading');
      store.set('ready', true);
      if (store.get('reducedMotion')) {
        unloop();
        root.remove();
        return;
      }
      // the timegrapher's lid lifts away: a ratcheted reveal, not a fade
      await gsap.to(root, { clipPath: 'inset(0 0 100% 0)', duration: 0.9, ease: EASE.ratchet });
      unloop();
      root.remove();
    },
  };
}
