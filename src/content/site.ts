/**
 * Every word on the site. Nothing here touches the DOM, so the build (vite.config.ts) can read it.
 *
 * The person is invented. The projects are real: names, dates, tools and descriptions come from the
 * repositories they link to, so check there before changing one.
 */

export const person = {
  name: 'Tarun Lobo',
  role: 'Creative developer',
  city: 'Bengaluru',
  timeZone: 'Asia/Kolkata',
  github: 'https://github.com/muhsingig',
  /** leave empty to send visitors to GitHub; fill it in and every contact link becomes this address */
  email: '',
};

/** what is engraved and printed on the watch */
export const workshop = {
  short: person.name.split(' ').slice(-1)[0].toUpperCase(),
};

export const meta = {
  title: `${person.name}, ${person.role.toLowerCase()}`,
  description: `${person.name} is a ${person.role.toLowerCase()} in ${person.city} who designs and builds interactive 3D websites. The work is shown inside a mechanical watch that runs in your browser.`,
  url: 'https://movement-portfolio.vercel.app',
};

export type Category = 'Brand sites' | '3D sites' | 'Shops' | 'Apps';
export type Guilloche = 'barleycorn' | 'sunburst' | 'wave' | 'basket';
export type PartKind = 'jewel' | 'screw' | 'spring' | 'wheel' | 'pallet' | 'bridge' | 'balance' | 'crown';

/** a picture in /public/calibres/<slug>/, 1200 × 900 */
export interface Shot {
  file: string;
  caption: string;
}

export interface Project {
  /** url-safe id, used for /calibre/<slug> and /public/calibres/<slug>/ */
  slug: string;
  name: string;
  /** what it is, in a few words: follows the name in lists and titles */
  kind: string;
  /** when the repository was created on GitHub */
  year: number;
  month: number;
  category: Category;
  /** ids from `stack` below: only what the repository really uses */
  stack: string[];
  /** enamel tint of the project's dial, 0–360 (colour wheel hue) */
  accentHue: number;
  guillochePattern: Guilloche;
  /** any number: changes the cut of the drawn dial */
  coverSeed: number;
  summary: string;
  /** what a visitor gets */
  about: string;
  /** how it was made */
  build: string;
  featured: boolean;
  /** the watch part that stands for the project in the parts tray */
  part: PartKind;
  /** the first one is the cover */
  shots: Shot[];
  /** the live site, if there is one */
  url?: string;
  repo: string;
}

const repo = (name: string) => `${person.github}/${name}`;

