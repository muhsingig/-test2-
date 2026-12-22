/**
 * The movement: single source of truth for every wheel, hand, tick and readout on the site.
 * Fixed-step simulation (1/2400 s) of mainspring → train → escapement ⇄ balance.
 */
import { Balance, OMEGA0 } from './balance';
import { Escapement, ESCAPE_TEETH, type EscEvent, LIFT_ANGLE } from './escapement';
import { Mainspring } from './mainspring';
import { createCalibreTrain, type Train } from './train';

export const SIM_DT = 1 / 2400;
const NOMINAL_AMPLITUDE = (305 * Math.PI) / 180;
const DEG = Math.PI / 180;

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export type BeatListener = (e: EscEvent & { amplitude: number; time: number }) => void;

export class MovementSim {
  readonly balance = new Balance(0);
  readonly escapement = new Escapement();
  readonly spring = new Mainspring();
  readonly train: Train = createCalibreTrain();
  /** simulated seconds */
  time = 0;
  /** extra energy fed by scrolling (0..1), decays */
  scrollEnergy = 0;
  /** whether the balance has been released (hero assembly complete) */
  released = false;
  /** exaggerated non-isochronism at low amplitude (PLAN.md D4). Disabled in unit tests. */
  droop = true;
  /** impulse energy constant, calibrated so that full torque sustains 305° */
  private impulseK: number;
  private acc = 0;
  private listeners = new Set<BeatListener>();
  private passedCentre = false;

  constructor() {
    // Equilibrium: energy lost per half cycle (≈ E·π/Q) = impulse energy (k·T)
    // with E = ½ ω₀² A² → k = ½ ω₀² A² π / Q / T(1)
    const e = 0.5 * OMEGA0 * OMEGA0 * NOMINAL_AMPLITUDE * NOMINAL_AMPLITUDE;
    this.impulseK = (e * Math.PI) / this.balance.q / this.spring.torque(1);
  }

  onBeat(fn: BeatListener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /** Give the balance its first swing (the watchmaker's nudge). */
  release(amplitude = NOMINAL_AMPLITUDE * 0.92) {
    if (this.released) return;
    this.released = true;
    this.balance.theta = amplitude;
    this.balance.omega = 0;
  }

  /** Stop and reset the balance (used when the movement is shown disassembled). */
  hold() {
    this.released = false;
    this.balance.theta = 0;
    this.balance.omega = 0;
  }

  setReserve(r: number) {
    this.spring.reserve = Math.min(1, Math.max(0, r));
  }

  /** Advance by a real-time delta (seconds). Large deltas are clamped to avoid spirals. */
  advance(dtReal: number) {
    this.acc += Math.min(dtReal, 0.1);
    while (this.acc >= SIM_DT) {
      this.acc -= SIM_DT;
      this.step(SIM_DT);
    }
  }

  step(dt: number) {
    this.time += dt;
    this.scrollEnergy *= Math.exp(-dt * 1.6);
    if (!this.released) return;
    const b = this.balance;
    if (this.droop) {
      const ampDeg = b.amplitude / DEG;
      b.rate = 0.6 + 0.4 * smoothstep(90, 220, ampDeg);
    } else b.rate = 1;
    const thetaBefore = b.theta;
    b.step(dt);
    const amp = b.amplitude;
    this.escapement.update(b.theta, b.omega, amp, (e) => {
      for (const fn of this.listeners) fn({ ...e, amplitude: amp, time: this.time });
    });
    // impulse delivered as the roller jewel crosses the line of centres (ideal, isochronous)
    if (this.escapement.state === 'impulse' && !this.passedCentre && thetaBefore * b.theta <= 0) {
      this.passedCentre = true;
      const torque = this.spring.torque() * (1 + this.scrollEnergy * 0.25);
      b.impulse(this.impulseK * torque);
    }
    if (this.escapement.state === 'locked') this.passedCentre = false;
  }

  // ── readouts ──────────────────────────────────────────────────────────────────────────

  /** escape wheel angle (radians) */
  get escapeAngle(): number {
    return this.escapement.wheelAngle;
  }

  /** root (barrel) angle consistent with the escape wheel */
  get rootAngle(): number {
    return this.escapeAngle / this.train.ratio('escape', 'barrel');
  }

  /** angle of any arbor of the going train */
  arborAngle(id: string): number {
    return this.train.angle(id, this.rootAngle);
  }

  /** seconds hand angle (fourth wheel), 0 at 12 o'clock, clockwise positive */
  get secondsHand(): number {
    return Math.abs(this.arborAngle('fourth') - this.train.arbors.get('fourth')!.phase);
  }

  get amplitudeDeg(): number {
    return this.balance.amplitude / DEG;
  }

  get beats(): number {
    return this.escapement.beats;
  }

  get liftAngle(): number {
    return LIFT_ANGLE;
  }

  get escapeTeeth(): number {
    return ESCAPE_TEETH;
  }
}

/** The one movement every part of the site reads from. */
export const movement = new MovementSim();
