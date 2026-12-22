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

| Task | Command |
| --- | --- |
| Typecheck | `npm run typecheck` |
| Lint | `npm run lint` |
| Unit tests (mechanics, layouts) | `npm test` |
| Production build | `npm run build` → `dist/` |
| Preview the build | `npm run preview` (http://localhost:4188) |
| End-to-end tests | `npm run test:e2e` (builds and previews by itself; WebGPU, WebGL 2 and static, in installed Chrome) |
| Screenshots of every section, 3 viewports × 3 backends | `npm run preview`, then `npm run shots` → `shots/` |
| Frame times per section | `npm run preview`, then `node scripts/perf.mjs --capped=1` (what a visitor gets) or `--tier=high` (uncapped) |
| Open Graph image from a real render | `npm run preview`, then `npm run og` → `public/og.png` |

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

- `person`, `workshop`: name, role, city, time zone, email, socials, the workshop and calibre name.
- `projects`: the 12 projects. `featured: true` puts a project on the complications wheel (keep it
  at 6). Each project has a client, title, year, role, a short `roleMark` (2–6 capitals printed on
  the dial), a summary, `stack` (ids from `stack`), metrics, specs, components, assembly notes, a
  guilloché pattern (`barleycorn`, `sunburst`, `wave` or `basket`), an enamel hue (0–360) and the
  part that stands for it in the archive tray.
- `drawings` (in a project): what is engraved on its three plaques, one per `gallery` caption. The
  names are the subjects in `src/scenes/calibre/engravings.ts`; leave it out for plain enamel.
- `url` (in a project, optional): the address of the live work. It adds a link to the case study.
- `navigation`: the links at the top of every page.
- `stack`: the technologies in the gear train. `weight` (1–5) sets the size of each gear.
- `timeline`: the milestones on the perpetual calendar.
- `services`, `manifesto`, `about`, `contact`: everything else you can read on the page.

Fictional clients only: never use a real brand.

## Real images (optional)

Everything is procedural by default. You can add photographs:

- `public/portrait.jpg` becomes the source for the line-engraved portrait in the calendar section
  (a square, evenly lit head-and-shoulders crop works best).
- `public/calibres/<slug>/cover.jpg` replaces the generated enamel plaque on that project's calibre
  sheet (`<slug>` is the project's `slug` in `site.ts`; 1600 × 1000 or larger).

The build detects them automatically; no code change is needed.

## Palette and type

| Token | Hex | Use |
| --- | --- | --- |
| Velvet | `#0A0A0B` | the studio background |
| Rhodium | `#C9CDD2` | text, plates, bridges |
| Gilt | `#C8A24A` | accents, wheels, the engraving fill |
| Ruby | `#B3122E` | jewels, numbers on the date disc |
| Blued | `#1F3B73 → #4B67B5` | screws, hands, hairspring |
| Lume | `#DDF5C8` | the finale |
| Paper | `#EDE8DF` | the calibre sheets |

Bodoni Moda (display), Hanken Grotesk (text), Geist Mono (figures and labels), all self-hosted via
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
