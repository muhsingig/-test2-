/**
 * 03 Complications — the dial side of calibre AR-01.
 *
 * Guilloché under grand-feu enamel, a date-style project disc read through a window at 12, three
 * recessed azurage sub-dials (role at 12, small seconds on the real fourth-wheel arbor at 8, year at
 * 4) and an open heart at 6 that looks straight through the plate onto the balance.
 * Coordinates are dial-local millimetres: +z towards the viewer, +y to 12 o'clock.
 */
import { breathe } from '../core/breathe';
import { gsap } from 'gsap';
import {
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Material,
  Mesh,
  MeshStandardNodeMaterial,
  Path,
  PlaneGeometry,
  RingGeometry,
  Shape,
  SRGBColorSpace,
  TorusGeometry,
  Vector2,
} from 'three/webgpu';
import { featured, person, projects, workshop } from '../content/site';
import { store } from '../core/store';
import { EASE } from '../core/eases';
import { movement } from '../mechanics/sim';
import { circle, type Vec2 } from '../mechanics/gearGen';
import { azurage, enamelDial } from '../materials/guilloche';
import { cos, length, positionLocal, sin, step, uniform, vec2 } from 'three/tsl';
import type { MovementModel } from './movement/model';
import type { WorldContext } from './types';

const TAU = Math.PI * 2;
export const DIAL_R = 14.55;
/** the dial group sits on the dial side of the main plate */
export const DIAL_Z = -1.45;
/** blued #1F3B73 → #4B67B5 */
const HOUSE_HUE = 222;

export interface Dial {
  group: Group;
  update(ctx: WorldContext, dt: number, t: number, o: { bCx: number; crownOn: boolean }): void;
  dispose(): void;
}

const toV2 = (pts: Vec2[]) => pts.map(([x, y]) => new Vector2(x, y));

