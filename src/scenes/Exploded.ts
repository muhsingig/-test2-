/**
 * 01 EXPLODED VIEW — and the movement's later shots: 02 escapement (macro), 03 complications
 * (dial side) and 07 crown (the dying movement, wound back to life).
 *
 * One movement, re-anchored to whichever sticky stage is on screen. Assembly follows watchmaking
 * order along the hero's scroll track; every rotating part reads the simulation.
 */
import { gsap } from 'gsap';
import { Euler, Group, Quaternion, Vector3 } from 'three/webgpu';
import { movement } from '../mechanics/sim';
import { BARREL_TURNS, KEYLESS_RATIO } from '../mechanics/mainspring';
import { ESCAPE_TEETH } from '../mechanics/escapement';
import { store } from '../core/store';
import { crownRoll } from '../ui/CrownControl';
import { person, workshop } from '../content/site';
import { breathe } from '../core/breathe';
import { createEngravingMap } from '../materials/engraving';
import { rhodium } from '../materials/rhodium';
import { buildMovement, type MovementModel } from './movement/model';
import { createDial, type Dial } from './Complications';
import { createCase, type Case } from './Crown';
import { escapementShot } from './Escapement';
import { heroReadout } from '../sections/hero';
import type { Anchor, SceneModule, WorldContext } from './types';

const TAU = Math.PI * 2;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export interface Shot {
  pos: Vector3;
  scale: number;
  quat: Quaternion;
}
export type ShotFn = (
  a: { x: number; y: number },
  scale: number,
  rx: number,
  ry: number,
  rz: number,
  centre?: { x: number; y: number; z: number },
) => Shot;

const euler = new Euler();
/** place movement point `centre` (mm) on the anchor's centre, at scale px/mm, with an XYZ rotation */
const shot: ShotFn = (a, scale, rx, ry, rz, centre = { x: 0, y: 0, z: 0 }) => {
  const quat = new Quaternion().setFromEuler(euler.set(rx, ry, rz, 'XYZ'));
  const c = new Vector3(centre.x, centre.y, centre.z).multiplyScalar(scale).applyQuaternion(quat);
  return { pos: new Vector3(a.x - c.x, a.y - c.y, -c.z), scale, quat };
};
const blend = (A: Shot, B: Shot, t: number): Shot => ({
  pos: A.pos.clone().lerp(B.pos, t),
  scale: A.scale + (B.scale - A.scale) * t,
  quat: A.quat.clone().slerp(B.quat, t),
});

/** lifted off for the escapement macro: the bridges and the going train that hides the escape wheel */
const LIFTED = /bridge|cock|Ratchet|centre wheel|third wheel|fourth wheel/;

