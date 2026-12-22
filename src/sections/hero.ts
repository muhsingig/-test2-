/** 01 Exploded view — DOM side: assembly progress, readout, role words. */
import { gsap } from 'gsap';
import { store } from '../core/store';
import { loop } from '../core/loop';
import { scroll } from '../core/scroll';
import { EASE } from '../core/eases';
import { hero } from '../content/site';

/** Assembly operations in watchmaking order, with the fraction of the track at which each ends. */
export const ASSEMBLY_STEPS = [
  { label: 'Exploded', end: 0.06 },
  { label: 'Main plate', end: 0.14 },
  { label: 'Jewelling', end: 0.26 },
  { label: 'Barrel', end: 0.36 },
  { label: 'Going train', end: 0.5 },
  { label: 'Bridges', end: 0.64 },
  { label: 'Screws driven', end: 0.74 },
  { label: 'Escapement', end: 0.82 },
  { label: 'Balance', end: 0.9 },
  { label: 'Engraving', end: 1 },
] as const;

/** the point of the assembly (0..1) at which each part of the model is home; filled in by the 3D scene */
export const heroReadout: { placedAt: number[] } = { placedAt: [] };
/** parts in the AR-01 model (scenes/movement/model.ts), for the readout when it is drawn, not rendered */
const MOVEMENT_PARTS = 32;

export function initHero() {
  const section = document.getElementById('exploded');
  if (!section) return;
  const count = section.querySelector<HTMLElement>('[data-assembly-count]')!;
  const total = section.querySelector<HTMLElement>('[data-assembly-total]')!;
  const step = section.querySelector<HTMLElement>('[data-assembly-step]')!;
  const hint = section.querySelector<HTMLElement>('[data-assembly-hint]')!;
  const words = Array.from(section.querySelectorAll<HTMLElement>('.s-hero__word'));
  if (!store.get('reducedMotion')) gsap.set(words, { yPercent: 105 });
  store.on('ready', (r) => {
    if (!r) return;
    if (store.get('reducedMotion')) return;
    // each word drops into its aperture like a disc landing on its jumper
    gsap.to(words, { yPercent: 0, duration: 0.7, ease: EASE.detent, stagger: 0.125, delay: 0.15 });
  });
  let lastStep = '';
  loop.add(() => {
    if (store.get('route').name !== 'home') return;
    // reduced motion and the static drawing both show the movement assembled
    const drawn = store.get('backend') === 'none';
    const p = store.get('reducedMotion') || drawn ? 1 : scroll.trackProgress(section);
    store.set('assembly', p);
    const s = ASSEMBLY_STEPS.find((x) => p <= x.end) ?? ASSEMBLY_STEPS[ASSEMBLY_STEPS.length - 1];
    if (s.label !== lastStep) {
      lastStep = s.label;
      step.textContent = s.label;
    }
    const pad = (n: number) => String(n).padStart(2, '0');
    const { placedAt } = heroReadout;
    total.textContent = pad(drawn ? MOVEMENT_PARTS : placedAt.length);
    count.textContent = pad(drawn ? MOVEMENT_PARTS : placedAt.filter((t) => p >= t).length);
    hint.textContent = p >= 0.999 ? hero.assembled : hero.scrollHint;
  });
}
