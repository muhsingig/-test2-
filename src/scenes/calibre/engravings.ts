/**
 * The subjects cut into the enamel plaques: one line engraving per gallery caption, as SVG path data
 * on the plaque's 400×300 field (clear of the bezel and the cartouche). Pure string building.
 * To use one, name it in a project's `drawings` in content/site.ts.
 */
type P = [number, number];
/** a cut: path data and its width; `soft` cuts are shallower (construction and context lines) */
export interface Cut {
  d: string;
  w?: number;
  soft?: boolean;
}

const TAU = Math.PI * 2;
const n = (v: number) => v.toFixed(1);
const line = (...p: P[]) => 'M' + p.map(([x, y]) => `${n(x)} ${n(y)}`).join('L');
const ell = (x: number, y: number, rx: number, ry = rx, rot = 0) => {
  const c = Math.cos(rot) * rx;
  const s = Math.sin(rot) * rx;
  const deg = n((rot * 180) / Math.PI);
  const arc = (sx: number, sy: number) => `A${n(rx)} ${n(ry)} ${deg} 1 1 ${n(sx)} ${n(sy)}`;
  return `M${n(x - c)} ${n(y - s)}${arc(x + c, y + s)}${arc(x - c, y - s)}Z`;
};
const rect = (x: number, y: number, w: number, h: number) => `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}Z`;
const plot = (from: number, to: number, steps: number, fn: (t: number) => P) =>
  line(...Array.from({ length: steps + 1 }, (_, i) => fn(from + ((to - from) * i) / steps)));
const range = <T>(k: number, fn: (i: number) => T) => Array.from({ length: k }, (_, i) => fn(i));
const arc = (x: number, y: number, r: number, a0: number, a1: number) =>
  plot(a0, a1, 28, (a) => [x + Math.cos(a) * r, y + Math.sin(a) * r]);
/** mirrored outline around a vertical axis, from [half-width, y] stations */
const turned = (x: number, s: P[]) =>
  line(...s.map(([r, y]): P => [x - r, y]), ...[...s].reverse().map(([r, y]): P => [x + r, y])) + 'Z';
const phone = (x: number, y: number, w: number, h: number) =>
  `M${n(x + 12)} ${n(y)}h${n(w - 24)}q12 0 12 12v${n(h - 24)}q0 12 -12 12h${n(24 - w)}q-12 0 -12 -12v${n(24 - h)}q0 -12 12 -12Z`;

const ROUTES: P[][] = [
  [[44, 92], [128, 92], [176, 140], [268, 140], [316, 92], [358, 92]],
  [[44, 206], [112, 206], [178, 140], [240, 78], [300, 48]],
  [[84, 44], [84, 164], [140, 220], [356, 220]],
  [[44, 140], [178, 140], [246, 208], [246, 246]],
  [[356, 160], [288, 160], [268, 140], [208, 80], [130, 48]],
]; // prettier-ignore
const network = (soft = false): Cut[] => [
  ...ROUTES.map((r, i): Cut => ({ d: line(...r), w: i ? 2 : 3, soft })),
  { d: ROUTES.flatMap((r) => r.slice(1, -1).map(([x, y]) => ell(x, y, 4.6))).join(''), w: 1.6, soft },
];
const vase = (x: number, y: number, s: number, k = 0) => {
  const shapes: P[][] = [
    [[9, 0], [8, 14], [26, 40], [30, 66], [22, 96], [14, 108]],
    [[24, 0], [20, 8], [32, 34], [34, 60], [26, 92], [20, 104]],
    [[6, 0], [6, 38], [20, 58], [27, 80], [20, 102], [13, 108]],
  ]; // prettier-ignore
  return turned(
    x,
    shapes[k].map(([r, h]): P => [r * s, y + h * s]),
  );
};
const bottle = (x: number, y: number, s: number) =>
  turned(x, ([[9, 0], [9, 22], [13, 24], [13, 34], [30, 48], [34, 60], [34, 150], [30, 156]] as P[]).map(([r, h]): P => [r * s, y + h * s])) +
  line([x - 34 * s, y + 92 * s], [x + 34 * s, y + 92 * s]); // prettier-ignore
