/**
 * Perlage: overlapping circular grains, laid row after row (later grains cover earlier ones).
 * Inside a grain the abrasive peg leaves circular brushing → tangential anisotropy.
 */
import {
  float,
  floor,
  fract,
  length,
  max,
  mx_noise_float,
  normalize,
  select,
  sin,
  smoothstep,
  vec2,
  vec3,
  dot,
} from 'three/tsl';
import type { N } from './common';

export function perlage(p: N, spacing = 0.72, radiusK = 0.8) {
  const R = spacing * radiusK;
  const cell = floor(p.div(spacing));
  let bestOrder: N = float(-1e9);
  let bestQ: N = vec2(0, 0);
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      const c = cell.add(vec2(i, j));
      // tiny hand-placement jitter
      const h = fract(sin(dot(c, vec2(12.9898, 78.233))).mul(43758.5453));
      const centre = c
        .add(vec2(0.5).add(vec2(h.sub(0.5).mul(0.08), h.mul(1.7).fract().sub(0.5).mul(0.08))))
        .mul(spacing);
      const q = p.sub(centre);
      const inside = length(q).lessThan(R);
      const order = c.y.mul(1000).add(c.x);
      const better = inside.and(order.greaterThan(bestOrder));
      bestOrder = select(better, order, bestOrder);
      bestQ = select(better, q, bestQ);
    }
  }
  const r = length(bestQ).div(R);
  const tangent = normalize(vec2(bestQ.y.negate(), bestQ.x).add(vec2(1e-5, 0)));
  // grain profile: very shallow dish, darker rim where the next grain overlaps
  const radial = normalize(bestQ.add(vec2(1e-5, 0)));
  const slope = radial
    .mul(r.mul(0.04))
    .add(tangent.mul(mx_noise_float(vec3(r.mul(60), bestOrder.mul(0.37), float(0))).mul(0.04)));
  const rings = sin(r.mul(140)).mul(0.5).add(0.5);
  const rim = smoothstep(0.86, 0.99, r);
  const rough = float(0.27).add(rings.mul(0.05)).add(rim.mul(0.07));
  return { slope, anisoDir: tangent, roughness: max(rough, 0.05), rim };
}
