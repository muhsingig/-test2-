/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * The steel caseback: circular-satin centre, polished rim carrying the factory legend, and the
 * project's own engraving (client + calibre number) cut live by a graver: `progress` 0 → 1 walks
 * the graver-order field of the generated engraving map, leaving gilt-filled grooves behind it.
 *
 * The caseback is seen from behind, so every lookup mirrors x to read the right way round.
 */
import { MeshPhysicalNodeMaterial, type Texture } from 'three/webgpu';
import {
  abs,
  atan,
  color,
  float,
  fwidth,
  length,
  mix,
  mx_noise_float,
  normalize,
  sin,
  smoothstep,
  step,
  texture,
  time,
  uniform,
  uv,
  vec2,
  vec3,
} from 'three/tsl';
import { capMask, perturbedNormal } from '../../materials/finishes/common';

export interface CasebackOptions {
  R: number;
  /** rim legend mask (R channel), drawn on a 2R square */
  ring: Texture;
  /** createEngravingMap output: R = groove, G = graver order */
  engraving: Texture;
  /** engraving frame (mm, centred on the caseback) */
  frame: { w: number; h: number; y: number };
  progress: { value: number };
}

export function casebackMaterial(o: CasebackOptions) {
  const m = new MeshPhysicalNodeMaterial({ metalness: 1, roughness: 0.3 });
  const p0: any = uv();
  const p: any = vec2(p0.x.negate(), p0.y);
  const r: any = length(p);
  // radial/tangent frames in the cap's own (unmirrored) uv space: slopes feed its normal
  const radial: any = normalize(p0.add(vec2(1e-4, 0)));
  const tangent: any = vec2(radial.y.negate(), radial.x);

  // zones: satin field | turned groove | polished rim
  const rim: any = smoothstep(11.35, 11.45, r);
  const groove: any = smoothstep(0.16, 0.0, abs(r.sub(11.2)));
  // circular graining: fine concentric scratches with a little noise in their depth
  const v: any = r.mul(160);
  const crisp: any = float(1).sub(smoothstep(0.3, 0.7, fwidth(v)));
  const n: any = mx_noise_float(vec3(r.mul(40), atan(p.y, p.x).mul(3), float(2.3)));
  let slope: any = radial
    .mul(sin(v).mul(0.035).add(n.mul(0.02)))
    .mul(crisp)
    .mul(float(1).sub(rim));
  slope = slope.add(radial.mul(r.sub(11.2).mul(-6)).mul(groove));
  let rough: any = mix(float(0.3).add(n.abs().mul(0.08)), float(0.07), rim);
  let col: any = color(0xd6dade)
    .mul(mix(float(0.92), float(1.0), rim))
    .mul(float(1).sub(groove.mul(0.5)));

  // the factory legend, laser-frosted into the polished rim: matte and pale against the mirror
  const tr: any = p.div(o.R * 2).add(0.5);
  const rg: any = texture(o.ring, tr).r;
  const etch: any = smoothstep(0.18, 0.55, rg).mul(rim);
  col = mix(col, color(0xc4c7cb), etch);
  rough = mix(rough, float(0.62), etch);
  const metal: any = mix(float(1), float(0.15), etch);

  // the project's engraving, cut by the graver
  const prog = uniform(0).onRenderUpdate(() => o.progress.value);
  const { w, h, y } = o.frame;
  const tuv: any = p.sub(vec2(0, y)).div(vec2(w, h)).add(0.5);
  const inside: any = step(0, tuv.x)
    .mul(step(tuv.x, 1))
    .mul(step(0, tuv.y))
    .mul(step(tuv.y, 1))
    .mul(capMask());
  const tx: any = texture(o.engraving, tuv);
  const ex = 1 / 2048;
  const dx: any = texture(o.engraving, tuv.add(vec2(ex, 0))).r.sub(
    texture(o.engraving, tuv.sub(vec2(ex, 0))).r,
  );
  const dy: any = texture(o.engraving, tuv.add(vec2(0, ex * 4))).r.sub(
    texture(o.engraving, tuv.sub(vec2(0, ex * 4))).r,
  );
  const revealed: any = step(tx.g, prog).mul(step(0.02, tx.r)).mul(inside);
  slope = mix(slope, vec2(dx.negate(), dy.div(4)).mul(-4) as any, revealed);
  const fill: any = revealed.mul(smoothstep(0.08, 0.5, tx.r));
  col = mix(col, color(0xc8a24a).mul(0.92), fill);
  rough = mix(rough, mix(float(0.05), float(0.34), smoothstep(0.08, 0.5, tx.r)), revealed);
  // the burr travelling with the graver
  const front: any = smoothstep(0.02, 0.0, tx.g.sub(prog).abs())
    .mul(step(0.1, tx.r))
    .mul(inside)
    .mul(step(prog, 0.999));
  const sparkle: any = mx_noise_float(vec3(tuv.mul(900), time.mul(14)))
    .max(0)
    .pow(2)
    .mul(10);
  m.emissiveNode = vec3(1.0, 0.86, 0.62).mul(front.mul(sparkle.add(0.6)));

  m.colorNode = col;
  m.metalnessNode = metal;
  m.roughnessNode = rough;
  m.normalNode = perturbedNormal(slope);
  m.anisotropyNode = tangent.mul(capMask().mul(float(1).sub(rim)).mul(0.7));
  return m;
}
