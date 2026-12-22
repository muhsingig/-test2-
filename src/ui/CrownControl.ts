/**
 * A knurled crown you can turn. With the 3D world the control lies over the rendered crown, seen from
 * the side, so it is rolled up and down; the flat drawing of the static fallback is turned like a knob.
 * GSAP Draggable with inertia, optional detents, keyboard (arrows, Page keys, Space hold) and haptics on
 * touch. Emits rotation deltas.
 */
import { gsap } from 'gsap';
import { Draggable } from 'gsap/Draggable';
import { InertiaPlugin } from 'gsap/InertiaPlugin';
import { EASE } from '../core/eases';
import { store } from '../core/store';

gsap.registerPlugin(Draggable, InertiaPlugin);

/** how far the visitor has rolled the project crown (radians), drawn by the rendered crown */
export const crownRoll = { angle: 0 };
/** degrees of crown per pixel of drag */
const ROLL = 1.3;
const RAD = Math.PI / 180;

export interface CrownOptions {
  el: HTMLElement;
  /** degrees between detents (0 = free) */
  detent?: number;
  /** called with the rotation delta in degrees (clockwise positive) */
  onTurn: (deltaDeg: number, source: 'drag' | 'key' | 'inertia') => void;
  /** keyboard step in degrees */
  keyStep?: number;
  /** also roll the rendered crown (where nothing in the simulation turns it) */
  rolls?: boolean;
  /** hold Space to turn continuously (deg/s) */
  holdSpeed?: number;
}

export function knurl(el: Element, teeth = 44) {
  const g = el.querySelector('[data-knurl]');
  if (!g) return;
  let s = '';
  for (let i = 0; i < teeth; i++) {
    s += `<rect x="-2.1" y="-50" width="4.2" height="13" rx="1.2" transform="rotate(${((i / teeth) * 360).toFixed(2)})"/>`;
  }
  g.innerHTML = s;
}

export function crownControl(o: CrownOptions) {
  knurl(o.el);
  const svg = o.el.querySelector('svg')!;
  let last = 0;
  const detent = o.detent ?? 0;
  const vibrate = (ms: number) => {
    if ('vibrate' in navigator && matchMedia('(pointer: coarse)').matches) navigator.vibrate(ms);
  };
  const roll = (deg: number) => {
    if (o.rolls) crownRoll.angle += deg * RAD;
  };
  const roller = document.createElement('div');
  let lastY = 0;
  const emitRoll = (y: number, source: 'drag' | 'inertia') => {
    const d = (lastY - y) * ROLL;
    lastY = y;
    if (!d) return;
    roll(d);
    o.onTurn(d, source);
  };
  const [rollDrag] = Draggable.create(roller, {
    type: 'y',
    inertia: true,
    trigger: o.el,
    snap: detent ? { y: (v: number) => Math.round((v * ROLL) / detent) * (detent / ROLL) } : undefined,
    onPress() {
      lastY = this.y;
    },
    onDrag() {
      emitRoll(this.y, 'drag');
    },
    onThrowUpdate() {
      emitRoll(this.y, 'inertia');
    },
  });
  const [drag] = Draggable.create(svg, {
    type: 'rotation',
    inertia: true,
    trigger: o.el,
    snap: detent ? (v: number) => Math.round(v / detent) * detent : undefined,
    onPress() {
      last = this.rotation;
    },
    onDrag() {
      const d = this.rotation - last;
      last = this.rotation;
      if (d) o.onTurn(d, 'drag');
    },
    onThrowUpdate() {
      const d = this.rotation - last;
      last = this.rotation;
      if (d) o.onTurn(d, 'inertia');
    },
  });
  const syncMode = () => {
    const flat = store.get('backend') === 'none';
    drag.enabled(flat);
    rollDrag.enabled(!flat);
  };
  syncMode();
  store.on('backend', syncMode);
  const turnBy = (deg: number) => {
    if (o.rolls) {
      const to = crownRoll.angle + deg * RAD;
      if (store.still) crownRoll.angle = to;
      else gsap.to(crownRoll, { angle: to, duration: 0.22, ease: EASE.ratchet });
    }
    const r = (gsap.getProperty(svg, 'rotation') as number) + deg;
    gsap.to(svg, { rotation: r, duration: 0.22, ease: EASE.ratchet });
    drag.update();
    o.onTurn(deg, 'key');
    vibrate(6);
  };
  const step = o.keyStep ?? (detent || 30);
  let holding = 0;
  let holdT = 0;
  const hold = (t: number) => {
    const dt = holdT ? (t - holdT) / 1000 : 0;
    holdT = t;
    const deg = (o.holdSpeed ?? 360) * dt;
    if (deg) {
      gsap.set(svg, { rotation: (gsap.getProperty(svg, 'rotation') as number) + deg });
      roll(deg);
      o.onTurn(deg, 'key');
    }
    holding = requestAnimationFrame(hold);
  };
  o.el.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') turnBy(step);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') turnBy(-step);
    else if (e.key === 'PageUp') turnBy(step * 3);
    else if (e.key === 'PageDown') turnBy(-step * 3);
    else if (e.key === ' ' && o.holdSpeed) {
      if (!holding) {
        holdT = 0;
        holding = requestAnimationFrame(hold);
      }
    } else return;
    e.preventDefault();
  });
  o.el.addEventListener('keyup', (e) => {
    if (e.key === ' ' && holding) {
      cancelAnimationFrame(holding);
      holding = 0;
    }
  });
  o.el.addEventListener('blur', () => {
    if (holding) cancelAnimationFrame(holding);
    holding = 0;
  });
  return {
    vibrate,
    /** visually turn the crown without emitting */
    spin(deg: number) {
      gsap.set(svg, { rotation: (gsap.getProperty(svg, 'rotation') as number) + deg });
      drag.update();
    },
    kill() {
      drag.kill();
      rollDrag.kill();
    },
  };
}
