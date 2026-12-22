/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Black velvet for the tray compartments and the inspection bench: a dark base with sheen (the
 * pile catching the raking light) and two scales of fibre noise. Procedural, no textures.
 */
import { Color, MeshPhysicalNodeMaterial } from 'three/webgpu';
import { color, float, mix, mx_noise_float, positionLocal, smoothstep, uv, vec3 } from 'three/tsl';

export function felt() {
  const m = new MeshPhysicalNodeMaterial({
    metalness: 0,
    roughness: 0.92,
    sheen: 1,
    sheenRoughness: 0.42,
    sheenColor: new Color(0x59606c),
  });
  // CircleGeometry radius 1: positionLocal.xy is the unit disc, uv the same disc remapped to 0..1
  const p: any = positionLocal.xy;
  const fine = mx_noise_float(vec3(p.mul(180), float(0.3)))
    .mul(0.5)
    .add(0.5);
  const coarse = mx_noise_float(vec3(p.mul(9), float(4.1)))
    .mul(0.5)
    .add(0.5);
  // a pool of light towards the key light (upper left), falling off into the cup wall
  const d: any = uv()
    .sub(vec3(0.38, 0.64, 0).xy)
    .length();
  const pool = float(1).sub(smoothstep(0.05, 0.75, d).mul(0.55));
  const base = color(0x131519)
    .mul(mix(float(0.78), float(1.12), fine))
    .mul(mix(float(0.9), float(1.05), coarse));
  m.colorNode = base.mul(pool);
  m.sheenNode = color(0x59606c)
    .mul(mix(float(0.55), float(1), fine))
    .mul(pool);
  return m;
}
