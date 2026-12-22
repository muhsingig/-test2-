/**
 * 05 GEAR TRAIN — the stack as gilt wheels in mesh, photographed like a macro product shot:
 * sunburst-brushed gilt wheels with curved crossings, polished steel pinion hubs and arbors, each
 * arbor pivoting in a ruby jewel set in a rhodium perlage plate, blued screws, a black studio.
 *
 * This module only draws. The mechanics of the train (drive from the movement, hand spins, the
 * clutch) live in sections/gearTrain.ts and arrive through gearTrainState. Units are mm, scaled to
 * page space (px) so the train fills the stage the DOM twins sit on.
 */
import {
  BufferGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  Mesh,
  Path,
  Shape,
  TorusGeometry,
  Vector2,
  type Material,
} from 'three/webgpu';
import {
  circle,
  crossingWindows,
  PEER_PROFILE,
  PINION_PROFILE,
  toothedOutline,
  type Vec2,
} from '../mechanics/gearGen';
import { rhodium } from '../materials/rhodium';
import { gearTrainState as S } from '../sections/gearTrainState';
import type { GearLayout } from './gearTrain/layout';
import type { SceneModule, WorldContext } from './types';
import { lift } from './lift';

const TAU = Math.PI * 2;
/** wheel thickness, plate gap and the axial travel of a wheel taken out of mesh (mm) */
const WHEEL_T = 0.24;
const PLATE_TOP = -0.42;
const PLATE_T = 0.9;
const LIFT = 1.7;
const PLATE_MARGIN = 1.15;
const PERLAGE_K = 1.9;
const FILL = 2.4;

