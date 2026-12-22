/**
 * ─────────────────────────────────────────────────────────────────────────────────────────────
 *  ALL COPY AND PROJECT DATA LIVES HERE.
 *
 *  To make the site yours, edit the values in this file only:
 *   1. `person` — your name, role, email, city, links.
 *   2. `projects` — your work. Keep 6 with `featured: true` (they go on the project wheel);
 *      the rest appear in the parts tray. Every field is explained next to `Project` below.
 *   3. `stack` — the technologies drawn as gears. `weight` 1–5 sets how big the gear is.
 *   4. `timeline` — milestones for the perpetual calendar.
 *
 *  Real images (optional): drop `cover.jpg` into `/public/calibres/<slug>/` and a square
 *  `/public/portrait.jpg`. They replace the generated art automatically.
 * ─────────────────────────────────────────────────────────────────────────────────────────────
 */

import type { DrawingName } from '../scenes/calibre/engravings';

export const person = {
  name: 'Alex Rowe',
  role: 'Creative Developer',
  email: 'hello@example.com',
  city: 'Bengaluru',
  /** IANA time zone of the city, used for the live local time in the contact section */
  timeZone: 'Asia/Kolkata',
  availability: 'Next service window: Q2',
  socials: [
    { label: 'GitHub', href: '#' },
    { label: 'LinkedIn', href: '#' },
    { label: 'X', href: '#' },
  ],
};

/** Derived names — no need to edit. */
const surname = person.name.split(' ').slice(-1)[0];
const initials = person.name
  .split(' ')
  .map((w) => w[0])
  .join('')
  .toUpperCase();
export const workshop = {
  name: `${surname.toUpperCase()} · Manufacture of Digital Movements`,
  short: surname.toUpperCase(),
  calibre: `Calibre ${initials}-01`,
  code: `${initials}-01`,
};

export const meta = {
  title: `${person.name} — ${person.role} · ${workshop.calibre}`,
  description: `${person.name} is a ${person.role.toLowerCase()} in ${person.city} building interactive 3D, motion and product engineering that keeps running. Every part has a reason to turn.`,
  url: 'https://movement-portfolio.vercel.app',
};

export type Category = 'WebGL' | 'Motion' | 'Product' | 'Experimental';
export type Guilloche = 'barleycorn' | 'sunburst' | 'wave' | 'basket';
export type PartKind = 'jewel' | 'screw' | 'spring' | 'wheel' | 'pallet' | 'bridge' | 'balance' | 'crown';

export interface Metric {
  label: string;
  /** the number shown, e.g. 62 */
  value: number;
  /** unit after the number, e.g. '%' or ' ms' */
  unit: string;
  /** full scale of the sub-dial the hand sweeps on */
  max: number;
}

export interface Project {
  /** url-safe id, used for /calibre/<slug> and /public/calibres/<slug>/ */
  slug: string;
  title: string;
  client: string;
  year: number;
  role: string;
  /** 2–6 capitals printed on the dial's role sub-dial, e.g. 'LEAD' */
  roleMark: string;
  category: Category;
  /** ids from `stack` below */
  stack: string[];
  /** enamel tint, 0–360 (colour wheel hue) */
  accentHue: number;
  guillochePattern: Guilloche;
  /** any number: changes the generated cover art */
  coverSeed: number;
  summary: string;
  problem: string;
  approach: string;
  outcome: string;
  metrics: [Metric, Metric, Metric];
  featured: boolean;
  /** the tiny part that represents the project in the parts tray */
  part: PartKind;
  timeline: string;
  /** captions for the gallery plaques on the case study */
  gallery: [string, string, string];
  /** the live project, if it can be visited: adds a link to the case study */
  url?: string;
  /**
   * what is engraved on each plaque: names from src/scenes/calibre/engravings.ts. Leave it out for
   * plain enamel, or add a cover.jpg to show the work itself
   */
  drawings?: [DrawingName, DrawingName, DrawingName];
}

