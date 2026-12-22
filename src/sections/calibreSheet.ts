/**
 * Project page. The watch is rendered by scenes/CalibreSheet.ts; without WebGPU or WebGL 2 the same
 * dial is drawn here as SVG. Re-run on every project route (client navigation, back/forward, refresh).
 */
import { router } from '../core/router';
import { store } from '../core/store';
import { projectBySlug, published, workshop, type Project } from '../content/site';
import { dialSvg } from '../scenes/calibre/plaqueSvg';

let cleanup: (() => void) | null = null;

function drawFallback(view: HTMLElement, p: Project) {
  const host = view.querySelector<HTMLElement>('.cs-hero__dial');
  if (!host || host.querySelector('.cs-hero__fallback')) return;
  host.innerHTML = dialSvg({
    pattern: p.guillochePattern,
    hue: p.accentHue,
    seed: p.coverSeed,
    name: p.name,
    line: published(p),
    maker: workshop.short,
    date: new Date(),
  });
}

function enhance() {
  const view = document.querySelector<HTMLElement>('[data-view="calibre"]');
  if (!view || view.dataset.enhanced) return;
  view.dataset.enhanced = '1';
  const p = projectBySlug(view.dataset.slug ?? '');
  if (!p) return;
  if (store.get('backend') === 'none') {
    drawFallback(view, p);
    return;
  }
  const off = store.on('backend', (b) => b === 'none' && drawFallback(view, p));
  cleanup = () => {
    off();
    cleanup = null;
  };
}

export function initCalibreSheet() {
  router.on((r) => {
    cleanup?.();
    if (r.name === 'calibre') requestAnimationFrame(enhance);
  });
  if (store.get('route').name === 'calibre') requestAnimationFrame(enhance);
}
