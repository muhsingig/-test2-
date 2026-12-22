/**
 * The engraving plate: the name rasterised from the display font into a generated canvas (no image
 * files). R = groove depth (the graver's V cut, from a blurred mask), G = graver order 0..1 so the
 * shader can cut the letterforms stroke by stroke, left to right through each glyph.
 */
import { CanvasTexture, LinearFilter, NoColorSpace } from 'three/webgpu';
import { breathe } from '../core/breathe';

/** extra stroke round every glyph, as a share of its size */
const GRAVER = 0.028;

/** `font` is a CSS font shorthand with `{s}` where the pixel size goes */
const fontOf = (l: { font: string; size: number }) => l.font.replace('{s}', `${l.size}px`);

export async function createEngravingMap(
  lines: { text: string; font: string; size: number }[],
  w = 2048,
  h = 512,
) {
  await Promise.all(lines.map((l) => document.fonts.load(fontOf(l))));
  const mask = document.createElement('canvas');
  mask.width = w;
  mask.height = h;
  const mc = mask.getContext('2d', { willReadFrequently: true })!;
  mc.fillStyle = '#000';
  mc.fillRect(0, 0, w, h);
  mc.fillStyle = '#fff';
  mc.textBaseline = 'alphabetic';
  await breathe();
  // lay out glyphs, remember each one's box for the order field
  const glyphs: { ch: string; x: number; y: number; font: string; w: number }[] = [];
  const total = lines.reduce((n, l) => n + l.text.replace(/\s/g, '').length, 0);
  let y: number;
  const heights = lines.map((l) => l.size * 1.05);
  const blockH = heights.reduce((a, b) => a + b, 0);
  y = (h - blockH) / 2;
  for (const l of lines) {
    mc.font = fontOf(l);
    const tw = mc.measureText(l.text).width;
    let x = (w - tw) / 2;
    const base = y + l.size * 0.82;
    for (const ch of l.text) {
      const cw = mc.measureText(ch).width;
      if (ch.trim()) glyphs.push({ ch, x, y: base, font: mc.font, w: cw });
      x += cw + (l.font.includes('Mono') ? 0 : l.size * 0.02);
    }
    y += l.size * 1.05;
  }
  await breathe();
  // order field
  const order = new Float32Array(w * h).fill(2);
  const g = document.createElement('canvas');
  const gc = g.getContext('2d', { willReadFrequently: true })!;
  for (const [i, gl] of glyphs.entries()) {
    await breathe();
    const size = parseFloat(gl.font.match(/(\d+(\.\d+)?)px/)![1]);
    const bx = Math.floor(gl.x - size * 0.3);
    const by = Math.floor(gl.y - size * 1.0);
    const bw = Math.ceil(gl.w + size * 0.6);
    const bh = Math.ceil(size * 1.35);
    g.width = bw;
    g.height = bh;
    gc.font = gl.font;
    gc.fillStyle = '#fff';
    // the graver has a width: hairlines that vanish at arm's length are cut a little wider
    gc.lineWidth = size * GRAVER;
    gc.strokeStyle = '#fff';
    gc.strokeText(gl.ch, gl.x - bx, gl.y - by);
    gc.fillText(gl.ch, gl.x - bx, gl.y - by);
    const d = gc.getImageData(0, 0, bw, bh).data;
    for (let yy = 0; yy < bh; yy++) {
      for (let xx = 0; xx < bw; xx++) {
        if (d[(yy * bw + xx) * 4 + 3] < 20) continue;
        const X = bx + xx;
        const Y = by + yy;
        if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
        // left to right through the glyph, with a slight diagonal like a graver's push
        const local = Math.min(1, Math.max(0, (xx - size * 0.3 + (bh - yy) * 0.25) / (gl.w + size * 0.3)));
        const o = (i + local) / total;
        const k = Y * w + X;
        if (o < order[k]) order[k] = o;
      }
    }
    mc.font = gl.font;
    mc.lineWidth = parseFloat(gl.font.match(/(\d+(\.\d+)?)px/)![1]) * GRAVER;
    mc.strokeStyle = '#fff';
    mc.strokeText(gl.ch, gl.x, gl.y);
    mc.fillText(gl.ch, gl.x, gl.y);
  }
  await breathe();
  // groove profile: blur the mask so the walls slope
  const blurred = document.createElement('canvas');
  blurred.width = w;
  blurred.height = h;
  const bc = blurred.getContext('2d', { willReadFrequently: true })!;
  bc.filter = 'blur(3px)';
  bc.drawImage(mask, 0, 0);
  const md = bc.getImageData(0, 0, w, h);
  await breathe();
  // dilate the order field by a few px so blurred walls inherit their glyph's order
  const out = bc.createImageData(w, h);
  const px = out.data;
  for (let Y = 0; Y < h; Y++) {
    if (Y % 16 === 0) await breathe();
    for (let X = 0; X < w; X++) {
      const k = Y * w + X;
      const depth = md.data[k * 4];
      let o = order[k];
      // only the walls need it: most of the plate is bare metal
      for (let r = 1; o > 1 && depth > 0 && r <= 4; r++) {
        if (k >= r) o = Math.min(o, order[k - r]);
        if (k + r < w * h) o = Math.min(o, order[k + r]);
        if (Y >= r) o = Math.min(o, order[k - r * w]);
        if (Y + r < h) o = Math.min(o, order[k + r * w]);
      }
      px[k * 4] = depth;
      px[k * 4 + 1] = o > 1 ? 255 : Math.round(o * 254);
      px[k * 4 + 3] = 255;
    }
  }
  bc.filter = 'none';
  bc.putImageData(out, 0, 0);
  const tex = new CanvasTexture(blurred);
  tex.colorSpace = NoColorSpace;
  tex.minFilter = LinearFilter;
  tex.magFilter = LinearFilter;
  tex.generateMipmaps = false;
  tex.flipY = true;
  return tex;
}
