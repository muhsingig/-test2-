/**
 * 05 GEAR TRAIN: state shared between the DOM controller (sections/gearTrain.ts), which owns the
 * mechanics of the stack train, and the scene module (scenes/GearTrain.ts), which only draws it.
 * Indexed like `stack` (and the DOM twins).
 */
import type { GearLayout } from '../scenes/gearTrain/layout';

export const gearTrainState = {
  /** the layout the stage currently shows (null before the controller ran) */
  layout: null as GearLayout | null,
  /** bumps whenever `layout` changes, so the scene rebuilds */
  version: 0,
  /** wheel angle (radians, counter-clockwise, y up), already including the tooth phase */
  angle: new Float64Array(0),
  /** axial lift out of mesh, 0 = in mesh, 1 = fully out */
  lift: new Float32Array(0),
  /** 1 when the wheel receives drive from the movement */
  driven: new Uint8Array(0),
  /** wheel under the pointer or keyboard focus, −1 = none */
  hot: -1,
};

export type GearTrainState = typeof gearTrainState;
