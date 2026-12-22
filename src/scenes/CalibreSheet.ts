/**
 * 04 CALIBRE SHEET — the project's own watch, shot like a macro product still in a black studio.
 *
 * It arrives caseback first: the graver cuts the client and the calibre number into the steel,
 * then the watch turns over on its vertical axis (settle) to show the enamel guilloché dial.
 * Reduced motion (or the motion toggle): engraved and dial-up at once.
 * A fresh instance is mounted per slug; the sequence runs on frame time (dt), so it never skips
 * ahead through a stalled frame and holds while the hero is off screen.
 */
import { gsap } from 'gsap';
import { Group, Vector3 } from 'three/webgpu';
import { projectBySlug, projects } from '../content/site';
import { store } from '../core/store';
import { EASE } from '../core/eases';
import { createWatch, type Watch } from './calibre/watch';
import type { SceneModule, WorldContext } from './types';

const pad = (n: number) => String(n).padStart(2, '0');
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** watch + crown span in mm across the anchor's width */
const SPAN = 40;
/** the crown makes the silhouette asymmetric: shift the case to centre case + crown */
const CROWN_SHIFT = 2.1;
/** sequence (s): a beat to arrive, the graver cuts, a beat, the watch turns over */
const SEQ = { arrive: 0.35, cut: 0.8, beat: 0.15, flip: 0.9 };

export default function create(): SceneModule {
  const outer = new Group();
  const flipper = new Group();
  outer.add(flipper);
  outer.name = 'calibre';
  let watch: Watch | null = null;
  let anchorEl: Element | null = null;
  const focus = new Vector3();
  const settle = gsap.parseEase(EASE.settle);
  /** sequence clock; Infinity = done */
  let seq = 0;
  let frames = 0;

  return {
    id: 'calibre',
    async mount(ctx) {
      const route = store.get('route');
      const p = route.name === 'calibre' ? projectBySlug(route.slug) : undefined;
      if (!p) return;
      anchorEl = document.querySelector('[data-anchor="calibre-hero"]');
      watch = await createWatch(ctx, p, pad(projects.indexOf(p) + 1));
      flipper.add(watch.group);
      ctx.scene.add(outer);
    },
    update(ctx: WorldContext, dt, t) {
      if (!watch) return;
      if (!anchorEl?.isConnected) anchorEl = document.querySelector('[data-anchor="calibre-hero"]');
      const a = ctx.anchor(anchorEl);
      outer.visible = !!a && a.visible > 0;
      if (!a || !outer.visible) return;
      const still = store.still;

      // ── entry: caseback, graver, turn-over ─────────────────────────────────────────────
      // the clock starts once the loader has gone and the watch has drawn a few frames
      if (still) seq = Infinity;
      else if (store.get('ready') && ++frames > 3) seq += dt;
      const cutT = clamp01((seq - SEQ.arrive) / SEQ.cut);
      const flipT = clamp01((seq - SEQ.arrive - SEQ.cut - SEQ.beat) / SEQ.flip);
      watch.engrave.value = cutT;
      const flip = flipT >= 1 ? 1 : settle(flipT);

      const S = a.w / SPAN;
      outer.position.set(a.x, a.y, 0);
      outer.scale.setScalar(S);
      // three-quarter product angle, crown flank towards the camera
      const drift = still ? 0 : t;
      outer.rotation.set(
        0.1 + Math.sin(drift * 0.21) * 0.02,
        -0.17 + Math.sin(drift * 0.13) * 0.03,
        0.04,
        'XYZ',
      );
      const ry = Math.PI * (1 - flip);
      flipper.rotation.y = ry;
      flipper.position.x = -CROWN_SHIFT * Math.cos(ry);
      watch.update(ctx, dt, t);
      outer.updateMatrixWorld();

      // macro depth of field on whichever face is towards the lens
      focus.set(0, 0, flip > 0.5 ? 0.3 : -7);
      flipper.localToWorld(focus);
      ctx.requestFocus(ctx.camera.position.z - focus.z, S * 9, 1.1, 1);
    },
    unmount(ctx) {
      ctx.scene.remove(outer);
      watch?.dispose();
      watch = null;
    },
  };
}
