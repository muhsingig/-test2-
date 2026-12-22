import { burst, type Voices } from '../engine';

/**
 * Two-part escapement sound: the unlock (pallet leaves the tooth) and the drop (next tooth lands).
 * Entry and exit pallets differ slightly, giving the "tick" and the "tock".
 */
export function tick(v: Voices, kind: 'unlock' | 'drop', pallet: 'entry' | 'exit', level = 1) {
  const t = v.ctx.currentTime + 0.002;
  const tock = pallet === 'exit' ? 0.92 : 1;
  if (kind === 'unlock') {
    burst(v, t, { freq: 5200 * tock, q: 3, dur: 0.006, gain: 0.18 * level });
  } else {
    burst(v, t, { freq: 3400 * tock, q: 2.2, dur: 0.012, gain: 0.55 * level });
    burst(v, t + 0.0035, { freq: 7400 * tock, q: 6, dur: 0.005, gain: 0.16 * level });
  }
}
