/** Heat-blued steel: polished steel under a thin oxide film → blue, purple at grazing angles. */
import { MeshPhysicalNodeMaterial } from 'three/webgpu';

export function bluedSteel() {
  const m = new MeshPhysicalNodeMaterial({
    color: 0x1f3b73,
    metalness: 0.9,
    roughness: 0.12,
    iridescence: 0.32,
    iridescenceIOR: 1.8,
    iridescenceThicknessMinimum: 180,
    iridescenceThicknessMaximum: 260,
    clearcoat: 0.4,
    clearcoatRoughness: 0.1,
  });
  return m;
}
