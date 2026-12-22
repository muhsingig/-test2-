/**
 * 03 Complications — the date-style project wheel. Scroll is the master: the crown, the arrow keys
 * and the list buttons scroll to a wheel position; crossing a position makes the wheel JUMP
 * (instantaneous, spring-loaded), the snap sounds, the card changes.
 */
import { gsap } from 'gsap';
import { featured } from '../content/site';
import { store } from '../core/store';
import { scroll } from '../core/scroll';
import { loop } from '../core/loop';
import { EASE } from '../core/eases';
import { announce } from '../core/a11y';
import { audio } from '../audio/engine';
import { snap } from '../audio/voices/snap';
import { crownControl } from '../ui/CrownControl';

export function initComplications() {
  const section = document.getElementById('complications');
  if (!section) return;
  const n = featured.length;
  const cards = Array.from(section.querySelectorAll<HTMLElement>('[data-cx-card]'));
  const dial = section.querySelector<HTMLAnchorElement>('[data-cx-dial]')!;
  const crownEl = section.querySelector<HTMLElement>('[data-cx-crown]')!;
  const listBtns = Array.from(section.querySelectorAll<HTMLButtonElement>('[data-cx-goto]'));

  const yFor = (i: number) => {
    const top = section.getBoundingClientRect().top + (scroll.lenis?.scroll ?? scrollY);
    const span = section.offsetHeight - innerHeight;
    return top + span * ((i + 0.5) / n);
  };
  const goto = (i: number) => {
    const j = Math.max(0, Math.min(n - 1, i));
    scroll.goTo(yFor(j));
  };

  let current = 0;
  const show = (i: number, animate: boolean) => {
    const prev = current;
    current = i;
    store.set('wheelIndex', i);
    const p = featured[i];
    dial.href = `/calibre/${p.slug}`;
    dial.setAttribute('aria-label', `Open the calibre sheet for ${p.client}, ${p.title}`);
    crownEl.setAttribute('aria-valuenow', String(i + 1));
    crownEl.setAttribute('aria-valuetext', `${i + 1} of ${n}: ${p.client}, ${p.title}`);
    listBtns.forEach((b, k) => b.setAttribute('aria-current', String(k === i)));
    const outCard = cards[prev];
    const inCard = cards[i];
    if (!animate || store.still) {
      cards.forEach((c, k) => {
        c.hidden = k !== i;
        gsap.set(c, { clearProps: 'all' });
      });
      if (animate && store.get('reducedMotion')) {
        // crossfade instead of a jump
        gsap.fromTo(inCard, { opacity: 0 }, { opacity: 1, duration: 0.35, ease: 'none' });
      }
    } else {
      // the printed disc jumps one position: outgoing slides out of the aperture in one snap,
      // incoming lands with the jumper's overshoot
      const dir = i > prev ? 1 : -1;
      gsap.killTweensOf([outCard, inCard]);
      gsap.to(outCard, {
        yPercent: -14 * dir,
        opacity: 0,
        duration: 0.09,
        ease: 'none',
        onComplete: () => {
          outCard.hidden = true;
          gsap.set(outCard, { clearProps: 'all' });
        },
      });
      inCard.hidden = false;
      gsap.fromTo(
        inCard,
        { yPercent: 14 * dir, opacity: 0 },
        { yPercent: 0, opacity: 1, duration: 0.5, delay: 0.08, ease: EASE.detent },
      );
    }
    if (animate) {
      if (audio.on && audio.voices) snap(audio.voices);
      crown.vibrate(12);
      announce(`${p.client}: ${p.title}`);
    }
  };

  let acc = 0;
  const crown = crownControl({
    el: crownEl,
    detent: 60,
    keyStep: 60,
    rolls: true,
    onTurn: (d, source) => {
      if (source === 'key') {
        goto(current + Math.sign(d));
        return;
      }
      acc += d;
      if (Math.abs(acc) >= 60) {
        const steps = Math.trunc(acc / 60);
        acc -= steps * 60;
        goto(current + steps);
      }
    },
  });
  listBtns.forEach((b, k) => b.addEventListener('click', () => goto(k)));

  loop.add(() => {
    if (store.get('route').name !== 'home') return;
    const p = scroll.trackProgress(section);
    const i = Math.max(0, Math.min(n - 1, Math.floor(p * n)));
    if (i !== current) show(i, true);
  });
  show(0, false);
}
