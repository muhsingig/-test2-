/**
 * Lenis smooth scroll on the gsap ticker, section tracking and the page's
 * power reserve. Scroll is energy: velocity feeds `scrollEnergy`, progress drains the reserve.
 */
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { store } from './store';
import { movement } from '../mechanics/sim';
import type { SectionId } from '../content/site';

let lenis: Lenis | null = null;
let sectionEls: HTMLElement[] = [];
const RESERVE_FLOOR = 0.06;

export const scroll = {
  get lenis() {
    return lenis;
  },
  init() {
    lenis = new Lenis({
      lerp: store.get('reducedMotion') ? 1 : 0.11,
      smoothWheel: !store.get('reducedMotion'),
      wheelMultiplier: 0.9,
      autoRaf: false,
    });
    gsap.ticker.add((t) => lenis?.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    store.on('reducedMotion', (r) => {
      if (lenis) lenis.options.lerp = r ? 1 : 0.11;
    });
    this.collect();
    lenis.on('scroll', () => this.measure());
    addEventListener('resize', () => this.measure());
    // winding the crown refills the reserve without any scrolling
    store.on('windBonus', () => this.measure());
    this.measure();
  },
  collect() {
    sectionEls = Array.from(document.querySelectorAll<HTMLElement>('[data-section]')).filter(
      (el) => el.offsetParent !== null || el.getClientRects().length > 0,
    );
  },
  measure() {
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const y = lenis ? lenis.scroll : scrollY;
    const p = Math.min(1, Math.max(0, y / max));
    store.set('progress', p);
    if (store.get('route').name === 'home') {
      if (!store.get('wound'))
        store.set('powerReserve', Math.min(1, 1 - (1 - RESERVE_FLOOR) * p + store.get('windBonus')));
      // section = the one under the viewport's centre line
      const mid = innerHeight * 0.5;
      for (const el of sectionEls) {
        const r = el.getBoundingClientRect();
        if (r.top <= mid && r.bottom > mid) {
          store.set('section', el.dataset.section as SectionId);
          break;
        }
      }
    }
    const v = Math.abs(lenis?.velocity ?? 0);
    const e = Math.min(1, v / 60);
    if (e > store.get('scrollEnergy')) store.set('scrollEnergy', e);
    movement.scrollEnergy = Math.max(movement.scrollEnergy, e);
  },
  /** progress 0..1 of `el` scrolling through its own height minus one viewport (sticky tracks) */
  trackProgress(el: Element): number {
    const r = el.getBoundingClientRect();
    const span = Math.max(1, r.height - innerHeight);
    return Math.min(1, Math.max(0, -r.top / span));
  },
  goTo(target: string | HTMLElement | number, immediate = false) {
    const t = typeof target === 'string' ? document.getElementById(target) : target;
    if (t === null) return;
    if (lenis)
      lenis.scrollTo(t as HTMLElement | number, {
        immediate: immediate || store.get('reducedMotion'),
        duration: 1.6,
      });
    else if (typeof t === 'number') scrollTo(0, t);
    else t.scrollIntoView();
  },
  stop() {
    lenis?.stop();
  },
  start() {
    lenis?.start();
  },
  refresh() {
    this.collect();
    lenis?.resize();
    this.measure();
  },
};
