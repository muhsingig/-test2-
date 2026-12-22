# MOVEMENT — project conventions

A portfolio built as the inside of a hand-finished mechanical watch. Read `PLAN.md` for the
architecture, the mechanics model and the section checklist before changing anything.

## Commands

| Task                         | Command                                                               |
| ---------------------------- | --------------------------------------------------------------------- |
| Dev server                   | `npm run dev` (http://localhost:5188)                                 |
| Typecheck                    | `npm run typecheck`                                                   |
| Lint                         | `npm run lint`                                                        |
| Unit tests (mechanics)       | `npm test`                                                            |
| Production build             | `npm run build` then `npm run preview` (http://localhost:4188)        |
| E2E tests                    | `npm run test:e2e` (builds + previews automatically)                  |
| Screenshots of every section | `npm run shots` (needs `npm run preview` running)                     |
| Frame times per section      | `node scripts/perf.mjs --tier=high` (needs `npm run preview` running) |
| Open Graph image             | `npm run og` (needs `npm run preview` running)                        |

Debug query params: `?backend=webgl` forces the WebGL2 backend, `?backend=none` forces the static
fallback, `?tier=low|phone|mid|high` pins the quality tier, `?skip` skips the loader, `?section=<id>` jumps,
`?debug` exposes `window.__world`.

## Architecture rules (non-negotiable)

- **One renderer, one canvas.** `core/renderer.ts` owns the only `WebGPURenderer`; `core/world.ts`
  owns the only `Scene`, camera and post pipeline. Sections never create renderers or canvases
  (the loader and the HUD use SVG).
- **Page space.** The world camera is set up so that 1 world unit = 1 CSS pixel on the z = 0 plane.
  Scene modules anchor their content to DOM elements with `ctx.anchor(el)`; the 3D content scrolls
  with the page because positions are recomputed from `getBoundingClientRect()` every frame.
- **Scene modules** live in `src/scenes/<Name>.ts` and implement `SceneModule` from
  `src/scenes/types.ts`. They are code-split (dynamic import), mounted when their section approaches
  the viewport, paused when off screen and must dispose every geometry, material and texture they
  create in `unmount()`. Modules never add lights (a new light recompiles every material): borrow
  `ctx.fillLight`. Shared materials come from `ctx.materials` and are never disposed by modules.
- **The mechanics simulation is the single source of truth.** `mechanics/sim.ts` exports `movement`.
  Visuals, audio and the HUD read angles and beat events from it. Never animate a wheel, a hand or a
  tick independently of it. Ratios come from the tooth-count graph in `mechanics/train.ts`.
- **All real content is semantic HTML** rendered from `src/content/site.ts`. The canvas is
  `aria-hidden`. Every interactive 3D thing has a focusable DOM twin (slider/button) with
  `aria-valuetext`.
- **Reduced motion** (`store.reducedMotion`) must be honoured by every module: no camera flights, no
  DOF pulls, no jumps (crossfade), words appear at once.
- No image textures and no HDR files. Everything is procedural (TSL nodes, generated canvases).
  Real screenshots of the projects sit in the HTML, from `/public/calibres/<slug>/`; optional
  `/public/portrait.jpg`.

## Code style

- Vanilla TypeScript, strict. No UI framework. Prettier (single quotes, 110 cols).
- No `console.log` in shipped code (lint error). Zero console warnings at runtime is a requirement.
- Motion: only the `detent`, `ratchet`, `settle` CustomEases from `src/core/eases.ts` (plus
  linear/none). No generic fade-up-on-scroll. Every reveal needs a mechanical reason.
- CSS: tokens in `src/styles/tokens.css`; one file per section in `src/styles/sections/`.
- Copy lives only in `src/content/site.ts`. The person is invented, the projects are real: no invented
  clients, results or quotes.
- Two typefaces, Bodoni Moda and Hanken Grotesk. No monospace, no small capital labels above headings,
  no 01/02/03 numbering, no hairline dividers. Lettering printed on the watch itself is exempt.

## Palette

Velvet `#0A0A0B` · Rhodium `#C9CDD2` · Gilt `#C8A24A` · Ruby `#B3122E` · Blued `#1F3B73→#4B67B5` ·
Lume `#DDF5C8` · Paper `#E8EAEC`.

## Banned

Purple/blue gradients, glassmorphism, bento grids, blobs, generic particles, typewriter effects,
emoji, icon packs, Inter/Poppins, skill bars, spinning globes, lorem ipsum, stock images, real watch
brands.
