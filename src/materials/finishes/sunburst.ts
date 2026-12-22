/** Sunburst (soleil) brushing: straight lines radiating from the wheel's centre. */
import { atan, float, length, mx_noise_float, normalize, vec2, vec3 } from 'three/tsl';
import type { N } from './common';

export function sunburst(p: N, density = 340) {
  const r = length(p);
  const a = atan(p.y, p.x);
  const radial = normalize(p.add(vec2(1e-5, 0)));
  const tangent = vec2(radial.y.negate(), radial.x);
  const lines = mx_noise_float(vec3(a.mul(density), r.mul(0.6), float(7)));
  const slope = tangent.mul(lines.mul(0.05));
  const rough = float(0.2).add(lines.abs().mul(0.08));
  return { slope, anisoDir: radial, roughness: rough };
}