const plane = (x: number, y: number, s: number, rot: number) => {
  const t = ([px, py]: P): P => [
    x + (px * Math.cos(rot) - py * Math.sin(rot)) * s,
    y + (px * Math.sin(rot) + py * Math.cos(rot)) * s,
  ];
  const pts: P[] = [[38, 0], [-34, -22], [-20, 0], [-34, 14], [38, 0], [-20, 0], [-16, 20], [-6, 7]]; // prettier-ignore
  return line(...pts.map(t));
};
const wheel = (x: number, y: number, r: number, teeth: number, depth: number, hook = 0) =>
  line(
    ...range(teeth * 2, (i): P => {
      const a = (i / (teeth * 2)) * TAU + (i % 2 ? 0 : hook);
      const q = i % 2 ? r - depth : r;
      return [x + Math.cos(a) * q, y + Math.sin(a) * q];
    }),
  ) + 'Z';
const branch = (x: number, y: number, a: number, l: number, depth: number, out: string[]) => {
  const x1 = x + Math.cos(a) * l;
  const y1 = y + Math.sin(a) * l;
  out.push(line([x, y], [x1, y1]));
  if (!depth) {
    out.push(ell(x1, y1, 1.8));
    return;
  }
  for (const d of [-0.62, -0.3, 0, 0.3, 0.62]) branch(x1, y1, a + d, l * 0.52, depth - 1, out);
};
const swirl = (x: number, y: number, r: number, turns: number, a0 = 0, dir = 1) =>
  plot(0, 1, 70, (t) => {
    const a = a0 + dir * t * turns * TAU;
    const q = r * (1 - t) ** 0.8;
    return [x + Math.cos(a) * q, y + Math.sin(a) * q * 0.82];
  });
const bellShape = (x: number, y: number, s: number) =>
  turned(x, ([[10, 0], [26, 6], [36, 24], [41, 60], [50, 92], [70, 118], [72, 128]] as P[]).map(([r, h]): P => [r * s, y + h * s])); // prettier-ignore

