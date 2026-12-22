/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Shared helpers for procedural finishes. Finishes work in the shape's own 2D coordinates (mm),
 * which ExtrudeGeometry writes into `uv` on the caps, so the tangent frame of a cap is local x/y.
 */
import { abs, float, mix, normalize, normalLocal, smoothstep, transformNormalToView, vec3 } from 'three/tsl';

export type N = any;

/** 1 on the flat caps (top/bottom faces of an extrusion), 0 on walls and bevels. */
export const capMask = (): N => smoothstep(0.96, 0.995, abs(normalLocal.z));
/** 1 on the chamfer (anglage) of an extrusion, 0 elsewhere. */
export const bevelMask = (): N =>
  smoothstep(0.12, 0.3, abs(normalLocal.z)).mul(float(1).sub(smoothstep(0.9, 0.97, abs(normalLocal.z))));

/**
 * Perturb the cap normal by a tangent-space slope (x, y) and return a view-space normal node.
 * Walls and bevels keep the geometric normal.
 */
export function perturbedNormal(slope: N): N {
  const s = normalLocal.z.sign();
  const capN = normalize(vec3(slope.x.negate(), slope.y.negate(), float(1)).mul(vec3(1, 1, s)));
  const n = mix(normalLocal, capN, capMask());
  return transformNormalToView(normalize(n)).normalize();
}
