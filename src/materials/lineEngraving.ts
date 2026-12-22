/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Banknote line engraving. A portrait is cut as parallel lines whose WIDTH follows luminance (the
 * graver goes deeper, the line gets wider): one family of near-horizontal lines bent into relief by
 * the blurred luminance, a second, diagonal family crossing it only in the highlights, a double oval
 * cartouche around it. Paper ink (#E8EAEC) on velvet.
 *
 * Graver reveal: an engraving machine cuts the lines one after another from the top, each line from
 * left to right, with a hot burr at the cutting point; the crossing lines are cut in a second pass.
 *
 * The luminance map is generated here: from `/portrait.jpg` when supplied, otherwise a watchmaker
 * in profile with a loupe at the eye, drawn on a canvas (not a real person). R = luminance inside the
 * cartouche, G = blurred luminance (relief), B = cartouche mask.
 */
import { CanvasTexture, LinearFilter, MeshBasicNodeMaterial, NoColorSpace } from 'three/webgpu';
import {
  abs,
  atan,
  color,
  float,
  fract,
  fwidth,
  length,
  max,
  min,
  mix,
  smoothstep,
  step,
  texture,
  uniform,
  uv,
  vec2,
} from 'three/tsl';
import { drawPhoto, drawProfile } from './portraitArt';

type N = any;

export interface LineEngravingOptions {
  /** 0 → 1: how far the graver has cut */
  progress: { value: number };
  /** number of main lines across the plate (keep the pitch at a few device pixels) */
  lines: { value: number };
}

const PAPER = 0xe8eaec;

export function lineEngraving(map: CanvasTexture, o: LineEngravingOptions) {
  const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  const prog = uniform(0).onRenderUpdate(() => o.progress.value);
  const LINES: N = uniform(80).onRenderUpdate(() => o.lines.value);
  const p: N = uv();
  const t: N = texture(map, p);
  const L: N = t.r;
  const relief: N = t.g;
  const c: N = p.sub(0.5);

  // ── main family: horizontal, bowed by the relief so the lines model the form ─────────────────
  const v1: N = c.y.add(relief.mul(0.034)).add(c.x.mul(c.x).mul(0.05)).mul(LINES);
  const w1: N = min(smoothstep(0.1, 1.0, L).pow(1.25).mul(0.9), float(0.88));
  const d1: N = abs(fract(v1).sub(0.5));
  const aa1: N = max(fwidth(v1), float(1e-4));
  const ink1: N = smoothstep(w1.mul(0.5).add(aa1.mul(0.6)), w1.mul(0.5).sub(aa1.mul(0.6)), d1).mul(
    smoothstep(0.02, 0.07, w1),
  );

  // ── crossing family: diagonal, only where the light is strong ───────────────────────────────
  const ang = 0.96;
  const v2: N = c.x
    .mul(Math.cos(ang))
    .add(c.y.mul(Math.sin(ang)))
    .add(relief.mul(0.02))
    .mul(LINES.mul(0.78));
  const w2: N = smoothstep(0.62, 1.0, L).mul(0.45);
  const d2: N = abs(fract(v2).sub(0.5));
  const aa2: N = max(fwidth(v2), float(1e-4));
  const ink2: N = smoothstep(w2.mul(0.5).add(aa2.mul(0.6)), w2.mul(0.5).sub(aa2.mul(0.6)), d2).mul(
    smoothstep(0.03, 0.08, w2),
  );

  // ── the cartouche: a double oval rule ───────────────────────────────────────────────────────
  const e: N = length(c.div(vec2(0.462, 0.482)));
  const aaE: N = max(fwidth(e), float(1e-4));
  const rule = (r: number, w: number): N => smoothstep(aaE.mul(0.8).add(w), w, abs(e.sub(r)));
  const frame: N = max(rule(1.0, 0.0035), rule(1.028, 0.0016));

  // ── graver order: lines from the top, each from left to right ───────────────────────────────
  const S = 0.22;
  const lineOrder: N = LINES.mul(0.5).sub(v1.floor()).div(LINES).clamp(0, 1);
  const P: N = prog.mul(1.34 + S);
  const f1: N = P.sub(lineOrder.add(p.x.mul(S)));
  const f2: N = P.sub(0.34).sub(lineOrder.add(p.x.mul(S)));
  // the cartouche rule is cut first, round from the top
  const around: N = fract(
    atan(c.x, c.y)
      .div(Math.PI * 2)
      .add(1),
  );
  const fF: N = prog.mul(6).sub(around);
  const cut1: N = step(0, f1);
  const cut2: N = step(0, f2);
  const cutF: N = step(0, fF);
  const ink: N = max(max(ink1.mul(cut1), ink2.mul(cut2)), frame.mul(cutF));
  // the burr: a hot point where the graver is cutting right now
  const burr: N = max(
    max(smoothstep(0.014, 0, abs(f1)).mul(ink1), smoothstep(0.014, 0, abs(f2)).mul(ink2)),
    smoothstep(0.02, 0, abs(fF)).mul(frame),
  ).mul(step(prog, 0.999));

  m.colorNode = mix(color(PAPER), color(0xffe2a8).mul(2.2), burr.clamp(0, 1));
  m.opacityNode = max(ink.mul(0.94), burr).clamp(0, 1);
  return m;
}

// ── luminance maps ───────────────────────────────────────────────────────────────────────────

/** cartouche ellipse in canvas px for a square canvas of size s */
const oval = (g: CanvasRenderingContext2D, s: number) => {
  g.beginPath();
  g.ellipse(s / 2, s / 2, s * 0.452, s * 0.472, 0, 0, Math.PI * 2);
};

/**
 * Build the luminance map. `img` is the hidden `<img data-portrait-img>` when /portrait.jpg exists.
 */
export async function createPortraitMap(img: HTMLImageElement | null, size = 512): Promise<CanvasTexture> {
  const base = document.createElement('canvas');
  base.width = base.height = size;
  const bg = base.getContext('2d', { willReadFrequently: true })!;
  let photo = false;
  if (img) {
    try {
      if (!img.complete) await img.decode();
      if (img.naturalWidth > 0) {
        drawPhoto(bg, size, img);
        photo = true;
      }
    } catch {
      photo = false;
    }
  }
  if (!photo) drawProfile(bg, size);
  const blur = document.createElement('canvas');
  blur.width = blur.height = size;
  const bc = blur.getContext('2d', { willReadFrequently: true })!;
  bc.filter = `blur(${Math.round(size / 48)}px)`;
  bc.drawImage(base, 0, 0);
  bc.filter = 'none';
  const mask = document.createElement('canvas');
  mask.width = mask.height = size;
  const mc = mask.getContext('2d', { willReadFrequently: true })!;
  mc.fillStyle = '#000';
  mc.fillRect(0, 0, size, size);
  mc.fillStyle = '#fff';
  oval(mc, size);
  mc.fill();
  const a = bg.getImageData(0, 0, size, size).data;
  const b = bc.getImageData(0, 0, size, size).data;
  const k = mc.getImageData(0, 0, size, size).data;
  const out = bc.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const q = i * 4;
    const inside = k[q] / 255;
    out.data[q] = Math.round(a[q] * inside);
    out.data[q + 1] = b[q];
    out.data[q + 2] = k[q];
    out.data[q + 3] = 255;
  }
  bc.putImageData(out, 0, 0);
  const tex = new CanvasTexture(blur);
  tex.colorSpace = NoColorSpace;
  tex.minFilter = LinearFilter;
  tex.magFilter = LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}