export const projects: Project[] = [
  {
    slug: 'aurele',
    name: 'Aurèle',
    kind: 'watch brand site',
    year: 2026,
    month: 11,
    category: 'Brand sites',
    stack: ['css', 'javascript', 'three', 'glsl', 'canvas', 'lenis', 'node'],
    accentHue: 158,
    guillochePattern: 'sunburst',
    coverSeed: 11,
    summary: 'A site for an invented Geneva watchmaker. The 3D watch comes apart as you scroll.',
    about:
      'The watch on the page shows your own local time. As you scroll, it separates into its case, dial and movement, and the gears keep turning at their real speeds. It comes in yellow gold, steel and rose gold.',
    build:
      'The watch is modelled in code with Three.js rather than loaded from a file. Lenis smooths the scroll. If WebGL is missing, a fallback version of the page loads. Aurèle is not a real company and nothing is for sale.',
    featured: true,
    part: 'wheel',
    shots: [
      { file: 'cover.jpg', caption: 'The gold and green model on the opening screen' },
      { file: '2.jpg', caption: 'Case, movement and dial pulled apart' },
      { file: '3.jpg', caption: 'The gear train, close up' },
    ],
    url: 'https://aurele-theta.vercel.app',
    repo: repo('aurele-watch-maison'),
  },
  {
    slug: 'umbra',
    name: 'Umbra',
    kind: 'dark-sky lodge',
    year: 2026,
    month: 9,
    category: '3D sites',
    stack: ['css', 'javascript', 'glsl', 'canvas', 'webaudio', 'python'],
    accentHue: 222,
    guillochePattern: 'wave',
    coverSeed: 23,
    summary: 'One night at a lodge in Ladakh, from dusk to dawn, under the real stars for that date.',
    about:
      'Scrolling moves the clock through the new-moon night of 10 October 2026. The sky holds 5,044 catalogued stars, placed for 32.8° N. Tap one and the telescope turns to it, then a card says when its light set out. At dawn you can pick from the next six new moons.',
    build:
      'The sky is drawn in WebGL 2 without a 3D library. Python scripts prepare the star catalogue, and the whole site is built into one HTML file. The lodge is a concept, so the request form does not send anything.',
    featured: true,
    part: 'jewel',
    shots: [
      { file: 'cover.jpg', caption: 'Dusk over the plateau' },
      { file: '2.jpg', caption: 'Star trails around Polaris, drawn by scrolling' },
      { file: '3.jpg', caption: 'Choosing a new moon at dawn' },
    ],
    url: 'https://umbra-ashen-pi.vercel.app',
    repo: repo('umbra'),
  },
  {
    slug: 'stickler',
    name: 'Stickler',
    kind: 'frozen pop shop',
    year: 2026,
    month: 11,
    category: 'Shops',
    stack: ['css', 'javascript', 'three', 'glsl', 'canvas', 'node'],
    accentHue: 28,
    guillochePattern: 'barleycorn',
    coverSeed: 37,
    summary: 'A shop for an invented brand of fruit pops, with a joke printed on every stick.',
    about:
      'The page starts behind frosted glass that you wipe clear. Five pops sit on a turntable you can spin. Further down you open freezer doors, drag three boxes into a cooler and get a set price for them.',
    build:
      'The pops are Three.js models. The site is plain HTML, CSS and JavaScript with no build step. The brand is made up and the cart stops before payment.',
    featured: true,
    part: 'pallet',
    shots: [
      { file: 'cover.jpg', caption: 'The mango chilli pop cooling down' },
      { file: '2.jpg', caption: 'A joke on the stick' },
      { file: '3.jpg', caption: 'The five flavours in the freezer aisle' },
    ],
    url: 'https://stickler-frozen-pops.vercel.app',
    repo: repo('stickler-frozen-pops'),
  },
  {
    slug: 'moonshot',
    name: 'Moonshot',
    kind: 'energy drink site',
    year: 2026,
    month: 11,
    category: 'Brand sites',
    stack: ['css', 'javascript', 'three', 'gsap', 'canvas', 'lenis', 'node'],
    accentHue: 215,
    guillochePattern: 'basket',
    coverSeed: 41,
    summary: 'A brand and a site for a sparkling drink made with green coffee and Indian fruit.',
    about:
      'The can turns in 3D in front of a NASA photograph of the Moon, and four swatches change its flavour. Scrolling turns the can past the caffeine, the sugar and the fruit, then opens it.',
    build:
      'The brand came first: one blue, one wordmark and a crescent that runs round every can. The can is live Three.js, and the scroll scenes use GSAP. Moonshot is a concept and the drink does not exist.',
    featured: true,
    part: 'screw',
    shots: [
      { file: 'cover.jpg', caption: 'The can in front of the Moon' },
      { file: '2.jpg', caption: 'The can turning beside its caffeine figure' },
      { file: '3.jpg', caption: 'The monthly box' },
    ],
    url: 'https://moonshot-energy.vercel.app',
    repo: repo('moonshot-energy'),
  },
  {
    slug: 'idlewild',
    name: 'Idlewild',
    kind: 'car rental site',
    year: 2026,
    month: 11,
    category: 'Brand sites',
    stack: ['css', 'javascript', 'gsap', 'lenis'],
    accentHue: 36,
    guillochePattern: 'sunburst',
    coverSeed: 53,
    summary: 'A New York car rental club named after the old name of JFK airport.',
    about:
      'You can browse 21 cars from seven makers, filter them by brand, open the specifications and fill in a booking with pick-up and return dates.',
    build:
      'Plain HTML, CSS and JavaScript, with GSAP for the scroll timelines. The fleet lives in one data file, and the tabs, grid and booking menu are built from it. It is a concept, so bookings are not sent anywhere.',
    featured: true,
    part: 'balance',
    shots: [
      { file: 'cover.jpg', caption: 'The opening screen' },
      { file: '2.jpg', caption: 'How a rental works' },
      { file: '3.jpg', caption: 'The booking form' },
    ],
    url: 'https://idlewild-nyc.vercel.app',
    repo: repo('idlewild-car-rental'),
  },
  {
    slug: 'sobo-scooter-ride',
    name: 'SoBo Ride',
    kind: '3D scooter trip',
    year: 2026,
    month: 12,
    category: '3D sites',
    stack: ['css', 'javascript', 'three', 'glsl', 'canvas', 'webaudio', 'python'],
    accentHue: 190,
    guillochePattern: 'wave',
    coverSeed: 67,
    summary: 'Ride a scooter through South Bombay, from the Gateway of India to Marine Drive.',
    about:
      'It is a portfolio for a made-up developer, laid out as a ride with six stops. The day turns from golden hour to night on the way, the monsoon lifts you over the Back Bay, and H sounds the horn.',
    build:
      'The city, the taxis, the trees and the rider are all built from code in Three.js. The music, the engine and the rain are generated with Web Audio. No models, images or sound files are downloaded.',
    featured: true,
    part: 'spring',
    shots: [
      { file: 'cover.jpg', caption: 'The start at Apollo Bunder' },
      { file: '2.jpg', caption: 'Above the Back Bay in the rain' },
      { file: '3.jpg', caption: 'The road through Kala Ghoda' },
    ],
    url: 'https://sobo-scooter-ride.vercel.app',
    repo: repo('sobo-scooter-ride'),
  },
  {
    slug: 'afterglow',
    name: 'Afterglow',
    kind: 'lyrics app for Windows',
    year: 2026,
    month: 12,
    category: 'Apps',
    stack: ['css', 'javascript', 'electron', 'canvas', 'webaudio'],
    accentHue: 285,
    guillochePattern: 'wave',
    coverSeed: 71,
    summary: 'Full-screen album art and synced lyrics, with a glow round the screen that follows the music.',
    about:
      'It works with whatever is playing on the PC, including Spotify, YouTube and VLC. There is a karaoke mode, a lock-screen view with a large clock, and a screensaver.',
    build:
      'An Electron app that lives in the system tray. When there are people on the album cover, a small model on your own PC finds them so they can stand in front of the clock.',
    featured: false,
    part: 'crown',
    shots: [],
    repo: repo('afterglow'),
  },
  {
    slug: 'nacar',
    name: 'Nácar',
    kind: 'phone, watch and earbuds',
    year: 2026,
    month: 9,
    category: 'Brand sites',
    stack: ['css', 'javascript', 'canvas'],
    accentHue: 260,
    guillochePattern: 'barleycorn',
    coverSeed: 83,
    summary: 'Product pages for an invented electronics brand named after mother-of-pearl.',
    about:
      'Each product has its own page: the phone turns as you scroll, the watch face changes with the text beside it, and the earbud comes apart. There is also a comparison page and a configurator with live prices.',
    build:
      'It is a study of how Apple lays out a product page. The pages are static HTML with generated product renders, and they make no outside requests. Nothing can be bought.',
    featured: false,
    part: 'jewel',
    shots: [
      { file: 'cover.jpg', caption: 'The opening screen' },
      { file: '2.jpg', caption: 'The Pulso watch' },
    ],
    url: 'https://nacar-iota.vercel.app',
    repo: repo('Nacar'),
  },
  {
    slug: 'dayum-burgers',
    name: 'Dayum Burgers',
    kind: 'restaurant menu and ordering',
    year: 2026,
    month: 12,
    category: 'Shops',
    stack: ['css', 'javascript', 'webaudio'],
    accentHue: 130,
    guillochePattern: 'basket',
    coverSeed: 97,
    summary: 'An unofficial site for a burger place in Bandra, with a build-your-own burger page.',
    about:
      'You add food from the menu to a bag, and the order goes out as a WhatsApp message. The burger builder stacks the layers as you choose them.',
    build:
      'Static HTML, CSS and JavaScript. The menu, prices and opening hours sit in one file, so they are easy to change. I made it on my own and it is not connected to the restaurant.',
    featured: false,
    part: 'bridge',
    shots: [
      { file: 'cover.jpg', caption: 'The opening screen' },
      { file: '2.jpg', caption: 'Sides and drinks on the menu' },
      { file: '3.jpg', caption: 'How the burgers are made' },
    ],
    url: 'https://dayum-burgers.vercel.app',
    repo: repo('dayum-burgers'),
  },
  {
    slug: 'card-wall',
    name: 'Card Wall',
    kind: 'portfolio template',
    year: 2026,
    month: 11,
    category: '3D sites',
    stack: ['css', 'javascript', 'three', 'glsl', 'canvas', 'webaudio', 'lenis'],
    accentHue: 12,
    guillochePattern: 'basket',
    coverSeed: 101,
    summary: 'A 3D portfolio where you walk down a tunnel of project cards into a round gallery.',
    about:
      'The tunnel unrolls into a room with a small figure walking the floor. Each card comes off the wall as you scroll and opens a page about that project.',
    build:
      'Three.js and Lenis, with no build step. A new owner only edits one settings file and runs a script that photographs their sites for the wall. The person and clients in the demo are made up.',
    featured: false,
    part: 'screw',
    shots: [
      { file: 'cover.jpg', caption: 'Inside the tunnel' },
      { file: '2.jpg', caption: 'The gallery room' },
      { file: '3.jpg', caption: 'A card taken off the wall' },
    ],
    url: 'https://card-wall-portfolio.vercel.app',
    repo: repo('card-wall-portfolio'),
  },
  {
    slug: 'csr-performance',
    name: 'CSR Performance',
    kind: 'model car shop',
    year: 2026,
    month: 6,
    category: 'Shops',
    stack: ['css', 'typescript', 'react', 'next'],
    accentHue: 75,
    guillochePattern: 'sunburst',
    coverSeed: 113,
    summary: 'A storefront for die-cast model cars.',
    about: 'Visitors browse the collection and read about each car.',
    build: 'Next.js and React, written in TypeScript, with Framer Motion for the transitions.',
    featured: false,
    part: 'spring',
    shots: [
      { file: 'cover.jpg', caption: 'The opening screen' },
      { file: '2.jpg', caption: 'The collection' },
    ],
    url: 'https://csr-performance-three.vercel.app',
    repo: repo('csr-performance-store'),
  },
  {
    slug: 'world-cup-2026',
    name: 'World Cup 2026',
    kind: '3D fan site',
    year: 2026,
    month: 5,
    category: '3D sites',
    stack: ['css', 'javascript', 'three', 'glsl', 'gsap'],
    accentHue: 145,
    guillochePattern: 'barleycorn',
    coverSeed: 127,
    summary: 'An unofficial tribute to the 2026 World Cup, with a 3D match ball that follows the page.',
    about:
      'It has pages for teams, squads, fixtures, standings, host cities and past winners. The ball rolls down the page as you read and ends up in the net.',
    build: 'Three.js and GSAP, bundled with Vite. It is a fan project with no link to FIFA.',
    featured: false,
    part: 'wheel',
    shots: [{ file: 'cover.jpg', caption: 'The match ball beside the tournament figures' }],
    url: 'https://fifa-worldcup-26.vercel.app',
    repo: repo('world-cup-2026-3d'),
  },
];

