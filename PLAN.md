# MOVEMENT — build plan

Person on the site: Tarun Lobo (invented), creative developer, Bengaluru. The projects are real.

**Revised 22 December 2026.** The invented clients, results and calibre names are gone, and so are the
small labels above headings, numbering, monospace type and thin rules. Where the plan below describes
those (loader readouts, sub-dial metrics, enamel plaques, copy email, availability), the README and
`src/content/site.ts` are right.

Checkboxes are ticked only after the item was seen working in a browser (or, for mechanics, after
the unit test passed). Decisions and deviations are logged at the bottom.

## 1. Architecture

```
index.html            semantic shell: skip link, HUD, every section, case-study template
src/main.ts           boot: store → tier → loader → scroll → router → world (lazy)
src/core/
  store.ts            tiny typed store (scrollEnergy, powerReserve, section, beat, route, tier,
                      audio, reducedMotion, motionPaused, backend, progress, wound)
  renderer.ts         the only WebGPURenderer (WebGPU → WebGL2 → static fallback), context loss
  world.ts            the only Scene + page-space camera + procedural environment + key light +
                      TSL post (DOF bokeh, bloom, grain, vignette, loupe) + scene-module registry
  loop.ts             gsap.ticker → sim.step → modules.update → render (Lenis also on the ticker)
  scroll.ts           Lenis on the gsap ticker, section tracking, progress → power reserve
  router.ts           History API + View Transitions: `/` and `/calibre/:slug`
  tier.ts             60-frame GPU benchmark → tier, auto-downgrade below 50 fps
  eases.ts            CustomEase `detent`, `ratchet`, `settle`
  a11y.ts             reduced motion, focus management, live-region announcer
src/mechanics/        pure TS, no DOM, unit tested
  gearGen.ts          horological (ogival / NIHS-style) tooth profiles, crossings, chamfers
  train.ts            tooth-count graph → angular velocities and phase alignment
  balance.ts          damped harmonic oscillator
  escapement.ts       Swiss lever state machine (locked → unlocking → impulse → drop → locked)
  mainspring.ts       torque curve, power reserve, ratchet winding
  sim.ts              the `movement` singleton combining all of the above (fixed 1/2400 s step)
src/materials/        shared physically based node materials + procedural finishes
src/scenes/           one module per section (code split, mount/unmount/dispose)
src/audio/            Web Audio engine + procedural voices (tick, ratchet, snap, resonance)
src/ui/               Hud, MiniWatch, PowerReserve, Cursor (tweezers), Toggles, Loupe
src/content/site.ts   ALL copy and project data (typed)
src/styles/           tokens.css, base.css, sections/*.css
```

### Rendering model ("page space")

One fixed full-viewport canvas sits behind the DOM. The world camera is a perspective camera
placed so that 1 world unit equals 1 CSS pixel on the z = 0 plane. Scene modules anchor their
groups to DOM elements (`ctx.anchor(el)` → centre, width, height in world units); because anchors
are re-read every frame, 3D content scrolls with the page without a second canvas or scissoring.
Opaque "paper" sections simply cover the canvas. The movement (hero, escapement, complications,
finale) is one group that is re-anchored to whichever sticky stage is on screen.

Post chain (TSL): scene pass (+ viewZ) → macro DOF (bokeh) → bloom on specular glints → loupe
composite (second zoomed render into a small RT) → vignette → film grain → output.

## 2. Mechanics model (the actual train)

Going train of a 28,800 vph small-seconds calibre. Modules in mm. Centre distance
`a = m · (z₁ + z₂) / 2`.

| Mesh | Driver             | Driven                   | Module | Centre distance | Ratio |
| ---- | ------------------ | ------------------------ | ------ | --------------- | ----- |
| 1    | Barrel, 84 t       | Centre pinion, 12 leaves | 0.12   | 5.760 mm        | 7     |
| 2    | Centre wheel, 80 t | Third pinion, 10 leaves  | 0.09   | 4.050 mm        | 8     |
| 3    | Third wheel, 75 t  | Fourth pinion, 10 leaves | 0.08   | 3.400 mm        | 7.5   |
| 4    | Fourth wheel, 84 t | Escape pinion, 7 leaves  | 0.07   | 3.185 mm        | 12    |

Resulting speeds: barrel 1 rev / 7 h · centre 1 rev / h · third 8 rev / h · fourth (seconds)
1 rev / min · escape wheel (20 teeth) 12 rev / min.

