/**
 * The rest of the static fallback (the hero drawing is StaticMovement.ts): the project dial and the
 * house dial, the escapement, the archive's parts and the engraved portrait, all drawn as SVG from the
 * same data and tooth counts as the 3D scenes. Loaded only when there is no WebGPU or WebGL 2.
 */
import { featured, person, projects, workshop, type Project } from '../content/site';
import { store } from '../core/store';
import { drawPhoto, drawProfile } from '../materials/portraitArt';
import {
  PINION_PROFILE,
  WHEEL_PROFILE,
  circle,
  crossingWindows,
  toSvgPath,
  toothedOutline,
  wheelOutline,
} from '../mechanics/gearGen';
import { dialSvg, type DialSvgOptions } from '../scenes/calibre/plaqueSvg';
import { mountStaticMovement } from './StaticMovement';
import '../styles/static.css';

const TAU = Math.PI * 2;
const f = (v: number) => v.toFixed(2);

// ── dials ────────────────────────────────────────────────────────────────────────────────────

const dial = (id: string, o: Omit<DialSvgOptions, 'date' | 'workshop'>) =>
  dialSvg({
    ...o,
    workshop: `${workshop.short} · ${person.city.toUpperCase()}`,
    date: new Date(),
  }).replaceAll('cs-fb', id);

function dials() {
  const project = document.querySelector<HTMLElement>('[data-anchor="dial"]');
  const house = document.querySelector<HTMLElement>('[data-anchor="crown"]');
  const draw = () => {
    const p = featured[store.get('wheelIndex')] ?? featured[0];
    if (project)
      project.innerHTML = dial('st-dial', {
        pattern: p.guillochePattern,
        hue: p.accentHue,
        seed: p.coverSeed,
        client: p.client,
        code: `${workshop.code}-${String(projects.indexOf(p) + 1).padStart(2, '0')}`,
      });
    if (house)
      house.innerHTML = dial('st-house', {
        pattern: 'barleycorn',
        hue: 215,
        seed: 1,
        client: workshop.short,
        code: workshop.code,
      });
  };
  draw();
  store.on('wheelIndex', draw);
  setInterval(draw, 60_000); // the hands are set to the visitor's time once a minute
}

// ── the archive's parts, one drawing per kind (−10…10) ───────────────────────────────────────

const path = (d: string, cls = 'gilt') => `<path class="sp-${cls}" d="${d}"/>`;
const disc = (x: number, y: number, r: number, cls: string) =>
  `<circle class="sp-${cls}" cx="${x}" cy="${y}" r="${r}"/>`;
const spiral = (turns: number, r0: number, r1: number) => {
  const k = turns * 40;
  return Array.from({ length: k + 1 }, (_, i) => {
    const a = (i / 40) * TAU;
    const r = r0 + ((r1 - r0) * i) / k;
    return `${i ? 'L' : 'M'}${f(Math.cos(a) * r)} ${f(Math.sin(a) * r)}`;
  }).join('');
};
const slotted = (x: number, y: number, r: number, a: number) => {
  const c = Math.cos(a) * r * 0.8;
  const s = Math.sin(a) * r * 0.8;
  return disc(x, y, r, 'blued') + path(`M${f(x - c)} ${f(y - s)}L${f(x + c)} ${f(y + s)}`, 'line');
};
const PARTS: Record<Project['part'], () => string> = {
  wheel: () =>
    path(
      toSvgPath(
        wheelOutline({
          tooth: { z: 60, m: 0.27, ...WHEEL_PROFILE },
          crossings: { arms: 4, rim: 1, hub: 1.5, armWidthHub: 1.1, armWidthRim: 0.7, sweep: 0.18 },
          arbor: 0.5,
          res: 3,
        }),
      ),
    ) + path(toSvgPath({ outer: toothedOutline({ z: 10, m: 0.24, ...PINION_PROFILE }, 3), holes: [] }), 'steel'),
  balance: () =>
    path(
      toSvgPath({
        outer: circle(8.4, 96),
        holes: crossingWindows({ arms: 3, rim: 0.1, hub: 1, armWidthHub: 0.8, armWidthRim: 0.6 }, 7.5, 8),
      }),
    ) + path(spiral(6, 1.1, 5.6), 'spring'),
  spring: () => path(spiral(8, 1, 8), 'steelline'),
  jewel: () =>
    path('M-8 0Q-7 -3 -3.6 -4.6Q0 -6.4 3.6 -4.6Q7 -3 8 0Q7 3 3.6 4.6Q0 6.4 -3.6 4.6Q-7 3 -8 0Z') +
    disc(0, 0, 3.1, 'ruby') +
    disc(0, 0, 1, 'hole') +
    slotted(-5.8, 0, 1.4, 0.5) +
    slotted(5.8, 0, 1.4, 1.2),
  screw: () =>
    path('M-3.4 -7H3.4V-4H1.5V7.4L0 8.6L-1.5 7.4V-4H-3.4Z', 'blued') +
    path(Array.from({ length: 9 }, (_, i) => `M-1.5 ${f(-2.6 + i * 1.1)}L1.5 ${f(-2.1 + i * 1.1)}`).join(''), 'line'),
  bridge: () =>
    path('M-8 -1Q-8.4 -5 -4.4 -5L4.6 -4.2Q8.4 -3.8 8 -0.4L7.4 3Q6.8 5.4 4 4.6L-5 3.4Q-7.8 3 -8 -1Z', 'steel') +
    path([-5, -2.5, 0, 2.5, 5].map((x) => `M${x - 0.8} ${x < -3 ? -4 : -4.4}Q${x + 0.8} 0 ${x - 0.4} 3.6`).join(''), 'line') +
    disc(1, 0, 1.3, 'ruby') +
    slotted(-5.6, -1, 1.4, 0.9) +
    slotted(5.8, 0.6, 1.4, 0.2),
  pallet: () =>
    path('M-1 -8Q0 -6.4 1 -8L1.4 -1.6L7.6 1.4L6.6 5L4.8 4.6L5.4 2.6L0 1.4L-5.4 2.6L-4.8 4.6L-6.6 5L-7.6 1.4L-1.4 -1.6Z', 'steel') +
    path('M-6.6 5L-4.8 4.6L-4.4 6.8L-5.9 7.2Z M6.6 5L4.8 4.6L4.4 6.8L5.9 7.2Z', 'ruby') +
    disc(0, 0, 0.9, 'ruby'),
  crown: () =>
    path('M-5 -8H5L5.6 -7V-2.6L5 -1.6H-5L-5.6 -2.6V-7Z M-1 -1.6H1V8.4H-1Z', 'steel') +
    path([-4, -2.4, -0.8, 0.8, 2.4, 4].map((x) => `M${x} -7.6V-2`).join(''), 'line'),
}; // prettier-ignore

