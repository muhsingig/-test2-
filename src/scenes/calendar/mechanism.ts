/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * The perpetual calendar seen from the dial side. Plate units: the calendar plate has a radius of
 * 100, +y to 12 o'clock, +z towards the viewer. The plate is black grand-feu enamel over a
 * rose-engine cut; every disc is read through a window with a polished gilt frame:
 *
 *   12  year: a fixed century print and two ten-position discs (tens, units)
 *       leap: a four-position disc (L, 1, 2, 3) under a round window
 *    3  date: a 31-position ring, concentric with the plate
 *    9  month: a 12-position disc, off-centre
 *    6  moon: a disc with two moons on a blued, star-pricked sky, half a turn per lunation, read
 *       through the classic aperture whose two humps hide the moon at new moon.
 */
import { gsap } from 'gsap';
import {
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  ExtrudeGeometry,
  Group,
  Material,
  Mesh,
  MeshPhysicalNodeMaterial,
  MeshStandardNodeMaterial,
  Path,
  PlaneGeometry,
  RingGeometry,
  Shape,
  Vector2,
} from 'three/webgpu';
import { abs, atan, color, float, fract, fwidth, length, mix, sin, smoothstep, uv, vec2 } from 'three/tsl';
import { EASE } from '../../core/eases';
import { about, calendarCopy, workshop } from '../../content/site';
import { perturbedNormal } from '../../materials/finishes/common';
import { discSteps, jumpAngle, jumpSteps, type CalDate, type DiscSteps } from '../../sections/calendarState';
import { FONTS, sheet, text, toTexture } from './print';
import type { WorldContext } from '../types';

type N = any;
type P = [number, number];
const TAU = Math.PI * 2;
const INK = '#17171a';
const PAPER = '#ede8df';
const GILT = '#c8a24a';
const RUBY = '#b3122e';

const arc = (cx: number, cy: number, r: number, a0: number, a1: number, n: number): P[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as P;
  });
const circle = (cx: number, cy: number, r: number, n = 64): P[] => arc(cx, cy, r, 0, TAU, n).slice(0, n);
/** counter-clockwise rounded rectangle */
function rrect(cx: number, cy: number, w: number, h: number, r: number): P[] {
  const x0 = cx - w / 2 + r;
  const x1 = cx + w / 2 - r;
  const y0 = cy - h / 2 + r;
  const y1 = cy + h / 2 - r;
  return [
    ...arc(x1, y0, r, -Math.PI / 2, 0, 6),
    ...arc(x1, y1, r, 0, Math.PI / 2, 6),
    ...arc(x0, y1, r, Math.PI / 2, Math.PI, 6),
    ...arc(x0, y0, r, Math.PI, Math.PI * 1.5, 6),
  ];
}
const v2 = (pts: P[]) => pts.map(([x, y]) => new Vector2(x, y));
const hole = (pts: P[]) => new Path(v2(pts.slice().reverse()));

// ── layout ───────────────────────────────────────────────────────────────────────────────────
export const PLATE_R = 100;
const PLATE_T = 2.4;
const BEVEL = 0.3;
const TOP = PLATE_T + BEVEL;
const W = {
  date: { x: 78, y: 0, w: 27, h: 15 },
  month: { x: -76, y: 0, w: 30, h: 14 },
  year: { x: 0, y: 56, w: 43, h: 14 },
};
const LEAP = { x: 0, y: 28, r: 6.6 };
const MOON = { x: 0, y: -58, path: 15.75, r: 9, hump: 9.7, win: 26.5 };
const DATE_RING = { r0: 63, r1: 94, read: 78.5 };
const MONTH_DISC = { x: -40, y: 0, r: 50, read: 36 };
const DIGIT = { r: 26, read: 21, y: 56, tensX: -16, unitsX: 36 };
const LEAP_DISC = { x: 0, y: 14, r: 19, read: 14 };

/** the moon aperture in moon-disc coordinates, counter-clockwise */
function moonWindow(): P[] {
  const { path, hump, win } = MOON;
  return [
    ...arc(0, 0, win, 0, Math.PI, 40),
    ...arc(-path, 0, hump, Math.PI, 0, 24),
    ...arc(path, 0, hump, Math.PI, 0, 24),
  ];
}

interface Disc {
  mesh: Group | Mesh;
  key: keyof DiscSteps;
  n: number;
  state: { rot: number };
  /** where the disc is being driven to (the state lags it while a jump is in flight) */
  target: number;
  /** cascade delay after midnight (s) */
  delay: number;
}

