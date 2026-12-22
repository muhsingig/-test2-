/**
 * 05 Perpetual calendar — scroll through the section sets the calendar to each milestone in turn.
 * Crossing a milestone is a midnight: the date disc jumps (detent), the month and year discs follow
 * in cascade only if they are driven, the snap sounds. The list item becomes the current date.
 * Reduced motion: the aperture values crossfade.
 */
import { gsap } from 'gsap';
import { calendarCopy, timeline } from '../content/site';
import { store } from '../core/store';
import { scroll } from '../core/scroll';
import { loop } from '../core/loop';
import { EASE } from '../core/eases';
import { announce } from '../core/a11y';
import { audio } from '../audio/engine';
import { snap } from '../audio/voices/snap';
import { calendarState, milestoneDate, moonPhaseName } from './calendarState';

const MONTHS = calendarCopy.months;
const pad = (n: number) => String(n).padStart(2, '0');

export function initCalendar() {
  const section = document.getElementById('calendar');
  if (!section) return;
  const n = timeline.length;
  const sticky = section.querySelector<HTMLElement>('.s-cal__sticky')!;
  const mech = section.querySelector<HTMLElement>('[data-anchor="calendar"]')!;
  const list = section.querySelector<HTMLElement>('[data-cal-list]')!;
  const items = Array.from(section.querySelectorAll<HTMLLIElement>('[data-ms]'));
  // each aperture gets an inner value so the printed figure can move inside its window
  const aps = (['day', 'month', 'year'] as const).map((k) => {
    const el = section.querySelector<HTMLElement>(`[data-cal="${k}"]`)!;
    const v = document.createElement('span');
    v.className = 'cal-ap__v';
    v.textContent = el.textContent;
    el.textContent = '';
    el.append(v);
    return { key: k, el, v, target: v.textContent ?? '' };
  });

  // a real portrait, if one was supplied, is shown as a photograph only when there is no 3D world
  const img = section.querySelector<HTMLImageElement>('[data-portrait-img]');
  const syncImg = () => {
    if (img) img.hidden = store.get('backend') !== 'none';
  };
  store.on('backend', syncImg);
  syncImg();

  /**
   * Where the visitor is on the section's track: `p` is linear in scroll (unclamped), `run` the
   * scroll distance from 0 to 1. Wide layouts hold the whole stage (sticky); narrow ones let the copy
   * scroll by first and then hold the mechanism and the list.
   */
  const track = () => {
    const r = section.getBoundingClientRect();
    if (getComputedStyle(sticky).position === 'sticky') {
      const run = Math.max(1, r.height - innerHeight);
      return { p: -r.top / run, run };
    }
    // the held stage is the last grid row: its top is the stage's bottom minus that track
    const cs = getComputedStyle(sticky);
    const rows = cs.gridTemplateRows.split(' ').map(parseFloat);
    const top =
      sticky.getBoundingClientRect().bottom -
      (parseFloat(cs.paddingBottom) || 0) -
      (rows[rows.length - 1] || 0);
    const held = parseFloat(getComputedStyle(mech).top) || 0;
    const span = list.getBoundingClientRect().bottom - mech.getBoundingClientRect().top;
    const run = Math.max(1, r.bottom - top - span);
    return { p: (held - top) / run, run };
  };
  const yFor = (i: number) => {
    const { p, run } = track();
    return (scroll.lenis?.scroll ?? scrollY) + ((i + 0.5) / n - p) * run;
  };

  const setValue = (ap: (typeof aps)[number], text: string, delay: number, dir: number, animate: boolean) => {
    if (ap.target === text) return;
    ap.target = text;
    gsap.killTweensOf(ap.v);
    if (!animate || store.still) {
      ap.v.textContent = text;
      gsap.set(ap.v, { clearProps: 'all' });
      if (animate && store.get('reducedMotion'))
        gsap.fromTo(ap.v, { opacity: 0 }, { opacity: 1, duration: 0.35, delay, ease: 'none' });
      return;
    }
    // the printed figure leaves the window in one snap and the next one lands on the jumper
    gsap.to(ap.v, {
      yPercent: -110 * dir,
      duration: 0.07,
      delay,
      ease: 'none',
      onComplete: () => {
        ap.v.textContent = text;
        gsap.fromTo(ap.v, { yPercent: 110 * dir }, { yPercent: 0, duration: 0.32, ease: EASE.detent });
      },
    });
  };

  let current = -1;
  const show = (i: number, animate: boolean) => {
    const prev = current;
    current = i;
    calendarState.set(i);
    const m = timeline[i];
    items.forEach((li, k) => {
      li.classList.toggle('is-active', k === i);
      li.classList.toggle('is-past', k < i);
      if (k === i) li.setAttribute('aria-current', 'date');
      else li.removeAttribute('aria-current');
    });
    list.style.setProperty('--active', String(i));
    const dir = prev < 0 || i >= prev ? 1 : -1;
    // midnight cascade: date first, the month only if driven, then the year
    const before = prev < 0 ? null : timeline[prev];
    const monthMoves = !before || before.month !== m.month || before.year !== m.year;
    setValue(aps[0], pad(m.day), 0, dir, animate);
    setValue(aps[1], MONTHS[m.month - 1], monthMoves ? 0.07 : 0, dir, animate);
    setValue(aps[2], String(m.year), 0.14, dir, animate);
    if (animate) {
      if (audio.on && audio.voices) snap(audio.voices);
      const d = milestoneDate(i);
      announce(`${pad(m.day)} ${MONTHS[m.month - 1]} ${m.year}, ${moonPhaseName(d)}: ${m.title}`);
    }
  };

  // pointer convenience: a milestone can be clicked to set the calendar to it
  items.forEach((li, k) =>
    li.addEventListener('click', () => {
      if (store.get('route').name !== 'home') return;
      scroll.goTo(yFor(k));
    }),
  );

  loop.add(() => {
    if (store.get('route').name !== 'home') return;
    const r = section.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    const i = Math.max(0, Math.min(n - 1, Math.floor(track().p * n)));
    if (i !== current) show(i, current >= 0);
  });
  show(0, false);
}
