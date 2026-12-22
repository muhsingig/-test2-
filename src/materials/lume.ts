/** Luminous paint #DDF5C8: pale green paint in the light, glowing only when the lights go out. */
import { MeshStandardNodeMaterial } from 'three/webgpu';
import { color, float, mix, uniform } from 'three/tsl';

export function lume(lightsOut: { value: number }) {
  const m = new MeshStandardNodeMaterial({ roughness: 0.55, metalness: 0 });
  const u = uniform(0).onRenderUpdate(() => lightsOut.value);
  m.colorNode = mix(color(0xd9e8cc), color(0x0b0d0b), u.mul(0.9));
  m.emissiveNode = color(0xddf5c8)
    .mul(u.pow(1.5).mul(3.2))
    .add(color(0xddf5c8).mul(float(0.015)));
  return m;
}
