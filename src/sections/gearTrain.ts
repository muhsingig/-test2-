/**
 * 05 GEAR TRAIN — the stack as one meshing train (DOM controller and mechanics of the section).
 *
 * The root wheel is driven by the movement: an idler from the fourth (seconds) wheel, 84 teeth,
 * so it steps with every vibration of the 4 Hz balance. Every other wheel follows through the
 * tooth-count graph of the layout. Each connected piece of the train ("component") can be spun by
 * hand; a wheel taken out of mesh (Enter/Space/click) slides up its arbor, and every wheel
 * downstream of it loses its drive. Projects built with a stopped tool stop.
 *
 * Angles: wheel i = phase_i + k_i·θ + off_i, with θ in root units (θ_main for the driven train,
 * a frozen θ per wheel elsewhere) and off_i a whole number of teeth once a wheel is in mesh.
 */
import { gsap } from 'gsap';
import { Draggable } from 'gsap/Draggable';
import { InertiaPlugin } from 'gsap/InertiaPlugin';
import { gearTrainCopy, projects, stack } from '../content/site';
import { breathe } from '../core/breathe';
import { store } from '../core/store';
import { loop } from '../core/loop';
import { EASE } from '../core/eases';
import { movement } from '../mechanics/sim';
import { CALIBRE_TRAIN } from '../mechanics/train';
import { circle, crossingWindows, PEER_PROFILE, toothedOutline, toSvgPath } from '../mechanics/gearGen';
import { layoutGearTrain, type GearLayout, type Orientation } from '../scenes/gearTrain/layout';
import { gearTrainState as S } from './gearTrainState';

gsap.registerPlugin(Draggable, InertiaPlugin);

const TAU = Math.PI * 2;
const DEG = 180 / Math.PI;
/** teeth of the fourth wheel that drives the root through an idler */
const FOURTH_TEETH = CALIBRE_TRAIN.arbors.find((a) => a.id === 'fourth')!.gears.wheel.z;

const layouts = new Map<Orientation, GearLayout>();
const layoutFor = (o: Orientation) => {
  let l = layouts.get(o);
  if (!l) layouts.set(o, (l = layoutGearTrain(stack, projects, o)));
  return l;
};

const listNames = (names: string[]) =>
  names.length <= 1
    ? (names[0] ?? '')
    : `${names.slice(0, -1).join(', ')} ${gearTrainCopy.and} ${names[names.length - 1]}`;

