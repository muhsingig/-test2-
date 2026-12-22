/**
 * Case study DOM. Sub-dials are registers: when one comes into view its hand is released and
 * sweeps to the value (settle), the ticks it passes are inked, and the figure counts up on the
 * ratchet. Enamel plaques are drawn as SVG guilloché (or the real cover when one exists) and catch
 * a light sweep. Reduced motion: every register reads its value at once.
 * Re-run on every calibre route (client-side navigation, back/forward, full refresh).
 */
import { gsap } from 'gsap';
import { router } from '../core/router';
import { store } from '../core/store';
import { EASE } from '../core/eases';
import { person, projectBySlug, projects, workshop, type Project } from '../content/site';
import { dialSvg, plaqueSvg } from '../scenes/calibre/plaqueSvg';

const SPAN = 300; // degrees of travel on a register
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];
const pad = (n: number) => String(n).padStart(2, '0');
let cleanup: (() => void) | null = null;

function arcPath(r: number, from: number, to: number) {
  const pt = (deg: number) => {
    const a = (deg * Math.PI) / 180;
    return `${(Math.sin(a) * r).toFixed(2)} ${(-Math.cos(a) * r).toFixed(2)}`;
  };
  return `M${pt(from)}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${pt(to)}`;
}

interface Register {
  el: HTMLElement;
  v: number;
  ticks: SVGLineElement[];
  count: HTMLElement | null;
  value: number;
  decimals: number;
}

function setupRegister(el: HTMLElement): Register {
  const v = Math.min(1, Math.max(0, parseFloat(el.style.getPropertyValue('--v')) || 0));
  const g = el.querySelector<SVGGElement>('.subdial__ticks')!;
  let s = '';
  for (let i = 0; i <= 30; i++) {
    const a = ((-SPAN / 2 + (i / 30) * SPAN) * Math.PI) / 180;
    const r1 = i % 5 === 0 ? 32 : 36.5;
    s += `<line data-u="${i / 30}" class="${i % 5 === 0 ? 'is-major' : ''}" x1="${(Math.sin(a) * r1).toFixed(2)}" y1="${(-Math.cos(a) * r1).toFixed(2)}" x2="${(Math.sin(a) * 41).toFixed(2)}" y2="${(-Math.cos(a) * 41).toFixed(2)}"/>`;
  }
  g.innerHTML = s;
  // the register track and the inked arc the hand leaves behind it
  const ns = 'http://www.w3.org/2000/svg';
  const track = document.createElementNS(ns, 'path');
  track.setAttribute('class', 'subdial__track');
  track.setAttribute('d', arcPath(46.5, -SPAN / 2, SPAN / 2));
  const arc = document.createElementNS(ns, 'path');
  arc.setAttribute('class', 'subdial__arc');
  arc.setAttribute('d', arcPath(46.5, -SPAN / 2, SPAN / 2));
  arc.setAttribute('pathLength', '1');
  g.before(track, arc);
  // the figure: the real value for assistive tech, a counting copy for the eye
  const b = el.querySelector<HTMLElement>('.subdial__value b');
  let count: HTMLElement | null = null;
  let value = 0;
  let decimals = 0;
  if (b) {
    const text = b.textContent ?? '';
    value = parseFloat(text.replace(/,/g, '')) || 0;
    decimals = (text.split('.')[1] ?? '').length;
    b.innerHTML = `<span class="sr-only">${text}</span><span class="subdial__count" aria-hidden="true" style="min-width:${text.length}ch">${text}</span>`;
    count = b.querySelector('.subdial__count');
  }
  return { el, v, ticks: Array.from(g.querySelectorAll('line')), count, value, decimals };
}

const figure = (v: number, decimals: number) =>
  v.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

function setHand(r: Register, h: number) {
  r.el.style.setProperty('--h', h.toFixed(4));
  for (const t of r.ticks) t.classList.toggle('is-past', Number(t.dataset.u) <= h + 1e-4);
}

function releaseRegister(r: Register, still: boolean, live: gsap.core.Tween[]) {
  r.el.classList.add('is-on');
  if (still) {
    setHand(r, r.v);
    if (r.count) r.count.textContent = figure(r.value, r.decimals);
    return;
  }
  const hand = { h: 0 };
  live.push(gsap.to(hand, { h: r.v, duration: 1.7, ease: EASE.settle, onUpdate: () => setHand(r, hand.h) }));
  if (r.count) {
    const n = { v: 0 };
    const out = r.count;
    live.push(
      gsap.to(n, {
        v: r.value,
        duration: 1.5,
        delay: 0.1,
        ease: EASE.ratchet,
        // the click holds the figure: it never reads past the measured value
        onUpdate: () => (out.textContent = figure(Math.min(r.value, n.v), r.decimals)),
      }),
    );
  }
}

