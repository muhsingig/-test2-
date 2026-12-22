/** Accessibility helpers: polite announcer, reduced-motion wiring, focus management. */
import { store } from './store';

let live: HTMLElement | null = null;

export function announce(text: string) {
  live ??= document.getElementById('announcer');
  if (!live) return;
  live.textContent = '';
  // next frame so repeated identical messages are still announced
  requestAnimationFrame(() => {
    if (live) live.textContent = text;
  });
}

export function initA11y() {
  const mq = matchMedia('(prefers-reduced-motion: reduce)');
  const apply = () =>
    store.set('reducedMotion', mq.matches || new URLSearchParams(location.search).has('reduced'));
  apply();
  mq.addEventListener('change', apply);
  const syncClass = () => {
    document.documentElement.classList.toggle('is-still', store.still);
    document.documentElement.classList.toggle('is-reduced', store.get('reducedMotion'));
  };
  syncClass();
  store.on('reducedMotion', syncClass);
  store.on('motionPaused', syncClass);
}

/** Move focus to an element without scrolling the page twice. */
export function focusWithoutScroll(el: HTMLElement | null) {
  if (!el) return;
  if (!el.hasAttribute('tabindex') && !/^(A|BUTTON|INPUT|SELECT|TEXTAREA)$/.test(el.tagName))
    el.tabIndex = -1;
  el.focus({ preventScroll: true });
}