const DRAW = {
  // Vantor Rail
  'rail-network': () => network(),
  'rail-ripple': () => [
    ...network(true),
    ...range(6, (i): Cut => ({ d: ell(246, 140, 14 + i * 19), w: 2.4 - i * 0.3 })),
  ],
  'rail-platform': () => [
    // a train standing at the platform, in elevation: canopy, clock, two coaches, rails
    { d: 'M40 74H360L346 60H54Z' + line([92, 74], [92, 188]) + line([308, 74], [308, 188]) + line([92, 92], [110, 74]) + line([308, 92], [290, 74]), w: 1.8 },
    { d: ell(200, 92, 13) + line([200, 74], [200, 79]) + line([200, 92], [200, 84]) + line([200, 92], [206, 95]), w: 1.7 },
    { d: 'M36 196V136Q36 122 50 122H194V196Z' + 'M206 196V122H326Q350 124 364 168V196Z', w: 2.2 },
    { d: range(4, (i) => rect(48 + i * 36, 134, 26, 22)).join('') + range(3, (i) => rect(216 + i * 36, 134, 26, 22)).join('') + 'M326 134H334Q344 140 350 156H326Z', w: 1.5 },
    { d: line([36, 172], [194, 172]) + line([206, 172], [364, 172]) + line([194, 186], [206, 186]), w: 1.2, soft: true },
    { d: [66, 90, 146, 170, 232, 256, 312, 336].map((x) => ell(x, 203, 7)).join(''), w: 1.8 },
    { d: line([30, 211], [370, 211]) + line([30, 216], [370, 216]), w: 1.5 },
    { d: range(17, (i) => line([36 + i * 20.5, 216], [32 + i * 20.5, 226])).join(''), w: 1.1, soft: true },
  ],
  // Isola Skincare
  bottle: () => [
    { d: bottle(200, 62, 1.12), w: 2.2 },
    { d: range(9, (i) => line([222 + i * 1.6, 176 + i * 6.6], [236, 162 + i * 6.6])).join('') + line([172, 134], [172, 226]), w: 1.2 },
    { d: range(6, (i) => line([48, 44 + i * 5], [158, 92 + i * 22])).join(''), soft: true },
    { d: line([84, 238], [316, 238]) },
  ],
  fennel: () => {
    const out: string[] = [];
    branch(200, 246, -TAU / 4, 88, 3, out);
    return [{ d: out.join(''), w: 1.3 }];
  },
  'phone-bottle': () => [
    { d: phone(146, 40, 108, 204), w: 2.2 },
    { d: bottle(200, 72, 0.72), w: 1.8 },
    { d: line([166, 206], [234, 206]) + line([166, 218], [212, 218]) + line([186, 50], [214, 50]), w: 1.4 },
  ],
  // Brightwater Bank
  'identity-check': () => [
    { d: ell(200, 122, 40, 52), w: 2.2 },
    { d: ['M122 74V48H148', 'M278 74V48H252', 'M122 172V198H148', 'M278 172V198H252'].join(''), w: 2.4 },
    { d: range(12, (i) => line([134, 66 + i * 10], [266, 66 + i * 10])).join(''), soft: true },
    { d: range(4, (i) => ell(155 + i * 30, 228, i < 3 ? 6 : 9)).join('') + range(3, (i) => line([162 + i * 30, 228], [177 + i * 30, 228])).join(''), w: 1.6 },
  ],
  easing: () => [
    { d: range(3, (i) => rect(48 + i * 106, 62, 92, 128)).join(''), w: 1.2, soft: true },
    { d: range(3, (i) => plot(0, 1, 40, (t) => {
      const v = [1 - (1 - t) ** 3, 1 - Math.exp(-5 * t) * Math.cos(9 * t), t * t * (3 - 2 * t)][i];
      return [48 + i * 106 + t * 92, 190 - v * 108];
    })).join(''), w: 2.4 },
    { d: range(3, (i) => line([48 + i * 106, 214], [48 + i * 106 + 40 + i * 24, 214]) + line([48 + i * 106, 208], [48 + i * 106, 220])).join(''), w: 1.6 },
  ],
  'progress-six': () => [
    { d: range(6, (i) => arc(200, 142, 84, -TAU / 4 + (i / 6) * TAU + 0.05, -TAU / 4 + ((i + 1) / 6) * TAU - 0.05)).join(''), w: 1.6, soft: true },
    { d: range(4, (i) => arc(200, 142, 74, -TAU / 4 + (i / 6) * TAU + 0.05, -TAU / 4 + ((i + 1) / 6) * TAU - 0.05)).join(''), w: 4 },
    { d: wheel(200, 142, 48, 24, 7, 0.05) + ell(200, 142, 8), w: 1.6 },
    { d: line([200, 142], [200 + Math.cos(TAU / 4 + TAU / 6) * 66, 142 + Math.sin(TAU / 4 + TAU / 6) * 66]), w: 2.4 },
  ],
  // Kiln & Co.
  'vase-shelf': () => [
    { d: vase(110, 108, 1.05, 0) + vase(200, 88, 1.28, 1) + vase(290, 108, 1.05, 2), w: 2.1 },
    { d: line([52, 224], [348, 224]) + line([52, 230], [348, 230]) },
    { d: range(5, (i) => line([70 + i * 65, 236], [60 + i * 65, 248])).join(''), soft: true },
  ],
  'vase-single': () => [
    { d: vase(200, 60, 1.62, 0), w: 2.4 },
    { d: range(8, (i) => arc(200, 116 + i * 9, 44 - Math.abs(i - 3) * 3, 0.25, 0.9)).join(''), soft: true },
    { d: line([284, 60], [284, 235]) + line([278, 60], [290, 60]) + line([278, 235], [290, 235]) + line([151, 248], [249, 248]) + line([151, 243], [151, 253]) + line([249, 243], [249, 253]), w: 1.3 },
  ],
  timer: () => [
    { d: ell(200, 144, 88) + ell(200, 144, 80), w: 1.8 },
    { d: range(60, (i) => { const a = (i / 60) * TAU; const r = i % 5 ? 74 : 66; return line([200 + Math.cos(a) * r, 144 + Math.sin(a) * r], [200 + Math.cos(a) * 78, 144 + Math.sin(a) * 78]); }).join('') },
    { d: range(26, (i) => { const a = -TAU / 4 + (i / 26) * TAU * 0.68; return line([200 + Math.cos(a) * 16, 144 + Math.sin(a) * 16], [200 + Math.cos(a) * 58, 144 + Math.sin(a) * 58]); }).join(''), w: 1.2, soft: true },
    { d: line([200, 144], [200 + Math.cos(TAU * 0.43) * 62, 144 + Math.sin(TAU * 0.43) * 62]) + ell(200, 144, 5), w: 2.6 },
  ],
  // Orbitfield
  'orbit-mark': () => [
    { d: range(7, (i) => ell(200, 142, 96, 30 + i * 2, (i / 7) * Math.PI)).join(''), w: 1.5 },
    { d: ell(200, 142, 11) + ell(290, 109, 5) + ell(131, 204, 4), w: 2.4 },
  ],
  slides: () => [
    { d: range(6, (i) => rect(56 + (i % 3) * 102, 62 + Math.floor(i / 3) * 92, 86, 64)).join(''), w: 1.8 },
    { d: range(6, (i) => { const x = 56 + (i % 3) * 102; const y = 62 + Math.floor(i / 3) * 92; return ell(x + 24 + i * 7, y + 30, 18, 7 + i, i * 0.5) + line([x + 8, y + 52], [x + 34, y + 52]); }).join(''), w: 1.2 },
  ],
  generator: () => [
    { d: rect(48, 48, 304, 192) + line([256, 48], [256, 240]), w: 1.8 },
    { d: range(5, (i) => ell(152, 144, 78, 22 + i * 6, i * 0.62)).join('') + ell(152, 144, 7), w: 1.4 },
    { d: range(5, (i) => line([272, 78 + i * 34], [336, 78 + i * 34]) + ell(284 + ((i * 23) % 44), 78 + i * 34, 5)).join(''), w: 1.6 },
  ],
  // Northpine Studio
  glasshouse: () => [
    { d: line([72, 226], [72, 128], [136, 70], [200, 52], [264, 70], [328, 128], [328, 226], [72, 226]), w: 2.2 },
    { d: range(7, (i) => line([104 + i * 32, 226], [104 + i * 32, 128 - [29, 58, 67, 76, 67, 58, 29][i]])).join('') + [128, 160, 194].map((y) => line([72, y], [328, y])).join('') },
    { d: range(5, (i) => line([112 + i * 44, 226], [106 + i * 44, 196], [112 + i * 44, 180], [120 + i * 44, 198], [112 + i * 44, 226])).join(''), w: 1.2, soft: true },
  ],
  'light-beams': () => [
    { d: range(5, (i) => line([80 + i * 60, 44], [50 + i * 58, 168]) + line([80 + i * 60, 44], [110 + i * 62, 168])).join(''), soft: true, w: 1.3 },
    { d: range(5, (i) => ell(80 + i * 60, 44, 6)).join(''), w: 2 },
    { d: range(53, (i) => { const h = 6 + 26 * Math.abs(Math.sin(i * 0.5) * Math.cos(i * 0.17)); return line([44 + i * 6, 206 - h], [44 + i * 6, 206 + h]); }).join(''), w: 1.8 },
  ],
  'phone-wave': () => [
    { d: phone(146, 40, 108, 204), w: 2.2 },
    { d: ell(200, 112, 36) + ell(200, 112, 26) + ell(200, 112, 5), w: 1.5 },
    { d: range(16, (i) => { const h = 3 + 14 * Math.abs(Math.sin(i * 0.9)); return line([163 + i * 5, 186 - h], [163 + i * 5, 186 + h]); }).join('') + line([164, 218], [236, 218]), w: 1.7 },
  ],
  // A tourbillon in one shader
  'cage-rest': () => [
    { d: ell(200, 142, 94) + ell(200, 142, 86) + ell(200, 142, 12), w: 1.9 },
    { d: range(3, (i) => { const a = -TAU / 4 + (i / 3) * TAU; return line([200 + Math.cos(a - 0.5) * 12, 142 + Math.sin(a - 0.5) * 12], [200 + Math.cos(a) * 86, 142 + Math.sin(a) * 86], [200 + Math.cos(a + 0.5) * 12, 142 + Math.sin(a + 0.5) * 12]); }).join(''), w: 2 },
    { d: swirl(200, 142, 54, 5), w: 1.1 },
  ],
  'escape-detail': () => [
    { d: wheel(158, 152, 86, 15, 24, 0.17) + ell(158, 152, 46) + ell(158, 152, 9), w: 1.9 },
    { d: line([322, 150], [282, 138], [246, 96], [254, 92], [284, 126], [286, 170], [252, 206], [246, 200], [276, 162], [322, 158]) + ell(292, 150, 7), w: 2.2 },
  ],
  'distance-fields': () => [
    { d: range(7, (i) => plot(0, TAU, 150, (a) => { const r = 26 + i * 12 + 9 * Math.cos(a * 9) * Math.exp(-i * 0.42); return [200 + Math.cos(a) * r, 142 + Math.sin(a) * r]; })).join(''), w: 1.3 },
    { d: plot(0, TAU, 150, (a) => { const r = 38 + 9 * Math.cos(a * 9) * 0.65; return [200 + Math.cos(a) * r, 142 + Math.sin(a) * r]; }), w: 3 },
    { d: line([44, 142], [356, 142]) + line([200, 40], [200, 246]), soft: true },
  ],
  // Ink Tide
  'ink-settling': () => [
    { d: swirl(146, 112, 62, 2.6, 0.4) + swirl(250, 152, 74, 3, 2.6, -1) + swirl(150, 204, 34, 2, 4), w: 1.7 },
    { d: range(4, (i) => plot(0, 1, 50, (t) => [44 + t * 312, 216 + i * 9 + Math.sin(t * 9 + i * 0.7) * (7 - i)])).join(''), w: 1.1, soft: true },
  ],
  'pressure-field': () => [
    { d: range(8, (i) => plot(0, TAU, 90, (a) => { const r = 12 + i * 11; const k = 1 + 0.2 * Math.sin(a * 2 + 0.6) + 0.1 * Math.sin(a * 3 + i * 0.2); return [188 + i * 2 + Math.cos(a) * r * k * 1.3, 142 + Math.sin(a) * r * k * 0.86]; })).join(''), w: 1.5 },
    { d: range(9, (i) => range(6, (j) => line([60 + i * 35, 52 + j * 36], [66 + i * 35, 52 + j * 36]) + line([63 + i * 35, 49 + j * 36], [63 + i * 35, 55 + j * 36])).join('')).join(''), soft: true, w: 1 },
  ],
  'cursor-stir': () => [
    { d: range(11, (i) => plot(0, 1, 60, (t) => { const x = 42 + t * 316; const y0 = 52 + i * 18; const dx = (x - 200) / 46; const dy = (y0 - 142) / 34; return [x, y0 + (dy >= 0 ? 1 : -1) * 24 * Math.exp(-dx * dx - Math.abs(dy) * 0.6)]; })).join(''), w: 1.3 },
    { d: line([190, 122], [190, 164], [200, 155], [207, 171], [214, 168], [207, 152], [220, 151], [190, 122]), w: 2.4 },
  ],
  // Loom
  'weave-grid': () => [
    { d: range(17, (i) => line([88 + i * 14, 46], [88 + i * 14, 242])).join('') + range(15, (j) => line([88, 46 + j * 14], [312, 46 + j * 14])).join(''), w: 0.9, soft: true },
    { d: range(224, (k) => { const i = k % 16; const j = Math.floor(k / 16); return (i + j) % 4 < 2 && (i * 3 + j) % 8 < 5 ? line([91 + i * 14, 50 + j * 14], [99 + i * 14, 50 + j * 14]) + line([91 + i * 14, 53 + j * 14], [99 + i * 14, 53 + j * 14]) + line([91 + i * 14, 56 + j * 14], [99 + i * 14, 56 + j * 14]) : ''; }).join(''), w: 1.7 },
  ],
  loom: () => [
    { d: line([64, 58], [336, 58]) + line([64, 66], [336, 66]) + line([64, 228], [336, 228]) + line([64, 236], [336, 236]) + line([70, 48], [70, 246]) + line([330, 48], [330, 246]), w: 2.2 },
    { d: range(24, (i) => line([82 + i * 10.3, 66], [82 + i * 10.3, 228])).join(''), w: 1, soft: true },
    { d: range(8, (j) => plot(0, 1, 90, (t) => [80 + t * 240, 222 - j * 8 + Math.sin(t * 24 * Math.PI + j * Math.PI) * 3])).join('') + line([112, 138], [128, 130], [196, 130], [212, 138], [196, 146], [128, 146], [112, 138]), w: 1.7 },
  ],
  swatches: () => [
    { d: rect(116, 42, 168, 204), w: 2 },
    { d: range(6, (i) => rect(130 + (i % 2) * 74, 56 + Math.floor(i / 2) * 58, 66, 44)).join(''), w: 1.5 },
    { d: range(6, (i) => { const x = 130 + (i % 2) * 74; const y = 56 + Math.floor(i / 2) * 58; return range(7, (k) => i % 3 === 0 ? line([x + 5 + k * 9, y + 4], [x + 5 + k * 9, y + 40]) : i % 3 === 1 ? line([x + 4, y + 5 + k * 5.6], [x + 62, y + 5 + k * 5.6]) : line([x + 4 + k * 8, y + 40], [x + 14 + k * 8, y + 4])).join(''); }).join('') + line([130, 234], [210, 234]), w: 1.1 },
  ],
  // Quiet Ledger
  'grid-keys': () => [
    { d: rect(64, 52, 272, 180) + range(5, (j) => line([64, 82 + j * 30], [336, 82 + j * 30])).join('') + range(3, (i) => line([132 + i * 68, 52], [132 + i * 68, 232])).join(''), w: 1.3 },
    { d: rect(134, 114, 64, 26) + rect(130, 110, 72, 34), w: 2.4 },
    { d: line([166, 106], [166, 90]) + line([160, 96], [166, 89], [172, 96]) + line([166, 148], [166, 164]) + line([160, 158], [166, 165], [172, 158]) + line([206, 127], [226, 127]) + line([219, 121], [227, 127], [219, 133]) + line([126, 127], [106, 127]) + line([113, 121], [105, 127], [113, 133]), w: 1.9 },
  ],
  announce: () => [
    { d: rect(52, 116, 150, 52) + line([102, 116], [102, 168]) + line([152, 116], [152, 168]), w: 1.8 },
    { d: line([62, 142], [92, 142]) + line([112, 142], [142, 142]) + line([162, 142], [192, 142]), w: 1.4, soft: true },
    { d: range(6, (i) => arc(214, 142, 20 + i * 21, -0.72, 0.72)).join(''), w: 2.1 },
  ],
  'million-rows': () => [
    { d: range(30, (i) => { const t = (i / 29) ** 2.1; const y = 62 + t * 180; const h = 34 + t * 126; return line([200 - h, y], [200 + h, y]); }).join(''), w: 1.3 },
    { d: range(6, (i) => line([200 + (i / 5 - 0.5) * 68, 62], [200 + (i / 5 - 0.5) * 320, 242])).join(''), w: 1.6 },
  ],
  // Paper Planes
  glide: () => [
    { d: plane(292, 116, 1.25, 0.1), w: 2.1 },
    { d: plot(0, 1, 50, (t) => [44 + t * 196, 176 - Math.sin(t * 2.6) * 78 + t * 6]), w: 1.6 },
    { d: range(4, (i) => plot(0, 1, 40, (t) => [60 + t * 280, 204 + i * 11 - Math.sin(t * Math.PI) * 9])).join(''), soft: true },
  ],
  stall: () => [
    { d: plane(232, 84, 1.2, -1.05), w: 2.1 },
    { d: plot(0, 1, 50, (t) => [48 + t * 160, 214 - 98 * t ** 2.4]), w: 1.6 },
    { d: range(3, (i) => swirl(276 + i * 24, 134 + i * 32, 17 + i * 3, 1.8, i)).join(''), w: 1.3, soft: true },
  ],
  landing: () => [
    { d: plane(284, 214, 1.2, 0.05), w: 2.1 },
    { d: plot(0, 1, 60, (t) => [48 + t * 188, 64 + 152 * (1 - (1 - t) ** 2.4)]), w: 1.6 },
    { d: line([40, 238], [360, 238]) + range(16, (i) => line([48 + i * 20, 238], [40 + i * 20, 247])).join(''), w: 1.3 },
  ],
  // Resonance
  'bell-profile': () => [
    { d: bellShape(200, 62, 1.28), w: 2.3 },
    { d: line([200, 40], [200, 248]) + line([96, 226], [304, 226]) + range(5, (i) => line([200, 74 + i * 32], [324, 74 + i * 32]) + line([320, 70 + i * 32], [328, 78 + i * 32])).join(''), soft: true, w: 1.1 },
  ],
  partials: () => [
    { d: line([54, 230], [350, 230]) + line([54, 230], [54, 46]), w: 1.6 },
    { d: ([[78, 150], [108, 92], [132, 168], [156, 64], [206, 112], [244, 44], [292, 78], [330, 30]] as P[]).map(([x, h]) => line([x, 230], [x, 230 - h]) + ell(x, 226 - h, 3.4)).join(''), w: 2.4 },
    { d: range(4, (i) => line([54, 190 - i * 40], [350, 190 - i * 40])).join(''), soft: true },
  ],
  'the-ring': () => [
    { d: bellShape(200, 76, 0.98) + ell(200, 208, 9), w: 2.2 },
    { d: range(4, (i) => arc(200, 150, 92 + i * 21, -0.55, 0.5) + arc(200, 150, 92 + i * 21, Math.PI - 0.5, Math.PI + 0.55)).join(''), w: 1.8 },
  ],
} satisfies Record<string, () => Cut[]>; // prettier-ignore

export type DrawingName = keyof typeof DRAW;
export const engraving = (name: DrawingName): Cut[] => DRAW[name]();
