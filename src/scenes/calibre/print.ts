/**
 * Generated canvases for the project's watch, drawn in dial-local millimetres (y up, origin at the
 * centre): the pad print over the enamel and the factory engraving round the caseback.
 */
import { CanvasTexture, SRGBColorSpace, NoColorSpace, LinearFilter } from 'three/webgpu';

const TAU = Math.PI * 2;
/** fonts are set at 50× and scaled down: canvas fonts below 1 px are unreliable */
const K = 50;

export function canvasFor(px: number, R: number) {
  const c = document.createElement('canvas');
  c.width = c.height = px;
  const g = c.getContext('2d')!;
  const k = px / (2 * R);
  g.setTransform(k, 0, 0, -k, px / 2, px / 2);
  return { c, g };
}

type Ctx = CanvasRenderingContext2D & { letterSpacing: string };

export function text(
  g: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  size: number,
  font: string,
  rot = 0,
  spacing = 0,
) {
  g.save();
  g.translate(x, y);
  g.scale(1 / K, -1 / K);
  g.rotate(-rot);
  g.font = font.replace('{s}', String(size * K));
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  (g as Ctx).letterSpacing = `${spacing * K}px`;
  g.fillText(s, (spacing * K) / 2, 0);
  g.restore();
}

/** width in mm of a string set at `size` mm */
export function measure(g: CanvasRenderingContext2D, s: string, size: number, font: string, spacing = 0) {
  g.save();
  g.font = font.replace('{s}', String(size * K));
  (g as Ctx).letterSpacing = '0px';
  const w = g.measureText(s).width / K + spacing * Math.max(0, Array.from(s).length - 1);
  g.restore();
  return w;
}

/**
 * Text on an arc, centred on angle `at` (radians, CCW from +x). `outside` = true reads with the
 * letters' feet towards the centre (top of a dial); false reads along the bottom.
 */
export function arcText(
  g: CanvasRenderingContext2D,
  s: string,
  r: number,
  at: number,
  size: number,
  font: string,
  spacing = 0,
  outside = true,
) {
  g.save();
  g.font = font.replace('{s}', String(size * K));
  const chars = Array.from(s);
  const widths = chars.map((ch) => g.measureText(ch).width / K + spacing);
  g.restore();
  const total = widths.reduce((a, b) => a + b, 0) - spacing;
  let acc = 0;
  chars.forEach((ch, i) => {
    const mid = acc + (widths[i] - spacing) / 2;
    const d = (total / 2 - mid) / r;
    const phi = outside ? at + d : at - d;
    text(
      g,
      ch,
      Math.cos(phi) * r,
      Math.sin(phi) * r,
      size,
      font,
      outside ? phi - Math.PI / 2 : phi + Math.PI / 2,
    );
    acc += widths[i];
  });
}

export const FONTS = {
  display: "500 {s}px 'Bodoni Moda Variable'",
  displayItalic: "italic 400 {s}px 'Bodoni Moda Variable'",
  mono: "500 {s}px 'Geist Mono'",
  body: "600 {s}px 'Hanken Grotesk Variable'",
};

export async function loadFonts() {
  await Promise.all(Object.values(FONTS).map((f) => document.fonts.load(f.replace('{s}', '20'))));
}

export interface PrintSpec {
  R: number;
  client: string;
  code: string;
  workshop: string;
  footer: string;
  sub: { x: number; y: number; r: number };
  px: number;
}

