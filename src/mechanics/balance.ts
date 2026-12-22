/**
 * Balance wheel + hairspring: a damped harmonic oscillator.
 *   θ'' = −ω² θ − (ω₀ / Q) θ'
 * Energy is restored by impulses from the escapement (see escapement.ts).
 */
export const BEAT_HZ = 4; // 28,800 vph
export const OMEGA0 = 2 * Math.PI * BEAT_HZ;

export class Balance {
  theta: number;
  omega = 0;
  /** quality factor of the oscillator (losses per cycle ≈ 2π / Q) */
  q = 250;
  /** multiplier on ω₀ (1 = isochronous). Used for the deliberately exaggerated low-reserve droop. */
  rate = 1;

  constructor(initialAmplitude = 0) {
    this.theta = initialAmplitude;
  }

  /** Semi-implicit (symplectic) Euler step: stable and energy-preserving for an oscillator. */
  step(dt: number) {
    const w = OMEGA0 * this.rate;
    const acc = -w * w * this.theta - (OMEGA0 / this.q) * this.omega;
    this.omega += acc * dt;
    this.theta += this.omega * dt;
  }

  /** Current amplitude estimated from energy (exact for an undamped oscillator). */
  get amplitude(): number {
    const w = OMEGA0 * this.rate;
    return Math.sqrt(this.theta * this.theta + (this.omega * this.omega) / (w * w));
  }

  /** Add kinetic energy (per unit inertia) in the current direction of motion. */
  impulse(energy: number) {
    const dir = Math.sign(this.omega) || 1;
    const v2 = this.omega * this.omega + 2 * energy;
    this.omega = dir * Math.sqrt(Math.max(0, v2));
  }
}