const toV2 = (pts: Vec2[]) => pts.map(([x, y]) => new Vector2(x, y));
function shapeFrom(outer: Vec2[], holes: Vec2[][] = []): Shape {
  const s = new Shape(toV2(outer));
  for (const h of holes) s.holes.push(new Path(toV2(h)));
  return s;
}
function extrude(shape: Shape, depth: number, bevel: number, segs = 2): ExtrudeGeometry {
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

/** Convex hull of circles (the plate follows the train). */
function circleHull(circles: { x: number; y: number; r: number }[], seg = 40): Vec2[] {
  const pts: Vec2[] = [];
  for (const c of circles)
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * TAU;
      pts.push([c.x + c.r * Math.cos(a), c.y + c.r * Math.sin(a)]);
    }
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: Vec2, a: Vec2, b: Vec2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: Vec2[]) => {
    const h: Vec2[] = [];
    for (const p of list) {
      while (h.length >= 2 && cross(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop();
      h.push(p);
    }
    h.pop();
    return h;
  };
  return half(pts).concat(half(pts.slice().reverse()));
}

interface Built {
  version: number;
  root: Group;
  pivots: Group[];
  spinners: Group[];
  geos: BufferGeometry[];
  frame: { w: number; h: number };
}

export default function create(): SceneModule {
  const group = new Group();
  group.name = 'gear-train';
  // the studio's softbox for this shot: warm, high and to the right, so the sunburst brushing
  // throws its radial streaks (the world's key light rakes from the left)
  let built: Built | null = null;
  let stage: Element | null = null;
  let plateMat: ReturnType<typeof rhodium> | null = null;

  const build = (ctx: WorldContext, L: GearLayout): Built => {
    const lib = ctx.materials;
    const res = ctx.settings.toothRes;
    const geos: BufferGeometry[] = [];
    const keep = <T extends BufferGeometry>(g: T) => (geos.push(g), g);
    const mesh = (g: BufferGeometry, m: Material, cast = true) => {
      const x = new Mesh(g, m);
      x.castShadow = cast;
      x.receiveShadow = true;
      return x;
    };
    const root = new Group();

    // ── plate: rhodium perlage, polished anglage, following the train ───────────────────
    // built at PERLAGE_K× and scaled back down: a finer perlage, in proportion to the wheels
    const K = PERLAGE_K;
    const outline = circleHull(
      L.gears.map((g) => ({ x: g.x * K, y: g.y * K, r: (g.ra + PLATE_MARGIN) * K })),
    );
    // darker than the bridges, so the gilt wheels carry the picture
    plateMat ??= rhodium('perlage', undefined, 0.42);
    const plate = mesh(keep(extrude(shapeFrom(outline), PLATE_T * K, 0.16 * K, 3)), plateMat, false);
    plate.scale.setScalar(1 / K);
    plate.position.z = PLATE_TOP - PLATE_T;
    root.add(plate);

    // ── jewels in the plate, one per arbor ──────────────────────────────────────────────────
    const jewelGeo = keep(
      new LatheGeometry(
        toV2([
          [0.09, 0],
          [0.42, 0],
          [0.46, 0.04],
          [0.46, 0.16],
          [0.38, 0.22],
          [0.2, 0.23],
          [0.11, 0.18],
          [0.09, 0],
        ]),
        28,
      ).rotateX(Math.PI / 2),
    );
    const chatonGeo = keep(new TorusGeometry(0.5, 0.06, 10, 40));
    for (const g of L.gears) {
      const s = Math.max(0.36, g.r * 0.17 * 1.2) / 0.46;
      const j = new Mesh(jewelGeo, lib.ruby);
      j.scale.setScalar(s);
      j.position.set(g.x, g.y, PLATE_TOP - 0.02);
      const ch = new Mesh(chatonGeo, lib.giltDark);
      ch.scale.setScalar(s);
      ch.position.set(g.x, g.y, PLATE_TOP + 0.02);
      ch.receiveShadow = true;
      root.add(j, ch);
    }

    // ── blued screws where the plate is clear of the wheels ────────────────────────────────
    const screwGeo: BufferGeometry[] = [];
    {
      const r = 0.42;
      const gap = 0.07;
      const pts: Vec2[] = [];
      for (let i = 0; i <= 24; i++) {
        const a = -Math.PI / 2 + (i / 24) * Math.PI;
        pts.push([Math.cos(a) * r + gap, Math.sin(a) * r]);
      }
      screwGeo.push(keep(extrude(shapeFrom(pts), 0.24, 0.07, 3)));
      screwGeo.push(keep(extrude(shapeFrom(pts.map(([x, y]) => [-x, -y] as Vec2)), 0.24, 0.07, 3)));
    }
    const screws: Vec2[] = [];
    const inset = PLATE_MARGIN * 0.55;
    for (const g of L.gears) {
      // candidates on the circle that drew the plate edge, just inside it
      for (let i = 0; i < 48; i++) {
        const a = (i / 48) * TAU;
        const p: Vec2 = [
          g.x + Math.cos(a) * (g.ra + PLATE_MARGIN - inset),
          g.y + Math.sin(a) * (g.ra + PLATE_MARGIN - inset),
        ];
        const clearWheels = L.gears.every((q) => Math.hypot(q.x - p[0], q.y - p[1]) > q.ra + 0.55);
        const spread = screws.every(
          (s) => Math.hypot(s[0] - p[0], s[1] - p[1]) > Math.max(L.frame.w, L.frame.h) * 0.3,
        );
        if (clearWheels && spread && screws.length < 5) screws.push(p);
      }
    }
    screws.forEach(([x, y], k) => {
      const head = new Group();
      for (const geo of screwGeo) head.add(mesh(geo, lib.blued));
      head.position.set(x, y, PLATE_TOP);
      head.rotation.z = 0.4 + k * 1.3;
      root.add(head);
    });

    // ── wheels ────────────────────────────────────────────────────────────────────────────
    const wheelGeo = new Map<string, BufferGeometry>();
    const pinionGeo = new Map<string, BufferGeometry>();
    const pivots: Group[] = [];
    const spinners: Group[] = [];
    for (const g of L.gears) {
      const hub = Math.max(0.3, g.r * 0.17);
      const key = `${g.z}:${g.arms}`;
      let wg = wheelGeo.get(key);
      if (!wg) {
        const rim = Math.max(0.12, g.rf * 0.12);
        const holes = [
          ...crossingWindows(
            { arms: g.arms, rim, hub, armWidthHub: g.r * 0.12, armWidthRim: g.r * 0.075, sweep: 0.22 },
            g.rf - rim,
            12,
          ),
          circle(0.1, 14).reverse(),
        ];
        wg = keep(
          extrude(
            shapeFrom(toothedOutline({ z: g.z, m: g.m, ...PEER_PROFILE }, res), holes),
            WHEEL_T,
            0.04,
            2,
          ),
        );
        wheelGeo.set(key, wg);
      }
      // the pinion hub: a polished steel pinion riding on the wheel
      const leaves = g.z >= 30 ? 10 : 8;
      const pkey = `${leaves}:${hub.toFixed(3)}`;
      let pg = pinionGeo.get(pkey);
      if (!pg) {
        const pm = (hub * 1.7) / leaves;
        pg = keep(
          extrude(
            shapeFrom(toothedOutline({ z: leaves, m: pm, ...PINION_PROFILE }, Math.max(4, res))),
            0.36,
            0.025,
            1,
          ),
        );
        pinionGeo.set(pkey, pg);
      }
      const pivot = new Group();
      pivot.position.set(g.x, g.y, 0);
      const spinner = new Group();
      const w = mesh(wg, lib.gilt);
      spinner.add(w);
      const p = mesh(pg, lib.steel);
      p.position.z = WHEEL_T - 0.02;
      spinner.add(p);
      // arbor with a polished, rounded pivot end
      const arborR = Math.max(0.09, hub * 0.22);
      const arbor = mesh(
        keep(new CylinderGeometry(arborR, arborR, WHEEL_T + 0.36 - PLATE_TOP + 0.3, 14).rotateX(Math.PI / 2)),
        lib.steel,
      );
      arbor.position.z = (PLATE_TOP + WHEEL_T + 0.36 + 0.3) / 2;
      spinner.add(arbor);
      pivot.add(spinner);
      root.add(pivot);
      pivots.push(pivot);
      spinners.push(spinner);
    }

    return { version: S.version, root, pivots, spinners, geos, frame: { ...L.frame } };
  };

  const dispose = () => {
    if (!built) return;
    group.remove(built.root);
    for (const g of built.geos) g.dispose();
    built = null;
  };

  return {
    id: 'gear-train',
    mount(ctx) {
      stage = document.querySelector('[data-anchor="gear-train"]');
      if (S.layout) {
        built = build(ctx, S.layout);
        group.add(built.root);
      }
      ctx.scene.add(group);
    },
    update(ctx, _dt, _t) {
      const a = ctx.anchor(stage);
      group.visible = !!a && a.visible > 0;
      if (!a || !group.visible) return;
      const L = S.layout;
      if (!L) return;
      if (!built || built.version !== S.version) {
        dispose();
        built = build(ctx, L);
        group.add(built.root);
      }
      const s = Math.min(a.w / built.frame.w, a.h / built.frame.h);
      group.position.set(a.x, a.y, 0);
      group.scale.setScalar(s);
      const fill = ctx.fillLight;
      fill.position.set(
        a.x + built.frame.w * 0.7 * s,
        a.y + built.frame.h * 0.9 * s,
        ctx.camera.position.z / 3.5,
      );
      fill.target.position.set(a.x, a.y, 0);
      fill.intensity = FILL * (1 - ctx.lightsOut.value) * Math.min(1, a.visible * 3);
      for (const g of L.gears) {
        const i = g.index;
        built.spinners[i].rotation.z = S.angle[i];
        const lift = S.lift[i];
        built.pivots[i].position.z = lift * LIFT;
        // a wheel off its jewels sits a touch askew on its arbor
        built.pivots[i].rotation.x = lift * 0.09;
        built.pivots[i].rotation.y = -lift * 0.06;
      }
      // macro focus on the plane of the wheels; the plate falls slightly soft
      ctx.requestFocus(ctx.camera.position.z - WHEEL_T * s, s * 6, 1.1, a.visible * 1.2);
    },
    unmount(ctx) {
      dispose();
      plateMat?.dispose();
      plateMat = null;
      ctx.scene.remove(group);
    },
  };
}
