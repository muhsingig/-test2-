# MOVEMENT

A portfolio built as the inside of a hand-finished mechanical watch. Scroll is energy: it winds and
releases the barrel. The going train runs on real tooth counts at 4 Hz (28,800 vph), and the
seconds hand steps eight times a second. The power reserve on the right shows how far down the
page you are. At the end, you wind the crown to read the contact details.

Vite · strict TypeScript, no framework · three.js `WebGPURenderer` with TSL (WebGL 2 fallback) ·
GSAP · Lenis · procedural Web Audio.

## Run

```bash
npm install
npm run dev          # http://localhost:5188
```

| Task                                                   | Command                                                                                                      |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| Typecheck                                              | `npm run typecheck`                                                                                          |
| Lint                                                   | `npm run lint`                                                                                               |
| Unit tests (mechanics, layouts)                        | `npm test`                                                                                                   |
| Production build                                       | `npm run build` → `dist/`                                                                                    |
| Preview the build                                      | `npm run preview` (http://localhost:4188)                                                                    |
| End-to-end tests                                       | `npm run test:e2e` (builds and previews by itself; WebGPU, WebGL 2 and static, in installed Chrome)          |
| Screenshots of every section, 3 viewports × 3 backends | `npm run preview`, then `npm run shots` → `shots/`                                                           |
| Frame times per section                                | `npm run preview`, then `node scripts/perf.mjs --capped=1` (what a visitor gets) or `--tier=high` (uncapped) |
| Open Graph image from a real render                    | `npm run preview`, then `npm run og` → `public/og.png`                                                       |

Without Chrome installed, run `npx playwright install chromium` once and set `PW_CHANNEL=` (empty):
the bundled browser draws in software and has no WebGPU, so add `--project=webgl --project=static`.

Debug query parameters:

- `?skip` skips the loader.
- `?section=<id>` jumps to a section (`escapement`, `complications`, `gear-train`, `calendar`,
  `parts-tray`, `crown`).
- `?backend=webgl` forces WebGL 2; `?backend=none` forces the static fallback.
- `?tier=low|phone|mid|high` pins the quality tier.
- `?reduced` simulates reduced motion.
- `?debug` exposes the renderer, scene and camera as `window.__world`.

## Editing the content

All copy and data live in one file: **`src/content/site.ts`**. Each block is commented, so you can
edit it without touching any other code:

- `person`: name, role, city, time zone, GitHub address. Fill in `email` and every contact link
  becomes that address.
- `projects`: the 12 projects. `featured: true` puts a project on the wheel of selected work (keep it
  at 6). Each one has a name, a kind ("car rental site"), the month it was published, a category, a
  summary, two paragraphs, `stack` (ids from `tools`), `shots`, a link to the code and, if there is
  one, to the live site. A guilloché pattern (`barleycorn`, `sunburst`, `wave` or `basket`), an enamel
  hue (0–360) and a watch part give it its look.
- `tools`: the technologies in the gear train. The size of each gear comes from the number of
  projects that use it.
- `timeline`: the dates on the perpetual calendar.
- `escapement`, `services`, `about`, `contact`, `navigation`: everything else you can read on the page.

The person is invented; the projects are real. Describe only what a repository really contains, and
add no clients, results or numbers that cannot be checked there.

## Pictures

- `public/calibres/<slug>/` holds the screenshots named in a project's `shots`, 1200 × 900 JPEG. The
  first is the cover. A project with no `shots` has no picture section.
- `public/portrait.jpg` (optional) becomes the source for the line-engraved portrait in the About
  section (a square, evenly lit head-and-shoulders crop works best).

The build detects the portrait by itself.

## Palette and type

| Token   | Hex                 | Use                                 |
| ------- | ------------------- | ----------------------------------- |
| Velvet  | `#0A0A0B`           | the studio background               |
| Rhodium | `#C9CDD2`           | text, plates, bridges               |
| Gilt    | `#C8A24A`           | accents, wheels, the engraving fill |
| Ruby    | `#B3122E`           | jewels                              |
| Blued   | `#1F3B73 → #4B67B5` | screws, hands, hairspring           |
| Lume    | `#DDF5C8`           | the finale                          |
| Paper   | `#E8EAEC`           | the project pages, printed dials    |

Bodoni Moda (headings) and Hanken Grotesk (everything else), both self-hosted via
Fontsource. The only eases are the `detent`, `ratchet` and `settle` curves in `src/core/eases.ts`.

## Deploy

The output in `dist/` is static. Every case study is pre-rendered at
`dist/calibre/<slug>/index.html`, and `/calibre/<slug>` resolves to that file on both hosts below,
so deep links, refresh and back/forward need no SPA rewrite. Both configs are in the repo:

- **Vercel:** `vercel.json` sets the build command, `dist`, no trailing slashes and immutable
  caching for `/assets/*`. Import the repository and deploy.
- **Netlify:** `netlify.toml` sets the build command, `dist` and the same cache headers. Netlify's
  pretty URLs serve `/calibre/<slug>` from its `index.html`.

On any other static host, serve `dist/` with directory indexes enabled (`/calibre/<slug>` →
`/calibre/<slug>/index.html`).

Set `meta.url` in `src/content/site.ts` to the production origin before building: canonical URLs,
the sitemap and the Open Graph image use it.

## How it is built

See `PLAN.md` for the architecture, the mechanics model, the section checklist and every
recorded deviation, and `CLAUDE.md` for the project's rules. In short:

- **One renderer, one canvas.** `core/world.ts` owns the scene, the camera and post-processing (depth of
  field, bloom, grain, vignette). Each section's 3D content is a lazily imported scene module. It is
  mounted when its section approaches (or in the background, once the hero is running), paused when
  off screen, and disposed when the page changes.
- **Page space.** One world unit is one CSS pixel at z = 0, so 3D content anchors to DOM elements
  and scrolls with the page.
- **The simulation is the source of truth.** `mechanics/sim.ts` integrates the mainspring, the gear
  train (from tooth counts), the lever escapement and a damped balance at 2,400 Hz. Every hand,
  wheel, tick sound and HUD readout reads from it.
- **Content is semantic HTML**, pre-rendered at build time. The canvas is `aria-hidden`, and every
  3D control has a focusable DOM twin.
- **Fallbacks:** WebGPU → WebGL 2 → static SVG drawings of every
  section (the wheels still driven by the simulation), with context-loss handling.