export const projects: Project[] = [
  {
    slug: 'vantor-rail',
    title: 'Live network map',
    client: 'Vantor Rail',
    year: 2025,
    role: 'Lead creative developer',
    roleMark: 'LEAD',
    category: 'WebGL',
    stack: ['typescript', 'three', 'webgpu', 'node', 'wasm'],
    accentHue: 158,
    guillochePattern: 'wave',
    coverSeed: 11,
    summary:
      'Four thousand trains, one living map. Every service on the network, drawn at its true position, eight times a second.',
    problem:
      'Operations staff watched delays on six separate dashboards. By the time a knock-on delay was visible, it had already spread across two lines.',
    approach:
      'A WebGPU renderer draws the whole network as instanced geometry fed by a Rust/WASM interpolator, so positions stay smooth between 2-second feed updates. Delay propagates through the map as a slow ripple you can read from across the room.',
    outcome:
      'The control room retired four of its six dashboards within a month. Median time to spot a cascading delay fell from eleven minutes to under three.',
    metrics: [
      { label: 'Trains drawn live', value: 4100, unit: '', max: 5000 },
      { label: 'Faster delay detection', value: 73, unit: '%', max: 100 },
      { label: 'Frame budget used', value: 6, unit: ' ms', max: 16 },
    ],
    featured: true,
    part: 'wheel',
    timeline: '14 weeks',
    gallery: [
      'Network overview at rush hour',
      'Delay ripple across the eastern corridor',
      'Station detail, platform level',
    ],
    drawings: ['rail-network', 'rail-ripple', 'rail-platform'],
  },
  {
    slug: 'isola-skincare',
    title: '3D product launch',
    client: 'Isola Skincare',
    year: 2025,
    role: 'Creative developer, 3D',
    roleMark: '3D',
    category: 'WebGL',
    stack: ['typescript', 'three', 'gsap', 'glsl', 'blender'],
    accentHue: 14,
    guillochePattern: 'barleycorn',
    coverSeed: 23,
    summary:
      'A serum bottle you can turn in your hand, lit like a studio still life, loading in under two seconds on a phone.',
    problem:
      'The launch had one hero product and no retail presence. The page had to do the job of a counter, a tester and a sales assistant.',
    approach:
      'Physically based glass with real refraction, a single raking light and scroll-driven chapters that open the formula ingredient by ingredient. Every asset is compressed to fit a 1.8 MB budget.',
    outcome:
      'Pre-orders sold out in nine days. Visitors spent an average of two minutes forty with the bottle, and the page became the brand’s reference for every later launch.',
    metrics: [
      { label: 'Pre-order sell-through', value: 9, unit: ' days', max: 30 },
      { label: 'Average time on page', value: 160, unit: ' s', max: 240 },
      { label: 'Page weight', value: 1.8, unit: ' MB', max: 5 },
    ],
    featured: true,
    part: 'jewel',
    timeline: '8 weeks',
    gallery: ['Bottle under the key light', 'Ingredient chapter: sea fennel', 'Mobile product view'],
    drawings: ['bottle', 'fennel', 'phone-bottle'],
  },
  {
    slug: 'brightwater-bank',
    title: 'Onboarding motion system',
    client: 'Brightwater Bank',
    year: 2024,
    role: 'Motion engineer',
    roleMark: 'MOTION',
    category: 'Motion',
    stack: ['typescript', 'gsap', 'react', 'figma', 'playwright'],
    accentHue: 212,
    guillochePattern: 'basket',
    coverSeed: 37,
    summary:
      'A motion language for opening a bank account: calm, legible and fast enough that nobody waits for an animation.',
    problem:
      'Account opening took eleven screens and lost a third of applicants at identity checks. Every team animated in its own way, so the flow felt like six products.',
    approach:
      'A shared set of easing curves, durations and choreography rules, shipped as a typed library with Figma tokens. Progress is shown as a physical mechanism that advances, never as a spinner.',
    outcome:
      'Completion rose by 18 points. The library now drives every flow in the retail app, with motion tested in CI like any other behaviour.',
    metrics: [
      { label: 'Completion uplift', value: 18, unit: ' pts', max: 30 },
      { label: 'Flows on the system', value: 42, unit: '', max: 60 },
      { label: 'Longest transition', value: 320, unit: ' ms', max: 600 },
    ],
    featured: true,
    part: 'pallet',
    timeline: '5 months',
    gallery: ['Identity check choreography', 'Easing and duration tokens', 'Progress mechanism, step 4 of 6'],
    drawings: ['identity-check', 'easing', 'progress-six'],
  },
  {
    slug: 'kiln-and-co',
    title: 'Ceramics e-commerce',
    client: 'Kiln & Co.',
    year: 2024,
    role: 'Full-stack developer',
    roleMark: 'STACK',
    category: 'Product',
    stack: ['typescript', 'astro', 'node', 'postgres', 'gsap'],
    accentHue: 24,
    guillochePattern: 'sunburst',
    coverSeed: 41,
    summary:
      'A shop for one-off pots, where each piece exists exactly once and the stock count is always true.',
    problem:
      'Every pot is unique, so double-selling meant an apology and a refund. The old shop oversold one order in twenty during kiln drops.',
    approach:
      'Server-rendered pages with island interactivity, reservation locks in Postgres and a drop queue that holds a pot for ten minutes while you decide. Photography-led layouts with glaze-coloured accents.',
    outcome:
      'Zero oversells across fourteen kiln drops. Conversion doubled, and the potters stopped dreading launch day.',
    metrics: [
      { label: 'Oversold orders', value: 0, unit: '', max: 20 },
      { label: 'Conversion change', value: 104, unit: '%', max: 150 },
      { label: 'Largest drop', value: 380, unit: ' pots', max: 500 },
    ],
    featured: true,
    part: 'screw',
    timeline: '10 weeks',
    gallery: ['Drop day landing', 'Single-piece product page', 'Reservation timer'],
    drawings: ['vase-shelf', 'vase-single', 'timer'],
  },
  {
    slug: 'orbitfield',
    title: 'Generative brand identity',
    client: 'Orbitfield',
    year: 2023,
    role: 'Creative technologist',
    roleMark: 'TECH',
    category: 'Experimental',
    stack: ['typescript', 'glsl', 'wasm', 'figma'],
    accentHue: 46,
    guillochePattern: 'barleycorn',
    coverSeed: 53,
    summary:
      'A logo that is a system of orbits: every document, slide and screen draws its own, from the same rules.',
    problem:
      'A satellite-data company wanted an identity as precise as its product, usable by a team of forty without a designer in the loop.',
    approach:
      'A deterministic orbit generator compiled to WASM runs in the browser, in Figma and in the slide template, so a seed always draws the same mark everywhere.',
    outcome:
      'Forty-one thousand unique marks generated in the first year, none of them off-brand. The generator is now part of their public API docs.',
    metrics: [
      { label: 'Marks generated', value: 41, unit: 'k', max: 50 },
      { label: 'Generator size', value: 38, unit: ' KB', max: 100 },
      { label: 'Surfaces using it', value: 7, unit: '', max: 10 },
    ],
    featured: true,
    part: 'balance',
    timeline: '12 weeks',
    gallery: ['Orbit mark, seed 0x2F', 'Slide template system', 'Generator in the design tool'],
    drawings: ['orbit-mark', 'slides', 'generator'],
  },
  {
    slug: 'northpine-studio',
    title: 'Audio-reactive album site',
    client: 'Northpine Studio',
    year: 2023,
    role: 'Creative developer',
    roleMark: 'DEV',
    category: 'Motion',
    stack: ['typescript', 'webaudio', 'three', 'glsl', 'gsap'],
    accentHue: 352,
    guillochePattern: 'sunburst',
    coverSeed: 67,
    summary:
      'An album you walk through. Each track is a room, and every room is built from the sound playing in it.',
    problem:
      'A debut record from an independent label, with a budget for one music video. The site had to be the video, the press kit and the listening party.',
    approach:
      'Web Audio analysis drives shader parameters per frequency band, with choreography authored against the stems so every visual accent lands on a real musical event.',
    outcome:
      'Two hundred thousand listening sessions in launch week, and the album was played start to finish by 61% of visitors.',
    metrics: [
      { label: 'Full-album listens', value: 61, unit: '%', max: 100 },
      { label: 'Launch-week sessions', value: 200, unit: 'k', max: 250 },
      { label: 'Audio-to-light latency', value: 12, unit: ' ms', max: 50 },
    ],
    featured: true,
    part: 'spring',
    timeline: '9 weeks',
    gallery: ['Track 3, the glasshouse', 'Stem-driven light choreography', 'Listening room on mobile'],
    drawings: ['glasshouse', 'light-beams', 'phone-wave'],
  },
  // ── experiments (parts tray) ───────────────────────────────────────────────────────────
  {
    slug: 'single-shader-tourbillon',
    title: 'A tourbillon in one shader',
    client: 'Self-initiated',
    year: 2025,
    role: 'Author',
    roleMark: 'AUTHOR',
    category: 'Experimental',
    stack: ['glsl', 'webgpu'],
    accentHue: 200,
    guillochePattern: 'wave',
    coverSeed: 71,
    summary: 'A rotating escapement cage ray-marched in a single fragment shader, 3 KB of code.',
    problem: 'Could a complete regulating organ be described with signed distance functions alone?',
    approach:
      'Analytic gear SDFs, a cage that turns once a minute and a balance driven by the same 4 Hz clock as this site.',
    outcome:
      'Runs at 60 fps on a five-year-old phone and became the seed of the movement you are scrolling through.',
    metrics: [
      { label: 'Shader size', value: 3, unit: ' KB', max: 10 },
      { label: 'Frame time, mobile', value: 9, unit: ' ms', max: 16 },
      { label: 'Parts modelled', value: 61, unit: '', max: 100 },
    ],
    featured: false,
    part: 'crown',
    timeline: '3 weekends',
    gallery: ['Cage at rest', 'Escapement detail', 'Debug view of distance fields'],
    drawings: ['cage-rest', 'escape-detail', 'distance-fields'],
  },
  {
    slug: 'ink-tide',
    title: 'Ink Tide: fluid on compute',
    client: 'Self-initiated',
    year: 2025,
    role: 'Author',
    roleMark: 'AUTHOR',
    category: 'WebGL',
    stack: ['webgpu', 'typescript', 'three'],
    accentHue: 190,
    guillochePattern: 'wave',
    coverSeed: 83,
    summary: 'Stable fluids on WebGPU compute shaders, stirred by the cursor, settling like ink in water.',
    problem: 'How much of a fluid simulation can run in the browser before it stops feeling like a toy?',
    approach:
      'Pressure solve in compute passes, dye advection at half resolution, and an ink palette taken from fountain pens.',
    outcome: '512² simulation at 120 Hz on a laptop GPU. Open-sourced with a write-up on the solver.',
    metrics: [
      { label: 'Grid resolution', value: 512, unit: '²', max: 1024 },
      { label: 'Simulation rate', value: 120, unit: ' Hz', max: 144 },
      { label: 'Solver iterations', value: 24, unit: '', max: 40 },
    ],
    featured: false,
    part: 'jewel',
    timeline: '2 weeks',
    gallery: ['Ink settling', 'Pressure field debug', 'Cursor stirring'],
    drawings: ['ink-settling', 'pressure-field', 'cursor-stir'],
  },
  {
    slug: 'loom',
    title: 'Loom: pattern generator',
    client: 'Arashi Textile Mills',
    year: 2024,
    role: 'Developer',
    roleMark: 'DEV',
    category: 'Product',
    stack: ['typescript', 'node', 'react'],
    accentHue: 30,
    guillochePattern: 'basket',
    coverSeed: 97,
    summary: 'A tool that turns weave rules into production-ready SVG for a jacquard mill.',
    problem: 'Designers drew repeats by hand, and one misaligned thread ruined a whole bolt of cloth.',
    approach:
      'A rule-based weave engine with live previews and a validator that simulates the loom before export.',
    outcome: 'Pattern setup time dropped from two days to an afternoon, with no misprints since launch.',
    metrics: [
      { label: 'Setup time saved', value: 80, unit: '%', max: 100 },
      { label: 'Patterns shipped', value: 240, unit: '', max: 300 },
      { label: 'Misprints', value: 0, unit: '', max: 10 },
    ],
    featured: false,
    part: 'bridge',
    timeline: '6 weeks',
    gallery: ['Weave rule editor', 'Loom simulation', 'Export sheet'],
    drawings: ['weave-grid', 'loom', 'swatches'],
  },
  {
    slug: 'quiet-ledger',
    title: 'Quiet Ledger: accessible tables',
    client: 'Open source',
    year: 2024,
    role: 'Maintainer',
    roleMark: 'MAINT',
    category: 'Product',
    stack: ['typescript', 'react', 'playwright'],
    accentHue: 140,
    guillochePattern: 'basket',
    coverSeed: 101,
    summary: 'A data table component that a screen-reader user and a spreadsheet power user both enjoy.',
    problem: 'Most table libraries are fast or accessible, rarely both.',
    approach:
      'Virtualised rendering that keeps the full ARIA grid model, tested against three screen readers in CI.',
    outcome: 'Used in production by a dozen public-sector teams. One million rows scroll at 60 fps.',
    metrics: [
      { label: 'Rows at 60 fps', value: 1, unit: 'M', max: 2 },
      { label: 'Teams in production', value: 12, unit: '', max: 20 },
      { label: 'WCAG issues open', value: 0, unit: '', max: 10 },
    ],
    featured: false,
    part: 'screw',
    timeline: 'Ongoing',
    gallery: ['Grid keyboard model', 'Screen-reader announcements', 'One million rows'],
    drawings: ['grid-keys', 'announce', 'million-rows'],
  },
  {
    slug: 'paper-planes',
    title: 'Paper Planes: scroll physics',
    client: 'Self-initiated',
    year: 2023,
    role: 'Author',
    roleMark: 'AUTHOR',
    category: 'Motion',
    stack: ['gsap', 'typescript'],
    accentHue: 48,
    guillochePattern: 'sunburst',
    coverSeed: 113,
    summary: 'Scroll velocity becomes lift: folded planes glide, stall and land depending on how you read.',
    problem: 'Can scroll feel like a physical input rather than a timeline scrubber?',
    approach: 'A tiny rigid-body model with lift and drag, fed by smoothed scroll velocity and inertia.',
    outcome: 'A study that taught the inertia model used by the crown and gears on this site.',
    metrics: [
      { label: 'Lines of physics', value: 140, unit: '', max: 500 },
      { label: 'Planes in flight', value: 24, unit: '', max: 50 },
      { label: 'Input latency', value: 8, unit: ' ms', max: 50 },
    ],
    featured: false,
    part: 'spring',
    timeline: '1 week',
    gallery: ['Glide', 'Stall', 'Landing'],
    drawings: ['glide', 'stall', 'landing'],
  },
  {
    slug: 'resonance',
    title: 'Resonance: a bell foundry',
    client: 'Self-initiated',
    year: 2022,
    role: 'Author',
    roleMark: 'AUTHOR',
    category: 'Experimental',
    stack: ['webaudio', 'typescript', 'glsl'],
    accentHue: 36,
    guillochePattern: 'barleycorn',
    coverSeed: 127,
    summary: 'Cast a bell by drawing its profile, then hear it ring with modal synthesis.',
    problem: 'Bell founders tune by ear over weeks. Could a sketch predict the partials?',
    approach:
      'A profile-to-mode solver and additive synthesis of the first twelve partials, with the strike modelled as a short noise burst.',
    outcome: 'Featured in a sound-design course as an introduction to modal synthesis.',
    metrics: [
      { label: 'Partials modelled', value: 12, unit: '', max: 16 },
      { label: 'Solve time', value: 40, unit: ' ms', max: 100 },
      { label: 'Bells cast by visitors', value: 9, unit: 'k', max: 10 },
    ],
    featured: false,
    part: 'wheel',
    timeline: '4 weekends',
    gallery: ['Profile sketch', 'Partials spectrum', 'The ring'],
    drawings: ['bell-profile', 'partials', 'the-ring'],
  },
];

