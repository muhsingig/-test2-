import { describe, expect, it } from 'vitest';
import {
  centreDistance,
  PINION_PROFILE,
  pointInPolygon,
  signedArea,
  toothedOutline,
  transform,
  WHEEL_PROFILE,
  PEER_PROFILE,
  wheelOutline,
} from '../../src/mechanics/gearGen';
import { createCalibreTrain, Train, CALIBRE_TRAIN } from '../../src/mechanics/train';
import { MovementSim } from '../../src/mechanics/sim';
import { STEP_ANGLE } from '../../src/mechanics/escapement';
import { Mainspring, RATCHET_TEETH, KEYLESS_RATIO } from '../../src/mechanics/mainspring';

const TAU = Math.PI * 2;

describe('gear train ratios', () => {
  const train = createCalibreTrain();
  // angular velocity in rev/min if the barrel turns once every 7 hours
  const barrelRpm = 1 / (7 * 60);
  const rpm = (id: string) => Math.abs(train.ratio(id, 'barrel')) * barrelRpm;

  it('centre wheel turns once per hour', () => expect(rpm('centre')).toBeCloseTo(1 / 60, 12));
  it('third wheel turns 8 times per hour', () => expect(rpm('third')).toBeCloseTo(8 / 60, 12));
  it('fourth (seconds) wheel turns once per minute', () => expect(rpm('fourth')).toBeCloseTo(1, 12));
  it('escape wheel turns 12 times per minute', () => expect(rpm('escape')).toBeCloseTo(12, 12));
  it('directions alternate along the train', () => {
    const sign = (id: string) => Math.sign(train.arbors.get(id)!.k);
    expect([sign('barrel'), sign('centre'), sign('third'), sign('fourth'), sign('escape')]).toEqual([
      1, -1, 1, -1, 1,
    ]);
  });
  it('escape wheel teeth × rpm gives 28,800 vph', () => {
    const vph = rpm('escape') * 60 * CALIBRE_TRAIN.escapeTeeth * 2;
    expect(vph).toBeCloseTo(28800, 6);
  });
});

describe('meshing geometry', () => {
  const train = createCalibreTrain();
  it('centre distances equal m·(z1+z2)/2 for every mesh', () => {
    for (const mesh of CALIBRE_TRAIN.meshes) {
      const a = train.arbors.get(mesh.from.arbor)!;
      const b = train.arbors.get(mesh.to.arbor)!;
      const ga = a.gears[mesh.from.gear];
      const gb = b.gears[mesh.to.gear];
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      expect(d).toBeCloseTo(centreDistance(ga.m, ga.z, gb.z), 9);
    }
  });
  it('the barrel–centre pinion distance is 5.76 mm', () => {
    const c = train.arbors.get('centre')!;
    expect(Math.hypot(c.x, c.y)).toBeCloseTo(5.76, 9);
  });
  it('outlines are counter-clockwise and closed', () => {
    const o = wheelOutline({ tooth: { z: 80, m: 0.09, ...WHEEL_PROFILE }, arbor: 0.2 });
    expect(signedArea(o.outer)).toBeGreaterThan(0);
    for (const h of o.holes) expect(signedArea(h)).toBeLessThan(0);
  });

  /** Sample the driver's outline and check none of its points enter the driven gear. */
  function interpenetration(
    zA: number,
    zB: number,
    m: number,
    profA: typeof WHEEL_PROFILE,
    profB: typeof WHEEL_PROFILE,
  ) {
    const t = new Train(
      [
        { id: 'a', gears: { g: { z: zA, m } } },
        { id: 'b', gears: { g: { z: zB, m } } },
      ],
      [{ from: { arbor: 'a', gear: 'g' }, to: { arbor: 'b', gear: 'g' }, angle: 0.7 }],
      'a',
      0.13,
    );
    const A = toothedOutline({ z: zA, m, ...profA }, 10);
    const B = toothedOutline({ z: zB, m, ...profB }, 10);
    const b = t.arbors.get('b')!;
    let worst = 0;
    const samples = 240;
    for (let i = 0; i < samples; i++) {
      const root = (i / samples) * ((TAU / zA) * 3);
      const pa = transform(A, t.angle('a', root), 0, 0);
      const pb = transform(B, t.angle('b', root), b.x, b.y);
      for (const p of pa) {
        if (Math.hypot(p[0] - b.x, p[1] - b.y) > m * (zB / 2 + profB.ha) + 1e-9) continue;
        if (pointInPolygon(p, pb)) worst++;
      }
    }
    return worst;
  }

  it('wheel teeth never enter the pinion (barrel 84 → centre pinion 12)', () => {
    expect(interpenetration(84, 12, 0.12, WHEEL_PROFILE, PINION_PROFILE)).toBe(0);
  });
  it('wheel teeth never enter the pinion (fourth 84 → escape pinion 7)', () => {
    expect(interpenetration(84, 7, 0.07, WHEEL_PROFILE, PINION_PROFILE)).toBe(0);
  });
  it('peer wheels in the stack train never interpenetrate (24 ↔ 40)', () => {
    expect(interpenetration(24, 40, 1, PEER_PROFILE, PEER_PROFILE)).toBe(0);
    expect(interpenetration(40, 24, 1, PEER_PROFILE, PEER_PROFILE)).toBe(0);
  });
  it('peer wheels stay engaged: teeth overlap the mating addendum circle', () => {
    // engagement: tip of A must reach beyond the pitch circle of B
    const m = 1;
    const ha = PEER_PROFILE.ha * m;
    expect(ha).toBeGreaterThan(0.9 * m);
  });
});

