/**
 * Pad printing for the calendar discs and plate: generated canvases in plate units (y up, origin at
 * the centre of the part), turned into textures. Fonts are set in units through a scale trick.
 */
import { CanvasTexture, SRGBColorSpace } from 'three/webgpu';

export const FONTS = {
  bodoni: "600 {s}px 'Bodoni Moda Variable'",
  bodoniItalic: "italic 500 {s}px 'Bodoni Moda Variable'",
  mono: "500 {s}px 'Geist Mono'",
  sans: "600 {s}px 'Hanken Grotesk Variable'",
};

/** make sure the faces are ready before anything is rasterised */
export function loadFonts() {
  return Promise.all(Object.values(FONTS).map((f) => document.fonts.load(f.replace('{s}', '40')))).catch(
    () => [],
  );
}

/**
 * Canvas px per font unit in the scale trick. Kept small on purpose: Bodoni Moda is an optical-size
 * font and the browser picks the optical size from the px size, so a huge px size would select the
 * display cut whose hairlines vanish at reading size. ~20 px selects a robust text cut.
 */
const Q = 2;

export interface Sheet {
  c: HTMLCanvasElement;
  g: CanvasRenderingContext2D;
}

/** a square canvas of `px` pixels covering a part of radius `R` units */
export function sheet(px: number, R: number): Sheet {
  const c = document.createElement('canvas');
  c.width = c.height = px;
  const g = c.getContext('2d')!;
  const k = px / (2 * R);
  g.setTransform(k, 0, 0, -k, px / 2, px / 2);
  return { c, g };
}

/** text centred at (x, y) in units, `size` units high, rotated `rot` radians counter-clockwise */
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
  g.rotate(rot);
  g.scale(1 / Q, -1 / Q);
  g.font = font.replace('{s}', String(size * Q));
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${spacing * Q}px`;
  g.fillText(s, (spacing * Q) / 2, 0);
  g.restore();
}

/** width of a string in units */
export function measure(g: CanvasRenderingContext2D, s: string, size: number, font: string, spacing = 0) {
  g.save();
  g.font = font.replace('{s}', String(size * Q));
  (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${spacing * Q}px`;
  const w = g.measureText(s).width / Q;
  g.restore();
  return w;
}

export function toTexture(c: HTMLCanvasElement, anisotropy = 8): CanvasTexture {
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = anisotropy;
  return t;
}
