/**
 * The project's watch, in dial-local millimetres (+z towards the viewer, +y to 12 o'clock):
 * the AR-01 case, an enamel guilloché dial cut with the project's pattern and tinted with its hue,
 * pad print, applied gilt batons, Breguet hands in blued steel showing the visitor's time, small
 * seconds on the simulation's fourth wheel, and an engraved steel caseback.
 */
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
  Shape,
  TorusGeometry,
  Vector2,
  type Texture,
} from 'three/webgpu';
import type { Project } from '../../content/site';
import { person, workshop } from '../../content/site';
import { movement } from '../../mechanics/sim';
import { circle, type Vec2 } from '../../mechanics/gearGen';
import { azurage, enamelDial } from '../../materials/guilloche';
import { createEngravingMap } from '../../materials/engraving';
import { createCase } from '../Crown';
import { DIAL_R } from '../Complications';
import type { WorldContext } from '../types';
import { casebackMaterial } from './caseback';
import { drawCasebackRing, drawPrint, loadFonts } from './print';

const TAU = Math.PI * 2;
const TOP = 0.3;
const SUB = { x: 0, y: -6.9, r: 3.35 };
const BACK_R = 15.1;
const toV2 = (pts: Vec2[]) => pts.map(([x, y]) => new Vector2(x, y));

export interface Watch {
  group: Group;
  /** graver progress on the caseback, 0..1 */
  engrave: { value: number };
  update(ctx: WorldContext, dt: number, t: number): void;
  dispose(): void;
}

