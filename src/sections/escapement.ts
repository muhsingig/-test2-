/**
 * 02 Escapement — the manifesto is released one word per tick, locked to the movement's 4 Hz
 * oscillation (every second vibration). Reduced motion: all words at once (CSS).
 */
import { movement } from '../mechanics/sim';
import { store } from '../core/store';

export function initEscapement() {
  const section = document.getElementById('escapement');
  if (!section) return;
  const words = Array.from(section.querySelectorAll<HTMLElement>('[data-manifesto] .w'));
  let lit = 0;
  let inView = false;
  const sticky = section.querySelector('.s-esc__sticky')!;
  const io = new IntersectionObserver(
    ([e]) => {
      inView = e.isIntersecting && e.intersectionRatio > 0.45;
      // scrolled past: everything above the fold has been released
      if (!e.isIntersecting && e.boundingClientRect.top < 0) releaseAll();
    },
    { threshold: [0, 0.45, 1] },
  );
  io.observe(sticky);
  const releaseAll = () => {
    for (const w of words) w.classList.add('is-lit');
    lit = words.length;
  };
  let prev: HTMLElement | null = null;
  movement.onBeat((e) => {
    if (e.type !== 'drop' || e.pallet !== 'entry') return; // 4 Hz: one full oscillation
    if (!inView || lit >= words.length || store.get('reducedMotion')) return;
    prev?.classList.remove('is-tick');
    const w = words[lit++];
    w.classList.add('is-lit', 'is-tick');
    prev = w;
  });
  store.on('reducedMotion', (r) => r && releaseAll());
}
