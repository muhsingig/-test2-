/**
 * The case and the winding crown (dial-local millimetres, like the dial: +z towards the viewer).
 * Shown on the dial-side shots; the crown turns with the keyless works while the visitor winds.
 */
import {
  BufferGeometry,
  CircleGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  Mesh,
  Shape,
  Vector2,
} from 'three/webgpu';
import { DIAL_Z } from './Complications';
import type { WorldContext } from './types';

export interface Case {
  group: Group;
  update(ctx: WorldContext, dt: number, t: number, o: { visible: number; crownAngle: number }): void;
  dispose(): void;
}

const TAU = Math.PI * 2;

export function createCase(ctx: WorldContext): Case {
  const lib = ctx.materials;
  const group = new Group();
  group.name = 'case';
  group.rotation.y = Math.PI;
  group.position.z = DIAL_Z;
  const geos: BufferGeometry[] = [];
  const keep = <T extends BufferGeometry>(g: T) => (geos.push(g), g);

  // middle case and bezel in one turned profile (r, z)
  const profile: [number, number][] = [
    [14.62, 0.28],
    [14.62, 1.0],
    [14.82, 1.22],
    [15.25, 1.5],
    [16.5, 1.78],
    [17.15, 1.58],
    [17.48, 1.12],
    [17.58, 0.3],
    [17.58, -4.8],
    [17.32, -5.65],
    [16.4, -6.25],
    [15.0, -6.45],
  ];
  const lathe = keep(
    new LatheGeometry(
      profile.map(([r, z]) => new Vector2(r, z)),
      220,
    ).rotateX(Math.PI / 2),
  );
  const shell = new Mesh(lathe, lib.steel);
  shell.castShadow = true;
  shell.receiveShadow = true;
  group.add(shell);

  // crown at 3 o'clock: tube + knurled crown + gilt end plate
  const crown = new Group();
  crown.position.set(19.2, 0, -1.7);
  const tube = new Mesh(keep(new CylinderGeometry(0.85, 0.85, 1.8, 24).rotateZ(Math.PI / 2)), lib.steel);
  tube.position.x = -1.1;
  group.add(crown);
  crown.add(tube);
  const spin = new Group();
  crown.add(spin);
  const pts: Vector2[] = [];
  const teeth = 28;
  for (let i = 0; i < teeth; i++) {
    for (const [f, r] of [
      [0, 2.32],
      [0.38, 2.32],
      [0.5, 2.12],
      [0.88, 2.12],
    ] as const) {
      const a = ((i + f) / teeth) * TAU;
      pts.push(new Vector2(Math.cos(a) * r, Math.sin(a) * r));
    }
  }
  const knurl = keep(
    new ExtrudeGeometry(new Shape(pts), {
      depth: 2.2,
      bevelEnabled: true,
      bevelThickness: 0.18,
      bevelSize: 0.12,
      bevelSegments: 3,
    }).rotateY(Math.PI / 2),
  );
  const head = new Mesh(knurl, lib.steel);
  head.castShadow = true;
  spin.add(head);
  const plate = new Mesh(keep(new CircleGeometry(1.55, 40).rotateY(Math.PI / 2)), lib.gilt);
  plate.position.x = 2.39;
  spin.add(plate);

  return {
    group,
    update(_ctx, _dt, _t, o) {
      group.visible = o.visible > 0.02;
      spin.rotation.x = o.crownAngle;
    },
    dispose() {
      for (const g of geos) g.dispose();
    },
  };
}
