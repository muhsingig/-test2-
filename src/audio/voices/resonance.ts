import { burst, tone, type Voices } from '../engine';

/** The case ringing as the wound movement surges back to life. */
export function resonance(v: Voices) {
  const t = v.ctx.currentTime + 0.01;
  tone(v, t, 82, 1.8, 0.16, 110);
  tone(v, t, 2140, 1.2, 0.03);
  tone(v, t + 0.05, 3720, 0.9, 0.02);
  burst(v, t, { freq: 1800, q: 0.8, dur: 0.4, gain: 0.12, type: 'lowpass' });
}
