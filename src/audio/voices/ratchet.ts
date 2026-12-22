import { burst, tone, type Voices } from '../engine';

/** The click riding over one ratchet tooth, then the click spring bouncing back. */
export function ratchet(v: Voices, level = 1) {
  const t = v.ctx.currentTime + 0.002;
  burst(v, t, { freq: 6400, q: 5, dur: 0.008, gain: 0.5 * level });
  burst(v, t + 0.011, { freq: 4800, q: 8, dur: 0.006, gain: 0.18 * level });
  tone(v, t, 9200, 0.03, 0.025 * level);
}
