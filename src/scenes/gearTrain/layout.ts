/**
 * 05 GEAR TRAIN: pure, deterministic layout of the stack as one meshing train.
 *
 * Every tool is a peer wheel whose tooth count follows its weight. Wheels are placed heaviest
 * first; each new wheel meshes with exactly one wheel already placed (its parent: the one it is
 * most often used with in the projects, as far as the geometry allows), at the exact centre
 * distance a = m·(z₁ + z₂)/2, in a direction that keeps clear of every other wheel and keeps the
 * whole train compact inside a landscape frame. The result is a tree, so a mechanics `Train`
 * gives real ratios, directions and tooth phases.
 *
 * The portrait orientation is the same train turned by a quarter: same topology, same ratios,
 * same projects stopping when a wheel is taken out, on every screen.
 *
 * Units: millimetres in the plane of the train (y up).
 */
import { centreDistance, PEER_PROFILE } from '../../mechanics/gearGen';
import { Train, type ArborDef, type MeshDef } from '../../mechanics/train';

export interface LayoutTech {
  id: string;
  weight: number;
}

export interface LayoutProject {
  stack: string[];
}

export interface PlacedGear {
  id: string;
  /** index in the input order (the order of the DOM twins) */
  index: number;
  weight: number;
  z: number;
  m: number;
  x: number;
  y: number;
  /** pitch radius */
  r: number;
  /** tip (addendum) radius */
  ra: number;
  /** root radius */
  rf: number;
  parent: string | null;
  children: string[];
  depth: number;
  /** signed angular velocity ratio to the root wheel */
  k: number;
  /** tooth phase (radians) at root angle 0 */
  phase: number;
  /** number of crossings (spokes) */
  arms: number;
}

export type Orientation = 'landscape' | 'portrait';

export interface GearLayout {
  orientation: Orientation;
  /** frame size (mm); the stage keeps this aspect ratio */
  frame: { w: number; h: number };
  module: number;
  gears: PlacedGear[];
  byId: Map<string, PlacedGear>;
  rootId: string;
  train: Train;
  meshes: MeshDef[];
}

/** module of every wheel in the train (mm) */
export const GT_MODULE = 0.2;
/** clearance between the tip circles of wheels that do not mesh, in modules */
export const GT_CLEARANCE = 1.6;
/** landscape frame aspect (w / h) */
export const GT_ASPECT = 4 / 3;
/** maximum number of wheels a wheel drives */
const MAX_CHILDREN = 3;
const ANGLE_STEPS = 144;

/** Tooth count from weight 1–5: heavier tools are bigger, more central wheels. */
export function teethFor(weight: number): number {
  const w = Math.max(1, Math.min(5, Math.round(weight)));
  return [16, 21, 27, 34, 42][w - 1];
}

const armsFor = (z: number) => (z >= 40 ? 6 : z >= 30 ? 5 : z >= 22 ? 5 : 4);

/** how many projects use both tools */
function affinity(projects: LayoutProject[], a: string, b: string): number {
  let n = 0;
  for (const p of projects) if (p.stack.includes(a) && p.stack.includes(b)) n++;
  return n;
}

interface Disc {
  id: string;
  x: number;
  y: number;
  ra: number;
}

/** Height of the landscape frame needed to contain a set of tip circles. */
function fitOf(discs: Disc[], aspect: number) {
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  for (const d of discs) {
    x0 = Math.min(x0, d.x - d.ra);
    x1 = Math.max(x1, d.x + d.ra);
    y0 = Math.min(y0, d.y - d.ra);
    y1 = Math.max(y1, d.y + d.ra);
  }
  return { fit: Math.max((x1 - x0) / aspect, y1 - y0), cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, x0, x1, y0, y1 };
}

/**
 * Lay out the stack. `techs` order is kept in `gears[i].index`; the root is the heaviest wheel
 * (first in input order among equals).
 */