Beat: 20 teeth × 12 rpm = 240 teeth / min; each tooth is released in two vibrations (entry and exit
pallet) → 480 vib / min = 8 vib / s = **28,800 vph = 4 Hz**. The seconds hand therefore advances in
8 steps per second (45° of the escape wheel per second → 9° per vibration, 6° per second hand step
divided into 8 steps of 0.75°).

- Balance: damped harmonic oscillator, ω₀ = 2π·4 rad/s, Q ≈ 250, nominal amplitude 305°, lift
  angle 52°. Impulse energy ∝ mainspring torque.
- Escapement state machine, driven by the balance angle: `LOCKED` (wheel at rest on a pallet) →
  `UNLOCKING` when the roller jewel enters the fork (|θ| < lift/2) → `IMPULSE` (wheel advances 7.5°,
  energy delivered to balance) → `DROP` (wheel advances 1.5°, tick emitted) → `LOCKED` on the other
  pallet. 9° per vibration, exactly half a tooth pitch (18°).
- Mainspring: 6 turns of the barrel arbor = 42 h reserve. Torque curve
  `T(n) = T₀ · (0.55 + 0.45 · n/N)` with a knee below 10 %; below 4 % the impulse cannot sustain the
  amplitude needed to unlock and the movement stops.
- Keyless works (finale): crown → winding pinion (16) → crown wheel (24) → ratchet wheel (36,
  click). See deviation D3 for the site-scale reserve.

Unit tests (`tests/unit`): ratios → angular velocities; 4.000 Hz beat measured over 60 s of
simulation; centre distances; tooth phase alignment; escape wheel advance per beat = 9°.

## 3. Materials

| Material        | Technique                                                                                                                                                                              |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rhodium bridges | `MeshPhysicalNodeMaterial`, metalness 1, Côtes de Genève: band function → normal perturbation + anisotropy aligned to the stripes, polished anglage on bevels                          |
| Main plate      | perlage: hex grid of overlapping circular grains, tangential anisotropy per grain                                                                                                      |
| Gilt wheels     | gilt colour, sunburst brushing (radial anisotropy) on spokes, polished chamfer                                                                                                         |
| Ruby jewels     | transmission 1, IOR 1.762, dispersion, attenuation colour ruby, thickness                                                                                                              |
| Blued screws    | heat-blued steel base + iridescence (thin film 250–520 nm) → blue to purple at grazing                                                                                                 |
| Guilloché dials | TSL engine-turning height field (barleycorn / sunburst / wave / basket) modulated by cover luminance → analytic normal; translucent grand-feu enamel via clearcoat + groove-depth tint |
| Engraving       | name rasterised to a generated mask, graver progress field, polished cut + travelling burr                                                                                             |
| Lume            | `#DDF5C8` emissive gated by `uLightsOut`                                                                                                                                               |
| Felt            | sheen + fibre noise (parts tray)                                                                                                                                                       |

Environment: procedural "lightformer" scene (emissive softboxes and strip lights) baked with
`PMREMGenerator.fromScene`; one animated raking key light (spot) with shadows on high tier.

## 4. Risks

1. **WebGPU availability in headless test browsers** — mitigation: `?backend=webgl` flag; WebGPU is
   verified in a headed Chromium/Edge with `--enable-unsafe-webgpu`.
2. **Transmission + dispersion cost** — jewels are tiny; dispersion samples tied to tier; the low
   tier swaps to a non-transmissive ruby.
3. **Bundle size** — three/webgpu is large: it is lazy-loaded behind the loader, so the initial
   chunk is the DOM, GSAP, Lenis and the simulation.
4. **Lighthouse on a WebGL site** — the world boots after first paint / idle; LCP is DOM text.
5. **Shader compile stalls** — `renderer.compileAsync` during the loader; loader progress is real.
6. **Page-space camera precision** — near/far chosen per viewport; depth range kept ±600 px.

## 5. Section checklist

### Foundation

- [x] git, CLAUDE.md, PLAN.md
- [x] store, loop, eases, a11y
- [x] mechanics: gearGen, train, balance, escapement, mainspring, sim + unit tests
- [x] renderer with WebGPU → WebGL2 → static fallback, context-loss handling
- [x] world: page-space camera, environment, key light, post chain
- [x] tier benchmark + downgrade
- [x] scroll (Lenis), router (History + View Transitions)
- [x] HUD: workshop/calibre, MiniWatch, power reserve gauge (clickable), section label, toggles
- [x] tweezers cursor + loupe (Z / long press)
- [x] audio engine + voices (runs without errors; its sound has not been judged by ear)

### 00 Regulating (loader)

