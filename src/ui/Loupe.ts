/**
 * Loupe: hold Z (or long-press on touch) to inspect a circular region at 4× with its own focal
 * plane. The world reads `loupe` and renders the magnified view into the canvas; this module only
 * drives the state and the DOM rim.
 */
import { pointer } from './Cursor';
import { loop } from '../core/loop';

export const loupe = { active: false, x: 0, y: 0, radius: 120, zoom: 4, amount: 0 };

export function initLoupe() {
  const ring = document.querySelector<HTMLElement>('[data-loupe]');
  if (!ring) return;
  const set = (on: boolean) => {
    loupe.active = on;
    ring.classList.toggle('is-on', on);
  };
  addEventListener('keydown', (e) => {
    if ((e.key === 'z' || e.key === 'Z') && !e.repeat && !(e.target as Element).closest('input, textarea'))
      set(true);
  });
  addEventListener('keyup', (e) => {
    if (e.key === 'z' || e.key === 'Z') set(false);
  });
  addEventListener('blur', () => set(false));
  // long press on touch
  let timer = 0;
  let sx = 0;
  let sy = 0;
  addEventListener(
    'touchstart',
    (e) => {
      const t = e.touches[0];
      sx = t.clientX;
      sy = t.clientY;
      timer = window.setTimeout(() => {
        pointer.x = sx;
        pointer.y = sy - 90;
        set(true);
      }, 450);
    },
    { passive: true },
  );
  addEventListener(
    'touchmove',
    (e) => {
      const t = e.touches[0];
      if (loupe.active) {
        pointer.x = t.clientX;
        pointer.y = t.clientY - 90;
      } else if (Math.hypot(t.clientX - sx, t.clientY - sy) > 10) clearTimeout(timer);
    },
    { passive: true },
  );
  addEventListener('touchend', () => {
    clearTimeout(timer);
    set(false);
  });
  loop.add((dt) => {
    loupe.radius = Math.min(innerWidth, innerHeight) < 600 ? 90 : 120;
    loupe.x = pointer.x;
    loupe.y = pointer.y;
    loupe.amount += ((loupe.active ? 1 : 0) - loupe.amount) * (1 - Math.exp(-dt * 18));
    ring.style.width = ring.style.height = `${loupe.radius * 2}px`;
    ring.style.margin = `${-loupe.radius}px 0 0 ${-loupe.radius}px`;
    ring.style.translate = `${loupe.x}px ${loupe.y}px`;
  });
}