export const featured = projects.filter((p) => p.featured);
export const projectBySlug = (slug: string) => projects.find((p) => p.slug === slug);

export const MONTHS = [
  ['Jan', 'January'],
  ['Feb', 'February'],
  ['Mar', 'March'],
  ['Apr', 'April'],
  ['May', 'May'],
  ['Jun', 'June'],
  ['Jul', 'July'],
  ['Aug', 'August'],
  ['Sep', 'September'],
  ['Oct', 'October'],
  ['Nov', 'November'],
  ['Dec', 'December'],
] as const;

/** 'November 2026' */
export const published = (p: Project) => `${MONTHS[p.month - 1][1]} ${p.year}`;

/** the browser tab and link preview title of a project page */
export const projectTitle = (p: Project) => `${p.name}, ${p.kind} | ${person.name}`;

/** the word printed for a category on the dial's lower register */
export const CATEGORY_MARK: Record<Category, string> = {
  'Brand sites': 'BRAND',
  '3D sites': '3D',
  Shops: 'SHOP',
  Apps: 'APP',
};

export interface Tech {
  id: string;
  name: string;
  /** 1–5, from the number of projects that use it: sets the size of its gear */
  weight: number;
  /** one line shown when the wheel is hovered or focused */
  note: string;
}

const tools: Omit<Tech, 'weight'>[] = [
  { id: 'css', name: 'HTML & CSS', note: 'Every project, and often most of it.' },
  { id: 'javascript', name: 'JavaScript', note: 'Usually without a framework or a build step.' },
  { id: 'canvas', name: 'Canvas 2D', note: 'Labels, dials and textures drawn in code.' },
  { id: 'three', name: 'Three.js', note: 'Watches, cans, pops and a scooter.' },
  { id: 'glsl', name: 'GLSL', note: 'Shaders for skies, glass and water.' },
  { id: 'webaudio', name: 'Web Audio', note: 'Generated sound, such as the scooter’s engine.' },
  { id: 'lenis', name: 'Lenis', note: 'Smooth scrolling.' },
  { id: 'gsap', name: 'GSAP', note: 'Scroll timelines.' },
  { id: 'node', name: 'Node.js', note: 'Small local servers and build scripts.' },
  { id: 'python', name: 'Python', note: 'Preparing data, such as the star catalogue.' },
  { id: 'typescript', name: 'TypeScript', note: 'The model car shop, and this site.' },
  { id: 'react', name: 'React', note: 'The model car shop.' },
  { id: 'next', name: 'Next.js', note: 'The model car shop.' },
  { id: 'electron', name: 'Electron', note: 'The lyrics app for Windows.' },
];

