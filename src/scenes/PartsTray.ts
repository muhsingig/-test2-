/**
 * 07 PARTS TRAY — the archive. One loose component per project lies in a velvet compartment of the
 * tray; each part follows its slot element every frame (so it moves with the page, with the Flip
 * of the filter chips, and leaves with its cell when filtered out).
 *
 * Picking a part up: the tweezers lift it out of its cup (detent), carry it to the bench under the
 * loupe (settle) where it is shown magnified, turning slowly, lifted towards the lens with a
 * shallow depth of field. Putting it back reverses the flight. Reduced motion: no flights, the part
 * is simply on the bench or in its cup.
 *
 * Page space: 1 unit = 1 CSS px on z = 0. Parts lifted to z > 0 are placed in screen terms with
 * `place()`, which compensates the perspective so the projected size and position are exact.
 */
import { gsap } from 'gsap';
import { CircleGeometry, Group, Mesh, Quaternion, Euler, type Object3D } from 'three/webgpu';
import { projects, type Project } from '../content/site';
import { store } from '../core/store';
import { EASE } from '../core/eases';
import { movement } from '../mechanics/sim';
import { trayState } from '../sections/partsTrayState';
import { buildPart, Kit, type LoosePart } from './partsTray/parts';
import { felt } from './partsTray/felt';
import type { SceneModule, WorldContext } from './types';

const TAU = Math.PI * 2;
/** cup radius as a fraction of the slot's half width (mirrors the CSS hole in parts-tray.css) */
const CUP = 0.8;
/** a part's radius as a fraction of the slot's half width */
const PART = 0.58;
/** a part's radius under the loupe as a fraction of the loupe's half width */
const BENCH = 0.6;

interface Item {
  project: Project;
  part: LoosePart;
  holder: Group;
  orient: Group;
  yawG: Group;
  cup: Mesh;
  slot: HTMLElement | null;
  hover: number;
  yaw: number;
  /** parts never lie perfectly flat on velvet */
  restQ: Quaternion;
  spinAcc: number;
  anim: { lift: number; travel: number };
  tl: gsap.core.Timeline | null;
}

/** three-quarter view on the bench: the part's face tilted up towards the lens */
const BENCH_Q = new Quaternion().setFromEuler(new Euler(-0.62, 0, 0.12, 'XYZ'));
const q = new Quaternion();