export function initGearTrain() {
  const section = document.getElementById('gear-train');
  const stage = section?.querySelector<HTMLElement>('[data-anchor="gear-train"]');
  if (!section || !stage) return;
  const twinsEl = stage.querySelector<HTMLElement>('[data-gt-twins]')!;
  const twins = stack.map((t) => section.querySelector<HTMLElement>(`[data-gt-twin="${t.id}"]`)!);
  const readout = section.querySelector<HTMLElement>('[data-gt-readout]')!;
  const hoverEl = section.querySelector<HTMLElement>('[data-gt-hover]')!;
  const projEls = projects.map((p) => {
    const li = section.querySelector<HTMLElement>(`[data-gt-project="${p.slug}"]`);
    return {
      p,
      li,
      hand: li?.querySelector<SVGLineElement>('[data-gt-hand]') ?? null,
      state: li?.querySelector<HTMLElement>('[data-gt-state]') ?? null,
      angle: 0,
      prev: 0,
      lead: 0,
      stopped: false,
    };
  });

  const n = stack.length;
  let L = layoutFor('landscape');
  const idx = new Map(stack.map((t, i) => [t.id, i]));
  const parentIdx = new Int32Array(n);
  const out = new Uint8Array(n);
  const th = new Float64Array(n);
  const off = Array.from({ length: n }, () => ({ v: 0 }));
  const lift = Array.from({ length: n }, () => ({ v: 0 }));
  let thetaMain = 0;
  let prevFourth = movement.arborAngle('fourth');

  S.angle = new Float64Array(n);
  S.lift = new Float32Array(n);
  S.driven = new Uint8Array(n).fill(1);

  // ── topology helpers ─────────────────────────────────────────────────────────────────
  const meshesUp = (i: number) => parentIdx[i] >= 0 && !out[i] && !out[parentIdx[i]];
  const compRoot = (i: number) => {
    let c = i;
    while (meshesUp(c)) c = parentIdx[c];
    return c;
  };
  const rootIdx = () => idx.get(L.rootId)!;
  const isDriven = (i: number) => !out[i] && compRoot(i) === rootIdx() && !out[rootIdx()];
  const members = (c: number) => {
    const res = [c];
    for (let q = 0; q < res.length; q++) {
      for (const id of L.byId.get(stack[res[q]].id)!.children) {
        const j = idx.get(id)!;
        if (meshesUp(j)) res.push(j);
      }
    }
    return res;
  };
  const gearOf = (i: number) => L.byId.get(stack[i].id)!;
  const theta = (i: number) => (S.driven[i] ? thetaMain : th[i]);
  const angleOf = (i: number) => {
    const g = gearOf(i);
    return g.phase + g.k * theta(i) + off[i].v;
  };
  const snapshot = () => {
    for (let i = 0; i < n; i++) th[i] = theta(i);
  };
  const refreshDriven = () => {
    for (let i = 0; i < n; i++) S.driven[i] = isDriven(i) ? 1 : 0;
  };

  /** turn wheel i (and everything meshing with it) by `d` radians of its own */
  const spin = (i: number, d: number) => {
    const dt = d / gearOf(i).k;
    if (S.driven[i]) thetaMain += dt;
    else for (const j of members(compRoot(i))) th[j] += dt;
  };

  // ── layout → DOM ──────────────────────────────────────────────────────────────────────
  let svg: SVGSVGElement | null = null;
  const svgGears: SVGGElement[] = [];
  const buildSvg = () => {
    svg?.remove();
    svgGears.length = 0;
    const ns = 'http://www.w3.org/2000/svg';
    svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 's-gt__svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.setAttribute('viewBox', `${-L.frame.w / 2} ${-L.frame.h / 2} ${L.frame.w} ${L.frame.h}`);
    for (const g of L.gears) {
      const rim = Math.max(0.12, g.rf * 0.12);
      const hub = Math.max(0.3, g.r * 0.17);
      const holes = [
        ...crossingWindows(
          { arms: g.arms, rim, hub, armWidthHub: g.r * 0.12, armWidthRim: g.r * 0.075, sweep: 0.22 },
          g.rf - rim,
          8,
        ),
        circle(0.12, 12).reverse(),
      ];
      const el = document.createElementNS(ns, 'g');
      const path = document.createElementNS(ns, 'path');
      path.setAttribute(
        'd',
        toSvgPath({ outer: toothedOutline({ z: g.z, m: g.m, ...PEER_PROFILE }, 4), holes }),
      );
      path.setAttribute('fill-rule', 'evenodd');
      el.appendChild(path);
      svg.appendChild(el);
      svgGears.push(el);
    }
    stage.insertBefore(svg, twinsEl);
  };

  const applyLayout = (next: GearLayout) => {
    L = next;
    for (const g of L.gears) parentIdx[g.index] = g.parent ? idx.get(g.parent)! : -1;
    // a new geometry is a fresh assembly: every wheel in mesh, phases from the new graph
    out.fill(0);
    thetaMain = 0;
    th.fill(0);
    for (let i = 0; i < n; i++) {
      gsap.killTweensOf([off[i], lift[i]]);
      off[i].v = 0;
      lift[i].v = 0;
    }
    refreshDriven();
    stage.dataset.gtOrientation = L.orientation;
    for (const g of L.gears) {
      const el = twins[g.index];
      if (!el) continue;
      el.style.left = `${(g.x / L.frame.w + 0.5) * 100}%`;
      el.style.top = `${(0.5 - g.y / L.frame.h) * 100}%`;
      el.style.width = `${((2 * g.ra) / L.frame.w) * 100}%`;
      el.style.height = `${((2 * g.ra) / L.frame.h) * 100}%`;
      el.style.setProperty('--hub', `${((g.r * 0.17 * 2) / (2 * g.ra)) * 100}%`);
      el.dataset.gtSize = g.weight >= 4 ? 'l' : g.weight >= 3 ? 'm' : 's';
    }
    for (const pe of projEls) {
      // the mini hand rides the fastest wheel of the project's stack
      let best = -1;
      for (const id of pe.p.stack) {
        const j = idx.get(id);
        if (j === undefined) continue;
        if (best < 0 || Math.abs(gearOf(j).k) > Math.abs(gearOf(best).k)) best = j;
      }
      pe.lead = best;
      pe.prev = best >= 0 ? angleOf(best) : 0;
    }
    if (svg) buildSvg();
    S.layout = L;
    S.version++;
    refreshState(false);
  };

  const pickOrientation = (): Orientation => {
    const r = stage.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.width / r.height < 1 ? 'portrait' : 'landscape';
  };

  // ── state → DOM ──────────────────────────────────────────────────────────────────────
  let lastToggled: number[] = [];
  const valueNow = (i: number) => {
    const deg = Math.round((((-angleOf(i) * DEG) % 360) + 360) % 360) % 360;
    twins[i]?.setAttribute('aria-valuenow', String(deg));
  };
  /** a hand spin turns the whole piece of train: every slider's value follows */
  const valuesNow = () => {
    for (let i = 0; i < n; i++) valueNow(i);
  };
  const refreshState = (announceChange: boolean) => {
    refreshDriven();
    for (let i = 0; i < n; i++) {
      const el = twins[i];
      if (!el) continue;
      const name = stack[i].name;
      const text = `${name}: ${out[i] ? gearTrainCopy.disengaged : S.driven[i] ? gearTrainCopy.engaged : gearTrainCopy.notDriven}`;
      el.setAttribute('aria-valuetext', text);
      el.classList.toggle('is-out', !!out[i]);
      el.classList.toggle('is-stopped', !out[i] && !S.driven[i]);
      valueNow(i);
    }
    let stoppedCount = 0;
    for (const pe of projEls) {
      const stopped = pe.p.stack.some((id) => {
        const j = idx.get(id);
        return j !== undefined && !S.driven[j];
      });
      pe.stopped = stopped;
      if (stopped) stoppedCount++;
      pe.li?.classList.toggle('is-stopped', stopped);
      if (pe.state) pe.state.textContent = stopped ? gearTrainCopy.stoppedState : gearTrainCopy.turning;
    }
    const outNow = lastToggled.filter((i) => out[i]);
    lastToggled = outNow;
    const text = outNow.length
      ? gearTrainCopy.stopped(listNames(outNow.map((i) => stack[i].name)), stoppedCount)
      : gearTrainCopy.allEngaged(stack.length);
    if (announceChange || readout.textContent !== text) readout.textContent = text;
  };

  const setHot = (i: number) => {
    S.hot = i;
    twins.forEach((el, k) => el?.classList.toggle('is-hot', k === i));
    hoverEl.textContent = i >= 0 ? `${stack[i].name} — ${stack[i].note}` : '';
  };

  // ── engagement (the clutch) ──────────────────────────────────────────────────────────
  const toggle = (i: number) => {
    snapshot();
    const reduced = store.get('reducedMotion');
    if (!out[i]) {
      out[i] = 1;
      lastToggled = [...lastToggled.filter((k) => k !== i), i];
    } else {
      out[i] = 0;
      lastToggled = lastToggled.filter((k) => k !== i);
      // the wheels that rejoin take the θ of the train they drop into, keep their visual angle,
      // and settle into the nearest tooth gap (each turns by less than half a tooth)
      const c = compRoot(i);
      const drivenNow = !out[rootIdx()] && c === rootIdx();
      const target = drivenNow ? thetaMain : th[c];
      for (const j of members(c)) {
        const g = gearOf(j);
        off[j].v += g.k * (th[j] - target);
        th[j] = target;
        const pitch = TAU / g.z;
        const to = Math.round(off[j].v / pitch) * pitch;
        gsap.killTweensOf(off[j]);
        if (reduced) off[j].v = to;
        else gsap.to(off[j], { v: to, duration: 0.42, ease: EASE.detent });
      }
    }
    gsap.killTweensOf(lift[i]);
    if (reduced) lift[i].v = out[i];
    else gsap.to(lift[i], { v: out[i], duration: out[i] ? 0.5 : 0.42, ease: EASE.detent });
    refreshState(true);
  };

  // ── input ─────────────────────────────────────────────────────────────────────────────
  const coarse = matchMedia('(pointer: coarse)');
  let focused = -1;
  const makeDraggable = (i: number) => {
    const el = twins[i];
    if (!el) return;
    const rotor = document.createElement('span');
    rotor.className = 'gt-twin__rotor';
    rotor.setAttribute('aria-hidden', 'true');
    el.prepend(rotor);
    let last = 0;
    Draggable.create(rotor, {
      type: 'rotation',
      trigger: el,
      inertia: true,
      onPress() {
        this.vars.inertia = !store.get('reducedMotion');
        last = this.rotation;
        setHot(i);
      },
      onDrag() {
        const d = this.rotation - last;
        last = this.rotation;
        if (d) spin(i, -d / DEG);
      },
      onThrowUpdate() {
        const d = this.rotation - last;
        last = this.rotation;
        if (d) spin(i, -d / DEG);
      },
      onRelease() {
        valuesNow();
      },
      onThrowComplete() {
        valuesNow();
      },
      onClick() {
        toggle(i);
      },
    });
    // on touch, a vertical swipe still scrolls the page; a sideways swipe spins the wheel
    const touchAction = () => {
      const v = coarse.matches ? 'pan-y' : 'none';
      el.style.touchAction = v;
      rotor.style.touchAction = v;
    };
    touchAction();
    coarse.addEventListener('change', touchAction);
    el.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse') setHot(i);
    });
    el.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'mouse') setHot(focused);
    });
    el.addEventListener('focus', () => {
      focused = i;
      setHot(i);
    });
    el.addEventListener('blur', () => {
      focused = -1;
      setHot(-1);
    });
    const keyProxy = { v: 0 };
    el.addEventListener('keydown', (e) => {
      let teeth: number;
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') teeth = 1;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') teeth = -1;
      else if (e.key === 'PageUp') teeth = 5;
      else if (e.key === 'PageDown') teeth = -5;
      else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (!e.repeat) toggle(i);
        return;
      } else return;
      e.preventDefault();
      // one tooth, clockwise for right/up
      const d = (-teeth * TAU) / gearOf(i).z;
      if (store.get('reducedMotion')) {
        spin(i, d);
        valuesNow();
        return;
      }
      gsap.killTweensOf(keyProxy);
      keyProxy.v = 0;
      let prev = 0;
      gsap.to(keyProxy, {
        v: d,
        duration: 0.26,
        ease: EASE.detent,
        onUpdate: () => {
          spin(i, keyProxy.v - prev);
          prev = keyProxy.v;
        },
        onComplete: valuesNow,
      });
    });
  };
  void (async () => {
    for (let i = 0; i < stack.length; i++) {
      await breathe();
      makeDraggable(i);
    }
  })();

  // ── frame ─────────────────────────────────────────────────────────────────────────────
  let inView = false;
  new IntersectionObserver(([e]) => (inView = e.isIntersecting), { rootMargin: '25% 0px' }).observe(section);

  const frame = () => {
    // the movement drives the root through an idler from the fourth wheel: it steps at 4 Hz
    const fourth = movement.arborAngle('fourth');
    const dF = fourth - prevFourth;
    prevFourth = fourth;
    if (!store.still) thetaMain += (dF * FOURTH_TEETH) / gearOf(rootIdx()).z;
    for (let i = 0; i < n; i++) {
      S.angle[i] = angleOf(i);
      S.lift[i] = lift[i].v;
    }
    for (const pe of projEls) {
      if (pe.lead < 0) continue;
      const a = S.angle[pe.lead];
      if (!pe.stopped) pe.angle += a - pe.prev;
      pe.prev = a;
    }
    if (!inView || store.get('route').name !== 'home') return;
    for (const pe of projEls) pe.hand?.setAttribute('transform', `rotate(${(-pe.angle * DEG).toFixed(2)})`);
    const noWorld = document.documentElement.classList.contains('no-world');
    if (noWorld && !svg) buildSvg();
    if (svg && noWorld) {
      for (const g of L.gears) {
        const el = svgGears[g.index];
        const s = 1 + S.lift[g.index] * 0.05;
        el.setAttribute(
          'transform',
          `translate(${g.x.toFixed(4)} ${(-g.y).toFixed(4)}) rotate(${(-S.angle[g.index] * DEG).toFixed(3)}) scale(${s.toFixed(4)})`,
        );
        el.classList.toggle('is-out', !!out[g.index]);
      }
    }
  };
  loop.add(frame);

  // pick the orientation the stage was designed for at this width
  let pending = 0;
  const onResize = () => {
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(() => {
      const o = pickOrientation();
      if (o !== L.orientation) applyLayout(layoutFor(o));
    });
  };
  addEventListener('resize', onResize);
  applyLayout(layoutFor(pickOrientation()));
}
