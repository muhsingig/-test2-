/** Vertical power reserve gauge: hand = page reserve; stops are clickable navigation. */
import { store } from '../core/store';
import { scroll } from '../core/scroll';
import { router } from '../core/router';

export function initPowerReserve() {
  const nav = document.querySelector<HTMLElement>('.reserve')!;
  const val = document.querySelector<HTMLElement>('[data-reserve-value]')!;
  const draw = (r: number) => {
    nav.style.setProperty('--reserve', r.toFixed(4));
    val.textContent = String(Math.round(r * 100));
  };
  draw(store.get('powerReserve'));
  store.on('powerReserve', draw);
  // the gauge's stops and the links in the HUD all scroll to a section
  document.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('[data-goto]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const id = a.dataset.goto!;
    const go = () => {
      scroll.goTo(id);
      const el = document.getElementById(id);
      el?.querySelector<HTMLElement>('h1, h2')?.focus({ preventScroll: true });
    };
    if (store.get('route').name !== 'home') {
      router.navigate('/');
      requestAnimationFrame(() => requestAnimationFrame(go));
    } else go();
  });
  // headings receive programmatic focus when jumped to
  document
    .querySelectorAll<HTMLElement>('[data-section] h1, [data-section] h2')
    .forEach((h) => (h.tabIndex = -1));
}
