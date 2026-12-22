/**
 * 07 Parts tray — DOM side: filter chips (GSAP Flip), picking a part up, the detail card on the
 * bench, keyboard and screen-reader behaviour. The 3D parts (scenes/PartsTray.ts) read
 * `trayState` every frame.
 */
import { gsap } from 'gsap';
import { Flip } from 'gsap/Flip';
import { partsTray, projects, techById, type Project } from '../content/site';
import { store } from '../core/store';
import { EASE } from '../core/eases';
import { announce, focusWithoutScroll } from '../core/a11y';
import { scroll } from '../core/scroll';
import { trayState } from './partsTrayState';

gsap.registerPlugin(Flip);

/** UI strings, from `partsTray` in content/site.ts */
const T = {
  open: partsTray.open,
  close: partsTray.close,
  stack: partsTray.stackLabel,
  role: partsTray.roleLabel,
  year: partsTray.yearLabel,
  category: partsTray.categoryLabel,
  all: partsTray.shownAll,
  some: partsTray.shownSome,
  closed: partsTray.closed,
};

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const pad = (n: number) => String(n).padStart(2, '0');

export function initPartsTray() {
  const section = document.getElementById('parts-tray');
  if (!section) return;
  const grid = section.querySelector<HTMLElement>('[data-pt-grid]')!;
  const chips = Array.from(section.querySelectorAll<HTMLButtonElement>('[data-pt-filter]'));
  const cells = Array.from(grid.querySelectorAll<HTMLElement>('[data-pt-cell]'));
  const buttons = Array.from(grid.querySelectorAll<HTMLButtonElement>('[data-pt-part]'));
  const detail = section.querySelector<HTMLElement>('[data-pt-detail]')!;
  const body = section.querySelector<HTMLElement>('[data-pt-body]')!;
  const emptyHtml = body.innerHTML;
  const cursor = document.querySelector<HTMLElement>('[data-cursor]');
  const narrow = matchMedia('(max-width: 900px)');

  for (const p of projects) trayState.shown.add(p.slug);
  /** bring `el` to a comfortable height below the HUD (narrow screens: tray and bench are stacked) */
  const bring = (el: HTMLElement, at = 0.12) => {
    const y = (scroll.lenis?.scroll ?? scrollY) + el.getBoundingClientRect().top - innerHeight * at;
    scroll.goTo(Math.max(0, y));
  };

  // ── handling: hover / focus makes a part breathe ──────────────────────────────────────
  for (const b of buttons) {
    const slug = b.dataset.ptPart!;
    b.addEventListener('pointerenter', () => (trayState.hovered = slug));
    b.addEventListener('pointerleave', () => {
      if (trayState.hovered === slug) trayState.hovered = null;
    });
    b.addEventListener('focus', () => (trayState.hovered = slug));
    b.addEventListener('blur', () => {
      if (trayState.hovered === slug) trayState.hovered = null;
    });
    b.addEventListener('click', () => (trayState.selected === slug ? close(true) : open(slug)));
  }

  // ── the bench ──────────────────────────────────────────────────────────────────────────
  let pinchTimer = 0;
  const pinch = (ms: number) => {
    if (!cursor || store.still) return;
    cursor.classList.add('is-pinch');
    clearTimeout(pinchTimer);
    pinchTimer = window.setTimeout(() => cursor.classList.remove('is-pinch'), ms);
  };

  const fill = (p: Project) => {
    const no = projects.indexOf(p) + 1;
    const stack = p.stack.map((id) => `<li>${esc(techById(id)?.name ?? id)}</li>`).join('');
    body.innerHTML = `
      <p class="pt-meta"><span>No. ${pad(no)}</span><span>${esc(p.part)}</span></p>
      <h3 class="pt-detail__title" id="pt-detail-title" tabindex="-1"><span class="pt-detail__client">${esc(p.client)}</span> ${esc(p.title)}</h3>
      <p class="pt-detail__summary">${esc(p.summary)}</p>
      <dl class="pt-spec">
        <div><dt>${esc(T.year)}</dt><dd>${p.year}</dd></div>
        <div><dt>${esc(T.category)}</dt><dd>${esc(p.category)}</dd></div>
        <div class="pt-spec__wide"><dt>${esc(T.role)}</dt><dd>${esc(p.role)}</dd></div>
      </dl>
      <div class="pt-stack"><p class="pt-stack__label">${esc(T.stack)}</p><ul>${stack}</ul></div>
      <div class="pt-actions">
        <a class="link-arrow" href="/calibre/${esc(p.slug)}" data-link>${esc(T.open)} <span aria-hidden="true">→</span></a>
        <button type="button" class="btn btn--quiet pt-close" data-pt-close>${esc(T.close)}</button>
      </div>`;
    body.querySelector<HTMLButtonElement>('[data-pt-close]')!.addEventListener('click', () => close(true));
  };

  const setExpanded = (slug: string | null) => {
    for (const b of buttons) b.setAttribute('aria-expanded', String(b.dataset.ptPart === slug));
    for (const c of cells) c.classList.toggle('is-picked', c.dataset.ptCell === slug);
    detail.classList.toggle('is-open', slug !== null);
  };

  function open(slug: string, quiet = false) {
    const p = projects.find((x) => x.slug === slug);
    if (!p) return;
    trayState.selected = slug;
    setExpanded(slug);
    fill(p);
    if (quiet) return;
    pinch(1200);
    // on a narrow screen the bench is below the tray: bring it up so the flight lands in view
    if (narrow.matches) bring(detail);
    focusWithoutScroll(body.querySelector<HTMLElement>('#pt-detail-title'));
  }

  function close(restoreFocus: boolean) {
    const slug = trayState.selected;
    if (!slug) return;
    trayState.selected = null;
    setExpanded(null);
    body.innerHTML = emptyHtml;
    pinch(900);
    const btn = buttons.find((b) => b.dataset.ptPart === slug);
    if (restoreFocus && btn && !btn.closest('.is-hidden')) {
      if (narrow.matches) bring(btn, 0.35);
      focusWithoutScroll(btn);
    }
    if (!restoreFocus) announce(T.closed);
  }

  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !trayState.selected) return;
    if (!section.contains(document.activeElement) && document.activeElement !== document.body) return;
    e.preventDefault();
    close(true);
  });

  // the empty compartments after the last part: one blank lid fills the rest of the last row
  const fillRest = () => {
    const cols = getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length || 1;
    const rest = (cols - (trayState.shown.size % cols)) % cols;
    grid.style.setProperty('--pt-rest', String(Math.max(1, rest)));
    grid.classList.toggle('has-rest', rest > 0);
  };
  addEventListener('resize', fillRest);
  fillRest();

  // ── filter chips: the tray is re-sorted, compartments slide into their new places ────────
  let flip: gsap.core.Timeline | null = null;
  const filter = (f: string) => {
    chips.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.ptFilter === f)));
    const match = (c: HTMLElement) => f === 'All' || c.dataset.category === f;
    flip?.progress(1);
    grid.classList.remove('is-sorting');
    const state = Flip.getState(cells);
    const h0 = grid.offsetHeight;
    trayState.shown.clear();
    for (const c of cells) {
      const on = match(c);
      c.classList.toggle('is-hidden', !on);
      if (on) trayState.shown.add(c.dataset.ptCell!);
    }
    if (trayState.selected && !trayState.shown.has(trayState.selected)) close(false);
    fillRest();
    const n = trayState.shown.size;
    announce((f === 'All' ? T.all : T.some).replace('{n}', String(n)).replace('{f}', f));
    if (store.still) {
      flip = null;
      if (store.get('reducedMotion'))
        gsap.fromTo(
          cells.filter(match),
          { opacity: 0.2 },
          { opacity: 1, duration: 0.3, ease: 'none', clearProps: 'opacity' },
        );
      return;
    }
    // the tray keeps its size while the compartments are moving (they are absolute meanwhile)
    const h1 = grid.offsetHeight;
    gsap.fromTo(
      grid,
      { height: h0 },
      { height: h1, duration: 0.62, ease: EASE.detent, clearProps: 'height' },
    );
    grid.classList.add('is-sorting');
    flip = Flip.from(state, {
      duration: 0.62,
      onComplete: () => grid.classList.remove('is-sorting'),
      ease: EASE.detent,
      absolute: true,
      nested: true,
      prune: true,
      // parts that stay drop into their new compartments; the others are lifted out, the new ones
      // set down
      onEnter: (els) =>
        gsap.fromTo(
          els,
          { opacity: 0, scale: 0.4 },
          { opacity: 1, scale: 1, duration: 0.5, ease: EASE.detent, delay: 0.12 },
        ),
      onLeave: (els) => gsap.to(els, { opacity: 0, scale: 0.4, duration: 0.32, ease: EASE.ratchet }),
    });
  };
  chips.forEach((c) => c.addEventListener('click', () => filter(c.dataset.ptFilter!)));

  // where the bench sits beside the tray, one part is already on it
  if (!narrow.matches) open(buttons[0].dataset.ptPart!, true);
}