function parts() {
  const art = (p: Project) =>
    `<svg class="static-part" viewBox="-13 -13 26 26" aria-hidden="true" focusable="false">${PARTS[p.part]()}</svg>`;
  for (const p of projects) {
    const slot = document.querySelector<HTMLElement>(`[data-pt-slot="${p.slug}"]`);
    if (slot) slot.innerHTML = art(p);
  }
  const loupe = document.querySelector<HTMLElement>('.pt-detail__loupe');
  const buttons = document.querySelectorAll<HTMLElement>('[data-pt-part]');
  const sync = () => {
    const on = Array.from(buttons).find((b) => b.getAttribute('aria-expanded') === 'true');
    const p = projects.find((x) => x.slug === on?.dataset.ptPart);
    if (loupe) loupe.innerHTML = p ? art(p) : '';
  };
  const mo = new MutationObserver(sync);
  for (const b of buttons) mo.observe(b, { attributeFilter: ['aria-expanded'] });
  sync();
}

// ── the portrait: parallel lines whose width follows the light ───────────────────────────────

function portrait() {
  const host = document.querySelector<HTMLElement>('[data-anchor="portrait"]');
  if (!host || host.querySelector('.static-portrait')) return;
  const N = 256;
  const LINES = 58;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const img = host.querySelector<HTMLImageElement>('img');
  if (img?.naturalWidth) drawPhoto(g, N, img);
  else drawProfile(g, N);
  const px = g.getImageData(0, 0, N, N).data;
  const pitch = 100 / LINES;
  let d = '';
  for (let i = 0; i < LINES; i++) {
    const y = (i + 0.5) * pitch;
    const top: string[] = [];
    const low: string[] = [];
    for (let x = 0; x <= 100; x += 1) {
      if (Math.hypot(x - 50, y - 50) > 47) continue;
      const k =
        (Math.min(N - 1, Math.round((y / 100) * N)) * N + Math.min(N - 1, Math.round((x / 100) * N))) * 4;
      const w = Math.max(0, px[k] / 255 - 0.1) * pitch * 0.46;
      const bow = ((x - 50) / 50) ** 2 * 1.2;
      top.push(`${x} ${f(y - w - bow)}`);
      low.unshift(`${x} ${f(y + w - bow)}`);
    }
    if (top.length > 1) d += `M${top.join('L')}L${low.join('L')}Z`;
  }
  host.insertAdjacentHTML(
    'beforeend',
    `<svg class="static-portrait" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><circle cx="50" cy="50" r="49"/><path d="${d}"/></svg>`,
  );
}

export function mountStaticSections() {
  dials();
  const esc = document.querySelector<HTMLElement>('[data-anchor="escapement"], .anchor--esc');
  if (esc) mountStaticMovement(esc, 'escapement');
  parts();
  portrait();
}