export async function createDial(ctx: WorldContext, model: MovementModel): Promise<Dial> {
  const lib = ctx.materials;
  const group = new Group();
  group.name = 'dial';
  group.rotation.y = Math.PI;
  group.position.z = DIAL_Z;
  const geos: BufferGeometry[] = [];
  const mats: Material[] = [];
  const texs: CanvasTexture[] = [];
  const keep = <T extends BufferGeometry>(g: T) => (geos.push(g), g);
  const mesh = (g: BufferGeometry, m: Material) => {
    const x = new Mesh(keep(g), m);
    x.castShadow = true;
    x.receiveShadow = true;
    return x;
  };

  // ── layout (dial-local: mirror of the bridge side) ───────────────────────────────────
  const fourth = model.arbor.fourth;
  const B = { x: -model.balancePos.x, y: model.balancePos.y, r: 4.5 };
  const SUB_R = 2.75;
  const subSec = { x: -fourth.x, y: fourth.y };
  const subYear = { x: fourth.x, y: fourth.y };
  const subRole = { x: 0, y: 6.3 };
  const WIN = { r0: 10.55, r1: 12.35, half: (21 * Math.PI) / 180 };

  // ── dial plate ──────────────────────────────────────────────────────────────────────
  const winPoly: Vec2[] = [];
  for (let i = 0; i <= 24; i++) {
    const a = Math.PI / 2 + WIN.half - (i / 24) * 2 * WIN.half;
    winPoly.push([Math.cos(a) * WIN.r1, Math.sin(a) * WIN.r1]);
  }
  for (let i = 0; i <= 24; i++) {
    const a = Math.PI / 2 - WIN.half + (i / 24) * 2 * WIN.half;
    winPoly.push([Math.cos(a) * WIN.r0, Math.sin(a) * WIN.r0]);
  }
  const shape = new Shape(toV2(circle(DIAL_R, 200)));
  for (const h of [
    circle(B.r, 96, B.x, B.y),
    circle(SUB_R, 64, subSec.x, subSec.y),
    circle(SUB_R, 64, subYear.x, subYear.y),
    circle(SUB_R, 64, subRole.x, subRole.y),
    winPoly,
  ])
    shape.holes.push(new Path(toV2(h.slice().reverse())));
  const enamel = enamelDial(DIAL_R);
  mats.push(enamel.material);
  const plateGeo = new ExtrudeGeometry(shape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
    curveSegments: 8,
  });
  const plate = mesh(plateGeo, enamel.material);
  group.add(plate);
  const TOP = 0.3;

  await breathe();
  // recessed azurage sub-dials
  const az = azurage();
  mats.push(az);
  const subGeo = keep(new CircleGeometry(SUB_R + 0.05, 64));
  for (const c of [subSec, subYear, subRole]) {
    const d = new Mesh(subGeo, az);
    d.position.set(c.x, c.y, 0.1);
    d.receiveShadow = true;
    group.add(d);
  }
  // polished chamfer around the open heart
  const ring = mesh(new TorusGeometry(B.r, 0.07, 8, 96), lib.steel);
  ring.position.set(B.x, B.y, TOP - 0.02);
  group.add(ring);

  await breathe();
  // ── the project disc behind the window ────────────────────────────────────────────────
  const n = featured.length;
  /** disc positions: one per featured calibre, plus the workshop's own for the finale */
  const stops = n + 1;
  const discAt = (i: number) => -i * (TAU / stops);
  const discTex = drawDisc();
  texs.push(discTex);
  await breathe();
  const discMat = new MeshStandardNodeMaterial({ map: discTex, roughness: 0.55, metalness: 0 });
  mats.push(discMat);
  // the disc runs under the open heart too: cut it away there (dial-local test, so it holds while
  // the disc turns)
  const discAngle = uniform(0);
  {
    const c = cos(discAngle);
    const sn = sin(discAngle);
    const x = positionLocal.x.mul(c).sub(positionLocal.y.mul(sn));
    const y = positionLocal.x.mul(sn).add(positionLocal.y.mul(c));
    discMat.opacityNode = step(B.r + 0.3, length(vec2(x.sub(B.x), y.sub(B.y))));
    discMat.alphaTest = 0.5;
  }
  const disc = new Mesh(keep(new RingGeometry(10.2, 12.7, 160, 1)), discMat);
  disc.position.z = -0.1;
  disc.receiveShadow = true;
  group.add(disc);

  // ── print (one transparent layer over the enamel) ─────────────────────────────────────
  const years = projects.map((p) => p.year);
  const yMin = Math.min(...years) - 1;
  const yMax = Math.max(new Date().getFullYear(), ...years);
  const roleMarks = Array.from(new Set(featured.map((p) => p.roleMark)));
  function yearAngle(y: number) {
    const u = yMax === yMin ? 0.5 : (y - yMin) / (yMax - yMin);
    return -0.75 * Math.PI + u * 1.5 * Math.PI;
  }
  const printTex = drawPrint();
  texs.push(printTex);
  const printMat = new MeshStandardNodeMaterial({
    map: printTex,
    transparent: true,
    roughness: 0.6,
    metalness: 0,
    depthWrite: false,
  });
  mats.push(printMat);
  const print = new Mesh(keep(new PlaneGeometry(DIAL_R * 2, DIAL_R * 2)), printMat);
  print.position.z = TOP + 0.004;
  print.renderOrder = 2;
  group.add(print);

  // ── applied indices with lume plots ────────────────────────────────────────────────────
  const idxGeo = (w: number) =>
    keep(
      new ExtrudeGeometry(
        new Shape(
          toV2([
            [-w / 2, 11.5],
            [w / 2, 11.5],
            [w / 2, 13.1],
            [-w / 2, 13.1],
          ]),
        ),
        { depth: 0.22, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 },
      ),
    );
  const idxThin = idxGeo(0.5);
  const idxWide = idxGeo(0.85);
  const lumeGeo = keep(new CircleGeometry(0.17, 20));
  for (let h = 1; h < 12; h++) {
    if (h === 6) continue;
    const g = new Group();
    const m = new Mesh(h % 3 === 0 ? idxWide : idxThin, lib.gilt);
    m.castShadow = true;
    g.add(m);
    const l = new Mesh(lumeGeo, lib.lume);
    l.position.set(0, 12.75, 0.31);
    g.add(l);
    g.rotation.z = -(h / 12) * TAU;
    g.position.z = TOP;
    group.add(g);
  }

  // ── hands ──────────────────────────────────────────────────────────────────────────────
  const handShape = (pts: Vec2[], hole = 0.16) => {
    const s = new Shape(toV2(pts));
    if (hole) s.holes.push(new Path(toV2(circle(hole, 16).reverse())));
    return s;
  };
  const handGeo = (pts: Vec2[], depth: number, hole = 0.16) =>
    keep(
      new ExtrudeGeometry(handShape(pts, hole), {
        depth,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.02,
        bevelSegments: 1,
      }),
    );
  const makeHand = (body: Vec2[], lume: Vec2[] | null, z: number) => {
    const g = new Group();
    const b = new Mesh(handGeo(body, 0.07), lib.blued);
    b.castShadow = true;
    g.add(b);
    if (lume) {
      const l = new Mesh(handGeo(lume, 0.03, 0), lib.lume);
      l.position.z = 0.06;
      g.add(l);
    }
    g.position.z = z;
    return g;
  };
  const hourHand = makeHand(
    [
      [-0.22, -1.6],
      [0.22, -1.6],
      [0.44, 0],
      [0.4, 5.3],
      [0, 7.6],
      [-0.4, 5.3],
      [-0.44, 0],
    ],
    [
      [-0.19, 1.0],
      [0.19, 1.0],
      [0.19, 5.1],
      [0, 6.4],
      [-0.19, 5.1],
    ],
    TOP + 0.34,
  );
  const minuteHand = makeHand(
    [
      [-0.17, -2.0],
      [0.17, -2.0],
      [0.33, 0],
      [0.28, 9.6],
      [0, 12.0],
      [-0.28, 9.6],
      [-0.33, 0],
    ],
    [
      [-0.13, 1.2],
      [0.13, 1.2],
      [0.13, 9.4],
      [0, 10.5],
      [-0.13, 9.4],
    ],
    TOP + 0.48,
  );
  const boss = mesh(new CylinderGeometry(0.52, 0.52, 0.6, 24).rotateX(Math.PI / 2), lib.blued);
  boss.position.z = TOP + 0.3;
  group.add(hourHand, minuteHand, boss);
  const needle = (len: number): Vec2[] => {
    const pts: Vec2[] = [
      [0.05, -0.55],
      [0.045, len - 0.15],
      [0, len],
      [-0.045, len - 0.15],
      [-0.05, -0.55],
    ];
    // counterweight: a small disc at the tail
    for (let i = 0; i <= 20; i++) {
      const a = ((102 + (i / 20) * 336) * Math.PI) / 180;
      pts.push([Math.cos(a) * 0.24, -0.8 + Math.sin(a) * 0.24]);
    }
    return pts;
  };
  const subHand = (c: { x: number; y: number }, len: number) => {
    const h = makeHand(needle(len), null, TOP + 0.08);
    h.position.x = c.x;
    h.position.y = c.y;
    const cap = mesh(new CylinderGeometry(0.2, 0.2, 0.2, 16).rotateX(Math.PI / 2), lib.blued);
    cap.position.set(c.x, c.y, TOP + 0.12);
    group.add(h, cap);
    return h;
  };
  const secHand = subHand(subSec, 2.45);
  const yearHand = subHand(subYear, 2.3);
  const roleHand = subHand(subRole, 2.3);

  // ── state: the project wheel ──────────────────────────────────────────────────────────────
  const roleAngle = (mark: string) => (roleMarks.indexOf(mark) / roleMarks.length) * TAU;
  const state = { disc: 0, year: yearAngle(featured[0].year), role: roleAngle(featured[0].roleMark) };
  enamel.setNow(featured[0].guillochePattern, featured[0].accentHue);
  let shown = 0;
  let house = false;
  const showProject = (i: number) => {
    if (i === shown) return;
    const p = featured[i];
    shown = i;
    const disc = discAt(i);
    const year = yearAngle(p.year);
    const role = roleAngle(p.roleMark);
    if (store.still) {
      Object.assign(state, { disc, year, role });
      enamel.setNow(p.guillochePattern, p.accentHue);
      return;
    }
    // instantaneous jump: the jumper drops the disc one position and it lands with a detent
    gsap.to(state, { disc, year, role, duration: 0.34, ease: EASE.detent, overwrite: true });
    // the rose engine re-cuts the dial behind a travelling graver
    enamel.setTarget(p.guillochePattern, p.accentHue);
    gsap.fromTo(enamel.cut, { value: 0 }, { value: 1, duration: 1.15, ease: EASE.settle, overwrite: true });
  };
  const off = store.on('wheelIndex', (i) => showProject(i));

  // small seconds: set once to the visitor's clock, then driven only by the fourth wheel
  const now = new Date();
  const secOffset = ((now.getSeconds() + now.getMilliseconds() / 1000) / 60) * TAU - movement.secondsHand;

  return {
    group,
    update(_ctx, _dt, _t, o) {
      group.visible = o.bCx > 0.02 || o.crownOn;
      if (!group.visible) return;
      // the finale wears the house dial: blued enamel over barleycorn with the workshop in the window
      if (o.crownOn !== house) {
        house = o.crownOn;
        const p = featured[shown];
        gsap.killTweensOf(state);
        state.disc = discAt(house ? n : shown);
        if (house) enamel.setNow('barleycorn', HOUSE_HUE);
        else enamel.setNow(p.guillochePattern, p.accentHue);
      }
      const d = new Date();
      const hrs = (d.getHours() % 12) + d.getMinutes() / 60 + d.getSeconds() / 3600;
      const mins = d.getMinutes() + d.getSeconds() / 60;
      hourHand.rotation.z = -(hrs / 12) * TAU;
      minuteHand.rotation.z = -(mins / 60) * TAU;
      secHand.rotation.z = -(movement.secondsHand + secOffset);
      yearHand.rotation.z = -state.year;
      roleHand.rotation.z = -state.role;
      disc.rotation.z = state.disc;
      discAngle.value = state.disc;
    },
    dispose() {
      off();
      gsap.killTweensOf([state, enamel.cut]);
      for (const g of geos) g.dispose();
      plateGeo.dispose();
      for (const m of mats) m.dispose();
      for (const t of texs) t.dispose();
    },
  };

  // ── generated print ────────────────────────────────────────────────────────────────────
  function canvasFor(px: number, R: number) {
    const c = document.createElement('canvas');
    c.width = c.height = px;
    const g = c.getContext('2d')!;
    const k = px / (2 * R);
    g.setTransform(k, 0, 0, -k, px / 2, px / 2); // millimetres, y up, origin at the centre
    return { c, g, k };
  }
  /** text in mm, rotation CCW (radians); fonts are set in mm via a scale trick */
  function text(
    g: CanvasRenderingContext2D,
    s: string,
    x: number,
    y: number,
    size: number,
    font: string,
    rot = 0,
    spacing = 0,
  ) {
    g.save();
    g.translate(x, y);
    g.scale(1 / 50, -1 / 50);
    g.rotate(-rot);
    g.font = `${font.replace('{s}', String(size * 50))}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${spacing * 50}px`;
    g.fillText(s, spacing * 25, 0);
    g.restore();
  }
  function arcText(
    g: CanvasRenderingContext2D,
    s: string,
    cx: number,
    cy: number,
    r: number,
    at: number,
    size: number,
    font: string,
    spacing = 0,
  ) {
    g.save();
    g.font = font.replace('{s}', String(size * 50));
    const widths = Array.from(s).map((ch) => g.measureText(ch).width / 50 + spacing);
    g.restore();
    const total = widths.reduce((a, b) => a + b, 0) - spacing;
    let acc = 0;
    Array.from(s).forEach((ch, i) => {
      const mid = acc + widths[i] / 2 - spacing / 2;
      const phi = at + (total / 2 - mid) / r;
      text(g, ch, cx + Math.cos(phi) * r, cy + Math.sin(phi) * r, size, font, phi - Math.PI / 2);
      acc += widths[i];
    });
  }
  function drawPrint(): CanvasTexture {
    const px = ctx.tier === 'high' ? 2048 : 1536;
    const { c, g } = canvasFor(px, DIAL_R);
    const ink = '#ede8df';
    const gilt = '#c8a24a';
    g.strokeStyle = ink;
    g.fillStyle = ink;
    // railway minute track
    g.lineWidth = 0.045;
    for (const r of [13.62, 14.08]) {
      g.beginPath();
      g.arc(0, 0, r, 0, TAU);
      g.stroke();
    }
    for (let i = 0; i < 60; i++) {
      const a = Math.PI / 2 - (i / 60) * TAU;
      const big = i % 5 === 0;
      g.lineWidth = big ? 0.13 : 0.05;
      const r0 = big ? 13.3 : 13.62;
      g.beginPath();
      g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      g.lineTo(Math.cos(a) * 14.08, Math.sin(a) * 14.08);
      g.stroke();
    }
    // window frame
    g.strokeStyle = gilt;
    g.lineWidth = 0.07;
    g.beginPath();
    g.arc(0, 0, WIN.r1 + 0.12, Math.PI / 2 - WIN.half - 0.012, Math.PI / 2 + WIN.half + 0.012);
    g.arc(0, 0, WIN.r0 - 0.12, Math.PI / 2 + WIN.half + 0.012, Math.PI / 2 - WIN.half - 0.012, true);
    g.closePath();
    g.stroke();
    // signature
    g.fillStyle = gilt;
    text(g, workshop.short.toUpperCase(), 0, -2.45, 1.15, "500 {s}px 'Bodoni Moda Variable'", 0, 0.28);
    g.fillStyle = ink;
    text(
      g,
      `${workshop.calibre.toUpperCase()} · ${person.city.toUpperCase()}`,
      0,
      -3.42,
      0.34,
      "500 {s}px 'Geist Mono'",
      0,
      0.05,
    );
    // sub-dial scales
    const ticks = (cx: number, cy: number, count: number, from: number, span: number, major: number) => {
      for (let i = 0; i < count; i++) {
        const u = count === 1 ? 0 : i / (span >= TAU ? count : count - 1);
        const a = Math.PI / 2 - (from + u * span);
        const big = i % major === 0;
        g.lineWidth = big ? 0.08 : 0.035;
        const r0 = big ? 2.15 : 2.36;
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        g.lineTo(cx + Math.cos(a) * 2.58, cy + Math.sin(a) * 2.58);
        g.stroke();
      }
    };
    g.strokeStyle = '#1d1f22';
    g.fillStyle = '#1d1f22';
    ticks(subSec.x, subSec.y, 60, 0, TAU, 5);
    for (const [s, i] of [
      ['60', 0],
      ['15', 15],
      ['30', 30],
      ['45', 45],
    ] as const) {
      const a = Math.PI / 2 - (i / 60) * TAU;
      text(
        g,
        s,
        subSec.x + Math.cos(a) * 1.68,
        subSec.y + Math.sin(a) * 1.68,
        0.42,
        "500 {s}px 'Geist Mono'",
      );
    }
    const yCount = yMax - yMin + 1;
    ticks(subYear.x, subYear.y, yCount, -0.75 * Math.PI, 1.5 * Math.PI, 1);
    for (let y = yMin; y <= yMax; y++) {
      const a = Math.PI / 2 - yearAngle(y);
      text(
        g,
        `’${String(y).slice(2)}`,
        subYear.x + Math.cos(a) * 1.68,
        subYear.y + Math.sin(a) * 1.68,
        0.36,
        "500 {s}px 'Geist Mono'",
      );
    }
    text(g, 'YEAR', subYear.x, subYear.y - 1.05, 0.3, "600 {s}px 'Hanken Grotesk Variable'", 0, 0.06);
    roleMarks.forEach((mk, i) => {
      const a = Math.PI / 2 - (i / roleMarks.length) * TAU;
      arcText(g, mk, subRole.x, subRole.y, 1.78, a, 0.34, "600 {s}px 'Geist Mono'", 0.02);
      g.lineWidth = 0.08;
      g.beginPath();
      g.moveTo(subRole.x + Math.cos(a) * 2.3, subRole.y + Math.sin(a) * 2.3);
      g.lineTo(subRole.x + Math.cos(a) * 2.58, subRole.y + Math.sin(a) * 2.58);
      g.stroke();
    });
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }
  function drawDisc(): CanvasTexture {
    const R = 12.7;
    const { c, g } = canvasFor(1536, R);
    g.fillStyle = '#ede8df';
    g.beginPath();
    g.arc(0, 0, R, 0, TAU);
    g.fill();
    g.fillStyle = '#0a0a0b';
    [...featured.map((p) => p.client), workshop.calibre].forEach((name, i) => {
      const at = Math.PI / 2 + i * (TAU / stops);
      const label = name.toUpperCase();
      // fit the name inside the window's arc
      let size = 0.86;
      g.font = `600 ${size * 50}px 'Hanken Grotesk Variable'`;
      const maxW = 2 * WIN.half * 11.45 * 0.86;
      const w = (g.measureText(label).width / 50) * 1.12;
      if (w > maxW) size *= maxW / w;
      arcText(
        g,
        label,
        0,
        0,
        11.45 - size * 0.32,
        at,
        size,
        "600 {s}px 'Hanken Grotesk Variable'",
        size * 0.1,
      );
      // the number, small, under the name
      g.fillStyle = '#b3122e';
      if (i < n)
        arcText(g, String(i + 1).padStart(2, '0'), 0, 0, 10.62, at, 0.36, "500 {s}px 'Geist Mono'", 0.04);
      g.fillStyle = '#0a0a0b';
    });
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }
}
