/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Guilloché under grand-feu enamel. The metal is cut by a rose engine (one of four patterns), then
 * flooded with translucent enamel: colour pools deeper in the grooves, the fired surface on top is
 * glass-flat (clearcoat with the geometric normal) while the metal underneath carries the pattern.
 *
 * A project change RE-CUTS the dial: a graver front sweeps clockwise from 12 o'clock, leaving the
 * new pattern and enamel behind it.
 */
import { Color, MeshPhysicalNodeMaterial } from 'three/webgpu';
import {
  abs,
  atan,
  cos,
  float,
  floor,
  fract,
  fwidth,
  length,
  mix,
  mod,
  normalize,
  normalLocal,
  sin,
  smoothstep,
  step,
  transformNormalToView,
  uniform,
  uv,
  vec2,
  vec3,
} from 'three/tsl';
import type { Guilloche } from '../content/site';
import { capMask } from './finishes/common';

type N = any;
const TAU = Math.PI * 2;
export const PATTERNS: Guilloche[] = ['barleycorn', 'sunburst', 'wave', 'basket'];

/** pattern phase field; grooves are at integer crossings */
function field(kind: number, p: N): N {
  const r = length(p);
  const th = atan(p.y, p.x);
  switch (kind) {
    case 0: // barleycorn: rose-engine rings modulated by a 40-lobe rosette
      return r.div(0.3).add(sin(th.mul(40)).mul(0.42));
    case 1: // sunburst: rays with a slow ripple
      return th.mul(96 / TAU).add(sin(r.mul(3.2)).mul(0.35));
    case 2: // wave (flinqué vagues)
      return p.y.add(sin(p.x.mul(1.35)).mul(0.55)).div(0.26);
    default: {
      // basket weave: alternating cells of parallel cuts
      const c: N = floor(p.div(1.3));
      const par = mod(c.x.add(c.y), 2);
      return mix(p.y, p.x, par).div(0.2);
    }
  }
}

const vgroove = (v: N): N => abs(fract(v).sub(0.5)).mul(2); // 0 at the bottom of the cut, 1 at the crest

export interface EnamelDial {
  material: MeshPhysicalNodeMaterial;
  /** set the pattern + hue the next cut will leave */
  setTarget(pattern: Guilloche, hue: number): void;
  /** snap both layers (no cut) */
  setNow(pattern: Guilloche, hue: number): void;
  /** 0 → 1: the graver front position */
  cut: { value: number };
  dispose(): void;
}

/** enamel colours from a hue: a lighter body and a deep pooled tone */
export function enamelColours(hue: number) {
  const light = new Color().setHSL(hue / 360, 0.42, 0.3);
  const deep = new Color().setHSL(hue / 360, 0.62, 0.1);
  return { light, deep };
}

