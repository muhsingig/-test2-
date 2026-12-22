/**
 * Performance tiers. A benchmark over the first 70 frames or two seconds picks the tier; a sustained
 * frame rate under 50 fps downgrades it gracefully at runtime. Phones start on `phone`: a sharp picture
 * without the lens effects, which nobody misses at that size.
 */
import { store, type Tier } from './store';

export interface TierSettings {
  dprCap: number;
  dof: boolean;
  bloom: boolean;
  shadows: number; // shadow map size, 0 = off
  transmission: boolean;
  dispersion: number;
  toothRes: number;
}

export const TIERS: Record<Tier, TierSettings> = {
  high: {
    dprCap: 2,
    dof: true,
    bloom: true,
    shadows: 2048,
    transmission: true,
    dispersion: 0.35,
    toothRes: 7,
  },
  mid: {
    dprCap: 1.5,
    dof: true,
    bloom: true,
    shadows: 1024,
    transmission: false,
    dispersion: 0,
    toothRes: 5,
  },
  phone: {
    dprCap: 2,
    dof: false,
    bloom: false,
    shadows: 0,
    transmission: false,
    dispersion: 0,
    toothRes: 4,
  },
  low: { dprCap: 1, dof: false, bloom: false, shadows: 0, transmission: false, dispersion: 0, toothRes: 4 },
};

export function initialTier(): Tier {
  const forced = new URLSearchParams(location.search).get('tier') as Tier | null;
  if (forced && forced in TIERS) return forced;
  const coarse = matchMedia('(pointer: coarse)').matches;
  const small = Math.min(screen.width, screen.height) < 600;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  if (mem <= 2) return 'low';
  if (coarse && small) return 'phone';
  return 'high';
}

const DOWN: Record<Tier, Tier> = { high: 'mid', mid: 'low', phone: 'low', low: 'low' };

/** the benchmark ends after this many frames, or this many seconds on a machine too slow to draw them */
const BENCH_FRAMES = 70;
const BENCH_SECONDS = 2;
/** a frame longer than this is slow; while a section compiles, only one longer than the second is */
const SLOW = 1 / 50;
const SLOW_WHILE_BUSY = 1 / 18;
/** seconds of slow frames before stepping down */
const PATIENCE = 2.5;

/** Frame-time monitor. Returns the tier to switch to, or null. */
export class TierMonitor {
  private samples: number[] = [];
  private benchTime = 0;
  private benchDone = false;
  private slowFor = 0;
  private slowFrames = 0;
  private forced = new URLSearchParams(location.search).has('tier');

  /** the tier has been chosen: work that depends on it can start */
  get settled() {
    return this.benchDone || this.forced;
  }

  /** `busy`: the frame was shared with compiling, so only a very long one says anything about drawing */
  frame(dt: number, busy = false): Tier | null {
    if (this.forced || document.hidden) return null;
    const tier = store.get('tier');
    if (!this.benchDone) {
      if (busy) return null;
      this.samples.push(dt);
      this.benchTime += dt;
      if (this.samples.length < BENCH_FRAMES && this.benchTime < BENCH_SECONDS) return null;
      this.benchDone = true;
      // drop the first frames (shader warm-up), take the median of the rest
      const s = this.samples.slice(Math.floor(this.samples.length / 7)).sort((a, b) => a - b);
      const median = s[Math.floor(s.length / 2)];
      if (median > 1 / 30 && tier !== 'low') return 'low';
      if (median > 1 / 48 && tier !== 'low') return DOWN[tier];
      return null;
    }
    if (dt > (busy ? SLOW_WHILE_BUSY : SLOW)) {
      this.slowFor += dt;
      this.slowFrames++;
    } else {
      this.slowFor = Math.max(0, this.slowFor - dt * 0.5);
      if (!this.slowFor) this.slowFrames = 0;
    }
    if (this.slowFor < PATIENCE || tier === 'low') return null;
    // far too slow (a laptop that has just throttled itself): one step down would not be enough
    const far = this.slowFor / this.slowFrames > 1 / 20;
    this.slowFor = this.slowFrames = 0;
    return far ? 'low' : DOWN[tier];
  }
}
