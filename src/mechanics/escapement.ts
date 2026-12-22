/**
 * Swiss lever escapement as a state machine synchronised to the balance.
 *
 *   LOCKED ──(roller jewel enters the fork: |θ| < lift/2, moving inwards)──▶ UNLOCKING
 *   UNLOCKING ──(wheel released)──▶ IMPULSE  (wheel advances IMPULSE_ANGLE, energy to the balance)
 *   IMPULSE ──(balance leaves the lift arc)──▶ DROP (wheel falls DROP_ANGLE onto the other pallet)
 *   DROP ──▶ LOCKED (other pallet)
 *
 * Each vibration advances the escape wheel by half a tooth pitch: 18° / 2 = 9° for 20 teeth.
 */
export type EscState = 'locked' | 'unlocking' | 'impulse' | 'drop';
export type Pallet = 'entry' | 'exit';

export const ESCAPE_TEETH = 20;
export const STEP_ANGLE = Math.PI / ESCAPE_TEETH; // 9°
export const DROP_ANGLE = (1.5 * Math.PI) / 180;
export const IMPULSE_ANGLE = STEP_ANGLE - DROP_ANGLE; // 7.5°
export const LIFT_ANGLE = (52 * Math.PI) / 180;
/** fork swing between the banking pins, either side of the line of centres */
export const FORK_ANGLE = (11 * Math.PI) / 180;
/** minimum balance amplitude able to unlock the pallets */
export const MIN_UNLOCK_AMPLITUDE = LIFT_ANGLE * 0.62;

export interface EscEvent {
  type: 'unlock' | 'drop';
  pallet: Pallet;
  /** total vibrations counted so far */
  beat: number;
}

export class Escapement {
  state: EscState = 'locked';
  pallet: Pallet = 'entry';
  /** completed vibrations */
  beats = 0;
  /** escape wheel angle (radians, monotonic) */
  wheelAngle = 0;
  /** pallet fork angle (radians), resting on a banking pin when locked */
  forkAngle = -FORK_ANGLE;
  private impulseStart = 0;
  private impulseDir = 1;

  /**
   * Advance the state machine for the current balance angle/velocity. `onEvent` receives the
   * audible events. Returns true while the escapement delivers an impulse this step.
   */
  update(theta: number, omega: number, amplitude: number, onEvent?: (e: EscEvent) => void): boolean {
    const half = LIFT_ANGLE / 2;
    switch (this.state) {
      case 'locked': {
        const inward = theta * omega < 0;
        if (Math.abs(theta) < half && inward && amplitude > MIN_UNLOCK_AMPLITUDE) {
          this.state = 'unlocking';
          this.impulseDir = Math.sign(omega) || 1;
          this.impulseStart = this.wheelAngle;
          onEvent?.({ type: 'unlock', pallet: this.pallet, beat: this.beats });
        }
        return false;
      }
      case 'unlocking': {
        this.state = 'impulse';
        return false;
      }
      case 'impulse': {
        // progress through the lift arc, 0 at entry, 1 at exit
        const p = Math.min(1, Math.max(0, (theta * this.impulseDir + half) / LIFT_ANGLE));
        this.wheelAngle = this.impulseStart + IMPULSE_ANGLE * p;
        this.forkAngle = this.impulseDir * FORK_ANGLE * (2 * p - 1);
        if (p >= 1 || Math.abs(theta) >= half) {
          this.state = 'drop';
        }
        return true;
      }
      case 'drop': {
        this.wheelAngle = this.impulseStart + STEP_ANGLE;
        this.forkAngle = this.impulseDir * FORK_ANGLE;
        this.beats++;
        this.pallet = this.pallet === 'entry' ? 'exit' : 'entry';
        this.state = 'locked';
        onEvent?.({ type: 'drop', pallet: this.pallet, beat: this.beats });
        return false;
      }
    }
  }
}
