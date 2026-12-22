/**
 * Côtes de Genève: parallel bands cut by a rotating cup wheel. Each band is a shallow ridge made of
 * concentric arcs; brushing direction follows the arc, so the anisotropy is aligned to the stripes.
 */
import { cos, dot, float, fract, mx_noise_float, normalize, sin, smoothstep, vec2, vec3 } from 'three/tsl';
import type { N } from './common';

export function cotesDeGeneve(p: N, angle = 0.42, width = 1.9, cupRadius = 9) {
  const dir = vec2(Math.cos(angle), Math.sin(angle));
  const perp = vec2(-Math.sin(angle), Math.cos(angle));
  const t = dot(p, dir);
  const s = dot(p, perp);
  // arcs of the cup wheel: offset across the band grows with t² / 2R
  const sc = s.add(t.mul(t).div(2 * cupRadius));
  const f = fract(sc.div(width));
  // each band is a gentle cylinder; the crease between bands catches the light
  const ridge = f.mul(2).sub(1);
  const tilt = ridge.mul(-0.17);
  const fine = mx_noise_float(vec3(sc.mul(95), t.mul(0.8), float(3.1))).mul(0.05);
  const slopeAcross = tilt.add(fine);
  const slope = perp.mul(slopeAcross);
  // brushing follows the arc tangent
  const arcDir = normalize(dir.add(perp.mul(t.div(cupRadius))));
  const lines = sin(sc.mul(260)).mul(0.5).add(0.5);
  const crease = smoothstep(0.02, 0.0, f).add(smoothstep(0.98, 1.0, f));
  const rough = float(0.21).add(lines.mul(0.05)).add(crease.mul(0.12));
  return {
    slope,
    anisoDir: arcDir,
    roughness: rough,
    crease,
    cosA: cos(float(angle)),
    sinA: sin(float(angle)),
  };
}
