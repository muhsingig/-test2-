/**
 * Mainspring in its barrel: torque curve, power reserve and ratchet/click winding.
 *
 * Real figures: 6 turns of the barrel arbor = 42 h. The site uses a scaled reserve (PLAN.md D3).
 */
export const BARREL_TURNS = 6;
export const RESERVE_HOURS = 42;
/** keyless works: winding pinion 16 → crown wheel 24 → ratchet wheel 36 */
export const RATCHET_TEETH = 36;
export const KEYLESS_RATIO = (16 / 24) * (24 / 36); // ratchet turns per crown turn
/** site-scale: fraction of the reserve restored per crown turn */
export const RESERVE_PER_CROWN_TURN = 0.25;

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export class Mainspring {
  /** 0 = let down, 1 = fully wound */
  reserve = 1;
  /** accumulated ratchet wheel angle while winding (radians) */
  ratchetAngle = 0;
  private clickAccumulator = 0;

  /** normalised torque delivered to the train, with the knee of a let-down spring */
  torque(r = this.reserve): number {
    return (0.55 + 0.45 * r) * smoothstep(0, 0.12, r);
  }

  /** Number of barrel turns still stored. */
  get turns(): number {
    return this.reserve * BARREL_TURNS;
  }

  get hours(): number {
    return this.reserve * RESERVE_HOURS;
  }

  /**
   * Wind by turning the crown `dCrown` radians (only clockwise winding counts; the click
   * prevents the ratchet from going back). Returns the number of click teeth passed.
   */
  wind(dCrown: number): number {
    if (dCrown <= 0 || this.reserve >= 1) return 0;
    const dRatchet = dCrown * KEYLESS_RATIO;
    this.ratchetAngle += dRatchet;
    this.reserve = Math.min(1, this.reserve + (dCrown / (Math.PI * 2)) * RESERVE_PER_CROWN_TURN);
    this.clickAccumulator += dRatchet / ((Math.PI * 2) / RATCHET_TEETH);
    const clicks = Math.floor(this.clickAccumulator + 1e-9);
    this.clickAccumulator -= clicks;
    return clicks;
  }
}
