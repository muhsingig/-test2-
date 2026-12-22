/**
 * 02 Escapement — the macro shot. The bridges lift away, the camera drops to a grazing angle on the
 * escape wheel, the pallet fork and the balance roller, with a very shallow depth of field.
 */
import type { Anchor } from './types';
import type { MovementModel } from './movement/model';
import type { Shot, ShotFn } from './Exploded';

export function escapementShot(a: Anchor, model: MovementModel, shot: ShotFn, drift: number): Shot {
  const esc = model.arbor.escape;
  const pal = model.palletPos;
  // frame: escape wheel on the left, the fork and the roller to the right
  const S = Math.min(a.w / 11, a.h / 7);
  const bal = model.balancePos;
  const centre = { x: pal.x * 0.8 + bal.x * 0.2, y: pal.y * 0.8 + bal.y * 0.2, z: 1.0 };
  void esc;
  return shot(
    a,
    S,
    -1.02 + Math.sin(drift * 0.17) * 0.02,
    0.1 + Math.sin(drift * 0.11) * 0.03,
    -pal.angle,
    centre,
  );
}
