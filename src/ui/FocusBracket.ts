/** The engraved focus bracket: four gilt corners that travel to the focused element. */
import { loop } from '../core/loop';

export function initFocusBracket() {
  const el = document.createElement('div');
  el.className = 'focus-bracket';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<i></i><i></i><i></i><i></i>';
  document.body.appendChild(el);
  document.documentElement.classList.add('has-bracket');
  let target: HTMLElement | null = null;
  document.addEventListener('focusin', (e) => {
    const t = e.target as HTMLElement;
    // headings and regions the page itself focuses (tabindex -1) are not controls: no bracket
    target = t.matches(':focus-visible:not([tabindex="-1"])') ? t : null;
    el.classList.toggle('is-on', !!target);
  });
  document.addEventListener('focusout', () => {
    target = null;
    el.classList.remove('is-on');
  });
  loop.add(() => {
    if (!target) return;
    const r = target.getBoundingClientRect();
    const pad = 6;
    el.style.transform = `translate(${r.left - pad}px, ${r.top - pad}px)`;
    el.style.width = `${r.width + pad * 2}px`;
    el.style.height = `${r.height + pad * 2}px`;
  });
}