- [x] timegrapher trace settles with real loading progress
- [x] readouts, sound on / continue silently, auto-continue after 4 s

### 01 Exploded view (hero)

- [x] exploded movement, slow rotation under key light
- [x] scroll assembly in watchmaking order (jewels, bridges, screws drive in)
- [x] balance starts, train comes alive when assembled
- [x] graver engraves the name on the barrel bridge
- [x] role + line in Bodoni Moda; reduced motion = assembled, still, lit

### 02 Escapement

- [x] macro close-up, balance out of focus behind
- [x] manifesto one word per beat (4 Hz), all at once in reduced motion
- [x] calibre specification sheet with 4 services

### 03 Complications

- [x] movement turns to dial side; date-style project wheel behind aperture
- [x] crown drag (detents) / scroll / arrow keys → instantaneous jump + snap sound
- [x] guilloché enamel dial per project, sub-dial hands sweep
- [x] click opens case study

### 04 Calibre sheet (/calibre/:slug)

- [x] View Transition, caseback flip, guilloché hero
- [x] technical sheet on paper, assembly notes, sub-dial metrics, enamel plaque gallery
- [x] next calibre / back restores wheel position; back/forward; refresh

### 05 Gear train

- [x] valid meshing train from stack data, sized by centrality
- [x] grab-and-spin with inertia and correct ratios/directions
- [x] hover lists projects; click disengages (clutch) and dependent projects stop

### 06 Perpetual calendar

- [x] year/month/date/moon discs advance with scroll, milestones click in
- [x] bio; portrait as line engraving

### 07 Parts tray

- [x] 12 parts in velvet cups (engraved gilt labels instead of paper tags: paper read as clutter on velvet)
- [x] pick up + inspect under loupe; filter chips with Flip

### 08 Wind the crown

- [x] dying movement (amplitude, rate, light)
- [x] wind by drag / space / arrows; ratchet clicks; mainspring coils; reserve refills
- [x] lights out, lume CTA, copy email, socials, local time, availability

### Quality

- [x] keyboard-only pass, skip link, focus brackets, AA contrast
- [x] reduced motion pass
- [x] static fallback pass
- [x] mobile 375 designed (touch crown, tap/drag gears, phone tier; checked in emulation, not on a real phone)
- [x] zero console errors/warnings
- [x] memory: no growth after 10 route round trips
- [x] budgets met: initial JS 98 KB gz (< 350), CLS ≤ 0.043 (< 0.05), LCP 1.0 s on desktop (< 2.5 s),
      Lighthouse accessibility, best practices and SEO 100
- [ ] budgets missed: Lighthouse performance ≥ 85 on the home page (desktop 60–74, mobile 35) and LCP < 2.5 s
      on throttled mobile (5.1 s); see D22 and section 7
- [x] SEO: meta, OG image from real render, sitemap, robots
- [x] e2e suite green on WebGPU, WebGL 2 and static
- [x] art-director critique ×2; every significant issue raised has been fixed (the critic has not re-scored the fixes)

## 6. Decisions and deviations

- D1. Page-space single camera instead of per-section cameras: keeps one renderer/one canvas and
  makes DOM-anchored 3D (gear train, parts tray) trivially aligned. Close-ups are achieved by moving
  the movement group towards the camera rather than moving the camera.
- D2. The loader's timegrapher is SVG (not WebGL) so it can paint before three.js is downloaded
  and respects "one canvas".
- D3. Site-scale power reserve: the gauge shows the _page's_ reserve (100 % at the top → 6 % at the
  contact section), not the real 42 h. Winding uses the real ratchet/click mechanics but one crown
  turn restores 25 % of the site reserve so the finale takes four turns, not eighteen.
- D4. Low-amplitude rate droop is exaggerated (`rate = 0.6 + 0.4·smoothstep(90°, 220°, amp)`) so
  the dying movement in the finale is _visibly_ slow. A real balance loses a few seconds a day, not
  40 %.
- D5. The simulation runs from boot. The hero holds the train still until the balance is placed
  (assembly ≥ 0.9), then takes up the drive from where it stopped. The offset is rounded to whole
  escape teeth so the pallets stay locked.
- D6. File layout: lazy 3D scene modules live in `src/scenes/`; the DOM controllers for each
  section live in `src/sections/` and are loaded eagerly, so all content works without WebGL.
- D7. One movement, four shots: hero (bridge side, exploded → assembled), escapement macro (the
  bridges _and_ the centre, third and fourth wheels lift away, because from the bridge side the
  fourth wheel hides the escape wheel), complications (flipped to the dial side, with case) and
  crown (dial side, blued "house" dial). The shots are blended by how far each section has
  entered the viewport.
