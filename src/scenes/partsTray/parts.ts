/**
 * The loose parts of the tray: one tiny procedural component per project, built in millimetres
 * from the same generators as calibre AR-01 (gearGen tooth profiles, crossings, the club-tooth
 * escape wheel family), then normalised so every part fits a unit disc lying on z = 0.
 *
 * Each part is laid the way it would rest on velvet: wheels, bridges and springs flat; screws and
 * the crown on their sides. The part's own "up" is +z; its rest heading is applied by the caller.
 */
import {
  Box3,
  BufferGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Mesh,
  Path,
  Shape,
  TorusGeometry,
  Vector2,
  Vector3,
  type Material,
  type Object3D,
} from 'three/webgpu';
import type { PartKind } from '../../content/site';
import {
  circle,
  crossingWindows,
  PINION_PROFILE,
  toothedOutline,
  WHEEL_PROFILE,
  type Vec2,
} from '../../mechanics/gearGen';
import { CALIBRE_TRAIN } from '../../mechanics/train';
import type { MaterialLibrary } from '../../materials/library';
import { lift } from '../lift';

const TAU = Math.PI * 2;
const toV2 = (pts: Vec2[]) => pts.map(([x, y]) => new Vector2(x, y));

export interface LoosePart {
  kind: PartKind;
  /** normalised: fits the unit disc in xy, rests on z = 0, centred on its bounding box */
  root: Group;
  /** height of the normalised part above the felt */
  height: number;
  /** rotating sub-assemblies driven by the simulation while handled (balance, wheel) */
  spin: { obj: Object3D; ratio: number }[];
}

/** Geometry kit shared by all builders of one tray (so dispose is one loop). */
export class Kit {
  geos: BufferGeometry[] = [];
  constructor(
    public lib: MaterialLibrary,
    public res: number,
  ) {}
  keep<T extends BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }
  mesh(g: BufferGeometry, m: Material) {
    const x = new Mesh(this.keep(g), m);
    x.castShadow = true;
    x.receiveShadow = true;
    return x;
  }
  shape(outer: Vec2[], holes: Vec2[][] = []) {
    const s = new Shape(toV2(outer));
    for (const h of holes) s.holes.push(new Path(toV2(h)));
    return s;
  }
  extrude(shape: Shape, depth: number, bevel = 0.05, segs = 2) {
    const b = Math.min(bevel, depth * 0.3);
    const g = new ExtrudeGeometry(shape, {
      depth: Math.max(0.001, depth - 2 * b),
      bevelEnabled: b > 0,
      bevelThickness: b,
      bevelSize: b,
      bevelSegments: segs,
      curveSegments: 6,
    });
    lift(g, b);
    return g;
  }
  cylinder(r: number, h: number, seg = 18) {
    return new CylinderGeometry(r, r, h, seg).rotateX(Math.PI / 2);
  }
  dispose() {
    for (const g of this.geos) g.dispose();
    this.geos.length = 0;
  }
}