export const featured = projects.filter((p) => p.featured);
export const projectBySlug = (slug: string) => projects.find((p) => p.slug === slug);

export interface Tech {
  id: string;
  name: string;
  /** 1–5: how central it is to the work (sets the gear size) */
  weight: number;
  /** one line shown when the wheel is hovered or focused */
  note: string;
}

export const stack: Tech[] = [
  {
    id: 'typescript',
    name: 'TypeScript',
    weight: 5,
    note: 'Strict everywhere, including the shaders’ host code.',
  },
  { id: 'three', name: 'Three.js', weight: 5, note: 'WebGPU renderer, TSL materials, one canvas per site.' },
  {
    id: 'gsap',
    name: 'GSAP',
    weight: 4,
    note: 'Timelines, ScrollTrigger and custom eases for every motion.',
  },
  {
    id: 'glsl',
    name: 'GLSL & TSL',
    weight: 4,
    note: 'Procedural materials: no textures unless they earn it.',
  },
  { id: 'webgpu', name: 'WebGPU', weight: 3, note: 'Compute and render pipelines, with a WebGL 2 fallback.' },
  {
    id: 'node',
    name: 'Node.js',
    weight: 3,
    note: 'Build tooling, pre-rendering and small, boring services.',
  },
  { id: 'react', name: 'React', weight: 3, note: 'Product interfaces where a team already lives in it.' },
  { id: 'webaudio', name: 'Web Audio', weight: 2, note: 'Synthesised sound, never a sample library.' },
  { id: 'wasm', name: 'Rust & WASM', weight: 2, note: 'Hot loops moved out of JavaScript when it matters.' },
  { id: 'astro', name: 'Astro', weight: 2, note: 'Content sites that ship almost no JavaScript.' },
  { id: 'postgres', name: 'PostgreSQL', weight: 2, note: 'The data model before the interface.' },
  {
    id: 'playwright',
    name: 'Playwright',
    weight: 2,
    note: 'End-to-end tests and screenshot reviews of every page.',
  },
  { id: 'figma', name: 'Figma', weight: 2, note: 'Design handover, both directions.' },
  { id: 'blender', name: 'Blender', weight: 1, note: 'Blocking out scenes before they become code.' },
];

