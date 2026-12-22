/** HUD: engraved section label, paper/velvet ink switching. */
import { gsap } from 'gsap';
import { calibreSheet, projects, sections, workshop } from '../content/site';
import { store } from '../core/store';
import { loop } from '../core/loop';
import { EASE } from '../core/eases';

export function initHud() {
  const idx = document.querySelector<HTMLElement>('[data-hud-index]')!;
  const lab = document.querySelector<HTMLElement>('[data-hud-label]')!;
  const set = (id: string, animate: boolean) => {
    const s = sections.find((x) => x.id === id);
    if (!s) return;
    if (!animate || store.still) {
      idx.textContent = s.index;
      lab.textContent = s.label;
      return;
    }
    // the label is a disc jumping to its next position in the aperture
    gsap.to([idx, lab], {
      yPercent: -110,
      duration: 0.14,
      ease: 'none',
      onComplete: () => {
        idx.textContent = s.index;
        lab.textContent = s.label;
        gsap.fromTo([idx, lab], { yPercent: 110 }, { yPercent: 0, duration: 0.42, ease: EASE.detent });
      },
    });
  };
  // on a case study the aperture shows that calibre's number instead of a home section
  const syncRoute = (animate: boolean) => {
    const r = store.get('route');
    if (r.name !== 'calibre') return set(store.get('section'), animate);
    const i = projects.findIndex((p) => p.slug === r.slug);
    idx.textContent = `${workshop.code}-${String(i + 1).padStart(2, '0')}`;
    lab.textContent = calibreSheet.label;
    markStop();
  };
  store.on('section', (s) => store.get('route').name === 'home' && set(s, true));
  const reserveStops = Array.from(document.querySelectorAll<HTMLElement>('[data-goto]'));
  const markStop = () => {
    const sec = store.get('section');
    const home = store.get('route').name === 'home';
    for (const a of reserveStops) a.setAttribute('aria-current', String(home && a.dataset.goto === sec));
  };
  markStop();
  store.on('section', markStop);
  syncRoute(false);
  store.on('route', () => {
    syncRoute(false);
    markStop();
  });

  // the aperture closes while the section's own label is on screen: never the same words twice
  const label = idx.parentElement!;
  const ownLabels = Array.from(document.querySelectorAll('[data-section] .eng-label:first-child'));
  const seen = new Set<Element>();
  const io = new IntersectionObserver(
    (es) => {
      for (const e of es) {
        if (e.isIntersecting) seen.add(e.target);
        else seen.delete(e.target);
      }
      label.classList.toggle('is-shut', seen.size > 0);
    },
    { rootMargin: '-64px 0px 0px 0px' },
  );
  for (const l of ownLabels) io.observe(l);

  // paper surfaces flip the HUD ink
  let onPaper = false;
  loop.add(() => {
    let paper = false;
    if (store.get('route').name === 'calibre') {
      const sheet = document.querySelector('.cs-sheet');
      if (sheet) paper = sheet.getBoundingClientRect().top < 40;
    }
    if (paper !== onPaper) {
      onPaper = paper;
      document.documentElement.classList.toggle('on-paper', paper);
    }
  });
}
