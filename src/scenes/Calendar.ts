/**
 * 05 PERPETUAL CALENDAR — the calendar mechanism seen from the dial side, anchored to
 * [data-anchor="calendar"], and the portrait as a banknote line engraving anchored to
 * [data-anchor="portrait"].
 *
 * The section controller (sections/calendar.ts) chooses the milestone; the discs are driven to its
 * date through calendarState with real calendar arithmetic. The portrait's lines are cut in by an
 * engraving machine when the portrait first comes into view (reduced motion: already cut).
 */
import { gsap } from 'gsap';
import { Group, Mesh, PlaneGeometry, type CanvasTexture, type MeshBasicNodeMaterial } from 'three/webgpu';
import { store } from '../core/store';
import { calendarState, milestoneDate } from '../sections/calendarState';
import { createPortraitMap, lineEngraving } from '../materials/lineEngraving';
import { buildMechanism, PLATE_R, type Mechanism } from './calendar/mechanism';
import { loadFonts } from './calendar/print';
import type { SceneModule, WorldContext } from './types';

export default function create(): SceneModule {
  const root = new Group();
  root.name = 'calendar-module';
  const tilt = new Group();
  root.add(tilt);
  let mech: Mechanism | null = null;
  let portrait: Mesh | null = null;
  let portraitGeo: PlaneGeometry | null = null;
  let portraitMat: MeshBasicNodeMaterial | null = null;
  let portraitMap: CanvasTexture | null = null;
  const reveal = { value: 0 };
  const lines = { value: 80 };
  let cut = false;
  let off: (() => void) | null = null;
  const els: { section: HTMLElement | null; mech: HTMLElement | null; portrait: HTMLElement | null } = {
    section: null,
    mech: null,
    portrait: null,
  };

  const cutPortrait = () => {
    cut = true;
    if (store.still) {
      reveal.value = 1;
      return;
    }
    // the machine cuts at a constant feed
    gsap.fromTo(reveal, { value: 0 }, { value: 1, duration: 1.6, ease: 'none', delay: 0.15 });
  };

  return {
    id: 'calendar',
    async mount(ctx) {
      els.section = document.getElementById('calendar');
      els.mech = document.querySelector('[data-anchor="calendar"]');
      els.portrait = document.querySelector('[data-anchor="portrait"]');
      await loadFonts();
      mech = await buildMechanism(ctx, milestoneDate(calendarState.index));
      tilt.add(mech.group);
      off = calendarState.on((i) => mech?.setDate(milestoneDate(i), !store.still));
      mech.setDate(milestoneDate(calendarState.index), false);

      const img = document.querySelector<HTMLImageElement>('[data-portrait-img]');
      portraitMap = await createPortraitMap(img);
      portraitMat = lineEngraving(portraitMap, { progress: reveal, lines });
      portraitGeo = new PlaneGeometry(1, 1);
      portrait = new Mesh(portraitGeo, portraitMat);
      portrait.renderOrder = 3;
      root.add(portrait);
      root.visible = false;
      ctx.scene.add(root);
    },
    update(ctx: WorldContext, _dt, t) {
      const sec = els.section?.getBoundingClientRect();
      const on = !!sec && sec.bottom > 0 && sec.top < ctx.height && store.get('route').name === 'home';
      root.visible = on;
      if (!on || !mech) return;
      const still = store.still;

      // ── the mechanism ──────────────────────────────────────────────────────────────────
      const a = ctx.anchor(els.mech);
      tilt.visible = !!a;
      if (a) {
        const s = (Math.min(a.w, a.h) / 2 / PLATE_R) * 0.97;
        tilt.position.set(a.x, a.y, 0);
        tilt.scale.setScalar(s);
        // a slow breath of the hand holding the movement under the light
        const drift = still ? 0 : t;
        tilt.rotation.set(-0.1 + Math.sin(drift * 0.21) * 0.025, 0.14 + Math.sin(drift * 0.13) * 0.035, 0);
        mech.update();
        // everything here lies on the page plane: hold it all in focus
        ctx.requestFocus(ctx.camera.position.z, 900, 0, 0.9 + a.visible * 0.4);
      }

      // ── the portrait ───────────────────────────────────────────────────────────────────
      const pa = ctx.anchor(els.portrait);
      const shown = !!pa && pa.w > 8 && getComputedStyle(els.portrait!).display !== 'none';
      if (portrait) portrait.visible = shown;
      if (shown && pa && portrait) {
        portrait.position.set(pa.x, pa.y, 0);
        portrait.scale.set(pa.w, pa.h, 1);
        // a line pitch of ~4 CSS px reads as engraving at every size
        lines.value = Math.max(44, Math.min(120, Math.round(pa.h / 4)));
        const inView = pa.y + pa.h * 0.25 < ctx.height / 2 && pa.y - pa.h * 0.25 > -ctx.height / 2;
        if (!cut && inView) cutPortrait();
        if (still && cut) reveal.value = 1;
      }
    },
    unmount(ctx) {
      ctx.scene.remove(root);
      off?.();
      gsap.killTweensOf(reveal);
      mech?.dispose();
      portraitGeo?.dispose();
      portraitMat?.dispose();
      portraitMap?.dispose();
      mech = null;
      portrait = null;
    },
  };
}