function drawPlaques(view: HTMLElement, p: Project, number: string) {
  const cover = `calibres/${p.slug}/cover.jpg`;
  const real = typeof __REAL_ASSETS__ !== 'undefined' && __REAL_ASSETS__.includes(cover);
  view.querySelectorAll<HTMLElement>('.plaque__enamel[data-plaque]').forEach((el) => {
    const k = Number(el.dataset.plaque) || 0;
    if (real) {
      el.classList.add('plaque__enamel--photo');
      el.innerHTML = `<img src="/${cover}" alt="" loading="lazy" decoding="async" style="object-position:${[20, 50, 80][k % 3]}% 50%">`;
      return;
    }
    el.innerHTML = plaqueSvg({
      pattern: p.guillochePattern,
      hue: p.accentHue,
      seed: p.coverSeed,
      k,
      drawing: p.drawings?.[k],
      mark: `${workshop.code}-${number} · ${ROMAN[k] ?? k + 1}`,
      id: `pl-${p.slug}-${k}`,
    });
  });
}

function drawFallback(view: HTMLElement, p: Project, number: string) {
  const host = view.querySelector<HTMLElement>('.cs-hero__dial');
  if (!host || host.querySelector('.cs-hero__fallback')) return;
  host.innerHTML = dialSvg({
    pattern: p.guillochePattern,
    hue: p.accentHue,
    seed: p.coverSeed,
    client: p.client,
    code: `${workshop.code}-${number}`,
    workshop: `${workshop.short} · ${person.city.toUpperCase()}`,
    date: new Date(),
  });
}

function enhance() {
  const view = document.querySelector<HTMLElement>('[data-view="calibre"]');
  if (!view || view.dataset.enhanced) return;
  view.dataset.enhanced = '1';
  const p = projectBySlug(view.dataset.slug ?? '');
  if (!p) return;
  const number = pad(projects.indexOf(p) + 1);
  const offs: (() => void)[] = [];

  drawPlaques(view, p, number);
  if (store.get('backend') === 'none') drawFallback(view, p, number);
  else offs.push(store.on('backend', (b) => b === 'none' && drawFallback(view, p, number)));

  const registers = new Map<Element, Register>();
  const live: gsap.core.Tween[] = [];
  view.querySelectorAll<HTMLElement>('.subdial').forEach((el) => {
    const r = setupRegister(el);
    registers.set(el, r);
    el.classList.add('is-armed');
    setHand(r, 0);
    if (r.count) r.count.textContent = (0).toFixed(r.decimals);
  });
  const release = (el: Element) => {
    const r = registers.get(el);
    if (r) {
      releaseRegister(r, store.still, live);
    } else el.classList.add('is-on');
  };

  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        io.unobserve(e.target);
        release(e.target);
      }
    },
    { threshold: 0.45 },
  );
  view.querySelectorAll('.subdial, .plaque').forEach((el) => io.observe(el));
  // reduced motion switched on mid-read: everything reads at once
  offs.push(
    store.on('reducedMotion', (r) => {
      if (!r) return;
      for (const t of live) t.kill();
      registers.forEach((reg) => releaseRegister(reg, true, live));
      view.querySelectorAll('.plaque').forEach((el) => el.classList.add('is-on'));
    }),
  );
  // light catches a plaque again when the pointer turns it under the lamp
  const onEnter = (e: Event) => {
    const li = (e.target as Element).closest('.plaque');
    if (!li || store.still || !li.classList.contains('is-on')) return;
    li.classList.remove('is-on');
    void (li as HTMLElement).offsetWidth;
    li.classList.add('is-on');
  };
  view.addEventListener('pointerenter', onEnter, true);

  cleanup = () => {
    io.disconnect();
    for (const off of offs) off();
    view.removeEventListener('pointerenter', onEnter, true);
    for (const t of live) t.kill();
    cleanup = null;
  };
}

export function initCalibreSheet() {
  router.on((r) => {
    cleanup?.();
    if (r.name === 'calibre') requestAnimationFrame(enhance);
  });
  if (store.get('route').name === 'calibre') requestAnimationFrame(enhance);
}