export default function create(): SceneModule {
  let model: MovementModel;
  let dial: Dial;
  let kase: Case;
  const group = new Group();
  const engrave = { value: 0 };
  let engraved = { x: 0, y: 0 };
  let engravingDispose: (() => void) | null = null;
  const detent = gsap.parseEase('detent');
  const settle = gsap.parseEase('settle');
  const els: Record<string, HTMLElement | null> = {};
  const focusV = new Vector3();
  // the train is held still until the movement is assembled, then takes up its drive from where it
  // stopped (offset rounded to whole escape teeth so the pallets stay in their locking positions)
  let heldRoot: number | null = null;
  let rootOffset = 0;

  return {
    id: 'movement',
    async mount(ctx) {
      els.hero = document.querySelector('[data-anchor="hero"]');
      els.esc = document.querySelector('[data-anchor="escapement"]');
      els.escSection = document.getElementById('escapement');
      els.dial = document.querySelector('[data-anchor="dial"]');
      els.cxSection = document.getElementById('complications');
      els.crown = document.querySelector('[data-anchor="crown"]');
      els.crSection = document.getElementById('crown');
      els.track = document.querySelector('[data-movement-track]');

      const map = await createEngravingMap([
        { text: person.name, font: "italic 400 {s} 'Bodoni Moda Variable'", size: 250 },
        {
          text: `${workshop.calibre.toUpperCase()} · ${person.city.toUpperCase()}`,
          font: "500 {s} 'Geist Mono'",
          size: 64,
        },
      ]);
      // the engraving sits on the barrel bridge, beyond the ratchet wheel, away from the centre
      const t = movement.train.arbors;
      const c0 = t.get('centre')!;
      const b = t.get('barrel')!;
      const bx = b.x - c0.x;
      const by = b.y - c0.y;
      // on the band of the barrel bridge between the ratchet wheel and the bridge's outer edge
      const dirA = Math.atan2(by, bx);
      const dist = Math.hypot(bx, by) + 3.4 + 1.55;
      const frame = {
        x: Math.cos(dirA) * dist,
        y: Math.sin(dirA) * dist,
        w: 8.4,
        h: 2.1,
        angle: dirA - Math.PI / 2,
      };
      const engMat = rhodium('cotes', { map, frame, progress: engrave });
      engraved = { x: frame.x, y: frame.y };
      engravingDispose = () => {
        map.dispose();
        engMat.dispose();
      };
      await breathe();
      model = await buildMovement(ctx.materials, movement.train, ctx.settings.toothRes, engMat);
      group.add(model.root);
      await breathe();
      dial = await createDial(ctx, model);
      model.root.add(dial.group);
      await breathe();
      kase = createCase(ctx);
      model.root.add(kase.group);
      heroReadout.placedAt = model.parts.map((part) => part.t1);
      ctx.scene.add(group);
    },
    update(ctx: WorldContext, dt, t) {
      const H = ctx.height;
      const still = store.still;
      const reduced = store.get('reducedMotion');
      const track = els.track!.getBoundingClientRect();
      const crRect = els.crSection!.getBoundingClientRect();
      const crownOn = crRect.top < H && crRect.bottom > 0;
      const trackOn = track.bottom > 0 && track.top < H;
      group.visible = trackOn || crownOn;
      if (!group.visible) return;

      // ── assembly ─────────────────────────────────────────────────────────────────────
      const p = reduced ? 1 : store.get('assembly');
      const escIn = clamp01(1 - els.escSection!.getBoundingClientRect().top / H);
      const cxIn = clamp01(1 - els.cxSection!.getBoundingClientRect().top / H);
      const bEsc = crownOn ? 0 : easeInOut(escIn);
      const bCx = crownOn ? 1 : easeInOut(cxIn);
      const lift = bEsc * (1 - bCx); // the bridges come off to show the escapement
      for (const part of model.parts) {
        const lt = clamp01((p - part.t0) / (part.t1 - part.t0));
        const e = part.press ? detent(lt) : part.screwTurns ? lt : settle(lt);
        const k = 1 - e;
        const hl = Math.hypot(part.home.x, part.home.y) || 1;
        const spread = 0.16 * part.explode.z * k;
        const up = LIFTED.test(part.name) || part.home.z > 2 ? lift * 46 : 0;
        part.obj.position.set(
          part.home.x + part.explode.x * k + (part.home.x / hl) * spread,
          part.home.y + part.explode.y * k + (part.home.y / hl) * spread,
          part.home.z + part.explode.z * k * 0.5 + up,
        );
        part.obj.visible = up < 30;
        if (part.screwTurns) part.obj.rotation.z = 0.6 - part.screwTurns * TAU * k;
      }
      engrave.value = reduced ? 1 : smooth(0.9, 0.995, p);

      // ── the train comes alive once the balance is in ──────────────────────────────────────
      const engaged = p >= 0.9 || bEsc > 0.001 || crownOn;
      const live = movement.rootAngle;
      if (!engaged) {
        if (heldRoot === null) heldRoot = live + rootOffset;
      } else if (heldRoot !== null) {
        const escRatio = movement.train.ratio('escape', 'barrel');
        const pitch = TAU / ESCAPE_TEETH;
        const escOff = Math.round(((heldRoot - live) * escRatio) / pitch) * pitch;
        rootOffset = escOff / escRatio;
        heldRoot = null;
      }
      const root = heldRoot ?? live + rootOffset;
      for (const id of ['barrel', 'centre', 'third', 'fourth', 'escape'])
        model.wheels[id].rotation.z = movement.train.angle(id, root);
      const amp = reduced ? 1 : Math.max(smooth(0.9, 0.95, p), bEsc, crownOn ? 1 : 0);
      model.balance.rotation.z = engaged ? movement.balance.theta * amp : 0;
      model.uniforms.balanceAngle.value = model.balance.rotation.z;
      model.fork.rotation.z = engaged ? movement.escapement.forkAngle : -0.19;
      const reserve = store.get('powerReserve');
      model.ratchet.rotation.z = -movement.spring.ratchetAngle - reserve * BARREL_TURNS * TAU * 0.05;
      model.uniforms.wind.value = reserve;
      dial.update(ctx, dt, t, { bCx, crownOn });
      kase.update(ctx, dt, t, {
        visible: bCx,
        crownAngle: movement.spring.ratchetAngle / KEYLESS_RATIO + crownRoll.angle,
      });

      // ── shots ───────────────────────────────────────────────────────────────────────
      const drift = still ? 0 : t;
      let s: Shot;
      if (crownOn) {
        const a = ctx.anchor(els.crown) ?? fallback(ctx);
        s = shot(a, a.w / 40, 0.16 + Math.sin(drift * 0.2) * 0.015, Math.PI - 0.12, 0, {
          x: 1.2,
          y: 0,
          z: -1.6,
        });
      } else {
        const ha = ctx.anchor(els.hero) ?? fallback(ctx);
        const heroS = shot(
          ha,
          (ha.w / 33) * (0.72 + 0.28 * p),
          -0.86 + p * 0.24,
          0.5 * (1 - p) + 0.1 * Math.sin(drift * 0.13),
          -0.35 + (1 - p) * 0.6 + Math.sin(drift * 0.05) * 0.05,
          { x: 0, y: 0, z: 7 * (1 - p) },
        );
        s = heroS;
        if (bEsc > 0)
          s = blend(heroS, escapementShot(ctx.anchor(els.esc) ?? fallback(ctx), model, shot, drift), bEsc);
        if (bCx > 0) {
          const da = ctx.anchor(els.dial) ?? fallback(ctx);
          s = blend(s, shot(da, da.w / 37, 0.1, Math.PI, 0, { x: 0, y: 0, z: -1.75 }), bCx);
        }
      }
      group.position.copy(s.pos);
      group.scale.setScalar(s.scale);
      group.quaternion.copy(s.quat);
      group.updateMatrixWorld();

      // ── focus ────────────────────────────────────────────────────────────────────────
      const dialSide = crownOn || bCx > 0.5;
      const macro = !dialSide && bEsc > 0.5;
      if (dialSide) focusV.set(0, 0, -1.75);
      else if (macro)
        focusV.set(
          model.arbor.escape.x * 0.5 + model.palletPos.x * 0.5,
          model.arbor.escape.y * 0.5 + model.palletPos.y * 0.5,
          0.9,
        );
      else {
        // the plane of the parts being placed; at the end, the bridge under the graver
        const g = smooth(0.86, 0.96, p);
        focusV.set(engraved.x * g, engraved.y * g, 1.8 + 8 * (1 - p) + 1.6 * g);
      }
      focusV.applyMatrix4(group.matrixWorld);
      const S = s.scale;
      const focal = dialSide ? S * 10 : macro ? S * 1.3 : S * (10 + 3 * p);
      const bokeh = macro ? 2.2 : dialSide ? 0.45 : 0.5;
      // weighted by how much of the screen the movement's sections cover, so a neighbour that fills
      // the viewport (the parts tray's loupe) wins the focus while the finale is only peeking in
      const cover = (r: DOMRect) => Math.max(0, Math.min(H, r.bottom) - Math.max(0, r.top)) / H;
      const weight = Math.max(trackOn ? cover(track) : 0, crownOn ? cover(crRect) : 0);
      ctx.requestFocus(ctx.camera.position.z - focusV.z, focal, bokeh, weight);
    },
    unmount(ctx) {
      ctx.scene.remove(group);
      dial?.dispose();
      kase?.dispose();
      model?.dispose();
      engravingDispose?.();
    },
  };
}

function fallback(ctx: WorldContext): Anchor {
  return { x: 0, y: 0, w: Math.min(ctx.width, ctx.height) * 0.8, h: ctx.height * 0.8, visible: 1 };
}