export const techById = (id: string) => stack.find((t) => t.id === id);

export const hero = {
  kicker: workshop.calibre,
  line: 'Every part has a reason to turn.',
  scrollHint: 'Scroll to assemble',
  assembled: 'Assembled. Regulated. Running.',
};

export const manifesto = {
  label: 'Escapement',
  heading: 'Released in measured steps.',
  text: 'A watch does not hurry. It releases its energy one tooth at a time, and that restraint is what makes it precise. I build interfaces the same way: every frame accounted for, every interaction given a reason, every part finished where nobody will look, because somebody always does.',
};

export interface Service {
  code: string;
  name: string;
  /** typical length of an engagement */
  length: string;
  /** what the client ends up with */
  receive: string;
  detail: string;
}

export const services: Service[] = [
  {
    code: `${workshop.code}·CD`,
    name: 'Creative Development',
    length: '8–14 weeks',
    receive: 'concept, design, launched site',
    detail: 'Launch sites, from first sketch to the last millisecond.',
  },
  {
    code: `${workshop.code}·3D`,
    name: 'WebGL & 3D',
    length: '4–10 weeks',
    receive: 'scene, shaders, tuned build',
    detail: 'Real-time product, data and brand worlds on WebGPU and WebGL.',
  },
  {
    code: `${workshop.code}·MI`,
    name: 'Motion & Interaction',
    length: '3–6 weeks',
    receive: 'tokens, prototypes, guidelines',
    detail: 'Motion systems with rules, so a product moves like one product.',
  },
  {
    code: `${workshop.code}·PE`,
    name: 'Product Engineering',
    length: '3 months or more',
    receive: 'typed, tested, documented code',
    detail: 'Typed, tested, accessible front ends that keep running for years.',
  },
];