- D8. Dial layout follows the real calibre: small seconds sits on the actual fourth-wheel arbor
  (8 o'clock), the open heart at 6 sits over the real balance, and the year sub-dial mirrors the
  seconds. The project disc runs under the open heart, so it is masked there in the shader (a real
  disc would be cut away).
- D9. The name engraving is gilt-filled, which is common on finished bridges. Bare polished
  grooves were illegible under the studio light.
- D10. E2E runs once per backend (WebGPU, WebGL 2, static) against the production build, in the
  installed Chrome: it draws on the real GPU and has WebGPU. The bundled Chromium has neither, so on
  such a machine only the WebGL 2 and static projects can run (see README).
- D11. Section numbers follow scroll order on the home page (01 Exploded … 07 Wind the crown). The
  brief numbers the case-study route 04, but it is a separate page, so the HUD would have skipped a
  number. The checklist above keeps the brief's numbering for traceability.
- D12. The gear train's root wheel is driven from the movement's fourth wheel through an 84-tooth
  idler, so the stack steps with every beat. Its layout is one deterministic tree (heaviest tool
  first, partners chosen by shared projects); on phones the same train is turned a quarter, so the
  same tools stop the same projects at every size.
- D13. There is a fourth quality tier, `phone` (full pixel density up to 2×, no depth of field, bloom,
  shadows or transmission). `low` made phones look soft: they need sharp pixels more than effects.
- D14. The crown is wound on the rendered crown itself. The slider that keyboards and screen readers
  use lies invisibly over it, and is drawn as a flat crown only in the static fallback.
- D15. Without a photograph the portrait is a watchmaker in profile with a loupe, not a likeness: a
  frontal procedural face read as a mannequin.
- D16. The static fallback draws every section (dials, escapement, parts, portrait), not only the hero.
- D17. The HUD hides its section label while the section's own label is on screen.
- D18. A project may have a `url`. None is set, because the clients are fictional.
- D19. No ScrollTrigger. Every section reads its own progress from Lenis, so it had no triggers to run
  and only cost two forced layouts at start-up.
- D20. Long builds (engraving, movement geometry, dial) run in 12 ms slices (`core/breathe.ts`), and new
  shadow casters are admitted a few per frame, so loading never blocks the page for long.
- D21. The tier benchmark ends after 70 frames or two seconds, the later sections wait for its verdict and
  then compile one at a time, and frames of 55 ms or more count as slow even while a section compiles. A
  laptop that throttles itself drops to the lightest tier in a few seconds. Shadows are then faded out rather
  than switched off, because switching them off recompiles every material at once.
- D22. Lighthouse performance on the home page stays below 85 on the build machine. What is left is three.js
  generating about twenty physical materials (20–145 ms each, every one a single uninterruptible call), the
  environment bake and the post chain. Getting further means fewer distinct materials in the hero, or a
  drawn hero that becomes 3D on the first scroll. Both cost the opening picture, so neither was done.

## 7. Measured (22 December 2026, Ryzen 5 laptop with integrated graphics, production build)

| What                                                        | Result                                                                   | Target             |
| ----------------------------------------------------------- | ------------------------------------------------------------------------ | ------------------ |
| Lighthouse, home, desktop (3 runs)                          | performance 72 / 60 / 74, accessibility 100, best practices 100, SEO 100 | 85 / 95 / 95 / 100 |
| Lighthouse, case study, desktop                             | 89 / 100 / 100 / 100                                                     | same               |
| Lighthouse, home, mobile (4× CPU throttle)                  | 35 / 100 / 100 / 100, LCP 5.1 s                                          | same, LCP < 2.5 s  |
| LCP and CLS, home, desktop                                  | 1.0 s, 0.007–0.043                                                       | < 2.5 s, < 0.05    |
| Initial JavaScript                                          | 98 KB gz, then three.js 242 KB gz after first paint                      | < 350 KB           |
| Frame time, automatic tier, laptop throttled to 64 % clock  | about 18 ms after the step down                                          | 16.7 ms            |
| Frame time, high tier, laptop not throttled (earlier build) | 18–23 ms                                                                 | 16.7 ms            |
| Unit tests                                                  | 48 passed                                                                |                    |
| End-to-end                                                  | 33 passed: WebGPU 11, WebGL 2 12, static 10                              |                    |

The laptop was shared with other work, so the timings vary between runs. Nothing was measured on a real phone.
