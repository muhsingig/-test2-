/**
 * The frame loop, on the gsap ticker (shared with Lenis). Order per frame:
 * simulation → store → per-frame subscribers (HUD, sections) → world render.
 */
import { gsap } from 'gsap';
import { movement } from '../mechanics/sim';
import { store } from './store';

export type FrameFn = (dt: number, time: number) => void;
const subs = new Set<FrameFn>();
let renderFn: FrameFn | null = null;
let last = 0;

export const loop = {
  start() {
    last = performance.now();
    gsap.ticker.add(tick);
  },
  add(fn: FrameFn) {
    subs.add(fn);
    return () => subs.delete(fn);
  },
  setRender(fn: FrameFn | null) {
    renderFn = fn;
  },
};

function tick() {
  const now = performance.now();
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  // the movement keeps real time even when motion is paused: only the visuals hold still
  movement.advance(dt);
  store.set('beat', movement.beats);
  store.set('scrollEnergy', store.get('scrollEnergy') * Math.exp(-dt * 2.5));
  for (const fn of subs) fn(dt, now / 1000);
  renderFn?.(dt, now / 1000);
}
