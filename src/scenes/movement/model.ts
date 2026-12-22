/**
 * Procedural model of calibre AR-01, built from the same tooth-count graph the simulation uses.
 * Units: millimetres, movement centred on the centre (minutes) arbor, bridge side = +z.
 */
import { breathe } from '../../core/breathe';
import {
  BufferGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Mesh,
  MeshPhysicalNodeMaterial,
  Path,
  Shape,
  TorusGeometry,
  Vector2,
  type Material,
  type Object3D,
} from 'three/webgpu';
import { cos, float, positionLocal, sin, uniform, uv, vec3, mix, atan, length } from 'three/tsl';
import {
  circle,
  crossingWindows,
  escapeWheelOutline,
  PINION_PROFILE,
  toothedOutline,
  WHEEL_PROFILE,
  type Vec2,
} from '../../mechanics/gearGen';
import { CALIBRE_TRAIN, type Train } from '../../mechanics/train';
import type { MaterialLibrary } from '../../materials/library';
import { lift } from '../lift';

export interface Part {
  name: string;
  obj: Object3D;
  /** assembled local position (mm) */
  home: { x: number; y: number; z: number };
  /** exploded offset (mm) */
  explode: { x: number; y: number; z: number };
  /** assembly window on the hero timeline 0..1 */
  t0: number;
  t1: number;
  /** blued screws drive in with turns */
  screwTurns?: number;
  /** jewels are pressed: short travel, firm landing */
  press?: boolean;
  /** extra rotation driven by the simulation */
  spin?: () => number;
}

export interface MovementModel {
  root: Group;
  parts: Part[];
  /** arbor positions in movement coordinates (mm) */
  arbor: Record<string, { x: number; y: number }>;
  palletPos: { x: number; y: number; angle: number };
  balancePos: { x: number; y: number };
  /** objects that rotate */
  wheels: Record<string, Object3D>;
  fork: Object3D;
  balance: Object3D;
  ratchet: Object3D;
  /** hairspring breathing and mainspring coiling uniforms */
  uniforms: { balanceAngle: { value: number }; wind: { value: number } };
  barrelBridge: Mesh;
  radius: number;
  dispose(): void;
}

const TAU = Math.PI * 2;
const toV2 = (pts: Vec2[]) => pts.map(([x, y]) => new Vector2(x, y));

function shapeFrom(outer: Vec2[], holes: Vec2[][] = []): Shape {
  const s = new Shape(toV2(outer));
  for (const h of holes) s.holes.push(new Path(toV2(h)));
  return s;
}