const uses = (id: string) => projects.filter((p) => p.stack.includes(id)).length;
const weightOf = (n: number) => (n >= 10 ? 5 : n >= 6 ? 4 : n >= 4 ? 3 : n >= 2 ? 2 : 1);

export const stack: Tech[] = tools.map((t) => ({ ...t, weight: weightOf(uses(t.id)) }));

export const techById = (id: string) => stack.find((t) => t.id === id);

export const hero = {
  line: `${person.role} in ${person.city}. I design and build interactive 3D websites.`,
  work: 'See the work',
  scrollHint: 'Scroll to put the watch together',
  assembled: 'The watch is running',
};

export const loader = {
  title: 'Winding the watch',
  sound: 'Start with sound',
  silent: 'Start without sound',
};

/** the words light up one per tick of the watch beside them */
export const escapement = {
  heading: 'This watch really runs',
  text: 'This part is the escapement. It stops and frees the gears eight times a second, and that is the tick you hear when the sound is on. Every hand, wheel and tick on this page is driven by the same simulated movement. The words you are reading light up in time with it.',
};

export const services = {
  heading: 'What I make',
  items: [
    {
      category: 'Brand sites',
      text: 'A name, a look and a launch page for a product, often with the product in 3D.',
    },
    { category: '3D sites', text: 'Places you move through by scrolling, drawn live in the browser.' },
    {
      category: 'Shops',
      text: 'Menus, carts and ordering, with the catalogue in one file that is easy to edit.',
    },
    { category: 'Apps', text: 'Desktop tools for things I wanted myself.' },
  ] satisfies { category: Category; text: string }[],
};