export async function createWatch(ctx: WorldContext, p: Project, number: string): Promise<Watch> {
  const lib = ctx.materials;
  const group = new Group();
  group.name = 'calibre-watch';
  const geos: BufferGeometry[] = [];
  const mats: Material[] = [];
  const texs: Texture[] = [];
  const keep = <T extends BufferGeometry>(g: T) => (geos.push(g), g);
  const mesh = (g: BufferGeometry, m: Material) => {
    const x = new Mesh(keep(g), m);
    x.castShadow = true;
    x.receiveShadow = true;
    return x;
  };
  await loadFonts();

  // ── case (shared with the dial-side shots; un-flip it into dial-local space) ───────────────
  const kase = createCase(ctx);
  kase.group.rotation.y = 0;
  kase.group.position.z = 0;
  group.add(kase.group);
  // a satin middle case reads its form in the black studio; the crown stays polished
  const shell = kase.group.children[0];
  if (shell instanceof Mesh) shell.material = lib.steelSatin;

  // ── caseback ────────────────────────────────────────────────────────────────────────────
  const engrave = { value: 0 };
  const code = `${workshop.code}-${number}`;
  const clientSize = Math.min(230, 1800 / (0.47 * Math.max(6, p.client.length)));
  const map = await createEngravingMap([
    { text: p.client, font: "italic 400 {s} 'Bodoni Moda Variable'", size: clientSize },
    { text: `${code} · ${p.year}`, font: "500 {s} 'Geist Mono'", size: 108 },
  ]);
  texs.push(map);
  const ring = drawCasebackRing(
    BACK_R,
    `${workshop.name.toUpperCase()} · ${workshop.calibre.toUpperCase()} · ${person.city.toUpperCase()} ·`,
    13.05,
    0.7,
  );
  texs.push(ring);
  const backMat = casebackMaterial({
    R: BACK_R,
    ring,
    engraving: map,
    frame: { w: 19, h: 4.75, y: 0 },
    progress: engrave,
  });
  mats.push(backMat);
  const backGeo = new ExtrudeGeometry(new Shape(toV2(circle(BACK_R, 200))), {
    depth: 0.55,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.12,
    bevelSegments: 3,
    curveSegments: 8,
  });
  const back = mesh(backGeo, backMat);
  back.position.z = -7.0;
  group.add(back);
  const step = mesh(new TorusGeometry(15.05, 0.22, 10, 160), lib.steel);
  step.position.z = -6.5;
  group.add(step);

  // ── dial ────────────────────────────────────────────────────────────────────────────────
  const shape = new Shape(toV2(circle(DIAL_R, 200)));
  shape.holes.push(new Path(toV2(circle(SUB.r, 96, SUB.x, SUB.y).reverse())));
  const enamel = enamelDial(DIAL_R);
  mats.push(enamel.material);
  enamel.setNow(p.guillochePattern, p.accentHue);
  // a studio still: the enamel takes the softboxes at a lower exposure than the movement's metal
  enamel.material.envMap = ctx.scene.environment;
  enamel.material.envMapIntensity = 0.35;
  // less silver shows through the enamel than on the movement's dial: the key light reads as a
  // highlight on the glaze instead of flooding the cut metal
  enamel.material.metalness = 0.5;
  const plate = mesh(
    new ExtrudeGeometry(shape, {
      depth: 0.24,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 2,
      curveSegments: 8,
    }),
    enamel.material,
  );
  group.add(plate);
  const az = azurage();
  mats.push(az);
  const sub = new Mesh(keep(new CircleGeometry(SUB.r + 0.05, 72)), az);
  sub.position.set(SUB.x, SUB.y, 0.08);
  sub.receiveShadow = true;
  group.add(sub);
  const subRing = mesh(new TorusGeometry(SUB.r, 0.06, 8, 96), lib.steel);
  subRing.position.set(SUB.x, SUB.y, TOP - 0.03);
  group.add(subRing);
  // a dark floor behind everything so the dial never shows the case interior at grazing angles
  const floorMat = new MeshStandardNodeMaterial({ color: 0x050506, roughness: 0.9, metalness: 0 });
  mats.push(floorMat);
  const floor = new Mesh(keep(new CircleGeometry(15, 64)), floorMat);
  floor.position.z = -0.4;
  group.add(floor);

  // pad print
  const printTex: CanvasTexture = drawPrint({
    R: DIAL_R,
    client: p.client,
    code,
    workshop: workshop.short,
    footer: `${p.category.toUpperCase()} · ${p.year}`,
    sub: SUB,
    px: ctx.tier === 'high' ? 2048 : 1536,
  });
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

  // applied gilt batons (none at 6: the small seconds sits there), doubled at 12
  const baton = (w: number) =>
    keep(
      new ExtrudeGeometry(
        new Shape(
          toV2([
            [-w / 2, 10.9],
            [w / 2, 10.9],
            [w / 2, 12.75],
            [-w / 2, 12.75],
          ]),
        ),
        {
          depth: 0.2,
          bevelEnabled: true,
          bevelThickness: 0.05,
          bevelSize: 0.05,
          bevelSegments: 2,
        },
      ),
    );
  const thin = baton(0.42);
  const wide = baton(0.7);
  for (let h = 0; h < 12; h++) {
    if (h === 6) continue;
    const g = new Group();
    g.rotation.z = -(h / 12) * TAU;
    g.position.z = TOP;
    const xs = h === 0 ? [-0.42, 0.42] : [0];
    for (const x of xs) {
      const m = new Mesh(h % 3 === 0 ? wide : thin, lib.gilt);
      m.position.x = x;
      m.castShadow = true;
      g.add(m);
    }
    group.add(g);
  }

  // ── Breguet hands ───────────────────────────────────────────────────────────────────────
  const ext = (shapes: Shape[], depth: number) =>
    keep(
      new ExtrudeGeometry(shapes, {
        depth,
        bevelEnabled: true,
        bevelThickness: 0.015,
        bevelSize: 0.015,
        bevelSegments: 1,
        curveSegments: 24,
      }),
    );
  const breguet = (len: number, ringAt: number, ro: number, ri: number, w: number, tail: number) => {
    const shaft = new Shape(
      toV2([
        [-w * 0.85, -tail],
        [w * 0.85, -tail],
        [w, 0],
        [w * 0.55, ringAt - ro + 0.08],
        [-w * 0.55, ringAt - ro + 0.08],
        [-w, 0],
      ]),
    );
    shaft.holes.push(new Path(toV2(circle(0.17, 16).reverse())));
    const ringS = new Shape(toV2(circle(ro, 48, 0, ringAt)));
    ringS.holes.push(new Path(toV2(circle(ri, 48, 0, ringAt).reverse())));
    const tip = new Shape(
      toV2([
        [-w * 0.62, ringAt + ro - 0.08],
        [w * 0.62, ringAt + ro - 0.08],
        [0, len],
      ]),
    );
    const tailDisc = new Shape(toV2(circle(w * 1.7, 24, 0, -tail)));
    const g = new Group();
    const m = new Mesh(ext([shaft, ringS, tip, tailDisc], 0.07), lib.blued);
    m.castShadow = true;
    g.add(m);
    return g;
  };
  const hourHand = breguet(7.5, 5.35, 0.98, 0.64, 0.26, 1.5);
  hourHand.position.z = TOP + 0.3;
  const minuteHand = breguet(11.9, 9.7, 0.74, 0.47, 0.2, 2.0);
  minuteHand.position.z = TOP + 0.44;
  const boss = mesh(new CylinderGeometry(0.46, 0.46, 0.34, 24).rotateX(Math.PI / 2), lib.blued);
  boss.position.z = TOP + 0.52;
  const pinion = mesh(new CylinderGeometry(0.62, 0.62, 0.3, 24).rotateX(Math.PI / 2), lib.steel);
  pinion.position.z = TOP + 0.15;
  group.add(hourHand, minuteHand, boss, pinion);
  const needle: Vec2[] = [
    [0.05, -0.5],
    [0.04, 2.75],
    [0, 3.0],
    [-0.04, 2.75],
    [-0.05, -0.5],
  ];
  for (let i = 0; i <= 20; i++) {
    const a = ((102 + (i / 20) * 336) * Math.PI) / 180;
    needle.push([Math.cos(a) * 0.22, -0.78 + Math.sin(a) * 0.22]);
  }
  const secShape = new Shape(toV2(needle));
  const secHand = new Mesh(ext([secShape], 0.05), lib.blued);
  secHand.castShadow = true;
  secHand.position.set(SUB.x, SUB.y, TOP + 0.08);
  const secCap = mesh(new CylinderGeometry(0.2, 0.2, 0.22, 16).rotateX(Math.PI / 2), lib.blued);
  secCap.position.set(SUB.x, SUB.y, TOP + 0.12);
  group.add(secHand, secCap);

  // small seconds: set once to the visitor's clock, then driven only by the fourth wheel
  const now = new Date();
  const secOffset = ((now.getSeconds() + now.getMilliseconds() / 1000) / 60) * TAU - movement.secondsHand;

  return {
    group,
    engrave,
    update(c, dt, t) {
      const d = new Date();
      const hrs = (d.getHours() % 12) + d.getMinutes() / 60 + d.getSeconds() / 3600;
      const mins = d.getMinutes() + d.getSeconds() / 60;
      hourHand.rotation.z = -(hrs / 12) * TAU;
      minuteHand.rotation.z = -(mins / 60) * TAU;
      secHand.rotation.z = -(movement.secondsHand + secOffset);
      kase.update(c, dt, t, { visible: 1, crownAngle: 0 });
    },
    dispose() {
      kase.dispose();
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      for (const x of texs) x.dispose();
    },
  };
}
