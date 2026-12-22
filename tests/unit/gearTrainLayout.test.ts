import { describe, expect, it } from 'vitest';
import {
  centreDistance,
  PEER_PROFILE,
  pointInPolygon,
  toothedOutline,
  transform,
  type Vec2,
} from '../../src/mechanics/gearGen';
import {
  GT_CLEARANCE,
  layoutGearTrain,
  subtree,
  teethFor,
  type GearLayout,
} from '../../src/scenes/gearTrain/layout';
import { projects, stack } from '../../src/content/site';

const TAU = Math.PI * 2;

for (const orientation of ['landscape', 'portrait'] as const) {
  describe(`gear train layout (${orientation})`, () => {
    const L: GearLayout = layoutGearTrain(stack, projects, orientation);

    it('is deterministic', () => {
      const again = layoutGearTrain(stack, projects, orientation);
      expect(again.gears.map((g) => [g.id, g.x, g.y, g.parent])).toEqual(
        L.gears.map((g) => [g.id, g.x, g.y, g.parent]),
      );
    });

    it('has one wheel per tool, in DOM order, with teeth from weight', () => {
      expect(L.gears.map((g) => g.id)).toEqual(stack.map((t) => t.id));
      for (const g of L.gears) expect(g.z).toBe(teethFor(stack[g.index].weight));
      // heavier tools never get fewer teeth
      for (const a of L.gears)
        for (const b of L.gears) if (a.weight > b.weight) expect(a.z).toBeGreaterThan(b.z);
    });

    it('forms one connected tree from the root', () => {
      const roots = L.gears.filter((g) => !g.parent);
      expect(roots.map((g) => g.id)).toEqual([L.rootId]);
      expect(L.meshes.length).toBe(L.gears.length - 1);
      expect(new Set(subtree(L, L.rootId))).toEqual(new Set(L.gears.map((g) => g.id)));
      for (const g of L.gears) expect(L.train.arbors.get(g.id)!.depth).toBeGreaterThanOrEqual(0);
    });

    it('meshes every wheel with its parent at exactly m·(z1+z2)/2', () => {
      for (const g of L.gears) {
        if (!g.parent) continue;
        const p = L.byId.get(g.parent)!;
        expect(Math.hypot(g.x - p.x, g.y - p.y)).toBeCloseTo(centreDistance(g.m, p.z, g.z), 9);
      }
    });

    it('turns every mesh in opposite directions at the inverse tooth ratio', () => {
      for (const g of L.gears) {
        if (!g.parent) continue;
        const p = L.byId.get(g.parent)!;
        expect(g.k / p.k).toBeCloseTo(-p.z / g.z, 12);
      }
    });

    it('keeps wheels that do not mesh clear of each other', () => {
      for (const a of L.gears)
        for (const b of L.gears) {
          if (a === b || a.parent === b.id || b.parent === a.id) continue;
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          expect(d).toBeGreaterThanOrEqual(a.ra + b.ra + GT_CLEARANCE * a.m - 1e-9);
        }
    });

    it('fits inside the frame', () => {
      const asp = L.frame.w / L.frame.h;
      expect(asp).toBeCloseTo(orientation === 'landscape' ? 4 / 3 : 3 / 4, 9);
      for (const g of L.gears) {
        expect(Math.abs(g.x) + g.ra).toBeLessThan(L.frame.w / 2);
        expect(Math.abs(g.y) + g.ra).toBeLessThan(L.frame.h / 2);
      }
    });

    it('never lets meshing teeth interpenetrate, at any root angle', () => {
      const outline = new Map<string, Vec2[]>();
      for (const g of L.gears) outline.set(g.id, toothedOutline({ z: g.z, m: g.m, ...PEER_PROFILE }, 10));
      let hits = 0;
      let contacts = 0;
      for (const g of L.gears) {
        if (!g.parent) continue;
        const p = L.byId.get(g.parent)!;
        // three pitches of the parent, finely sampled, plus a few arbitrary angles
        const samples = [
          ...Array.from({ length: 60 }, (_, i) => (i / 60) * ((TAU / p.z) * 3)),
          1,
          2.5,
          -4,
          17.3,
        ];
        for (const s of samples) {
          // root angle that puts the parent at its own sample angle
          const root = s / p.k;
          const pa = transform(outline.get(p.id)!, L.train.angle(p.id, root), p.x, p.y);
          const pb = transform(outline.get(g.id)!, L.train.angle(g.id, root), g.x, g.y);
          for (const [A, B, cb, rb] of [
            [pa, pb, g, g.ra],
            [pb, pa, p, p.ra],
          ] as const) {
            for (const q of A) {
              const dist = Math.hypot(q[0] - cb.x, q[1] - cb.y);
              if (dist > rb + 1e-9) continue;
              contacts++;
              if (pointInPolygon(q, B)) hits++;
            }
          }
        }
      }
      // the tips really reach into the mating wheel's addendum (engaged), and never inside it
      expect(contacts).toBeGreaterThan(0);
      expect(hits).toBe(0);
    }, 120_000);
  });
}

describe('gear train orientations', () => {
  it('portrait is the same train turned a quarter', () => {
    const a = layoutGearTrain(stack, projects, 'landscape');
    const b = layoutGearTrain(stack, projects, 'portrait');
    expect(b.gears.map((g) => g.parent)).toEqual(a.gears.map((g) => g.parent));
    for (const g of a.gears) {
      const h = b.byId.get(g.id)!;
      const pa = g.parent ? a.byId.get(g.parent)! : null;
      const pb = h.parent ? b.byId.get(h.parent)! : null;
      if (!pa || !pb) continue;
      const da = Math.atan2(g.y - pa.y, g.x - pa.x);
      const db = Math.atan2(h.y - pb.y, h.x - pb.x);
      let diff = db - da + Math.PI / 2;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      expect(diff).toBeCloseTo(0, 9);
    }
  });
});
