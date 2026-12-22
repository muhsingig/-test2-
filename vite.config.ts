/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderBody, renderHead, esc } from './src/render/templates';
import { meta, projects } from './src/content/site';

/** Real images present in /public (they replace the generated art). */
function scanAssets(): string[] {
  const pub = resolve(import.meta.dirname, 'public');
  const found: string[] = [];
  if (existsSync(resolve(pub, 'portrait.jpg'))) found.push('portrait.jpg');
  const cal = resolve(pub, 'calibres');
  if (existsSync(cal)) {
    for (const slug of readdirSync(cal)) {
      if (existsSync(resolve(cal, slug, 'cover.jpg'))) found.push(`calibres/${slug}/cover.jpg`);
    }
  }
  return found;
}

function prerender(): Plugin {
  const assets = scanAssets();
  let outDir = 'dist';
  return {
    name: 'movement-prerender',
    configResolved(c) {
      outDir = c.build.outDir;
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return html.replace('<!--head-->', renderHead()).replace('<!--body-->', renderBody(assets));
      },
    },
    closeBundle() {
      const dist = resolve(import.meta.dirname, outDir);
      const indexPath = resolve(dist, 'index.html');
      if (!existsSync(indexPath)) return;
      const index = readFileSync(indexPath, 'utf8');
      // one HTML entry per case study, with its own title, description and canonical URL
      for (const p of projects) {
        const title = `${p.client}: ${p.title} — ${meta.title}`;
        const html = index
          .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
          .replace(/(<meta name="description" content=")[^"]*/, `$1${esc(p.summary)}`)
          .replace(/(<link rel="canonical" href=")[^"]*/, `$1${meta.url}/calibre/${p.slug}`)
          .replace(/(<meta property="og:url" content=")[^"]*/, `$1${meta.url}/calibre/${p.slug}`)
          .replace(/(<meta property="og:title" content=")[^"]*/, `$1${esc(title)}`);
        const dir = resolve(dist, 'calibre', p.slug);
        mkdirSync(dir, { recursive: true });
        writeFileSync(resolve(dir, 'index.html'), html);
      }
      const urls = ['/', ...projects.map((p) => `/calibre/${p.slug}`)];
      writeFileSync(
        resolve(dist, 'sitemap.xml'),
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
          .map((u) => `  <url><loc>${meta.url}${u}</loc></url>`)
          .join('\n')}\n</urlset>\n`,
      );
    },
  };
}

/** the faces the loader is set in: fetched with the page, so its text does not move when they arrive */
function preloadFonts(): Plugin {
  const wanted =
    /(bodoni-moda-latin-opsz-normal|hanken-grotesk-latin-wght-normal|geist-mono-latin-400-normal)-.*\.woff2$/;
  return {
    name: 'movement-preload-fonts',
    transformIndexHtml: {
      order: 'post',
      handler: (_html, { bundle }) =>
        Object.keys(bundle ?? {})
          .filter((file) => wanted.test(file))
          .map((file) => ({
            tag: 'link',
            attrs: { rel: 'preload', as: 'font', type: 'font/woff2', crossorigin: '', href: `/${file}` },
            injectTo: 'head' as const,
          })),
    },
  };
}

export default defineConfig({
  plugins: [prerender(), preloadFonts()],
  // unit tests only: the Playwright specs in tests/e2e run with `npm run test:e2e`
  // (the tooth-by-tooth interference checks take seconds, more on a busy machine)
  test: { include: ['tests/unit/**/*.test.ts'], testTimeout: 60_000 },
  define: { __REAL_ASSETS__: JSON.stringify(scanAssets()) },
  appType: 'spa',
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'three';
          return undefined;
        },
      },
    },
  },
  server: { port: 5188, strictPort: true },
  preview: { port: 4188, strictPort: true },
});