export function enamelDial(radius: number): EnamelDial {
  const m = new MeshPhysicalNodeMaterial({
    metalness: 0.6,
    roughness: 0.22,
    clearcoat: 1,
    clearcoatRoughness: 0.035,
  });
  const wA = [0, 1, 2, 3].map(() => uniform(0));
  const wB = [0, 1, 2, 3].map(() => uniform(0));
  const lightA = uniform(new Color());
  const deepA = uniform(new Color());
  const lightB = uniform(new Color());
  const deepB = uniform(new Color());
  const cutU = uniform(1);
  const cut = { value: 1 };
  cutU.onRenderUpdate(() => cut.value);

  // the dial is an extrusion: its cap uv is already the shape's x, y in millimetres
  const p: N = uv();
  const th = atan(p.x, p.y); // 0 at 12 o'clock, clockwise positive
  const s = fract(th.div(TAU).add(1));
  const behind = step(s, cutU); // 1 where the graver has passed
  const e = 0.012;
  // heights for both layers from the same four fields (each field evaluated once per tap)
  const taps = [p, p.add(vec2(e, 0)), p.add(vec2(0, e))];
  const hA: N[] = [float(0), float(0), float(0)];
  const hB: N[] = [float(0), float(0), float(0)];
  let fw: N = float(0);
  for (let k = 0; k < 4; k++) {
    for (let t = 0; t < 3; t++) {
      const v = field(k, taps[t]);
      const g = vgroove(v);
      hA[t] = hA[t].add(g.mul(wA[k]));
      hB[t] = hB[t].add(g.mul(wB[k]));
      if (t === 0) fw = fw.add(fwidth(v).mul(wA[k].mul(float(1).sub(behind)).add(wB[k].mul(behind))));
    }
  }
  const h = taps.map((_, t) => mix(hA[t], hB[t], behind));
  // fade the cut where it would alias (grooves narrower than ~2 px)
  const crisp = float(1).sub(smoothstep(0.25, 0.6, fw));
  const depth = 0.045;
  const slope = vec2(h[1].sub(h[0]), h[2].sub(h[0])).div(e).mul(depth).mul(crisp);
  // walls of the apertures keep their geometric normal; only the cap carries the cut
  const n = normalize(
    mix(normalLocal, normalize(vec3(slope.x.negate(), slope.y.negate(), float(1))), capMask()),
  );
  m.normalNode = transformNormalToView(n).normalize();
  // enamel pools in the grooves: deeper = more saturated and darker
  const pool = float(1).sub(h[0]).mul(crisp).add(float(1).sub(crisp).mul(0.5));
  const light = mix(lightA, lightB, behind);
  const deep = mix(deepA, deepB, behind);
  m.colorNode = mix(light, deep, pool.pow(1.4));
  m.roughnessNode = mix(float(0.16), float(0.3), pool);
  // the graver front: a thin bright burr travelling round the dial while it cuts
  const front = smoothstep(0.012, 0.0, abs(s.sub(cutU)))
    .mul(step(cutU, 0.999))
    .mul(step(0.001, cutU));
  const rr = length(p);
  m.emissiveNode = vec3(1.0, 0.84, 0.58).mul(front.mul(smoothstep(radius, radius * 0.2, rr)).mul(1.6));

  const apply = (ws: typeof wA, li: typeof lightA, de: typeof deepA, pattern: Guilloche, hue: number) => {
    const idx = Math.max(0, PATTERNS.indexOf(pattern));
    ws.forEach((w, k) => (w.value = k === idx ? 1 : 0));
    const c = enamelColours(hue);
    li.value.copy(c.light);
    de.value.copy(c.deep);
  };
  return {
    material: m,
    cut,
    setTarget(pattern, hue) {
      // the current look becomes layer A (whatever the cut had reached), the target layer B
      for (let k = 0; k < 4; k++) wA[k].value = cut.value >= 1 ? wB[k].value : wA[k].value;
      if (cut.value >= 1) {
        lightA.value.copy(lightB.value);
        deepA.value.copy(deepB.value);
      }
      apply(wB, lightB, deepB, pattern, hue);
      cut.value = 0;
    },
    setNow(pattern, hue) {
      apply(wA, lightA, deepA, pattern, hue);
      apply(wB, lightB, deepB, pattern, hue);
      cut.value = 1;
    },
    dispose() {
      m.dispose();
    },
  };
}

/** Azurage: fine concentric snailing for recessed sub-dials, silvered. */
export function azurage(): MeshPhysicalNodeMaterial {
  const m = new MeshPhysicalNodeMaterial({ metalness: 0.45, roughness: 0.4 });
  const p: N = uv().sub(0.5).mul(2);
  const r = length(p);
  const v = r.mul(42);
  const g = vgroove(v);
  const crisp = float(1).sub(smoothstep(0.25, 0.6, fwidth(v)));
  const dir = normalize(p.add(vec2(1e-4, 0)));
  const slope = dir
    .mul(cos(v.mul(TAU)))
    .mul(0.18)
    .mul(crisp);
  m.normalNode = transformNormalToView(
    normalize(vec3(slope.x.negate(), slope.y.negate(), float(1))),
  ).normalize();
  m.colorNode = vec3(0.86, 0.85, 0.82).mul(mix(float(0.9), float(1.0), g));
  return m;
}
