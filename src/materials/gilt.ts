/* eslint-disable @typescript-eslint/no-explicit-any */
/** Gilt wheels: sunburst-brushed caps and spokes, polished chamfered edges. */
import { MeshPhysicalNodeMaterial } from 'three/webgpu';
import { color, mix, float, uv } from 'three/tsl';
import { capMask, perturbedNormal } from './finishes/common';
import { sunburst } from './finishes/sunburst';
import { anglage } from './finishes/anglage';

export function gilt(tint = 0xc8a24a) {
  const m = new MeshPhysicalNodeMaterial({ metalness: 1, roughness: 0.32 });
  const f = sunburst(uv() as any);
  const ang = anglage(f.roughness, 0.05);
  m.colorNode = color(tint).mul(mix(float(1), float(1.12), ang.mask));
  m.roughnessNode = ang.roughness;
  m.normalNode = perturbedNormal(f.slope);
  m.anisotropyNode = f.anisoDir.mul(capMask().mul(0.55));
  return m;
}

/** Polished steel for pinions, arbors, the pallet fork and the click. */
export function steel(rough = 0.09) {
  return new MeshPhysicalNodeMaterial({ color: 0xd6dade, metalness: 1, roughness: rough, clearcoat: 0 });
}