/** column headings of the services sheet */
export const servicesSheet = {
  title: 'Calibre specification · services',
  caption: 'Services as a calibre specification sheet',
  code: 'Calibre',
  name: 'Function',
  length: 'Typical length',
  receive: 'You receive',
  detail: 'Notes',
};

export const complications = {
  label: 'Complications',
  heading: 'Selected calibres',
  hint: 'Turn the crown, scroll or use the arrow keys.',
  crownLabel: 'Project wheel crown',
  open: 'Open the calibre sheet',
};

/** labels on every calibre sheet (case study page) */
export const calibreSheet = {
  label: 'Calibre sheet',
  client: 'Client',
  year: 'Year',
  role: 'Role',
  timeline: 'Timeline',
  category: 'Category',
  finish: 'Finish',
  /** {p} = the project's guilloché pattern */
  finishValue: '{p} guilloché',
  components: 'Components',
  notes: 'Assembly notes',
  problem: 'Problem',
  approach: 'Approach',
  outcome: 'Outcome',
  measured: 'Measured',
  plaques: 'Plaques',
  nav: 'Calibres',
  back: 'Back to the complications',
  /** followed by the next client's name */
  next: 'Next calibre:',
  /** shown when a project has a `url` */
  visit: 'See it running',
  /** followed by the email address */
  enquire: 'Something like this in mind?',
};

