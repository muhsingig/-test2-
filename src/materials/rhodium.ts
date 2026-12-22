/** Rhodium-plated bridges and plates: Côtes de Genève or perlage, polished anglage, optional engraving. */
import { MeshPhysicalNodeMaterial, type Texture } from 'three/webgpu';
import {
  color,
  float,
  mix,
  mx_noise_float,
  smoothstep,
  step,
  texture,
  uniform,
  uv,
  vec2,
  vec3,
  time,
} from 'three/tsl';
import { capMask, perturbedNormal, type N } from './finishes/common';
import { cotesDeGeneve } from './finishes/cotesDeGeneve';
import { perlage } from './finishes/perlage';
import { anglage } from './finishes/anglage';

export interface EngravingOptions {
  /** R = groove mask (blurred), G = graver order 0..1 */
  map: Texture;
  /** plate in shape coordinates (mm): centre, size and the angle of the baseline */
  frame: { x: number; y: number; w: number; h: number; angle: number };
  progress: { value: number };
}

export function rhodium(finish: 'cotes' | 'perlage' | 'grained', engraving?: EngravingOptions, tone = 1) {
  const m = new MeshPhysicalNodeMaterial({ metalness: 1, roughness: 0.25 });
  const base = color(0xc9cdd2);
  const p: N = uv();
  let f: { slope: N; anisoDir: N; roughness: N };
  if (finish === 'cotes') f = cotesDeGeneve(p);
  else if (finish === 'perlage') f = perlage(p);
  else {
    const g = mx_noise_float(vec3(p.mul(vec2(3, 160)), float(1)));
    f = { slope: vec2(0, g.mul(0.03)), anisoDir: vec2(1, 0), roughness: float(0.3).add(g.abs().mul(0.05)) };
  }
  const ang = anglage(f.roughness);
  let slope: N = f.slope;
  let rough: N = ang.roughness;
  // `tone` darkens the finish (black rhodium); the polished edge stays bright
  let col: N = base.mul(mix(float(tone), float(1.08), ang.mask));
  if (engraving) {
    const { x: fx, y: fy, w, h, angle } = engraving.frame;
    const prog = uniform(0).onRenderUpdate(() => engraving.progress.value);
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    const d: N = p.sub(vec2(fx, fy));
    // rotate into the plate's frame (baseline along +u)
    const tuv: N = vec2(d.x.mul(ca).add(d.y.mul(sa)), d.y.mul(ca).sub(d.x.mul(sa)))
      .div(vec2(w, h))
      .add(0.5);
    const inside = step(0, tuv.x).mul(step(tuv.x, 1)).mul(step(0, tuv.y)).mul(step(tuv.y, 1)).mul(capMask());
    const tx: N = texture(engraving.map, tuv);
    const e = 1 / 1024;
    const dx = texture(engraving.map, tuv.add(vec2(e, 0))).r.sub(
      texture(engraving.map, tuv.sub(vec2(e, 0))).r,
    );
    const dy = texture(engraving.map, tuv.add(vec2(0, e * 4))).r.sub(
      texture(engraving.map, tuv.sub(vec2(0, e * 4))).r,
    );
    const revealed = step(tx.g, prog).mul(step(0.02, tx.r)).mul(inside);
    // groove walls: steep slopes from the mask gradient (the graver's V cut)
    slope = mix(slope, vec2(dx, dy.div(4)).mul(-4) as N, revealed);
    // the cut is polished bright metal reflecting the black studio
    rough = mix(rough, float(0.05), revealed.mul(tx.r));
    // the groove is filled with gilt lacquer, as on a finished calibre bridge
    col = mix(col, color(0x8a6018).mul(0.8), revealed.mul(smoothstep(0.08, 0.5, tx.r)));
    rough = mix(rough, float(0.32), revealed.mul(smoothstep(0.08, 0.5, tx.r)));
    // burr of sparkle travelling with the graver
    const front = smoothstep(0.018, 0.0, tx.g.sub(prog).abs())
      .mul(step(0.1, tx.r))
      .mul(inside)
      .mul(step(prog, 0.999));
    const sparkle = mx_noise_float(vec3(tuv.mul(900), time.mul(14)))
      .max(0)
      .pow(2)
      .mul(10);
    m.emissiveNode = vec3(1.0, 0.86, 0.62).mul(front.mul(sparkle.add(0.6)));
  }
  m.colorNode = col;
  m.roughnessNode = rough;
  m.normalNode = perturbedNormal(slope);
  m.anisotropyNode = f.anisoDir.mul(capMask().mul(finish === 'perlage' ? 0.2 : 0.6));
  return m;
}