export function layoutGearTrain(
  techs: LayoutTech[],
  projects: LayoutProject[],
  orientation: Orientation = 'landscape',
): GearLayout {
  const m = GT_MODULE;
  const clear = GT_CLEARANCE * m;
  const tipOf = (z: number) => (m * z) / 2 + PEER_PROFILE.ha * m;
  // heaviest first, input order among equals
  const order = techs
    .map((t, i) => ({ ...t, i, z: teethFor(t.weight) }))
    .sort((a, b) => b.z - a.z || a.i - b.i);

  const placed: Disc[] = [];
  const parentOf = new Map<string, string | null>();
  const angleOf = new Map<string, number>();
  const kids = new Map<string, number>();
  const zOf = new Map<string, number>();
  for (const t of order) zOf.set(t.id, t.z);

  const root = order[0];
  placed.push({ id: root.id, x: 0, y: 0, ra: tipOf(root.z) });
  parentOf.set(root.id, null);
  kids.set(root.id, 0);

  for (let n = 1; n < order.length; n++) {
    const g = order[n];
    const ra = tipOf(g.z);
    let best: { score: number; parent: string; angle: number; x: number; y: number } | null = null;
    for (const p of placed) {
      if ((kids.get(p.id) ?? 0) >= MAX_CHILDREN) continue;
      const zp = zOf.get(p.id)!;
      const d = centreDistance(m, zp, g.z);
      const aff = affinity(projects, p.id, g.id);
      for (let s = 0; s < ANGLE_STEPS; s++) {
        const a = (s / ANGLE_STEPS) * Math.PI * 2 + 0.01;
        const x = p.x + d * Math.cos(a);
        const y = p.y + d * Math.sin(a);
        let ok = true;
        for (const q of placed) {
          if (q.id === p.id) continue;
          if (Math.hypot(q.x - x, q.y - y) < q.ra + ra + clear) {
            ok = false;
            break;
          }
        }
        if (!ok) continue;
        const f = fitOf([...placed, { id: g.id, x, y, ra }], GT_ASPECT);
        // compactness first, then central, then the tool it works with most
        const central = Math.hypot((x - f.cx) / GT_ASPECT, y - f.cy);
        const score = f.fit + 0.08 * central - 0.9 * aff * m * 4;
        if (!best || score < best.score - 1e-9) best = { score, parent: p.id, angle: a, x, y };
      }
    }
    if (!best) throw new Error(`gear train layout: no room for ${g.id}`);
    placed.push({ id: g.id, x: best.x, y: best.y, ra });
    parentOf.set(g.id, best.parent);
    angleOf.set(g.id, best.angle);
    kids.set(best.parent, (kids.get(best.parent) ?? 0) + 1);
    kids.set(g.id, 0);
  }

  // build the train; the quarter turn for portrait is applied to every mesh direction
  const turn = orientation === 'portrait' ? -Math.PI / 2 : 0;
  const arbors: ArborDef[] = order.map((t) => ({ id: t.id, gears: { wheel: { z: t.z, m } } }));
  const meshes: MeshDef[] = order
    .filter((t) => parentOf.get(t.id))
    .map((t) => ({
      from: { arbor: parentOf.get(t.id)!, gear: 'wheel' },
      to: { arbor: t.id, gear: 'wheel' },
      angle: angleOf.get(t.id)! + turn,
    }));
  const train = new Train(arbors, meshes, root.id, 0);

  // centre the train in its frame, with room for the plate around it
  const discs: Disc[] = order.map((t) => {
    const a = train.arbors.get(t.id)!;
    return { id: t.id, x: a.x, y: a.y, ra: tipOf(t.z) };
  });
  const aspect = orientation === 'portrait' ? 1 / GT_ASPECT : GT_ASPECT;
  const f = fitOf(discs, aspect);
  const pad = 1.7; // mm: plate margin + air
  const bw = f.x1 - f.x0 + pad * 2;
  const bh = f.y1 - f.y0 + pad * 2;
  const frame = bw / bh > aspect ? { w: bw, h: bw / aspect } : { w: bh * aspect, h: bh };

  const gears: PlacedGear[] = techs.map((t, index) => {
    const a = train.arbors.get(t.id)!;
    const z = teethFor(t.weight);
    return {
      id: t.id,
      index,
      weight: t.weight,
      z,
      m,
      x: a.x - f.cx,
      y: a.y - f.cy,
      r: (m * z) / 2,
      ra: tipOf(z),
      rf: (m * z) / 2 - PEER_PROFILE.hf * m,
      parent: a.parent,
      children: [],
      depth: a.depth,
      k: a.k,
      phase: a.phase,
      arms: armsFor(z),
    };
  });
  const byId = new Map(gears.map((g) => [g.id, g]));
  for (const g of gears) if (g.parent) byId.get(g.parent)!.children.push(g.id);
  return { orientation, frame, module: m, gears, byId, rootId: root.id, train, meshes };
}

/** Ids downstream of `id` (inclusive) in the layout's tree. */
export function subtree(layout: GearLayout, id: string): string[] {
  const out = [id];
  for (let i = 0; i < out.length; i++) out.push(...layout.byId.get(out[i])!.children);
  return out;
}
