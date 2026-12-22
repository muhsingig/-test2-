/**
 * Tiny typed store. Everything global that more than one module reads lives here.
 * The mechanics simulation itself is NOT stored here: it lives in mechanics/sim.ts.
 */
import type { SectionId } from '../content/site';

export type Tier = 'high' | 'mid' | 'phone' | 'low';
export type Backend = 'pending' | 'webgpu' | 'webgl2' | 'none';
export type Route = { name: 'home' } | { name: 'calibre'; slug: string };

export interface State {
  /** smoothed scroll velocity energy, 0..1 */
  scrollEnergy: number;
  /** site power reserve 0..1 (page progress mapped, refilled by winding) */
  powerReserve: number;
  /** page progress 0..1 */
  progress: number;
  section: SectionId;
  /** vibrations counted by the simulation */
  beat: number;
  route: Route;
  tier: Tier;
  audio: boolean;
  reducedMotion: boolean;
  /** user paused motion with the toggle */
  motionPaused: boolean;
  backend: Backend;
  /** the crown has been fully wound at the end */
  wound: boolean;
  /** hero assembly progress 0..1 */
  assembly: number;
  /** loader finished */
  ready: boolean;
  /** index of the featured project on the date wheel */
  wheelIndex: number;
  /** lights-out amount for the finale 0..1 */
  lightsOut: number;
  /** touch device */
  touch: boolean;
  /** reserve added by winding the crown in the finale (0..1) */
  windBonus: number;
}

type Listener<K extends keyof State> = (value: State[K], prev: State[K]) => void;

const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const state: State = {
  scrollEnergy: 0,
  powerReserve: 1,
  progress: 0,
  section: 'exploded',
  beat: 0,
  route: { name: 'home' },
  tier: 'high',
  audio: false,
  reducedMotion: reduced,
  motionPaused: false,
  backend: 'pending',
  wound: false,
  assembly: 0,
  ready: false,
  wheelIndex: 0,
  lightsOut: 0,
  windBonus: 0,
  touch: typeof matchMedia !== 'undefined' && matchMedia('(hover: none) and (pointer: coarse)').matches,
};

const listeners = new Map<keyof State, Set<Listener<never>>>();

export const store = {
  get<K extends keyof State>(key: K): State[K] {
    return state[key];
  },
  set<K extends keyof State>(key: K, value: State[K]) {
    const prev = state[key];
    if (Object.is(prev, value)) return;
    state[key] = value;
    const set = listeners.get(key);
    if (set) for (const fn of set) (fn as Listener<K>)(value, prev);
  },
  on<K extends keyof State>(key: K, fn: Listener<K>): () => void {
    let set = listeners.get(key);
    if (!set) listeners.set(key, (set = new Set()));
    set.add(fn as Listener<never>);
    return () => set!.delete(fn as Listener<never>);
  },
  /** true when animation should be still (reduced motion or the user's pause) */
  get still(): boolean {
    return state.reducedMotion || state.motionPaused;
  },
  snapshot(): Readonly<State> {
    return { ...state };
  },
};
