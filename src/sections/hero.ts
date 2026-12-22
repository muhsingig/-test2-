/** 01 Exploded view, DOM side: how far the watch is assembled, and the name dropping into place. */
import { gsap } from 'gsap';
import { store } from '../core/store';
import { loop } from '../core/loop';
import { scroll } from '../core/scroll';
import { EASE } from '../core/eases';
import { hero } from '../content/site';

export function initHero() {
  const section = document.getElementById('exploded');
  if (!section) return;
  const hint = section.querySelector<HTMLElement>('[data-assembly-hint]')!;
  const words = Array.from(section.querySelectorAll<HTMLElement>('.s-hero__word'));
  if (!store.get('reducedMotion')) gsap.set(words, { yPercent: 105 });
  store.on('ready', (r) => {
    if (!r) return;
    if (store.get('reducedMotion')) return;
    // each word drops into its aperture like a disc landing on its jumper
    gsap.to(words, { yPercent: 0, duration: 0.7, ease: EASE.detent, stagger: 0.125, delay: 0.15 });
  });
  loop.add(() => {
    if (store.get('route').name !== 'home') return;
    // reduced motion and the static drawing both show the movement assembled
    const drawn = store.get('backend') === 'none';
    const p = store.get('reducedMotion') || drawn ? 1 : scroll.trackProgress(section);
    store.set('assembly', p);
    const text = p >= 0.999 ? hero.assembled : hero.scrollHint;
    if (hint.textContent !== text) hint.textContent = text;
  });
}