export interface Mechanism {
  group: Group;
  setDate(d: CalDate, animate: boolean): void;
  update(): void;
  dispose(): void;
}

/** black grand-feu enamel over a barleycorn rose-engine cut; the border under the detent ring is left plain */
function enamelPlate(): MeshPhysicalNodeMaterial {
  const m = new MeshPhysicalNodeMaterial({
    metalness: 0.2,
    roughness: 0.32,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
  });
  const p: N = uv();
  const field = (q: N): N => {
    const r = length(q);
    const th = atan(q.y, q.x);
    return r.div(1.35).add(sin(th.mul(48)).mul(0.38));
  };
  const groove = (v: N): N => abs(fract(v).sub(0.5)).mul(2);
  const e = 0.02;
  const v0: N = field(p);
  const h0: N = groove(v0);
  const hx: N = groove(field(p.add(vec2(e, 0))));
  const hy: N = groove(field(p.add(vec2(0, e))));
  const crisp: N = float(1).sub(smoothstep(0.3, 0.7, fwidth(v0)));
  const cut: N = float(1).sub(smoothstep(94.4, 95, length(p)));
  const slope: N = vec2(hx.sub(h0), hy.sub(h0)).div(e).mul(0.05).mul(crisp).mul(cut);
  m.normalNode = perturbedNormal(slope);
  const pool: N = float(1).sub(h0).mul(crisp).add(float(1).sub(crisp).mul(0.5)).mul(cut);
  m.colorNode = mix(color(0x1a1c22), color(0x07080a), pool.pow(1.3));
  m.roughnessNode = mix(float(0.22), float(0.4), pool);
  return m;
}