function extrude(shape: Shape, depth: number, bevel = 0.05, segs = 2): ExtrudeGeometry {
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

/** Convex hull of a set of circles, as a polygon (for bridge outlines). */
function circleHull(circles: { x: number; y: number; r: number }[], seg = 48): Vec2[] {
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

/** Clip a polygon to a circle (keeps bridges inside the plate) by radial clamping. */
const clampToCircle = (pts: Vec2[], R: number): Vec2[] =>
  pts.map(([x, y]) => {
    const r = Math.hypot(x, y);
    return r > R ? [(x / r) * R, (y / r) * R] : [x, y];
  });

export async function buildMovement(
  lib: MaterialLibrary,
  train: Train,
  toothRes: number,
  engravingMat?: Material,
): Promise<MovementModel> {
  const root = new Group();
  root.name = 'movement';
  const geos: BufferGeometry[] = [];
  const ownMats: Material[] = [];
  const parts: Part[] = [];
  const wheels: Record<string, Object3D> = {};
  const keep = <T extends BufferGeometry>(g: T) => (geos.push(g), g);
  const mesh = (g: BufferGeometry, m: Material, cast = true) => {
    const x = new Mesh(keep(g), m);
    x.castShadow = cast;
    x.receiveShadow = true;
    return x;
  };

  // ── positions ──────────────────────────────────────────────────────────────────────
  const c0 = train.arbors.get('centre')!;
  const arbor: Record<string, { x: number; y: number }> = {};
  for (const [id, a] of train.arbors) arbor[id] = { x: a.x - c0.x, y: a.y - c0.y };
  const pa = CALIBRE_TRAIN.palletAngle;
  const esc = arbor.escape;
  const palletPos = {
    x: esc.x + CALIBRE_TRAIN.palletDistance * Math.cos(pa),
    y: esc.y + CALIBRE_TRAIN.palletDistance * Math.sin(pa),
    angle: pa,
  };
  const balancePos = {
    x: palletPos.x + CALIBRE_TRAIN.balanceDistance * Math.cos(pa),
    y: palletPos.y + CALIBRE_TRAIN.balanceDistance * Math.sin(pa),
  };
  const R = 14.2;

  const add = (p: Part) => {
    p.obj.position.set(p.home.x, p.home.y, p.home.z);
    root.add(p.obj);
    parts.push(p);
  };

  // ── main plate with perlage ───────────────────────────────────────────────────────
  {
    const holes = [
      circle(0.35, 20, arbor.barrel.x, arbor.barrel.y).reverse(),
      circle(4.9, 64, balancePos.x, balancePos.y).reverse(), // balance recess opening
    ];
    const plate = mesh(extrude(shapeFrom(circle(R, 160), holes), 1.2, 0.12, 3), lib.perlage);
    plate.position.z = -1.2;
    const g = new Group();
    g.add(plate);
    // no floor under the balance: the dial's open heart looks straight through to it
    add({
      name: 'Main plate',
      obj: g,
      home: { x: 0, y: 0, z: 0 },
      explode: { x: 0, y: 0, z: -14 },
      t0: 0.06,
      t1: 0.14,
    });
  }

  await breathe();
  // ── jewels in the plate ───────────────────────────────────────────────────────────
  const jewelGeo = keep(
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
      28,
    ).rotateX(Math.PI / 2),
  );
  const chatonGeo = keep(new TorusGeometry(0.5, 0.055, 10, 36));
  const jewel = (x: number, y: number, z: number, t: number, scale = 1) => {
    const g = new Group();
    const j = new Mesh(jewelGeo, lib.ruby);
    j.scale.setScalar(scale);
    g.add(j);
    const ch = new Mesh(chatonGeo, lib.giltDark);
    ch.scale.setScalar(scale);
    ch.position.z = 0.18 * scale;
    g.add(ch);
    add({
      name: 'Jewel',
      obj: g,
      home: { x, y, z },
      explode: { x: 0, y: 0, z: 9 },
      t0: t,
      t1: t + 0.05,
      press: true,
    });
  };
  ['centre', 'third', 'fourth', 'escape'].forEach((id, i) =>
    jewel(arbor[id].x, arbor[id].y, -0.05, 0.14 + i * 0.025),
  );
  jewel(palletPos.x, palletPos.y, -0.05, 0.22, 0.8);

  await breathe();
  // ── wheels and pinions ───────────────────────────────────────────────────────────
  const res = toothRes;
  const wheelMesh = (z: number, m: number, crossings: number, mat: Material, thick = 0.18) => {
    const tooth = { z, m, ...WHEEL_PROFILE };
    const r = (m * z) / 2;
    const rf = r - WHEEL_PROFILE.hf * m;
    const outer = toothedOutline(tooth, res);
    const holes = crossings
      ? crossingWindows(
          {
            arms: crossings,
            rim: Math.max(0.28, rf * 0.11),
            hub: Math.max(0.35, r * 0.16),
            armWidthHub: r * 0.11,
            armWidthRim: r * 0.07,
            sweep: 0.18,
          },
          rf - Math.max(0.28, rf * 0.11),
          12,
        )
      : [];
    holes.push(circle(0.09, 12).reverse());
    return mesh(extrude(shapeFrom(outer, holes), thick, 0.035, 2), mat);
  };
  const pinionMesh = (z: number, m: number, h: number) =>
    mesh(
      extrude(shapeFrom(toothedOutline({ z, m, ...PINION_PROFILE }, Math.max(4, res))), h, 0.02, 1),
      lib.steel,
    );
  const arborMesh = (z0: number, z1: number, r = 0.1) => {
    const a = mesh(new CylinderGeometry(r, r, z1 - z0, 14).rotateX(Math.PI / 2), lib.steel);
    a.position.z = (z0 + z1) / 2;
    return a;
  };

  // levels (mm above the plate)
  const L = { barrelTeeth: 0.25, centreW: 1.35, thirdW: 1.9, fourthW: 1.35, escW: 0.75, balance: 1.55 };

  await breathe();
  // barrel: toothed rim, drum, openworked cover showing the mainspring
  const uniforms = { balanceAngle: { value: 0 }, wind: { value: 1 } };
  {
    const g = new Group();
    const bw = train.arbors.get('barrel')!.gears.wheel;
    const teeth = mesh(
      extrude(
        shapeFrom(toothedOutline({ z: bw.z, m: bw.m, ...WHEEL_PROFILE }, res), [circle(4.4, 96).reverse()]),
        0.32,
        0.03,
      ),
      lib.gilt,
    );
    teeth.position.z = L.barrelTeeth;
    g.add(teeth);
    await breathe();
    const drum = mesh(
      extrude(shapeFrom(circle(4.75, 96), [circle(4.4, 96).reverse()]), 0.95, 0.05),
      lib.giltDark,
    );
    drum.position.z = 0.25;
    g.add(drum);
    await breathe();
    const floor = mesh(extrude(shapeFrom(circle(4.6, 96)), 0.12, 0.02), lib.giltDark);
    floor.position.z = 0.22;
    g.add(floor);
    await breathe();
    const cover = mesh(
      extrude(
        shapeFrom(
          circle(4.75, 96),
          crossingWindows(
            { arms: 5, rim: 0.5, hub: 1.1, armWidthHub: 0.55, armWidthRim: 0.42, sweep: 0.5 },
            4.25,
            12,
          ),
        ),
        0.14,
        0.03,
      ),
      lib.gilt,
    );
    cover.position.z = 1.2;
    g.add(cover);
    await breathe();
    // mainspring: a flat ribbon whose coil tightens as the spring is wound (vertex-shader coil)
    const turns = 9;
    const segs = 900;
    const pos: number[] = [];
    const uvs: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      for (const h of [0, 1]) {
        pos.push(u, 0, 0.42 + h * 0.62);
        uvs.push(u, h);
      }
      if (i < segs) {
        const a = i * 2;
        idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    const springGeo = keep(ribbon(segs, pos, uvs, idx));
    const springMat = new MeshPhysicalNodeMaterial({
      color: 0xa9b1bb,
      metalness: 1,
      roughness: 0.22,
      side: 2,
    });
    ownMats.push(springMat);
    const wind = uniform(1).onRenderUpdate(() => uniforms.wind.value);
    const u = uv().x;
    // let down: open coils hugging the barrel wall; wound: tight around the arbor
    const rWound = mix(float(0.62), float(2.3), u.pow(0.9));
    const rDown = mix(float(2.9), float(4.32), u.pow(0.5));
    const r = mix(rDown, rWound, wind);
    const ang = u.mul(turns * TAU).mul(mix(float(0.55), float(1), wind));
    springMat.positionNode = vec3(cos(ang).mul(r), sin(ang).mul(r), positionLocal.z);
    const spring = new Mesh(springGeo, springMat);
    g.add(spring);
    g.add(arborMesh(0, 1.5, 0.35));
    add({
      name: 'Barrel',
      obj: g,
      home: { x: arbor.barrel.x, y: arbor.barrel.y, z: 0 },
      explode: { x: -2, y: 1, z: 7 },
      t0: 0.26,
      t1: 0.36,
    });
    wheels.barrel = g;
  }

  const trainSpec: {
    id: string;
    level: number;
    pinionLevel: number;
    crossings: number;
    t0: number;
    ex: number;
  }[] = [
    { id: 'centre', level: L.centreW, pinionLevel: L.barrelTeeth, crossings: 4, t0: 0.36, ex: 10 },
    { id: 'third', level: L.thirdW, pinionLevel: L.centreW, crossings: 4, t0: 0.39, ex: 12 },
    { id: 'fourth', level: L.fourthW, pinionLevel: L.thirdW, crossings: 5, t0: 0.42, ex: 14 },
  ];
  for (const s of trainSpec) {
    await breathe();
    const a = train.arbors.get(s.id)!;
    const g = new Group();
    const w = a.gears.wheel;
    const wm = wheelMesh(w.z, w.m, s.crossings, lib.gilt);
    wm.position.z = s.level;
    g.add(wm);
    const p = a.gears.pinion;
    await breathe();
    const pm = pinionMesh(p.z, p.m, 0.42);
    pm.position.z = s.pinionLevel - 0.06;
    g.add(pm);
    g.add(arborMesh(-0.1, 3.0));
    add({
      name: `${s.id} wheel`,
      obj: g,
      home: { x: arbor[s.id].x, y: arbor[s.id].y, z: 0 },
      explode: { x: 0, y: 0, z: s.ex },
      t0: s.t0,
      t1: s.t0 + 0.08,
    });
    wheels[s.id] = g;
  }
  await breathe();
  // escape wheel + pinion
  {
    const g = new Group();
    const a = train.arbors.get('escape')!;
    const p = a.gears.pinion;
    const pm = pinionMesh(p.z, p.m, 0.42);
    pm.position.z = L.fourthW - 0.06;
    g.add(pm);
    await breathe();
    const ew = mesh(
      extrude(
        shapeFrom(escapeWheelOutline(20, 2.0, 1.42, Math.max(3, res - 2)), [
          ...crossingWindows(
            { arms: 4, rim: 0.22, hub: 0.32, armWidthHub: 0.2, armWidthRim: 0.14, sweep: 0.0 },
            1.2,
            8,
          ),
          circle(0.08, 10).reverse(),
        ]),
        0.16,
        0.025,
      ),
      lib.steelSatin,
    );
    ew.position.z = L.escW;
    g.add(ew);
    g.add(arborMesh(-0.1, 2.6, 0.08));
    add({
      name: 'Escape wheel',
      obj: g,
      home: { x: arbor.escape.x, y: arbor.escape.y, z: 0 },
      explode: { x: 0, y: 0, z: 16 },
      t0: 0.45,
      t1: 0.52,
    });
    wheels.escape = g;
  }

  await breathe();
  // ── pallet fork ─────────────────────────────────────────────────────────────────────
  const fork = new Group();
  {
    const d = CALIBRE_TRAIN.palletDistance;
    // local frame: +x towards the balance, −x towards the escape wheel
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
    const body = mesh(extrude(shapeFrom(outline, [circle(0.07, 10).reverse()]), 0.16, 0.03), lib.steelSatin);
    body.position.z = L.escW;
    fork.add(body);
    const stoneGeo = keep(new CylinderGeometry(0.11, 0.11, 0.3, 4).rotateX(Math.PI / 2));
    for (const sgn of [1, -1]) {
      const st = new Mesh(stoneGeo, lib.ruby);
      st.position.set(sx - 0.05, sgn * sy, L.escW + 0.08);
      st.rotation.z = Math.PI / 4;
      fork.add(st);
    }
    fork.add(arborMesh(-0.1, 2.4, 0.07));
    const g = new Group();
    g.add(fork);
    g.rotation.z = palletPos.angle + Math.PI; // +x points from pallet arbor towards the balance
    add({
      name: 'Pallet fork',
      obj: g,
      home: { x: palletPos.x, y: palletPos.y, z: 0 },
      explode: { x: 0, y: 0, z: 18 },
      t0: 0.74,
      t1: 0.8,
    });
  }

  await breathe();
  // ── balance and hairspring ─────────────────────────────────────────────────────────
  const balance = new Group();
  {
    const rim = mesh(
      extrude(shapeFrom(circle(4.35, 120), [circle(3.95, 120).reverse()]), 0.36, 0.05),
      lib.gilt,
    );
    rim.position.z = L.balance;
    balance.add(rim);
    await breathe();
    const armShape = shapeFrom(
      circle(4.0, 96),
      crossingWindows({ arms: 3, rim: 0.01, hub: 0.45, armWidthHub: 0.34, armWidthRim: 0.26 }, 3.97, 10),
    );
    const armM = mesh(extrude(armShape, 0.16, 0.025), lib.gilt);
    armM.position.z = L.balance + 0.1;
    balance.add(armM);
    await breathe();
    // timing screws on the rim
    const screwGeo = keep(new CylinderGeometry(0.16, 0.16, 0.3, 12).rotateZ(Math.PI / 2));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + 0.13;
      const s = new Mesh(screwGeo, lib.gilt);
      s.position.set(Math.cos(a) * 4.45, Math.sin(a) * 4.45, L.balance + 0.18);
      s.rotation.z = a;
      balance.add(s);
    }
    // roller with impulse jewel (ruby pin)
    const roller = mesh(new CylinderGeometry(0.55, 0.55, 0.12, 24).rotateX(Math.PI / 2), lib.steel);
    roller.position.z = L.escW + 0.05;
    balance.add(roller);
    const pin = new Mesh(keep(new CylinderGeometry(0.06, 0.06, 0.3, 8).rotateX(Math.PI / 2)), lib.ruby);
    pin.position.set(-0.45, 0, L.escW + 0.05);
    balance.add(pin);
    balance.add(arborMesh(-0.2, 3.2, 0.09));
    await breathe();
    // hairspring: a blued Archimedean spiral that breathes with the balance
    const hs = hairspring(13, 0.55, 2.7, 1600);
    keep(hs);
    const hsMat = new MeshPhysicalNodeMaterial({
      color: 0x2a4a8f,
      metalness: 0.9,
      roughness: 0.16,
      iridescence: 0.35,
      iridescenceIOR: 1.8,
      iridescenceThicknessMinimum: 180,
      iridescenceThicknessMaximum: 260,
      side: 2,
    });
    ownMats.push(hsMat);
    const theta = uniform(0).onRenderUpdate(() => uniforms.balanceAngle.value);
    const rr = length(positionLocal.xy);
    const a0 = atan(positionLocal.y, positionLocal.x);
    // the collet turns with the balance; the stud end is fixed: rotation falls off along the coil
    const k = float(1).sub(rr.sub(0.55).div(2.15).clamp(0, 1));
    const a1 = a0.add(theta.mul(k));
    hsMat.positionNode = vec3(cos(a1).mul(rr), sin(a1).mul(rr), positionLocal.z);
    const spring = new Mesh(hs, hsMat);
    spring.position.z = L.balance + 0.55;
    const hsGroup = new Group();
    hsGroup.add(spring);
    const g = new Group();
    g.add(balance, hsGroup);
    add({
      name: 'Balance',
      obj: g,
      home: { x: balancePos.x, y: balancePos.y, z: 0 },
      explode: { x: 0, y: 0, z: 23 },
      t0: 0.82,
      t1: 0.88,
    });
  }

  await breathe();
  // ── bridges ────────────────────────────────────────────────────────────────────────
  const bridgeZ = 2.45;
  const bridgeT = 0.95;
  const edgeLug = (ang: number, r = 12.9) => ({ x: Math.cos(ang) * r, y: Math.sin(ang) * r, r: 1.0 });
  const angOf = (p: { x: number; y: number }) => Math.atan2(p.y, p.x);
  const bridgeDefs = [
    {
      name: 'Barrel bridge',
      circles: [
        { ...arbor.barrel, r: 5.6 },
        edgeLug(angOf(arbor.barrel) + 0.55),
        edgeLug(angOf(arbor.barrel) - 0.5),
        { x: 0, y: 0, r: 1.2 },
      ],
      jewels: [arbor.barrel, { x: 0, y: 0 }],
      screws: [
        edgeLug(angOf(arbor.barrel) + 0.55, 12.6),
        edgeLug(angOf(arbor.barrel) - 0.5, 12.6),
        { x: arbor.barrel.x * 0.35, y: arbor.barrel.y * 0.35 },
      ],
      t0: 0.5,
    },
    {
      name: 'Train bridge',
      circles: [
        { ...arbor.third, r: 1.25 },
        { ...arbor.fourth, r: 1.25 },
        { ...arbor.escape, r: 1.1 },
        edgeLug(angOf(arbor.fourth) + 0.12),
      ],
      jewels: [arbor.third, arbor.fourth, arbor.escape],
      screws: [
        edgeLug(angOf(arbor.fourth) + 0.12, 12.6),
        { x: (arbor.third.x + arbor.fourth.x) / 2, y: (arbor.third.y + arbor.fourth.y) / 2 },
      ],
      t0: 0.56,
    },
  ];
  let barrelBridge: Mesh | null = null;
  for (const [i, b] of bridgeDefs.entries()) {
    await breathe();
    const outline = clampToCircle(circleHull(b.circles), R - 0.25);
    const holes = b.jewels.map((j) => circle(0.5, 20, j.x, j.y).reverse());
    const mat = i === 0 && engravingMat ? engravingMat : lib.cotes;
    const m = mesh(extrude(shapeFrom(outline, holes), bridgeT, 0.14, 3), mat);
    m.position.z = bridgeZ;
    if (i === 0) barrelBridge = m;
    const g = new Group();
    g.add(m);
    // pillars under the lugs
    for (const s of b.screws) {
      const pil = mesh(new CylinderGeometry(0.55, 0.55, bridgeZ, 20).rotateX(Math.PI / 2), lib.gilt);
      pil.position.set(s.x, s.y, bridgeZ / 2);
      g.add(pil);
    }
    add({
      name: b.name,
      obj: g,
      home: { x: 0, y: 0, z: 0 },
      explode: { x: 0, y: 0, z: 28 + i * 2 },
      t0: b.t0,
      t1: b.t0 + 0.07,
    });
    b.jewels.forEach((j, k) => jewel(j.x, j.y, bridgeZ + bridgeT - 0.05, b.t0 + 0.07 + k * 0.012, 0.95));
    b.screws.forEach((s, k) => screw(s.x, s.y, bridgeZ + bridgeT, 0.64 + (i * 3 + k) * 0.016));
  }
  await breathe();
  // pallet bridge
  {
    const outline = clampToCircle(
      circleHull([{ ...palletPos, r: 0.85 }, edgeLug(angOf(palletPos) - 0.05, 12.4)]),
      R - 0.25,
    );
    const m = mesh(
      extrude(shapeFrom(outline, [circle(0.4, 16, palletPos.x, palletPos.y).reverse()]), 0.7, 0.1, 3),
      lib.cotes,
    );
    m.position.z = 2.6;
    const g = new Group();
    g.add(m);
    add({
      name: 'Pallet bridge',
      obj: g,
      home: { x: 0, y: 0, z: 0 },
      explode: { x: 0, y: 0, z: 26 },
      t0: 0.79,
      t1: 0.83,
    });
    jewel(palletPos.x, palletPos.y, 3.25, 0.82, 0.75);
    screw(edgeLug(angOf(palletPos) - 0.05, 12.2).x, edgeLug(angOf(palletPos) - 0.05, 12.2).y, 3.3, 0.83, 0.8);
  }
  await breathe();
  // balance cock
  {
    const ang = angOf(balancePos);
    const outline = clampToCircle(
      circleHull([{ ...balancePos, r: 1.35 }, edgeLug(ang + 0.42, 12.6), edgeLug(ang + 0.62, 12.6)]),
      R - 0.25,
    );
    const m = mesh(
      extrude(shapeFrom(outline, [circle(0.55, 20, balancePos.x, balancePos.y).reverse()]), 0.85, 0.14, 3),
      lib.cotes,
    );
    m.position.z = 3.15;
    const g = new Group();
    g.add(m);
    const pil = mesh(new CylinderGeometry(0.6, 0.6, 3.15, 20).rotateX(Math.PI / 2), lib.grained);
    const lug = edgeLug(ang + 0.52, 12.4);
    pil.position.set(lug.x, lug.y, 1.575);
    g.add(pil);
    add({
      name: 'Balance cock',
      obj: g,
      home: { x: 0, y: 0, z: 0 },
      explode: { x: 0, y: 0, z: 31 },
      t0: 0.86,
      t1: 0.9,
    });
    jewel(balancePos.x, balancePos.y, 3.95, 0.89, 0.9);
    screw(lug.x, lug.y, 4.0, 0.895, 1.05);
  }

  await breathe();
  // ratchet wheel + click on the barrel bridge
  const ratchet = new Group();
  {
    const rw = mesh(
      extrude(shapeFrom(ratchetOutline(36, 3.4, 3.05), [circle(0.4, 16).reverse()]), 0.32, 0.04),
      lib.steelSatin,
    );
    rw.position.z = 0;
    ratchet.add(rw);
    const g = new Group();
    g.add(ratchet);
    const sc = screwMesh(1.05);
    sc.position.z = 0.32;
    g.add(sc);
    add({
      name: 'Ratchet wheel',
      obj: g,
      home: { x: arbor.barrel.x, y: arbor.barrel.y, z: bridgeZ + bridgeT },
      explode: { x: 0, y: 0, z: 36 },
      t0: 0.6,
      t1: 0.66,
    });
  }

  function screwMesh(scale = 1) {
    const head = new Group();
    const gap = 0.07;
    const r = 0.42;
    for (const sgn of [1, -1]) {
      const pts: Vec2[] = [];
      for (let i = 0; i <= 24; i++) {
        const a = -Math.PI / 2 + (i / 24) * Math.PI;
        pts.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
      const half = pts.map(([x, y]) => [x + gap, y] as Vec2).filter(([x]) => x >= gap - 1e-6);
      const shape = shapeFrom(sgn > 0 ? half : half.map(([x, y]) => [-x, -y] as Vec2));
      const m = mesh(extrude(shape, 0.24, 0.07, 3), lib.blued);
      head.add(m);
    }
    head.scale.setScalar(scale);
    return head;
  }

  function screw(x: number, y: number, z: number, t: number, scale = 1) {
    const g = screwMesh(scale);
    add({
      name: 'Screw',
      obj: g,
      home: { x, y, z },
      explode: { x: 0, y: 0, z: 6 },
      t0: t,
      t1: t + 0.045,
      screwTurns: 3,
    });
  }

  return {
    root,
    parts,
    arbor,
    palletPos,
    balancePos,
    wheels,
    fork,
    balance,
    ratchet,
    uniforms,
    barrelBridge: barrelBridge!,
    radius: R,
    dispose() {
      for (const g of geos) g.dispose();
      for (const m of ownMats) m.dispose();
    },
  };
}

function ribbon(_segs: number, pos: number[], uvs: number[], idx: number[]) {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Flat Archimedean spiral ribbon (hairspring), lying in xy, height along z. */
function hairspring(turns: number, r0: number, r1: number, segs: number) {
  const pos: number[] = [];
  const idx: number[] = [];
  const w = 0.025;
  const h = 0.11;
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = u * turns * TAU;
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
      for (let k = 0; k < 4; k++) {
        const k2 = (k + 1) % 4;
        idx.push(b + k, b + 4 + k, b + k2, b + k2, b + 4 + k, b + 4 + k2);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Ratchet wheel: saw teeth, steep face against the click. */
function ratchetOutline(z: number, ra: number, rf: number): Vec2[] {
  const pts: Vec2[] = [];
  for (let k = 0; k < z; k++) {
    const a = (k / z) * TAU;
    const p = TAU / z;
    pts.push([Math.cos(a) * rf, Math.sin(a) * rf]);
    pts.push([Math.cos(a + p * 0.82) * ra, Math.sin(a + p * 0.82) * ra]);
    pts.push([Math.cos(a + p * 0.9) * ra, Math.sin(a + p * 0.9) * ra]);
  }
  return pts;
}
