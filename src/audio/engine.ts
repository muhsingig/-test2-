/**
 * Procedural Web Audio engine. Off by default; the context is created on the first user gesture
 * that enables sound. Every voice is synthesised: noise bursts through a resonant "case" body.
 */
import { store } from '../core/store';

export interface Voices {
  ctx: AudioContext;
  out: GainNode;
  /** the case: a bank of resonant band-passes every voice is fed through */
  body: AudioNode;
  noise: AudioBuffer;
}

let v: Voices | null = null;

function makeNoise(ctx: AudioContext): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * 0.25);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let seed = 1234567;
  for (let i = 0; i < len; i++) {
    seed = (seed * 16807) % 2147483647;
    d[i] = (seed / 2147483647) * 2 - 1;
  }
  return buf;
}

function build(): Voices {
  const ctx = new AudioContext({ latencyHint: 'interactive' });
  const out = ctx.createGain();
  out.gain.value = 0.0;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.ratio.value = 3;
  out.connect(comp).connect(ctx.destination);
  // case resonance: three modes of a small steel case
  const body = ctx.createGain();
  body.gain.value = 1;
  const modes = [
    { f: 2140, q: 26, g: 0.9 },
    { f: 3720, q: 32, g: 0.6 },
    { f: 6150, q: 40, g: 0.35 },
  ];
  const direct = ctx.createGain();
  direct.gain.value = 0.35;
  body.connect(direct).connect(out);
  for (const m of modes) {
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = m.f;
    bp.Q.value = m.q;
    const g = ctx.createGain();
    g.gain.value = m.g * 2.2;
    body.connect(bp).connect(g).connect(out);
  }
  return { ctx, out, body, noise: makeNoise(ctx) };
}

export const audio = {
  get voices(): Voices | null {
    return v;
  },
  /** must be called from a user gesture */
  async enable() {
    v ??= build();
    if (v.ctx.state !== 'running') await v.ctx.resume();
    v.out.gain.cancelScheduledValues(v.ctx.currentTime);
    v.out.gain.setTargetAtTime(0.9, v.ctx.currentTime, 0.08);
    store.set('audio', true);
  },
  disable() {
    if (v) v.out.gain.setTargetAtTime(0, v.ctx.currentTime, 0.05);
    store.set('audio', false);
  },
  get on(): boolean {
    return !!v && store.get('audio') && v.ctx.state === 'running';
  },
};

/** Short filtered noise burst routed through the case body. */
export function burst(
  vo: Voices,
  t: number,
  opts: { freq: number; q: number; dur: number; gain: number; type?: BiquadFilterType },
) {
  const src = vo.ctx.createBufferSource();
  src.buffer = vo.noise;
  const f = vo.ctx.createBiquadFilter();
  f.type = opts.type ?? 'bandpass';
  f.frequency.value = opts.freq;
  f.Q.value = opts.q;
  const g = vo.ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(opts.gain, t + 0.0006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + opts.dur);
  src.connect(f).connect(g).connect(vo.body);
  src.start(t, Math.random() * 0.2, opts.dur + 0.02);
}

/** Decaying sine, for thumps and rings. */
export function tone(vo: Voices, t: number, freq: number, dur: number, gain: number, to = freq) {
  const o = vo.ctx.createOscillator();
  o.frequency.setValueAtTime(freq, t);
  if (to !== freq) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = vo.ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(vo.out);
  o.start(t);
  o.stop(t + dur + 0.05);
}