export const gearTrainCopy = {
  label: 'Gear train',
  heading: 'The stack, in mesh.',
  intro:
    'Every tool is a wheel. Spin one and the whole train answers. Click a wheel to take it out of the movement and see what stops.',
  introTouch:
    'Every tool is a wheel. Spin one and the whole train answers. Tap a wheel to take it out of the movement and see what stops.',
  /** readout when every wheel is in mesh */
  allEngaged: (n: number) => `All ${n} wheels engaged. Every project turning.`,
  turning: 'turning',
  stoppedState: 'stopped',
  engaged: 'engaged',
  disengaged: 'disengaged',
  notDriven: 'engaged, not driven',
  /** joins wheel names in the readout: "A, B and C" */
  and: 'and',
  stopped: (name: string, n: number) =>
    n === 0
      ? `Remove ${name}: nothing stops.`
      : `Remove ${name}: ${n} ${n === 1 ? 'project stops' : 'projects stop'} turning.`,
};

export interface Milestone {
  year: number;
  month: number;
  day: number;
  title: string;
  text: string;
}

/** what the perpetual calendar prints and says */
export const calendarCopy = {
  months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  /** printed on the calendar plate, beside each window */
  windows: { date: 'DATE', month: 'MONTH', year: 'YEAR', leap: 'LEAP', moon: 'MOON' },
  /** the eight phases, from new moon round to waning crescent */
  moonPhases: [
    'new moon',
    'waxing crescent',
    'first quarter',
    'waxing gibbous',
    'full moon',
    'waning gibbous',
    'last quarter',
    'waning crescent',
  ],
};