export async function buildMechanism(ctx: WorldContext, start: CalDate): Promise<Mechanism> {
  const lib = ctx.materials;
  const group = new Group();
  group.name = 'calendar';
  const geos: BufferGeometry[] = [];
  const mats: Material[] = [];
  const texs: CanvasTexture[] = [];
  const keep = <T extends BufferGeometry>(g: T) => (geos.push(g), g);
  const own = <T extends Material>(m: T) => (mats.push(m), m);
  const hi = ctx.tier === 'high';

  // ── the plate ───────────────────────────────────────────────────────────────────────────────
  const moonWin = moonWindow().map(([x, y]) => [x + MOON.x, y + MOON.y] as P);
  const plateShape = new Shape(v2(circle(0, 0, PLATE_R, 220)));
  plateShape.holes.push(
    hole(rrect(W.date.x, W.date.y, W.date.w, W.date.h, 2)),
    hole(rrect(W.month.x, W.month.y, W.month.w, W.month.h, 2)),
    hole(rrect(W.year.x, W.year.y, W.year.w, W.year.h, 2)),
    hole(circle(LEAP.x, LEAP.y, LEAP.r, 48)),
    hole(moonWin),
  );
  const plateGeo = keep(
    new ExtrudeGeometry(plateShape, {
      depth: PLATE_T,
      bevelEnabled: true,
      bevelThickness: BEVEL,
      bevelSize: 0.35,
      bevelSegments: 2,
      curveSegments: 8,
    }),
  );
  const plate = new Mesh(plateGeo, own(enamelPlate()));
  plate.castShadow = true;
  plate.receiveShadow = true;
  group.add(plate);

  // under-dial bed: whatever is not a disc reads as satin steel, never as a hole in the world
  const bed = new Mesh(keep(new CircleGeometry(PLATE_R - 2, 96)), lib.steelSatin);
  bed.position.z = -4.6;
  bed.receiveShadow = true;
  group.add(bed);

  // ── polished gilt frames ───────────────────────────────────────────────────────────────────
  const frameOpts = {
    depth: 0.7,
    bevelEnabled: true,
    bevelThickness: 0.22,
    bevelSize: 0.22,
    bevelSegments: 2,
    curveSegments: 6,
  };
  const frame = (outer: P[], inner?: P[]) => {
    const s = new Shape(v2(outer));
    if (inner) s.holes.push(hole(inner));
    const m = new Mesh(keep(new ExtrudeGeometry(s, frameOpts)), lib.gilt);
    m.position.z = TOP - 0.1;
    m.castShadow = true;
    group.add(m);
  };
  for (const w of Object.values(W))
    frame(rrect(w.x, w.y, w.w + 3.6, w.h + 3.6, 3.4), rrect(w.x, w.y, w.w + 0.4, w.h + 0.4, 2.1));
  frame(circle(LEAP.x, LEAP.y, LEAP.r + 1.9, 48), circle(LEAP.x, LEAP.y, LEAP.r + 0.2, 48));
  // the year window is divided into four cells; the bars also cover the seams between discs
  for (const x of [-10, 0, 10]) frame(rrect(W.year.x + x, W.year.y, 1.1, W.year.h + 1, 0.4));
  // the moon aperture is framed along its arc; the humps are the enamel itself
  frame([
    ...arc(MOON.x, MOON.y, MOON.win + 2.2, 0, Math.PI, 40),
    ...arc(MOON.x, MOON.y, MOON.win + 0.2, Math.PI, 0, 40),
  ]);

  // ── print on the enamel ─────────────────────────────────────────────────────────────────────
  {
    const { c, g } = sheet(hi ? 2048 : 1536, PLATE_R);
    g.strokeStyle = PAPER;
    g.globalAlpha = 0.5;
    g.lineWidth = 0.32;
    g.beginPath();
    g.arc(0, 0, 96.2, 0, TAU);
    g.stroke();
    g.lineWidth = 0.14;
    g.beginPath();
    g.arc(0, 0, 97.6, 0, TAU);
    g.stroke();
    // the 31 detents of the date ring, engraved round the rim
    for (let i = 0; i < 31; i++) {
      const a = (i / 31) * TAU;
      g.lineWidth = i === 0 ? 0.5 : 0.18;
      g.beginPath();
      g.moveTo(Math.cos(a) * 96.2, Math.sin(a) * 96.2);
      g.lineTo(Math.cos(a) * 97.6, Math.sin(a) * 97.6);
      g.stroke();
    }
    g.globalAlpha = 0.72;
    g.fillStyle = PAPER;
    const lab = (s: string, x: number, y: number, size = 2.7) =>
      text(g, s, x, y, size, FONTS.sans, 0, size * 0.32);
    lab(calendarCopy.windows.date, W.date.x, W.date.y + 12.6);
    lab(calendarCopy.windows.month, W.month.x, W.month.y + 12.2);
    lab(calendarCopy.windows.year, W.year.x, W.year.y + 12.4);
    lab(calendarCopy.windows.leap, LEAP.x, LEAP.y - 11.6, 2.2);
    lab(calendarCopy.windows.moon, MOON.x, MOON.y - 6.5, 2.2);
    g.globalAlpha = 1;
    g.fillStyle = GILT;
    text(g, workshop.short, 0, 2.2, 9.5, FONTS.bodoni, 0, 1.6);
    g.fillStyle = PAPER;
    g.globalAlpha = 0.8;
    text(g, about.label.toUpperCase(), 0, -8.4, 2.5, FONTS.mono, 0, 0.5);
    text(g, workshop.code, 0, -13.4, 2.5, FONTS.mono, 0, 0.5);
    g.globalAlpha = 1;
    const tex = toTexture(c);
    texs.push(tex);
    const mat = own(
      new MeshStandardNodeMaterial({
        map: tex,
        transparent: true,
        roughness: 0.6,
        metalness: 0,
        depthWrite: false,
      }),
    );
    const print = new Mesh(keep(new PlaneGeometry(PLATE_R * 2, PLATE_R * 2)), mat);
    print.position.z = TOP + 0.02;
    print.renderOrder = 2;
    group.add(print);
  }

  // ── discs ──────────────────────────────────────────────────────────────────────────────────
  const paperMat = (tex: CanvasTexture) =>
    own(new MeshStandardNodeMaterial({ map: tex, roughness: 0.58, metalness: 0 }));
  /** a printed disc: labels round a circle, each rotated so it reads upright at `at` */
  const printed = (
    R: number,
    n: number,
    read: number,
    labels: (g: CanvasRenderingContext2D, i: number, x: number, y: number, rot: number) => void,
    at: number,
    px: number,
  ) => {
    const { c, g } = sheet(px, R);
    g.fillStyle = PAPER;
    g.beginPath();
    g.arc(0, 0, R, 0, TAU);
    g.fill();
    // a fine turned line inside the rim
    g.strokeStyle = 'rgba(23,23,26,0.25)';
    g.lineWidth = R / 260;
    g.beginPath();
    g.arc(0, 0, R * 0.985, 0, TAU);
    g.stroke();
    for (let i = 0; i < n; i++) {
      const a = at + (i / n) * TAU;
      labels(g, i, Math.cos(a) * read, Math.sin(a) * read, (i / n) * TAU);
    }
    const t = toTexture(c);
    texs.push(t);
    return t;
  };
  const discs: Disc[] = [];
  const addDisc = (mesh: Mesh | Group, key: keyof DiscSteps, n: number, delay: number) => {
    const d: Disc = { mesh, key, n, state: { rot: 0 }, target: 0, delay };
    discs.push(d);
    return d;
  };

  // date ring (deepest)
  {
    const tex = printed(
      DATE_RING.r1,
      31,
      DATE_RING.read,
      (g, i, x, y, rot) => {
        g.fillStyle = INK;
        text(g, String(i + 1), x, y, 10, FONTS.mono, rot, -0.3);
      },
      0,
      hi ? 2048 : 1536,
    );
    const m = new Mesh(keep(new RingGeometry(DATE_RING.r0, DATE_RING.r1, 180, 1)), paperMat(tex));
    m.position.z = -3.6;
    m.receiveShadow = true;
    group.add(m);
    addDisc(m, 'date', 31, 0);
  }
  // month disc
  {
    const names = calendarCopy.months.map((m) => m.toUpperCase());
    const tex = printed(
      MONTH_DISC.r,
      12,
      MONTH_DISC.read,
      (g, i, x, y, rot) => {
        g.fillStyle = INK;
        text(g, names[i], x, y, 8.2, FONTS.mono, rot, 0.5);
      },
      Math.PI,
      1024,
    );
    const m = new Mesh(keep(new CircleGeometry(MONTH_DISC.r, 120)), paperMat(tex));
    m.position.set(MONTH_DISC.x, MONTH_DISC.y, -2.9);
    m.receiveShadow = true;
    group.add(m);
    addDisc(m, 'month', 12, 0.08);
  }
  // year: century print, tens and units discs
  {
    const digits = (at: number) =>
      printed(
        DIGIT.r,
        10,
        DIGIT.read,
        (g, i, x, y, rot) => {
          g.fillStyle = INK;
          text(g, String(i), x, y, 9.5, FONTS.mono, rot);
        },
        at,
        768,
      );
    const geo = keep(new CircleGeometry(DIGIT.r, 96));
    const tens = new Mesh(geo, paperMat(digits(0)));
    tens.position.set(DIGIT.tensX, DIGIT.y, -2.2);
    tens.receiveShadow = true;
    const units = new Mesh(geo, paperMat(digits(Math.PI)));
    units.position.set(DIGIT.unitsX, DIGIT.y, -1.6);
    units.receiveShadow = true;
    group.add(tens, units);
    addDisc(tens, 'tens', 10, 0.2);
    addDisc(units, 'units', 10, 0.15);
    // the century is a fixed print (a secular disc would move every hundred years)
    const { c, g } = sheet(512, 11);
    g.fillStyle = PAPER;
    g.fillRect(-11, -11, 22, 22);
    g.fillStyle = INK;
    text(g, String(Math.floor(start.year / 100) % 10), 5.5, 0, 9.5, FONTS.mono);
    text(g, String(Math.floor(start.year / 1000)), -4.5, 0, 9.5, FONTS.mono);
    const t = toTexture(c);
    texs.push(t);
    const cent = new Mesh(keep(new PlaneGeometry(22, 22)), paperMat(t));
    cent.position.set(-10.5 - 0.0, DIGIT.y, -1.0);
    cent.receiveShadow = true;
    group.add(cent);
  }
  // leap disc
  {
    const tex = printed(
      LEAP_DISC.r,
      4,
      LEAP_DISC.read,
      (g, i, x, y, rot) => {
        g.fillStyle = i === 0 ? RUBY : INK;
        text(g, i === 0 ? 'L' : String(i), x, y, 6.6, i === 0 ? FONTS.bodoni : FONTS.mono, rot);
      },
      Math.PI / 2,
      512,
    );
    const m = new Mesh(keep(new CircleGeometry(LEAP_DISC.r, 64)), paperMat(tex));
    m.position.set(LEAP_DISC.x, LEAP_DISC.y, -1.4);
    m.receiveShadow = true;
    group.add(m);
    addDisc(m, 'leap', 4, 0.15);
  }
  // moon disc: blued sky, star pricks, two gilt moons with lume faces
  {
    const R = MOON.win + 1.4;
    const { c, g } = sheet(1024, R);
    const sky = g.createRadialGradient(0, 0, 2, 0, 0, R);
    sky.addColorStop(0, '#4b67b5');
    sky.addColorStop(0.55, '#2b4a8c');
    sky.addColorStop(1, '#1f3b73');
    g.fillStyle = sky;
    g.fillRect(-R, -R, 2 * R, 2 * R);
    // deterministic star field
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const star = (x: number, y: number, s: number) => {
      g.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = Math.PI / 2 + (k * Math.PI) / 5;
        const r = k % 2 ? s * 0.4 : s;
        g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      }
      g.closePath();
      g.fill();
    };
    for (let i = 0; i < 70; i++) {
      const a = rnd() * TAU;
      const r = 2 + rnd() * (R - 3);
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      // keep the stars off the moons' track
      if (Math.abs(r - MOON.path) < MOON.r + 0.6) continue;
      if (rnd() < 0.3) {
        g.fillStyle = GILT;
        star(x, y, 0.9 + rnd() * 0.8);
      } else {
        g.fillStyle = 'rgba(237,232,223,0.85)';
        g.beginPath();
        g.arc(x, y, 0.12 + rnd() * 0.22, 0, TAU);
        g.fill();
      }
    }
    const t = toTexture(c);
    texs.push(t);
    const skyMat = own(
      new MeshPhysicalNodeMaterial({
        map: t,
        metalness: 0.55,
        roughness: 0.3,
        clearcoat: 0.7,
        clearcoatRoughness: 0.08,
      }),
    );
    const disc = new Group();
    disc.position.set(MOON.x, MOON.y, -1.9);
    const skyMesh = new Mesh(keep(new CircleGeometry(R, 96)), skyMat);
    skyMesh.receiveShadow = true;
    disc.add(skyMesh);
    const rimShape = new Shape(v2(circle(0, 0, MOON.r, 64)));
    const rimGeo = keep(
      new ExtrudeGeometry(rimShape, {
        depth: 0.35,
        bevelEnabled: true,
        bevelThickness: 0.25,
        bevelSize: 0.3,
        bevelSegments: 3,
        curveSegments: 16,
      }),
    );
    const faceGeo = keep(new CircleGeometry(MOON.r - 1.05, 48));
    for (const sgn of [1, -1]) {
      const moon = new Mesh(rimGeo, lib.gilt);
      moon.position.set(0, sgn * MOON.path, 0.1);
      moon.castShadow = true;
      const face = new Mesh(faceGeo, lib.lume);
      face.position.set(0, sgn * MOON.path, 0.72);
      disc.add(moon, face);
    }
    group.add(disc);
    addDisc(disc, 'moon', 0, 0.02);
  }

  // ── setting ────────────────────────────────────────────────────────────────────────────────
  let shown: DiscSteps = discSteps(start);
  const restRot = (d: Disc, s: DiscSteps) =>
    d.key === 'moon' ? Math.PI / 2 - (s.moon % Math.PI) : -((((s[d.key] % d.n) + d.n) % d.n) * TAU) / d.n;
  for (const d of discs) d.state.rot = d.target = restRot(d, shown);

  return {
    group,
    setDate(date, animate) {
      const next = discSteps(date);
      for (const d of discs) {
        let delta: number;
        let frac: number;
        if (d.key === 'moon') {
          delta = -jumpAngle(shown.moon, next.moon, Math.PI);
          frac = Math.abs(delta) / Math.PI;
        } else {
          const st = jumpSteps(shown[d.key], next[d.key], d.n);
          delta = -(st * TAU) / d.n;
          frac = Math.abs(st) / d.n;
        }
        d.target += delta;
        if (!animate) {
          gsap.killTweensOf(d.state);
          d.state.rot = d.target;
          continue;
        }
        if (delta === 0) continue;
        gsap.killTweensOf(d.state);
        // the jumper drops each disc into its next detent; long runs are a quick-set
        gsap.to(d.state, { rot: d.target, duration: 0.26 + 0.36 * frac, delay: d.delay, ease: EASE.detent });
      }
      shown = next;
    },
    update() {
      for (const d of discs) d.mesh.rotation.z = d.state.rot;
    },
    dispose() {
      for (const d of discs) gsap.killTweensOf(d.state);
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      for (const t of texs) t.dispose();
    },
  };
}
