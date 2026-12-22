/**
 * Gear train as a graph of tooth counts. Ratios, directions, positions and tooth phases are all
 * computed from the graph — nothing is faked.
 *
 * Every arbor carries one or more named gears (e.g. `wheel`, `pinion`). A mesh connects a gear on a
 * driving arbor to a gear on a driven arbor, at a given direction angle. The angle of every arbor is
 * `phase + k · θroot`, where `k` is the signed velocity ratio to the root arbor.
 */
import { centreDistance } from './gearGen';

export interface GearDef {
  z: number;
  m: number;
}

export interface ArborDef {
  id: string;
  gears: Record<string, GearDef>;
}

export interface MeshDef {
  from: { arbor: string; gear: string };
  to: { arbor: string; gear: string };
  /** direction (radians) from the driving arbor centre to the driven arbor centre */
  angle: number;
}

export interface ArborState {
  id: string;
  /** signed angular velocity ratio relative to the root arbor */
  k: number;
  /** angle offset (radians) so that every mesh is in phase when θroot = 0 */
  phase: number;
  x: number;
  y: number;
  /** depth in the graph from the root (0 = root) */
  depth: number;
  parent: string | null;
  gears: Record<string, GearDef>;
}

const TAU = Math.PI * 2;
const wrap = (a: number, p: number) => {
  let r = a % p;
  if (r > p / 2) r -= p;
  if (r < -p / 2) r += p;
  return r;
};

export class Train {
  readonly arbors = new Map<string, ArborState>();
  readonly meshes: MeshDef[];
  readonly rootId: string;

  constructor(arbors: ArborDef[], meshes: MeshDef[], rootId: string, rootPhase = 0) {
    this.meshes = meshes;
    this.rootId = rootId;
    for (const a of arbors) {
      this.arbors.set(a.id, {
        id: a.id,
        k: 0,
        phase: 0,
        x: 0,
        y: 0,
        depth: -1,
        parent: null,
        gears: a.gears,
      });
    }
    const root = this.arbors.get(rootId);
    if (!root) throw new Error(`Train: unknown root ${rootId}`);
    root.k = 1;
    root.phase = rootPhase;
    root.depth = 0;
    // breadth-first propagation
    const queue = [rootId];
    while (queue.length) {
      const id = queue.shift()!;
      const a = this.arbors.get(id)!;
      for (const mesh of meshes) {
        if (mesh.from.arbor !== id) continue;
        const b = this.arbors.get(mesh.to.arbor);
        if (!b) throw new Error(`Train: unknown arbor ${mesh.to.arbor}`);
        if (b.depth !== -1) throw new Error(`Train: ${b.id} is driven twice (not a tree)`);
        const ga = a.gears[mesh.from.gear];
        const gb = b.gears[mesh.to.gear];
        if (!ga || !gb) throw new Error(`Train: missing gear in mesh ${a.id}→${b.id}`);
        if (Math.abs(ga.m - gb.m) > 1e-9) throw new Error(`Train: module mismatch ${a.id}→${b.id}`);
        b.k = -a.k * (ga.z / gb.z);
        const d = centreDistance(ga.m, ga.z, gb.z);
        b.x = a.x + d * Math.cos(mesh.angle);
        b.y = a.y + d * Math.sin(mesh.angle);
        // phase: tooth of A centred on the line of centres ⇔ gap of B centred on it (from B's side)
        const pA = TAU / ga.z;
        const pB = TAU / gb.z;
        const delta = wrap(a.phase - mesh.angle, pA);
        b.phase = mesh.angle + Math.PI - pB / 2 - delta * (ga.z / gb.z);
        b.depth = a.depth + 1;
        b.parent = a.id;
        queue.push(b.id);
      }
    }
  }

  /** Angle of an arbor for a given root angle. */
  angle(id: string, rootAngle: number): number {
    const a = this.arbors.get(id)!;
    return a.phase + a.k * rootAngle;
  }

  /** Root angle that puts `id` at `angle` (inverse of `angle`, ignoring the phase wrap). */
  rootAngleFrom(id: string, angle: number): number {
    const a = this.arbors.get(id)!;
    return (angle - a.phase) / a.k;
  }

  /** Ratio ω(id) / ω(ref). */
  ratio(id: string, ref: string): number {
    return this.arbors.get(id)!.k / this.arbors.get(ref)!.k;
  }

  /** Arbors downstream of (driven by) `id`, inclusive. */
  downstream(id: string): string[] {
    const out = [id];
    for (let i = 0; i < out.length; i++) {
      for (const m of this.meshes) if (m.from.arbor === out[i]) out.push(m.to.arbor);
    }
    return out;
  }
}

/** The going train of calibre AR-01 (see PLAN.md §2). Units: mm, radians. */
export const CALIBRE_TRAIN = {
  arbors: [
    { id: 'barrel', gears: { wheel: { z: 84, m: 0.12 } } },
    { id: 'centre', gears: { pinion: { z: 12, m: 0.12 }, wheel: { z: 80, m: 0.09 } } },
    { id: 'third', gears: { pinion: { z: 10, m: 0.09 }, wheel: { z: 75, m: 0.08 } } },
    { id: 'fourth', gears: { pinion: { z: 10, m: 0.08 }, wheel: { z: 84, m: 0.07 } } },
    { id: 'escape', gears: { pinion: { z: 7, m: 0.07 } } },
  ] as ArborDef[],
  meshes: [
    {
      from: { arbor: 'barrel', gear: 'wheel' },
      to: { arbor: 'centre', gear: 'pinion' },
      angle: (-60 * Math.PI) / 180,
    },
    {
      from: { arbor: 'centre', gear: 'wheel' },
      to: { arbor: 'third', gear: 'pinion' },
      angle: (-10 * Math.PI) / 180,
    },
    {
      from: { arbor: 'third', gear: 'wheel' },
      to: { arbor: 'fourth', gear: 'pinion' },
      angle: (-40 * Math.PI) / 180,
    },
    {
      from: { arbor: 'fourth', gear: 'wheel' },
      to: { arbor: 'escape', gear: 'pinion' },
      angle: (-105 * Math.PI) / 180,
    },
  ] as MeshDef[],
  escapeTeeth: 20,
  /** direction escape → pallet arbor → balance staff (collinear), and their distances */
  palletAngle: (-150 * Math.PI) / 180,
  palletDistance: 2.45,
  balanceDistance: 3.1,
};

export function createCalibreTrain(): Train {
  return new Train(CALIBRE_TRAIN.arbors, CALIBRE_TRAIN.meshes, 'barrel');
}