/** pad print: railway minute track, client name, calibre number, small-seconds scale */
export function drawPrint(o: PrintSpec): CanvasTexture {
  const { c, g } = canvasFor(o.px, o.R);
  const ink = '#ede8df';
  const gilt = '#c8a24a';
  g.strokeStyle = ink;
  g.fillStyle = ink;
  g.lineWidth = 0.045;
  for (const r of [13.55, 14.05]) {
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.stroke();
  }
  for (let i = 0; i < 60; i++) {
    const a = Math.PI / 2 - (i / 60) * TAU;
    const big = i % 5 === 0;
    g.lineWidth = big ? 0.12 : 0.05;
    g.beginPath();
    g.moveTo(Math.cos(a) * 13.55, Math.sin(a) * 13.55);
    g.lineTo(Math.cos(a) * 14.05, Math.sin(a) * 14.05);
    g.stroke();
    // five-minute numerals outside the track would crowd the bezel: dots inside instead
    if (big && i % 15 !== 0) {
      g.beginPath();
      g.arc(Math.cos(a) * 13.15, Math.sin(a) * 13.15, 0.075, 0, TAU);
      g.fill();
    }
  }
  // client name: fit to the space under 12; a hairline of shadow lifts the pad print off the
  // enamel (the canvas is scaled 1/50, so the blur is in canvas pixels)
  g.save();
  g.shadowColor = 'rgba(4, 12, 10, 0.75)';
  g.shadowBlur = 3;
  g.fillStyle = gilt;
  const name = o.client.toUpperCase();
  let size = 1.05;
  const maxW = 13.2;
  const w = measure(g, name, size, FONTS.display, size * 0.22);
  if (w > maxW) size *= maxW / w;
  text(g, name, 0, 6.0, size, FONTS.display, 0, size * 0.22);
  g.fillStyle = ink;
  text(g, o.code, 0, 4.55, 0.48, FONTS.mono, 0, 0.08);
  text(g, o.workshop, 0, 3.75, 0.3, FONTS.body, 0, 0.09);
  g.restore();
  // footer on the arc above 6, under the small seconds
  arcText(g, o.footer, 12.1, -Math.PI / 2, 0.32, FONTS.mono, 0.05, false);
  // small seconds scale
  const { x, y } = o.sub;
  g.strokeStyle = '#1d1f22';
  g.fillStyle = '#1d1f22';
  for (let i = 0; i < 60; i++) {
    const a = Math.PI / 2 - (i / 60) * TAU;
    const big = i % 5 === 0;
    g.lineWidth = big ? 0.08 : 0.035;
    const r0 = big ? o.sub.r - 0.62 : o.sub.r - 0.38;
    g.beginPath();
    g.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
    g.lineTo(x + Math.cos(a) * (o.sub.r - 0.12), y + Math.sin(a) * (o.sub.r - 0.12));
    g.stroke();
  }
  for (const [s, i] of [
    ['60', 0],
    ['15', 15],
    ['30', 30],
    ['45', 45],
  ] as const) {
    const a = Math.PI / 2 - (i / 60) * TAU;
    text(g, s, x + Math.cos(a) * (o.sub.r - 1.15), y + Math.sin(a) * (o.sub.r - 1.15), 0.42, FONTS.mono);
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** factory engraving round the caseback rim: a groove mask (R), filled with one repeating legend */
export function drawCasebackRing(R: number, legend: string, rText: number, size: number): CanvasTexture {
  const { c, g } = canvasFor(1536, R);
  g.fillStyle = '#000';
  g.fillRect(-R, -R, 2 * R, 2 * R);
  g.fillStyle = '#fff';
  g.strokeStyle = '#fff';
  // the legend repeated to fill the circumference exactly
  const circ = TAU * rText;
  const unit = measure(g, legend, size, FONTS.body, size * 0.16);
  const reps = Math.max(1, Math.floor(circ / (unit + size * 0.4)));
  const step = TAU / reps;
  for (let i = 0; i < reps; i++)
    arcText(g, legend, rText, Math.PI / 2 - i * step, size, FONTS.body, size * 0.16, true);
  // two fine turned lines framing the legend
  g.lineWidth = 0.06;
  for (const r of [rText - size * 0.95, rText + size * 0.95]) {
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.stroke();
  }
  // soften so the groove walls slope like a graver's V cut
  const out = document.createElement('canvas');
  out.width = out.height = c.width;
  const oc = out.getContext('2d')!;
  oc.filter = 'blur(1.6px)';
  oc.drawImage(c, 0, 0);
  const t = new CanvasTexture(out);
  t.colorSpace = NoColorSpace;
  t.minFilter = LinearFilter;
  t.magFilter = LinearFilter;
  t.generateMipmaps = false;
  return t;
}
