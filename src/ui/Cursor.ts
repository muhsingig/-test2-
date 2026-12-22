/** Watchmaker's tweezers: open over interactive elements, pinch on press. Hidden on touch. */
import { store } from '../core/store';
import { loop } from '../core/loop';

export const pointer = { x: innerWidth / 2, y: innerHeight / 2, down: false, inside: false };

export function initCursor() {
  const el = document.querySelector<HTMLElement>('[data-cursor]');
  if (!el) return;
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const enable = () =>
    document.documentElement.classList.toggle('has-cursor', fine.matches && !store.get('touch'));
  enable();
  fine.addEventListener('change', enable);
  let x = pointer.x;
  let y = pointer.y;
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.inside = true;
    const hit = (e.target as Element).closest('a, button, [role="slider"], [data-grab]');
    el.classList.toggle('is-open', !!hit);
  });
  addEventListener('pointerdown', (e) => {
    pointer.down = true;
    if (e.pointerType === 'mouse') el.classList.add('is-pinch');
  });
  addEventListener('pointerup', () => {
    pointer.down = false;
    el.classList.remove('is-pinch');
  });
  document.documentElement.addEventListener('pointerleave', () => (pointer.inside = false));
  loop.add((dt) => {
    const k = store.still ? 1 : 1 - Math.exp(-dt * 38);
    x += (pointer.x - x) * k;
    y += (pointer.y - y) * k;
    // the tips (bottom of the svg) sit on the pointer; tilt with horizontal motion
    const tilt = Math.max(-12, Math.min(12, (pointer.x - x) * 0.4));
    el.style.transform = `translate(${x - 20}px, ${y - 120}px) rotate(${(-14 + tilt).toFixed(2)}deg)`;
  });
}