/** Blued split-head screw head (two half-domes either side of the slot), axis +z, base at z = 0. */
function screwHead(k: Kit, r = 0.42, h = 0.24) {
  const head = new Group();
  const gap = 0.07 * (r / 0.42);
  for (const sgn of [1, -1]) {
    const pts: Vec2[] = [];
    for (let i = 0; i <= 24; i++) {
      const a = -Math.PI / 2 + (i / 24) * Math.PI;
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    const half = pts.map(([x, y]) => [x + gap, y] as Vec2).filter(([x]) => x >= gap - 1e-6);
    head.add(
      k.mesh(
        k.extrude(k.shape(sgn > 0 ? half : half.map(([x, y]) => [-x, -y] as Vec2)), h, 0.07, 3),
        k.lib.blued,
      ),
    );
  }
  return head;
}

/** Jewel (olive-domed ruby) in a gilt chaton, axis +z, base at z = 0. */
function jewelInChaton(k: Kit, scale = 1) {
  const g = new Group();
  const ruby = k.mesh(
    new LatheGeometry(
      [
        new Vector2(0.09, 0.0),
        new Vector2(0.42, 0.0),
        new Vector2(0.46, 0.04),
        new Vector2(0.46, 0.18),
        new Vector2(0.38, 0.24),
        new Vector2(0.2, 0.25),
        new Vector2(0.11, 0.2),
        new Vector2(0.09, 0.0),
      ],
      32,
    ).rotateX(Math.PI / 2),
    k.lib.ruby,
  );
  ruby.castShadow = false;
  ruby.position.z = 0.02;
  g.add(ruby);
  const ch = k.mesh(new TorusGeometry(0.5, 0.06, 12, 40), k.lib.giltDark);
  ch.position.z = 0.18;
  g.add(ch);
  g.scale.setScalar(scale);
  return g;
}

/** Closed rectangular ribbon swept along an Archimedean spiral (hairspring, mainspring). */
function spiral(turns: number, r0: number, r1: number, w: number, h: number, segs: number, phase = 0) {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = phase + u * turns * TAU;
    const r = r0 + (r1 - r0) * u;
    const c = Math.cos(a);
    const s = Math.sin(a);
    for (const [dr, dz] of [
      [-w, 0],
      [w, 0],
      [w, h],
      [-w, h],
    ])
      pos.push(c * (r + dr), s * (r + dr), dz);
    if (i < segs) {
      const b = i * 4;
      for (let q = 0; q < 4; q++) {
        const q2 = (q + 1) % 4;
        idx.push(b + q, b + 4 + q, b + q2, b + q2, b + 4 + q, b + 4 + q2);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// ── builders (millimetres, +z up) ────────────────────────────────────────────────────────

function wheel(k: Kit) {
  const g = new Group();
  const z = 80;
  const m = 0.09;
  const r = (m * z) / 2;
  const rf = r - WHEEL_PROFILE.hf * m;
  const rim = Math.max(0.28, rf * 0.11);
  const holes = crossingWindows(
    {
      arms: 4,
      rim,
      hub: Math.max(0.35, r * 0.16),
      armWidthHub: r * 0.11,
      armWidthRim: r * 0.07,
      sweep: 0.18,
    },
    rf - rim,
    14,
  );
  holes.push(circle(0.09, 12).reverse());
  const w = k.mesh(
    k.extrude(k.shape(toothedOutline({ z, m, ...WHEEL_PROFILE }, k.res), holes), 0.18, 0.035),
    k.lib.gilt,
  );
  w.position.z = 0.42;
  g.add(w);
  const pinion = k.mesh(
    k.extrude(
      k.shape(toothedOutline({ z: 10, m: 0.08, ...PINION_PROFILE }, Math.max(4, k.res))),
      0.42,
      0.02,
      1,
    ),
    k.lib.steel,
  );
  g.add(pinion);
  const arbor = k.mesh(k.cylinder(0.1, 1.2, 14), k.lib.steel);
  arbor.position.z = 0.6;
  g.add(arbor);
  const spinner = new Group();
  spinner.add(g);
  return { obj: spinner, spin: [{ obj: spinner, ratio: 1 }] };
}

function jewel(k: Kit) {
  // a jewel setting: ruby in a gilt chaton plate, held by two blued screws
  const g = new Group();
  const plate = k.mesh(
    k.extrude(
      k.shape(
        (() => {
          // lens-shaped setting plate: two screw lugs either side of the chaton
          const pts: Vec2[] = [];
          for (let i = 0; i < 96; i++) {
            const a = (i / 96) * TAU;
            const lug = Math.pow(Math.abs(Math.cos(a)), 6);
            const rr = 1.0 + 0.62 * lug;
            pts.push([Math.cos(a) * rr, Math.sin(a) * rr * 0.92]);
          }
          return pts;
        })(),
        [circle(0.52, 40).reverse()],
      ),
      0.3,
      0.07,
      3,
    ),
    k.lib.giltDark,
  );
  g.add(plate);
  const j = jewelInChaton(k, 1.18);
  j.position.z = 0.12;
  g.add(j);
  for (const sx of [-1.22, 1.22]) {
    const s = screwHead(k, 0.27, 0.17);
    s.position.set(sx, 0, 0.3);
    s.rotation.z = sx > 0 ? 0.6 : -0.9;
    g.add(s);
  }
  return { obj: g, spin: [] };
}

function screw(k: Kit) {
  // lying on its side: head + threaded shank along +x
  const g = new Group();
  const head = screwHead(k, 0.42, 0.26);
  // thread: a zig-zag lathe profile
  const prof: Vector2[] = [new Vector2(0.001, 0)];
  const L = 1.25;
  const pitch = 0.09;
  for (let z = 0; z <= L; z += pitch / 2) {
    const crest = Math.round(z / (pitch / 2)) % 2 === 0;
    prof.push(new Vector2(crest ? 0.19 : 0.15, z));
  }
  prof.push(new Vector2(0.12, L + 0.04), new Vector2(0.001, L + 0.06));
  const shank = k.mesh(new LatheGeometry(prof, 20), k.lib.blued);
  // lathe axis is +y; the shank hangs under the head (−z of the head frame)
  shank.rotation.x = -Math.PI / 2;
  shank.position.z = 0.02;
  head.add(shank);
  head.rotation.z = 0.5;
  const axis = new Group();
  axis.add(head);
  axis.rotation.y = Math.PI / 2; // head frame +z → world +x
  g.add(axis);
  return { obj: g, spin: [] };
}

function spring(k: Kit) {
  // the mainspring, let down: open coils with the bridle at the outer end and the eye at the centre
  const g = new Group();
  const coil = k.mesh(spiral(7.5, 0.75, 3.3, 0.035, 0.55, 1400), k.lib.steelSatin);
  g.add(coil);
  // bridle: the slipping end, a short thicker arc against the outer coil
  const bridle = k.mesh(spiral(0.14, 3.42, 3.44, 0.05, 0.55, 40, 7.5 * TAU - 0.3), k.lib.steelSatin);
  g.add(bridle);
  // eye at the inner end: a small hook
  const eye = k.mesh(new TorusGeometry(0.22, 0.04, 8, 20, Math.PI * 1.3), k.lib.steelSatin);
  eye.position.set(0.75 - 0.2, 0, 0.27);
  eye.rotation.z = Math.PI * 0.4;
  g.add(eye);
  return { obj: g, spin: [] };
}

function pallet(k: Kit) {
  const g = new Group();
  const d = CALIBRE_TRAIN.palletDistance;
  const sx = -d + 2.05 * Math.cos(0.56);
  const sy = 2.05 * Math.sin(0.56);
  const outline: Vec2[] = [
    [0.25, 0.22],
    [2.15, 0.13],
    [2.2, 0.36],
    [2.62, 0.34],
    [2.62, 0.13],
    [2.42, 0.1],
    [2.42, -0.1],
    [2.62, -0.13],
    [2.62, -0.34],
    [2.2, -0.36],
    [2.15, -0.13],
    [0.25, -0.22],
    [sx + 0.25, -sy - 0.05],
    [sx - 0.2, -sy - 0.3],
    [sx - 0.35, -sy + 0.05],
    [-0.2, -0.32],
    [-0.25, 0.32],
    [sx - 0.35, sy - 0.05],
    [sx - 0.2, sy + 0.3],
    [sx + 0.25, sy + 0.05],
  ];
  g.add(k.mesh(k.extrude(k.shape(outline, [circle(0.07, 10).reverse()]), 0.16, 0.03), k.lib.steelSatin));
  const stone = k.keep(new CylinderGeometry(0.11, 0.11, 0.34, 4).rotateX(Math.PI / 2));
  for (const sgn of [1, -1]) {
    const st = new Mesh(stone, k.lib.ruby);
    st.position.set(sx - 0.05, sgn * sy, 0.1);
    st.rotation.z = Math.PI / 4 + sgn * 0.25;
    g.add(st);
  }
  const arbor = k.mesh(k.cylinder(0.07, 0.9, 12), k.lib.steel);
  arbor.position.z = 0.3;
  g.add(arbor);
  // guard pin at the horns
  const pin = k.mesh(k.cylinder(0.035, 0.3, 8), k.lib.steel);
  pin.position.set(2.3, 0, 0.25);
  g.add(pin);
  return { obj: g, spin: [] };
}

function bridge(k: Kit) {
  // a small Côtes de Genève cock: jewelled bearing at the head, two screw lugs at the foot
  const g = new Group();
  const circles = [
    { x: 0, y: 0, r: 1.45 },
    { x: 4.4, y: -1.35, r: 1.0 },
    { x: 4.6, y: 1.15, r: 1.0 },
    { x: 2.4, y: 0, r: 1.05 },
  ];
  const outline = hull(circles);
  const holes = [circle(0.55, 24).reverse()];
  g.add(k.mesh(k.extrude(k.shape(outline, holes), 0.85, 0.16, 3), k.lib.cotes));
  const j = jewelInChaton(k, 1.05);
  j.position.z = 0.62;
  g.add(j);
  for (const c of circles.slice(1, 3)) {
    const s = screwHead(k, 0.42, 0.24);
    s.position.set(c.x, c.y, 0.85);
    s.rotation.z = c.y * 0.6;
    g.add(s);
  }
  return { obj: g, spin: [] };
}

function balance(k: Kit) {
  const turning = new Group();
  const rim = k.mesh(
    k.extrude(k.shape(circle(4.35, 120), [circle(3.95, 120).reverse()]), 0.36, 0.05),
    k.lib.gilt,
  );
  turning.add(rim);
  const arms = k.mesh(
    k.extrude(
      k.shape(
        circle(4.0, 96),
        crossingWindows({ arms: 3, rim: 0.01, hub: 0.45, armWidthHub: 0.34, armWidthRim: 0.26 }, 3.97, 10),
      ),
      0.16,
      0.025,
    ),
    k.lib.gilt,
  );
  arms.position.z = 0.1;
  turning.add(arms);
  const screwGeo = k.keep(new CylinderGeometry(0.16, 0.16, 0.3, 12).rotateZ(Math.PI / 2));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + 0.13;
    const s = new Mesh(screwGeo, k.lib.gilt);
    s.castShadow = true;
    s.position.set(Math.cos(a) * 4.45, Math.sin(a) * 4.45, 0.18);
    s.rotation.z = a;
    turning.add(s);
  }
  const arbor = k.mesh(k.cylinder(0.09, 1.6, 12), k.lib.steel);
  arbor.position.z = 0.5;
  turning.add(arbor);
  // the hairspring breathes with the balance: its collet turns, the outer end stays at the stud
  const hs = new Group();
  const coil = k.mesh(spiral(13, 0.55, 2.7, 0.025, 0.11, 1600), k.lib.blued);
  coil.castShadow = false;
  hs.add(coil);
  const collet = k.mesh(k.cylinder(0.32, 0.16, 16), k.lib.steel);
  collet.position.z = 0.06;
  hs.add(collet);
  hs.position.z = 0.6;
  const g = new Group();
  g.add(turning, hs);
  return {
    obj: g,
    spin: [
      { obj: turning, ratio: 1 },
      { obj: hs, ratio: 0.35 },
    ],
  };
}

function crown(k: Kit) {
  // winding crown lying on its side, stem along +x
  const g = new Group();
  const flutes = 26;
  const outline: Vec2[] = [];
  for (let i = 0; i < flutes * 8; i++) {
    const a = (i / (flutes * 8)) * TAU;
    const f = Math.pow(Math.abs(Math.cos((a * flutes) / 2)), 0.6);
    const r = 1.42 + 0.16 * f;
    outline.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  const body = k.mesh(
    k.extrude(k.shape(outline, [circle(0.3, 20).reverse()]), 1.05, 0.12, 3),
    k.lib.steelSatin,
  );
  const axis = new Group();
  axis.add(body);
  // domed cap with a blued cabochon
  const cap = k.mesh(
    new LatheGeometry(
      [
        new Vector2(0.001, 1.38),
        new Vector2(0.55, 1.33),
        new Vector2(1.05, 1.2),
        new Vector2(1.35, 1.07),
        new Vector2(1.4, 1.0),
      ],
      40,
    ).rotateX(Math.PI / 2),
    k.lib.steelSatin,
  );
  cap.position.z = 0.02;
  axis.add(cap);
  const cab = k.mesh(
    new LatheGeometry(
      [new Vector2(0.001, 0.2), new Vector2(0.25, 0.16), new Vector2(0.42, 0.04), new Vector2(0.44, 0)],
      28,
    ).rotateX(Math.PI / 2),
    k.lib.blued,
  );
  cab.position.z = 1.36;
  axis.add(cab);
  // tube and stem
  const tube = k.mesh(k.cylinder(0.5, 0.7, 20), k.lib.steel);
  tube.position.z = -0.35;
  axis.add(tube);
  const stem = k.mesh(k.cylinder(0.2, 3.2, 12), k.lib.steel);
  stem.position.z = -2.2;
  axis.add(stem);
  const square = k.mesh(new CylinderGeometry(0.17, 0.17, 0.9, 4).rotateX(Math.PI / 2), k.lib.steelSatin);
  square.position.z = -3.4;
  axis.add(square);
  axis.rotation.y = -Math.PI / 2; // crown axis +z → world −x: cap to the left, stem to the right
  g.add(axis);
  return { obj: g, spin: [] };
}

const BUILDERS: Record<PartKind, (k: Kit) => { obj: Object3D; spin: { obj: Object3D; ratio: number }[] }> = {
  wheel,
  jewel,
  screw,
  spring,
  pallet,
  bridge,
  balance,
  crown,
};

const box = new Box3();
const v = new Vector3();

/** Build a part and normalise it to the unit disc, resting on z = 0. */
export function buildPart(kind: PartKind, k: Kit): LoosePart {
  const { obj, spin } = BUILDERS[kind](k);
  const inner = new Group();
  inner.add(obj);
  inner.updateMatrixWorld(true);
  box.setFromObject(inner, true);
  box.getCenter(v);
  const rx = Math.max(box.max.x - v.x, v.x - box.min.x);
  const ry = Math.max(box.max.y - v.y, v.y - box.min.y);
  const r = Math.hypot(rx, ry) * 0.92 || 1;
  obj.position.set(-v.x, -v.y, -box.min.z);
  inner.scale.setScalar(1 / r);
  const root = new Group();
  root.add(inner);
  return {
    kind,
    root,
    height: (box.max.z - box.min.z) / r,
    spin,
  };
}

/** Convex hull of circles (bridge outline). */
function hull(circles: { x: number; y: number; r: number }[], seg = 48): Vec2[] {
  const pts: Vec2[] = [];
  for (const c of circles)
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * TAU;
      pts.push([c.x + c.r * Math.cos(a), c.y + c.r * Math.sin(a)]);
    }
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: Vec2, a: Vec2, b: Vec2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: Vec2[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: Vec2[] = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  upper.pop();
  lower.pop();
  return lower.concat(upper);
}
