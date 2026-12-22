/**
 * 07 Wind the crown — the payoff. The movement is nearly let down; winding drives the real
 * keyless works (ratchet, click) in the simulation. At full wind the movement surges, the lights
 * drop and the lume reveals the call to action.
 */
import { gsap } from 'gsap';
import { contact, person } from '../content/site';
import { store } from '../core/store';
import { movement } from '../mechanics/sim';
import { RESERVE_PER_CROWN_TURN } from '../mechanics/mainspring';
import { audio } from '../audio/engine';
import { ratchet } from '../audio/voices/ratchet';
import { resonance } from '../audio/voices/resonance';
import { announce, focusWithoutScroll } from '../core/a11y';
import { crownControl } from '../ui/CrownControl';
import { loop } from '../core/loop';

export function initCrown() {
  const section = document.getElementById('crown');
  if (!section) return;
  const crownEl = section.querySelector<HTMLElement>('[data-cr-crown]')!;
  const value = section.querySelector<HTMLElement>('[data-cr-value]')!;
  const cta = section.querySelector<HTMLElement>('[data-cr-cta]')!;
  const button = section.querySelector<HTMLButtonElement>('[data-cr-button]')!;
  const timeEl = section.querySelector<HTMLElement>('[data-local-time]')!;

  const syncAria = () => {
    const r = Math.round(store.get('powerReserve') * 100);
    crownEl.setAttribute('aria-valuenow', String(r));
    crownEl.setAttribute(
      'aria-valuetext',
      `Power reserve ${r} percent${store.get('wound') ? ', fully wound' : ''}`,
    );
    value.textContent = String(r);
  };
  syncAria();
  store.on('powerReserve', syncAria);

  let lastAnnounced = 0;
  const wind = (deg: number) => {
    if (store.get('wound') || deg <= 0) return;
    const rad = (deg * Math.PI) / 180;
    const clicks = movement.spring.wind(rad);
    store.set('windBonus', Math.min(1, store.get('windBonus') + (deg / 360) * RESERVE_PER_CROWN_TURN));
    if (clicks > 0) {
      if (audio.on && audio.voices) for (let i = 0; i < Math.min(clicks, 3); i++) ratchet(audio.voices, 0.9);
      crown.vibrate(4);
    }
    const r = store.get('powerReserve');
    const q = Math.floor(r * 4);
    if (q > lastAnnounced) {
      lastAnnounced = q;
      if (r < 1) announce(`Power reserve ${Math.round(r * 100)} percent`);
    }
    if (r >= 0.999) complete();
  };

  const crown = crownControl({ el: crownEl, onTurn: (d) => wind(d), keyStep: 45, holdSpeed: 420 });

  button.addEventListener('click', () => {
    // reduced motion: one press winds fully
    let guard = 0;
    while (!store.get('wound') && guard++ < 200) wind(30);
  });

  // keep the movement's mainspring in step with the site reserve
  loop.add(() => {
    if (!store.get('wound')) movement.setReserve(store.get('powerReserve'));
  });

  const complete = () => {
    if (store.get('wound')) return;
    store.set('wound', true);
    store.set('powerReserve', 1);
    movement.setReserve(1);
    movement.scrollEnergy = 1; // the surge
    document.documentElement.classList.add('is-wound');
    if (audio.on && audio.voices) resonance(audio.voices);
    crown.vibrate(30);
    cta.hidden = false;
    const still = store.get('reducedMotion');
    const tl = gsap.timeline();
    // 1. surge: the movement runs at full amplitude, lights up
    tl.to({}, { duration: still ? 0 : 1.1 });
    // 2. lights drop to black, the lume charges and glows
    tl.to(store, { duration: 0 }, '<');
    const lights = { v: 0 };
    tl.to(lights, {
      v: 1,
      duration: still ? 0.01 : 1.4,
      ease: 'none', // an overshooting ease would push the lights past black
      onUpdate: () => {
        store.set('lightsOut', lights.v);
        section.style.setProperty('--glow', lights.v.toFixed(3));
      },
    });
    tl.fromTo(
      cta.children,
      { opacity: 0 },
      { opacity: 1, duration: still ? 0.01 : 0.8, stagger: still ? 0 : 0.12, ease: 'none' },
      still ? 0 : '-=0.5',
    );
    announce(`${contact.cta} ${person.email}`);
    tl.call(() => focusWithoutScroll(cta.querySelector('h2')));
  };

  // copy email
  const copyBtn = section.querySelector<HTMLButtonElement>('[data-copy-email]')!;
  copyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(person.email);
      copyBtn.textContent = contact.copied;
      announce(contact.copied);
      setTimeout(() => (copyBtn.textContent = contact.copy), 2400);
    } catch {
      copyBtn.textContent = person.email;
    }
  });

  // live local time in the developer's city
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: person.timeZone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  let lastS = '';
  loop.add(() => {
    if (cta.hidden) return;
    const s = fmt.format(new Date());
    if (s !== lastS) timeEl.textContent = lastS = s;
  });
}