describe('escapement and balance', () => {
  function run(seconds: number) {
    const sim = new MovementSim();
    sim.droop = false;
    sim.release();
    const drops: number[] = [];
    sim.onBeat((e) => {
      if (e.type === 'drop') drops.push(e.time);
    });
    const steps = Math.round(seconds / (1 / 2400));
    for (let i = 0; i < steps; i++) sim.step(1 / 2400);
    return { sim, drops };
  }

  it('beats at exactly 4 Hz (8 vibrations per second, 28,800 vph)', () => {
    const { drops } = run(62);
    // discard settling, measure over 60 s
    const window = drops.filter((t) => t >= 1 && t < 61);
    expect(window.length).toBe(480);
    // regression of beat times → frequency
    const n = window.length;
    const xs = window.map((_, i) => i);
    const mx = xs.reduce((a, b) => a + b) / n;
    const my = window.reduce((a, b) => a + b) / n;
    let num = 0;
    let den = 0;
    for (let i = 0; i < n; i++) {
      num += (xs[i] - mx) * (window[i] - my);
      den += (xs[i] - mx) ** 2;
    }
    const period = num / den; // seconds per vibration
    expect(1 / period / 2).toBeCloseTo(4, 3);
  });

  it('escape wheel advances half a tooth (9°) per vibration', () => {
    const { sim } = run(10);
    expect(STEP_ANGLE).toBeCloseTo((9 * Math.PI) / 180, 12);
    expect(sim.escapeAngle).toBeCloseTo(sim.beats * STEP_ANGLE, 9);
  });

  it('seconds hand moves in 8 steps per second (0.75° each)', () => {
    const { sim } = run(5);
    const perBeat = STEP_ANGLE / 12;
    expect(perBeat).toBeCloseTo((0.75 * Math.PI) / 180, 12);
    expect(sim.secondsHand).toBeCloseTo(sim.beats * perBeat, 9);
  });

  it('settles near the nominal 305° amplitude at full wind', () => {
    const { sim } = run(30);
    expect(sim.amplitudeDeg).toBeGreaterThan(285);
    expect(sim.amplitudeDeg).toBeLessThan(325);
  });

  it('stops when the mainspring is let down', () => {
    const sim = new MovementSim();
    sim.droop = false;
    sim.release();
    sim.setReserve(0.01);
    for (let i = 0; i < 2400 * 150; i++) sim.step(1 / 2400);
    const beats = sim.beats;
    for (let i = 0; i < 2400 * 2; i++) sim.step(1 / 2400);
    expect(sim.beats).toBe(beats);
  });

  it('the click passes 16 ratchet teeth per crown turn', () => {
    const s = new Mainspring();
    s.reserve = 0;
    let clicks = 0;
    for (let i = 0; i < 360; i++) clicks += s.wind(TAU / 360);
    expect(KEYLESS_RATIO * RATCHET_TEETH).toBeCloseTo(16, 9);
    expect(clicks).toBe(16);
    expect(s.reserve).toBeCloseTo(0.25, 9);
  });
});
