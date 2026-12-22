import type { BufferGeometry } from 'three/webgpu';

/** Move a geometry along z. Unlike `translate()` it leaves the normals alone: a shift does not change them. */
export function lift(g: BufferGeometry, z: number) {
  const p = g.attributes.position.array;
  for (let i = 2; i < p.length; i += 3) p[i] += z;
}