export const complications = {
  heading: 'Selected work',
  hint: 'Turn the crown, scroll or use the arrow keys.',
  crownLabel: 'Choose a project',
  open: 'Read more',
};

/** labels on the project pages */
export const projectPage = {
  published: 'Published',
  category: 'Type',
  tools: 'Made with',
  about: 'What it does',
  build: 'How it is built',
  shots: 'Screens',
  back: 'All work',
  /** followed by the next project's name */
  next: 'Next:',
  visit: 'Open the live site',
  code: 'View the code',
  nav: 'Projects',
};

export const gearTrainCopy = {
  heading: 'Tools I use',
  intro:
    'The more projects use a tool, the bigger its wheel. Spin one and the others turn with it. Click a wheel to take it out and see which projects stop.',
  introTouch:
    'The more projects use a tool, the bigger its wheel. Spin one and the others turn with it. Tap a wheel to take it out and see which projects stop.',
  /** readout when every wheel is in mesh */
  allEngaged: (n: number) => `All ${n} wheels are in place.`,
  turning: 'turning',
  stoppedState: 'stopped',
  engaged: 'engaged',
  disengaged: 'disengaged',
  notDriven: 'engaged, not driven',
  /** joins wheel names in the readout: "A, B and C" */
  and: 'and',
  stopped: (name: string, n: number) =>
    n === 0
      ? `Without ${name}, nothing stops.`
      : `Without ${name}, ${n} ${n === 1 ? 'project stops' : 'projects stop'}.`,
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
  months: MONTHS.map((m) => m[0]) as string[],
  plate: 'PERPETUAL CALENDAR',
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
  heading: 'About me',
  bio: [
    `I am ${person.name}. I do both the design and the code, and most of my projects start with a subject I like: a watch, the night sky, a street in Bombay.`,
    'I would rather draw a thing in code than download a model of it. It takes longer, but it loads faster and I can change any part of it.',
    'The calendar shows the day each project went up on GitHub.',
  ],
  portraitAlt: 'Line engraving of a watchmaker in profile with a loupe at the eye',
};

