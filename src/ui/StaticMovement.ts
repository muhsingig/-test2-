/**
 * The designed static fallback for the hero: when there is no WebGPU/WebGL, the movement is shown as a
 * plan-view technical drawing generated from the same tooth-count graph as the 3D model. The wheels
 * still turn, driven by the simulation (still under reduced motion). SVG, so it is not a second canvas.
 */
import {
  PINION_PROFILE,
  WHEEL_PROFILE,
  circle,
  crossingWindows,
  escapeWheelOutline,
  pitchRadius,
  toSvgPath,
  toothedOutline,
  wheelOutline,
  type Vec2,
} from '../mechanics/gearGen';
import { CALIBRE_TRAIN } from '../mechanics/train';
import { movement } from '../mechanics/sim';
import { loop } from '../core/loop';
import { store } from '../core/store';
import { workshop } from '../content/site';

const NS = 'http://www.w3.org/2000/svg';
const deg = (r: number) => (r * 180) / Math.PI;
const f = (n: number) => n.toFixed(3);

/** `escapement` draws the same calibre close up on the escape wheel, without the notes */
export function mountStaticMovement(host: HTMLElement, view: 'plan' | 'escapement' = 'plan') {
  const train = movement.train;
  const c0 = train.arbors.get('centre')!;
  const pos = (id: string) => {
    const a = train.arbors.get(id)!;
    return { x: a.x - c0.x, y: a.y - c0.y };
  };
  const esc = pos('escape');
  const pa = CALIBRE_TRAIN.palletAngle;
  const pallet = {
    x: esc.x + CALIBRE_TRAIN.palletDistance * Math.cos(pa),
    y: esc.y + CALIBRE_TRAIN.palletDistance * Math.sin(pa),
  };
  const balance = {
    x: pallet.x + CALIBRE_TRAIN.balanceDistance * Math.cos(pa),
    y: pallet.y + CALIBRE_TRAIN.balanceDistance * Math.sin(pa),
  };
  const R = 14.2;
  const P = (pts: Vec2[]) => toSvgPath({ outer: pts, holes: [] });

  // every arbor in its own group, rotated by the sim; y is flipped by toSvgPath
  const spinning: { el: SVGGElement; id: string; x: number; y: number }[] = [];
  let body = '';
  let rotors = '';
  const centreLine = (x: number, y: number, r: number) =>
    `<path class="sm-axis" d="M${f(x - r)} ${f(-y)}H${f(x + r)}M${f(x)} ${f(-y - r)}V${f(-y + r)}"/>`;

  // plate, bridges' outline and the balance recess
  body += `<circle class="sm-plate" r="${R}"/><circle class="sm-plate sm-plate--in" r="${R - 0.7}"/>`;
  body += `<circle class="sm-dash" cx="${f(balance.x)}" cy="${f(-balance.y)}" r="4.9"/>`;
  const barrel = pos('barrel');
  body += `<circle class="sm-dash" cx="${f(barrel.x)}" cy="${f(-barrel.y)}" r="${f(pitchRadius(84, 0.12) + 0.9)}"/>`;

  const gear = (id: string, d: string, cls: string) => {
    const p = pos(id);
    rotors += `<g data-arbor="${id}" transform="translate(${f(p.x)} ${f(-p.y)})"><path class="${cls}" d="${d}"/></g>`;
  };
  // barrel (drum with toothed rim)
  const bw = wheelOutline({
    tooth: { z: 84, m: 0.12, ...WHEEL_PROFILE },
    crossings: { arms: 5, rim: 0.6, hub: 1.2, armWidthHub: 0.9, armWidthRim: 0.6, sweep: 0.4 },
    arbor: 0.35,
    res: 3,
  });
  gear('barrel', toSvgPath(bw), 'sm-gilt');
  for (const spec of [
    { id: 'centre', arms: 4 },
    { id: 'third', arms: 4 },
    { id: 'fourth', arms: 5 },
  ]) {
    const a = train.arbors.get(spec.id)!;
    const w = a.gears.wheel;
    const r = pitchRadius(w.z, w.m);
    const rf = r - WHEEL_PROFILE.hf * w.m;
    const o = wheelOutline({
      tooth: { z: w.z, m: w.m, ...WHEEL_PROFILE },
      crossings: {
        arms: spec.arms,
        rim: Math.max(0.28, rf * 0.11),
        hub: Math.max(0.35, r * 0.16),
        armWidthHub: r * 0.11,
        armWidthRim: r * 0.07,
        sweep: 0.18,
      },
      arbor: 0.12,
      res: 3,
    });
    const pn = a.gears.pinion;
    gear(spec.id, toSvgPath(o) + P(toothedOutline({ z: pn.z, m: pn.m, ...PINION_PROFILE }, 3)), 'sm-gilt');
  }
  gear(
    'escape',
    toSvgPath({
      outer: escapeWheelOutline(20, 2.0, 1.42, 3),
      holes: crossingWindows({ arms: 4, rim: 0.22, hub: 0.32, armWidthHub: 0.2, armWidthRim: 0.14 }, 1.2, 8),
    }),
    'sm-steel',
  );

  // pallet fork and balance (static outlines; the balance rim swings)
  const fork = [
    [0, 0],
    [CALIBRE_TRAIN.balanceDistance - 0.9, 0],
  ].map(([x, y]) => [
    pallet.x + x * Math.cos(pa) - y * Math.sin(pa),
    pallet.y + x * Math.sin(pa) + y * Math.cos(pa),
  ]);
  body += `<path class="sm-steel" d="M${f(fork[0][0])} ${f(-fork[0][1])}L${f(fork[1][0])} ${f(-fork[1][1])}"/>`;
  body += `<circle class="sm-ruby" cx="${f(pallet.x)}" cy="${f(-pallet.y)}" r="0.32"/>`;
  rotors += `<g data-balance transform="translate(${f(balance.x)} ${f(-balance.y)})"><path class="sm-gilt" d="${toSvgPath(
    {
      outer: circle(4.0, 96),
      holes: crossingWindows(
        { arms: 3, rim: 0.01, hub: 0.45, armWidthHub: 0.34, armWidthRim: 0.26 },
        3.97,
        8,
      ),
    },
  )}"/><path class="sm-blued" d="${hairspring()}"/></g>`;

  // jewels and centre lines
  for (const id of ['centre', 'third', 'fourth', 'escape']) {
    const p = pos(id);
    body += `<circle class="sm-ruby" cx="${f(p.x)}" cy="${f(-p.y)}" r="0.42"/>`;
  }
  let axes = '';
  for (const id of ['barrel', 'centre', 'third', 'fourth', 'escape']) {
    const p = pos(id);
    axes += centreLine(p.x, p.y, id === 'barrel' ? 6.2 : 1.9);
  }
  axes += centreLine(balance.x, balance.y, 5.4) + centreLine(pallet.x, pallet.y, 1.2);

  // leaders: tooth counts and modules, as on a calibre drawing
  const note = (id: string, dx: number, dy: number, text: string, anchor: 'start' | 'end' = 'start') => {
    const p = id === 'balance' ? balance : pos(id);
    const x2 = p.x + dx;
    const y2 = p.y + dy;
    return `<path class="sm-leader" d="M${f(p.x)} ${f(-p.y)}L${f(x2)} ${f(-y2)}H${f(x2 + (anchor === 'start' ? 3.2 : -3.2))}"/><text class="sm-note" x="${f(x2 + (anchor === 'start' ? 0.3 : -0.3))}" y="${f(-y2 - 0.35)}" text-anchor="${anchor}">${text}</text>`;
  };
  const notes =
    note('barrel', -8.4, 7.6, 'BARREL z84 m0.12', 'end') +
    note('centre', -11.5, 2.4, 'CENTRE z80 m0.09', 'end') +
    note('third', 10.6, 6.4, 'THIRD z75 m0.08') +
    note('fourth', 8.2, 3.6, 'FOURTH z84 m0.07') +
    note('escape', 9.6, -5.4, 'ESCAPE z20 · 4 Hz') +
    note('balance', -9.6, -5.6, 'BALANCE Ø8.0 · 28 800 vph', 'end');

  const svg = document.createElementNS(NS, 'svg');
  const close = view === 'escapement';
  svg.setAttribute('viewBox', close ? `${f(esc.x - 6)} ${f(-esc.y - 4)} 13 13` : '-25 -19 50 38');
  svg.setAttribute('class', close ? 'static-movement static-movement--close' : 'static-movement');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.innerHTML = `<g class="sm-body">${axes}${body}${rotors}${close ? '' : notes}</g>${
    close
      ? ''
      : `<text class="sm-title" x="19" y="18" text-anchor="end">${workshop.calibre.toUpperCase()} · BRIDGES REMOVED</text>`
  }`;
  host.append(svg);

  for (const el of svg.querySelectorAll<SVGGElement>('[data-arbor]')) {
    const id = el.dataset.arbor!;
    const p = pos(id);
    spinning.push({ el, id, x: p.x, y: p.y });
  }
  const bal = svg.querySelector<SVGGElement>('[data-balance]')!;

  let visible = true;
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(svg);
  loop.add(() => {
    if (!visible || store.get('backend') !== 'none') return;
    for (const s of spinning) {
      // SVG y is down, so a counter-clockwise movement angle is a negative SVG rotation
      s.el.setAttribute(
        'transform',
        `translate(${f(s.x)} ${f(-s.y)}) rotate(${(-deg(movement.arborAngle(s.id))).toFixed(2)})`,
      );
    }
    bal.setAttribute(
      'transform',
      `translate(${f(balance.x)} ${f(-balance.y)}) rotate(${(-deg(movement.balance.theta)).toFixed(2)})`,
    );
  });
}

/** Archimedean hairspring, 9 turns, as path data in balance-local coordinates (y down). */
function hairspring() {
  let d = '';
  const turns = 9;
  for (let i = 0; i <= turns * 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const r = 0.6 + (i / (turns * 48)) * 2.4;
    d += `${i ? 'L' : 'M'}${f(Math.cos(a) * r)} ${f(-Math.sin(a) * r)}`;
  }
  return d;
}
