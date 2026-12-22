import { burst, tone, type Voices } from '../engine';

/** The date wheel's instantaneous jump: jumper spring snaps the disc into its detent. */
export function snap(v: Voices) {
  const t = v.ctx.currentTime + 0.002;
  burst(v, t, { freq: 2600, q: 1.4, dur: 0.02, gain: 0.7 });
  tone(v, t, 190, 0.09, 0.22, 120);
  burst(v, t + 0.018, { freq: 5200, q: 10, dur: 0.01, gain: 0.2 });
}
