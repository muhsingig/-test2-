/**
 * Synthetic ruby (corundum), IOR 1.762. Only the high tier refracts. The movement is scaled from
 * millimetres to pixels, so volume attenuation (which works in world units) would absorb everything:
 * the colour comes from the surface tint instead.
 */
import { MeshPhysicalNodeMaterial, Color } from 'three/webgpu';

/** Turns a refracting ruby into the cheap one in place, when the tier drops at runtime. */
export function simplifyRuby(m: MeshPhysicalNodeMaterial) {
  m.transmission = 0;
  m.dispersion = 0;
  m.color.set(0x8e0b22);
  m.roughness = 0.08;
  m.clearcoat = 1;
  m.clearcoatRoughness = 0.02;
  m.sheen = 0.4;
  m.sheenColor.set(0xff3050);
  m.needsUpdate = true;
}

export function ruby(opts: { transmission: boolean; dispersion: number }) {
  if (!opts.transmission) {
    return new MeshPhysicalNodeMaterial({
      color: 0x8e0b22,
      metalness: 0,
      roughness: 0.08,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      specularIntensity: 1,
      ior: 1.762,
      sheen: 0.4,
      sheenColor: new Color(0xff3050),
    });
  }
  return new MeshPhysicalNodeMaterial({
    color: 0xd81535,
    metalness: 0,
    roughness: 0.04,
    transmission: 0.55,
    thickness: 0.45,
    ior: 1.762,
    dispersion: opts.dispersion,
    specularIntensity: 1,
  });
}