export const about = {
  label: 'Perpetual calendar',
  heading: 'Twelve years, regulated.',
  bio: [
    `I am ${person.name}, a ${person.role.toLowerCase()} working from ${person.city} with studios and product teams in four time zones.`,
    'I grew up around my uncle’s clock repair bench, and I still build software the way he serviced movements: take it apart, understand every part, put it back better.',
    'Today I design and engineer interactive work that has to look extraordinary and keep running for years after launch.',
  ],
  portraitAlt: 'Line engraving of a watchmaker in profile with a loupe at the eye',
};

export const timeline: Milestone[] = [
  {
    year: 2014,
    month: 6,
    day: 12,
    title: 'First commission',
    text: 'A parts catalogue for a clock repair shop on Avenue Road.',
  },
  {
    year: 2016,
    month: 8,
    day: 1,
    title: 'Computer science',
    text: 'Graphics and human-computer interaction, nights spent on shaders.',
  },
  {
    year: 2018,
    month: 3,
    day: 19,
    title: 'Agency years',
    text: 'Front-end lead on launches for retail and finance clients.',
  },
  {
    year: 2020,
    month: 11,
    day: 4,
    title: 'First WebGL in production',
    text: 'A product configurator that sold more than the showroom.',
  },
  {
    year: 2022,
    month: 1,
    day: 10,
    title: 'Independent',
    text: 'Opened the workshop. Small team, long relationships.',
  },
  {
    year: 2024,
    month: 5,
    day: 23,
    title: 'Motion systems',
    text: 'Started shipping motion as tested, typed infrastructure.',
  },
  {
    year: 2026,
    month: 2,
    day: 2,
    title: 'Fifty movements',
    text: 'Fifty shipped projects, every one of them still running.',
  },
];