/** dates are the days the repositories were created */
export const timeline: Milestone[] = [
  { year: 2026, month: 5, day: 28, title: 'World Cup 2026', text: 'A fan site with a 3D match ball.' },
  { year: 2026, month: 6, day: 5, title: 'CSR Performance', text: 'A shop for model cars.' },
  { year: 2026, month: 9, day: 26, title: 'Nácar', text: 'A phone, a watch and earbuds.' },
  { year: 2026, month: 9, day: 30, title: 'Umbra', text: 'A night under the real stars.' },
  { year: 2026, month: 11, day: 6, title: 'Moonshot', text: 'A drink, a can and a site.' },
  { year: 2026, month: 11, day: 10, title: 'Aurèle', text: 'A watch that comes apart.' },
  { year: 2026, month: 12, day: 8, title: 'SoBo Ride', text: 'Bombay by scooter.' },
];

export const partsTray = {
  heading: 'All twelve projects',
  hint: 'Each project is a part of the watch. Pick one up to read about it, or hold Z to magnify.',
  hintTouch: 'Each project is a part of the watch. Tap one to read about it, or press and hold to magnify.',
  empty: 'Pick a part from the tray.',
  filters: ['All', 'Brand sites', '3D sites', 'Shops', 'Apps'] as const,
  open: 'Read more',
  close: 'Put it back',
  /** {n} = number of parts shown */
  shownAll: 'Showing all {n} projects.',
  /** {n} = number of parts shown, {f} = the filter */
  shownSome: 'Showing {n} in {f}.',
  closed: 'Part returned to the tray.',
};

export const contact = {
  label: 'Contact',
  heading: 'Wind the watch to finish',
  windHint: 'Drag the crown up, hold the space bar or use the arrow keys.',
  windHintTouch: 'Drag the crown up to wind.',
  windButton: 'Wind the watch',
  /** shown when the watch is wound */
  cta: person.email ? 'Write to me' : 'Find me on GitHub',
  /** before the link, for visitors who would rather not wind */
  direct: person.email ? 'Or write to me now:' : 'Or go straight to my code:',
  localTime: 'Local time in',
};

/** where every contact link goes */
export const contactLink = person.email
  ? { href: `mailto:${person.email}`, text: person.email }
  : { href: person.github, text: person.github.replace('https://', '') };

/** the links at the top of every page */
export const navigation = [
  { label: 'Work', to: 'complications' },
  { label: 'About', to: 'calendar' },
  { label: 'Contact', to: 'crown' },
] as const;

/** shown at the foot of the home page */
export const colophon = `${person.name} is an invented name. The projects are real, and their code is on GitHub.`;

/** the stops of the power reserve gauge */
export const sections = [
  { id: 'regulating', label: 'Loading' },
  { id: 'exploded', label: 'Start' },
  { id: 'escapement', label: 'How it runs' },
  { id: 'complications', label: 'Selected work' },
  { id: 'gear-train', label: 'Tools' },
  { id: 'calendar', label: 'About' },
  { id: 'parts-tray', label: 'All projects' },
  { id: 'crown', label: 'Contact' },
] as const;

export type SectionId = (typeof sections)[number]['id'];