export default function create(): SceneModule {
  const root = new Group();
  root.name = 'parts-tray';
  const items: Item[] = [];
  let kit: Kit | null = null;
  let feltMat: ReturnType<typeof felt> | null = null;
  let feltGeo: CircleGeometry | null = null;
  let bench: Mesh | null = null;
  let section: HTMLElement | null = null;
  let loupeEl: HTMLElement | null = null;
  let shownSel: string | null = null;
  let lastFourth = 0;

  /** put `o` so that it projects to screen-space centre (sx, sy) with radius `r` at depth z */
  const place = (ctx: WorldContext, o: Object3D, sx: number, sy: number, z: number, r: number) => {
    const camZ = ctx.camera.position.z;
    const k = (camZ - z) / camZ;
    o.position.set(sx * k, sy * k, z);
    o.scale.setScalar(Math.max(1e-4, r * k));
  };

  const pickUp = (it: Item) => {
    it.tl?.kill();
    if (store.still) {
      it.tl = null;
      it.anim.lift = 1;
      it.anim.travel = 1;
      return;
    }
    // the tweezers close on the part and lift it out of the cup, then carry it to the bench
    it.tl = gsap
      .timeline()
      .to(it.anim, { lift: 1, duration: 0.3, ease: EASE.detent })
      .to(it.anim, { travel: 1, duration: 1.05, ease: EASE.settle }, 0.18);
  };
  const putBack = (it: Item) => {
    it.tl?.kill();
    if (store.still) {
      it.tl = null;
      it.anim.lift = 0;
      it.anim.travel = 0;
      return;
    }
    it.tl = gsap
      .timeline()
      .to(it.anim, { travel: 0, duration: 0.9, ease: EASE.settle })
      .to(it.anim, { lift: 0, duration: 0.32, ease: EASE.detent }, 0.72);
  };

  return {
    id: 'parts-tray',
    mount(ctx) {
      section = document.getElementById('parts-tray');
      loupeEl = document.querySelector<HTMLElement>('[data-anchor="pt-loupe"]');
      kit = new Kit(ctx.materials, Math.max(4, ctx.settings.toothRes));
      feltMat = felt();
      feltGeo = new CircleGeometry(1, 72);

      projects.forEach((p, i) => {
        const part = buildPart(p.part, kit!);
        const yawG = new Group();
        yawG.add(part.root);
        const orient = new Group();
        orient.add(yawG);
        const holder = new Group();
        holder.add(orient);
        const cup = new Mesh(feltGeo!, feltMat!);
        cup.receiveShadow = true;
        root.add(holder, cup);
        items.push({
          project: p,
          part,
          holder,
          orient,
          yawG,
          cup,
          slot: document.querySelector<HTMLElement>(`[data-pt-slot="${p.slug}"]`),
          hover: 0,
          // parts lie where they were dropped: a different heading in every cup
          yaw: ((i * 2.399963) % TAU) - Math.PI,
          restQ: new Quaternion().setFromEuler(
            new Euler(Math.sin(i * 3.7) * 0.13, Math.cos(i * 5.1) * 0.13, 0),
          ),
          spinAcc: 0,
          anim: { lift: 0, travel: 0 },
          tl: null,
        });
      });
      bench = new Mesh(feltGeo, feltMat);
      bench.receiveShadow = true;
      root.add(bench);
      ctx.scene.add(root);
      lastFourth = movement.arborAngle('fourth');
    },

    update(ctx, dt) {
      const H = ctx.height;
      const r = section?.getBoundingClientRect();
      const on = !!r && r.bottom > -H * 0.25 && r.top < H * 1.25;
      root.visible = on;
      const fourth = movement.arborAngle('fourth');
      const dFourth = fourth - lastFourth;
      lastFourth = fourth;
      if (!on) return;
      const still = store.still;
      const camZ = ctx.camera.position.z;

      // ── selection changes ─────────────────────────────────────────────────────────
      const sel = trayState.selected;
      if (sel !== shownSel) {
        for (const it of items) {
          if (it.project.slug === shownSel) putBack(it);
          if (it.project.slug === sel) pickUp(it);
        }
        shownSel = sel;
      }

      // the tray's own lamp, low from the left: gilt and steel need something to reflect
      const ta = ctx.anchor(section);
      if (ta) {
        const lamp = ctx.fillLight;
        lamp.position.set(-ctx.width * 0.35, ctx.height * 0.55, camZ * 0.42);
        lamp.target.position.set(0, 0, 0);
        lamp.intensity = 1.6 * Math.min(1, ta.visible * 2) * (1 - ctx.lightsOut.value);
      }

      // ── the bench under the loupe ─────────────────────────────────────────────────
      const la = ctx.anchor(loupeEl);
      if (bench) {
        bench.visible = !!la;
        if (la) {
          bench.position.set(la.x, la.y, 0);
          bench.scale.setScalar((la.w / 2) * 0.985);
        }
      }

      let focusZ: number | null = null;
      for (const it of items) {
        const a = ctx.anchor(it.slot);
        const slug = it.project.slug;
        it.cup.visible = !!a;
        if (a) {
          it.cup.position.set(a.x, a.y, 0);
          it.cup.scale.setScalar((a.w / 2) * (CUP + 0.025));
        }
        const { lift, travel } = it.anim;
        // a filtered-out cell has left the tray: so has its part, unless it is on the bench
        it.holder.visible = !!a || travel > 0.001;
        if (!it.holder.visible) continue;

        // handled (hovered/focused) parts breathe and turn; still parts stay as they lie
        const target = trayState.hovered === slug && sel !== slug ? 1 : 0;
        it.hover = still ? target : it.hover + (target - it.hover) * (1 - Math.exp(-dt * 7));
        const handled = Math.max(it.hover, Math.min(1, travel));
        if (!still) {
          const kind = it.part.kind;
          if (kind === 'wheel') {
            // a loose wheel turns at the seconds wheel's pace, ticking with the escapement
            it.spinAcc += dFourth * 6 * handled;
          } else if (kind !== 'balance') it.yaw += dt * (0.55 * it.hover + 0.32 * Math.min(1, travel));
          else it.yaw += dt * 0.32 * Math.min(1, travel);
        }
        for (const s of it.part.spin) {
          s.obj.rotation.z =
            it.part.kind === 'balance'
              ? movement.balance.theta * 0.32 * s.ratio * handled * (still ? 0 : 1)
              : it.spinAcc * s.ratio;
        }
        it.yawG.rotation.z = it.yaw;

        // ── pose: cup → lifted → bench ──────────────────────────────────────────────
        const slotR = a ? (a.w / 2) * PART : 0;
        const sx = a?.x ?? la?.x ?? 0;
        const sy = a?.y ?? la?.y ?? 0;
        const zRest = 1 + (still ? 0 : it.hover * slotR * 0.14) + lift * slotR * 0.9;
        const rRest = slotR * (1 + (still ? 0 : 0.05 * it.hover) + 0.08 * lift);
        let px = sx;
        let py = sy;
        let pz = zRest;
        let pr = rRest;
        const t = travel;
        if (la && t > 0) {
          const benchZ = camZ * 0.14;
          const benchR = (la.w / 2) * BENCH;
          const tc = Math.max(0, Math.min(1, t));
          px = sx + (la.x - sx) * t;
          py = sy + (la.y - sy) * t;
          // carried high over the tray: an arc towards the lens
          pz = zRest + (benchZ - zRest) * t + Math.sin(Math.PI * tc) * camZ * 0.06;
          // a part whose cell was filtered away while it was on the bench is put away in place
          pr = a ? rRest + (benchR - rRest) * t : benchR * Math.max(0, t);
          if (t > 0.5) focusZ = pz;
        }
        place(ctx, it.holder, px, py, pz, pr);
        q.copy(it.restQ).slerp(BENCH_Q, Math.max(0, Math.min(1, t)));
        it.orient.quaternion.copy(q);
      }

      // ── focus: the tray plane, or the part on the bench with a shallow field ─────────
      if (focusZ !== null) {
        // the part sharp, the tray behind it softened (half circle of confusion at the felt)
        // an inspection in progress is the visitor's explicit focus: it outranks the movement's
        // request at the top edge of the crown section (weight 1)
        ctx.requestFocus(camZ - focusZ, Math.max(240, focusZ * 2), 0.6, la && la.visible > 0 ? 1.1 : 0.9);
      } else {
        ctx.requestFocus(camZ - 4, Math.max(260, H * 0.4), 0.6, 0.5);
      }
    },

    unmount(ctx) {
      for (const it of items) it.tl?.kill();
      ctx.scene.remove(root);
      kit?.dispose();
      feltGeo?.dispose();
      feltMat?.dispose();
      items.length = 0;
      kit = null;
      feltGeo = null;
      feltMat = null;
      bench = null;
    },
  };
}
