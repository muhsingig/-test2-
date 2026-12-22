/**
 * History API router with View Transitions. Routes: `/` and `/calibre/:slug`.
 * The home view stays in the DOM (hidden) so returning restores the exact scroll and wheel position.
 */
import { projectBySlug, featured, meta, projectTitle, type Project } from '../content/site';
import { renderCalibre } from '../render/templates';
import { store, type Route } from './store';
import { scroll } from './scroll';
import { focusWithoutScroll, announce } from './a11y';

type Listener = (route: Route, prev: Route) => void;
const listeners = new Set<Listener>();
let homeScroll = 0;
let main: HTMLElement;

function parse(path: string): Route {
  const m = path.match(/^\/calibre\/([a-z0-9-]+)\/?$/);
  if (m && projectBySlug(m[1])) return { name: 'calibre', slug: m[1] };
  return { name: 'home' };
}

const samePage = (a: Route, b: Route) =>
  a.name === b.name && (a.name === 'home' || (b.name === 'calibre' && a.slug === b.slug));

function homeView() {
  return main.querySelector<HTMLElement>('[data-view="home"]')!;
}

function apply(route: Route, opts: { restore?: number | null; wheel?: number | null } = {}) {
  const prev = store.get('route');
  const home = homeView();
  main.querySelector('[data-view="calibre"]')?.remove();
  if (route.name === 'calibre') {
    if (prev.name === 'home') homeScroll = scroll.lenis?.scroll ?? scrollY;
    const p = projectBySlug(route.slug) as Project;
    home.hidden = true;
    main.insertAdjacentHTML('beforeend', renderCalibre(p));
    document.title = projectTitle(p);
    store.set('route', route);
    scroll.refresh();
    scroll.goTo(0, true);
    const h1 = main.querySelector<HTMLElement>('.cs-hero__title');
    focusWithoutScroll(h1);
    announce(`${p.name}, ${p.kind}`);
  } else {
    home.hidden = false;
    document.title = meta.title;
    store.set('route', route);
    scroll.refresh();
    let y = opts.restore ?? null;
    if (y === null && opts.wheel != null) {
      const cx = document.getElementById('complications');
      if (cx) {
        const top = cx.getBoundingClientRect().top + (scroll.lenis?.scroll ?? scrollY);
        const span = cx.offsetHeight - innerHeight;
        y = top + span * ((opts.wheel + 0.5) / featured.length);
      }
    }
    scroll.goTo(y ?? 0, true);
    if (prev.name === 'calibre') announce('Back to all work');
  }
  for (const fn of listeners) fn(route, prev);
}

function transition(update: () => void) {
  if (!document.startViewTransition || store.get('reducedMotion')) return update();
  const vt = document.startViewTransition(update);
  // moving on before it finishes skips the animation: the page still updates, so nothing went wrong
  vt.ready.catch(() => {});
  vt.finished.catch(() => {});
}

export const router = {
  init() {
    main = document.getElementById('main')!;
    const route = parse(location.pathname);
    if (route.name === 'calibre') apply(route);
    addEventListener('popstate', () => {
      const r = parse(location.pathname);
      // a link inside the page (skip to content) also lands here: same page, nothing to change
      if (samePage(r, store.get('route'))) return;
      const st = (history.state ?? {}) as { y?: number };
      transition(() => apply(r, { restore: r.name === 'home' ? (st.y ?? homeScroll) : null }));
    });
    document.addEventListener('click', (e) => {
      const a = (e.target as Element).closest<HTMLAnchorElement>('a[data-link]');
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
        return;
      const url = new URL(a.href);
      if (url.origin !== location.origin) return;
      e.preventDefault();
      const wheel = a.dataset.wheel != null ? Number(a.dataset.wheel) : null;
      this.navigate(url.pathname, { wheel });
    });
  },
  navigate(path: string, opts: { wheel?: number | null; replace?: boolean } = {}) {
    const route = parse(path);
    const cur = store.get('route');
    if (samePage(route, cur)) {
      if (route.name === 'home') scroll.goTo(0);
      return;
    }
    // remember where home was so back/forward restore it
    if (cur.name === 'home') history.replaceState({ y: scroll.lenis?.scroll ?? scrollY }, '');
    const goingHomeFromCase = route.name === 'home' && cur.name === 'calibre';
    if (opts.replace) history.replaceState({}, '', path);
    else history.pushState({}, '', path);
    transition(() =>
      apply(route, {
        restore: goingHomeFromCase && homeScroll > 0 ? homeScroll : null,
        wheel: opts.wheel ?? null,
      }),
    );
  },
  on(fn: Listener) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
};