export const partsTray = {
  label: 'Parts tray',
  heading: 'The archive, sorted by part.',
  hint: 'Pick a part up with the tweezers to inspect it. Hold Z for the loupe.',
  hintTouch: 'Tap a part to inspect it. Press and hold for the loupe.',
  empty: 'No part on the bench. Pick one from the tray.',
  filters: ['All', 'WebGL', 'Motion', 'Product', 'Experimental'] as const,
  open: 'Open the calibre sheet',
  close: 'Put it back',
  stackLabel: 'Components',
  roleLabel: 'Role',
  yearLabel: 'Year',
  categoryLabel: 'Category',
  /** {n} = number of parts shown */
  shownAll: 'Showing all {n} parts.',
  /** {n} = number of parts shown, {f} = the filter */
  shownSome: 'Showing {n} {f} parts.',
  closed: 'Part returned to the tray.',
};

export const contact = {
  label: 'Wind the crown',
  low: 'Power reserve: low. Wind to continue.',
  windHint: 'Drag the crown upwards, hold the space bar or use the arrow keys.',
  windHintTouch: 'Drag the crown upwards to wind.',
  /** followed by the email address */
  direct: 'Or write straight away:',
  windButton: 'Wind the movement',
  cta: 'Let’s build something that keeps running.',
  copy: 'Copy email',
  copied: 'Copied to the clipboard',
  localTime: 'Local time in',
};

/** the links at the top of every page */
export const navigation = [
  { label: 'Work', to: 'complications' },
  { label: 'About', to: 'calendar' },
  { label: 'Contact', to: 'crown' },
] as const;

export const colophon = 'Every part finished by hand.';

export const sections = [
  { id: 'regulating', index: '00', label: 'Regulating' },
  { id: 'exploded', index: '01', label: 'Exploded view' },
  { id: 'escapement', index: '02', label: 'Escapement' },
  { id: 'complications', index: '03', label: 'Complications' },
  { id: 'gear-train', index: '04', label: 'Gear train' },
  { id: 'calendar', index: '05', label: 'Perpetual calendar' },
  { id: 'parts-tray', index: '06', label: 'Parts tray' },
  { id: 'crown', index: '07', label: 'Wind the crown' },
] as const;

export type SectionId = (typeof sections)[number]['id'];
