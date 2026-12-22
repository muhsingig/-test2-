/**
 * Enamel plaques as SVG: the project's rose-engine pattern cut into silver, flooded with a
 * translucent grand-feu tint from its accent hue and framed in a gilt bezel. Pure string building
 * (no DOM, no three.js) so the sheet can draw them before the world has loaded, and the static
 * fallback can draw the whole dial the same way.
 */
import type { Guilloche } from '../../content/site';
import { engraving, type DrawingName } from './engravings';

const TAU = Math.PI * 2;
const f = (n: number) => n.toFixed(1);

/** a tiny deterministic generator so a seed always cuts the same plaque */
function rng(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

/** enamel tones matching `enamelColours` in materials/guilloche.ts */
export function enamelCss(hue: number) {
  return {
    light: `hsl(${hue} 42% 30%)`,
    mid: `hsl(${hue} 50% 21%)`,
    deep: `hsl(${hue} 62% 10%)`,
    crest: `hsl(${hue} 38% 62%)`,
  };
}

/** groove paths of one pattern over a w×h field; the crest set is offset by half a pitch */
export function guillochePaths(pattern: Guilloche, w: number, h: number, seed: number, k = 0) {
  const r = rng(seed * 7 + k * 131 + 3);
  const grooves: string[] = [];
  const crests: string[] = [];
  const line = (pts: [number, number][]) => 'M' + pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L');
  switch (pattern) {
    case 'wave': {
      // flinqué vagues: parallel cuts displaced by a slow sine, phase per plaque
      const pitch = 6.2;
      const ph = r() * TAU;
      const tilt = (r() - 0.5) * 0.18;
      for (let y0 = -40; y0 < h + 40; y0 += pitch) {
        for (const [set, off] of [
          [grooves, 0],
          [crests, pitch / 2],
        ] as const) {
          const pts: [number, number][] = [];
          for (let x = -10; x <= w + 10; x += 8) {
            pts.push([
              x,
              y0 + off + Math.sin(x * 0.034 + ph) * 8.5 + Math.sin(x * 0.009 + ph * 2) * 5 + x * tilt,
            ]);
          }
          set.push(line(pts));
        }
      }
      break;
    }
    case 'sunburst': {
      // rays from a centre below the plaque, with the faint ripple of the engine
      const cx = w * (0.25 + 0.5 * r());
      const cy = h * 1.12;
      const n = 220;
      const R = Math.hypot(w, h) * 1.2;
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (i / n - 0.5) * Math.PI * 1.15;
        const set = i % 2 ? crests : grooves;
        const pts: [number, number][] = [];
        for (let t = 0; t <= 1.0001; t += 0.125) {
          const rr = R * t;
          const da = Math.sin(rr * 0.045) * 0.0035;
          pts.push([cx + Math.cos(a + da) * rr, cy + Math.sin(a + da) * rr]);
        }
        set.push(line(pts));
      }
      break;
    }
    case 'barleycorn': {
      // rose-engine rings modulated by a 40-lobe rosette (the same field as the dial shader)
      const cx = w * (0.3 + 0.4 * r());
      const cy = h * (0.35 + 0.3 * r());
      const pitch = 5.2;
      const maxR = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy));
      for (let rr = pitch; rr < maxR; rr += pitch) {
        for (const [set, off] of [
          [grooves, 0],
          [crests, pitch / 2],
        ] as const) {
          const pts: [number, number][] = [];
          const steps = Math.min(320, Math.max(48, Math.round(rr * 1.6)));
          for (let i = 0; i <= steps; i++) {
            const th = (i / steps) * TAU;
            const q = rr + off - Math.sin(th * 40) * pitch * 0.42;
            pts.push([cx + Math.cos(th) * q, cy + Math.sin(th) * q]);
          }
          set.push(line(pts) + 'Z');
        }
      }
      break;
    }
    default: {
      // basket weave: alternating cells of parallel cuts
      const cell = 36;
      const pitch = 4.5;
      const ox = -r() * cell;
      const oy = -r() * cell;
      for (let cy = oy; cy < h; cy += cell) {
        for (let cx = ox; cx < w; cx += cell) {
          const vert = (Math.round((cx - ox) / cell) + Math.round((cy - oy) / cell)) % 2 === 0;
          for (let s = pitch / 2; s < cell; s += pitch) {
            const set = Math.round(s / pitch) % 2 ? crests : grooves;
            if (vert) set.push(`M${f(cx + s)} ${f(cy)}V${f(cy + cell)}`);
            else set.push(`M${f(cx)} ${f(cy + s)}H${f(cx + cell)}`);
          }
        }
      }
    }
  }
  return { grooves: grooves.join(''), crests: crests.join('') };
}

const giltStops = `<stop offset="0" stop-color="#e9cf86"/><stop offset=".28" stop-color="#b48a35"/><stop offset=".52" stop-color="#f3dc98"/><stop offset=".78" stop-color="#8f6c26"/><stop offset="1" stop-color="#d6b665"/>`;

export interface PlaqueOptions {
  pattern: Guilloche;
  hue: number;
  seed: number;
  /** plaque index on the sheet (varies the cut) */
  k: number;
  /** text on the small gilt cartouche, e.g. 'AR-01-01 · I' */
  mark: string;
  /** the subject engraved over the pattern */
  drawing?: DrawingName;
  /** unique id prefix for gradients */
  id: string;
}

export function plaqueSvg(o: PlaqueOptions): string {
  const W = 400;
  const H = 300;
  const c = enamelCss(o.hue);
  const p = guillochePaths(o.pattern, W, H, o.seed, o.k);
  const id = o.id;
  // each cut is a dark shoulder with gilt laid in it; the pattern is stoned back underneath
  const cuts = o.drawing ? engraving(o.drawing) : [];
  const subject = cuts.length
    ? `<rect width="${W}" height="${H}" fill="url(#${id}-q)"/>
<g fill="none" stroke-linecap="round" stroke-linejoin="round">${cuts
        .map(({ d, w = 1.4, soft }) =>
          soft
            ? `<path d="${d}" stroke="${c.crest}" stroke-opacity=".75" stroke-width="${w}"/>`
            : `<path d="${d}" transform="translate(.9 1.1)" stroke="#04060a" stroke-opacity=".7" stroke-width="${w + 0.8}"/><path d="${d}" stroke="#ecd394" stroke-width="${w}"/>`,
        )
        .join('')}</g>`
    : '';
  return `<svg class="plaque__svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
<defs>
<linearGradient id="${id}-e" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c.light}"/><stop offset=".55" stop-color="${c.mid}"/><stop offset="1" stop-color="${c.deep}"/></linearGradient>
<radialGradient id="${id}-g" cx="${30 + o.k * 20}%" cy="18%" r="85%"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".42"/></radialGradient>
<linearGradient id="${id}-b" x1="0" y1="0" x2="1" y2="1">${giltStops}</linearGradient>
<radialGradient id="${id}-q" cx="50%" cy="47%" r="62%"><stop offset="0" stop-color="${c.deep}" stop-opacity=".78"/><stop offset=".7" stop-color="${c.deep}" stop-opacity=".6"/><stop offset="1" stop-color="${c.deep}" stop-opacity="0"/></radialGradient>
</defs>
<rect width="${W}" height="${H}" fill="url(#${id}-e)"/>
<path d="${p.grooves}" fill="none" stroke="${c.deep}" stroke-opacity=".62" stroke-width="1.5"/>
<path d="${p.crests}" fill="none" stroke="${c.crest}" stroke-opacity=".3" stroke-width=".7"/>
${subject}
<rect width="${W}" height="${H}" fill="url(#${id}-g)"/>
<rect x="5" y="5" width="${W - 10}" height="${H - 10}" rx="3" fill="none" stroke="url(#${id}-b)" stroke-width="10"/>
<rect x="10.5" y="10.5" width="${W - 21}" height="${H - 21}" rx="1.5" fill="none" stroke="#000" stroke-opacity=".45" stroke-width="1"/>
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="4" fill="none" stroke="#5a4416" stroke-width="1"/>
<g transform="translate(${W / 2} ${H - 24})">
<rect x="-58" y="-9" width="116" height="18" rx="1" fill="url(#${id}-b)" stroke="#5a4416" stroke-width=".6"/>
<text y="3.2" text-anchor="middle" font-family="'Geist Mono', ui-monospace, monospace" font-size="8.4" letter-spacing=".9" fill="#2a1f08">${o.mark}</text>
</g>
</svg>`;
}

export interface DialSvgOptions {
  pattern: Guilloche;
  hue: number;
  seed: number;
  client: string;
  code: string;
  workshop: string;
  date: Date;
}

/** the static (no-WebGL) hero: the same dial, drawn flat, hands set once to the visitor's time */
export function dialSvg(o: DialSvgOptions): string {
  const S = 400;
  const c = enamelCss(o.hue);
  const p = guillochePaths(o.pattern, S, S, o.seed, 1);
  const ticks: string[] = [];
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU;
    const big = i % 5 === 0;
    const r0 = big ? 150 : 156;
    ticks.push(
      `<line x1="${f(Math.sin(a) * r0)}" y1="${f(-Math.cos(a) * r0)}" x2="${f(Math.sin(a) * 162)}" y2="${f(-Math.cos(a) * 162)}" stroke-width="${big ? 2.4 : 0.9}"/>`,
    );
  }
  const subTicks: string[] = [];
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU;
    const r0 = i % 5 === 0 ? 30 : 33.5;
    subTicks.push(
      `<line x1="${f(Math.sin(a) * r0)}" y1="${f(76 - Math.cos(a) * r0)}" x2="${f(Math.sin(a) * 36)}" y2="${f(76 - Math.cos(a) * 36)}" stroke-width="${i % 5 === 0 ? 1 : 0.45}"/>`,
    );
  }
  const idx: string[] = [];
  for (let hr = 0; hr < 12; hr++) {
    if (hr === 6) continue;
    const a = (hr / 12) * 360;
    const w = hr % 3 === 0 ? 8 : 5;
    idx.push(`<rect x="${-w / 2}" y="-144" width="${w}" height="20" rx="1" transform="rotate(${a})"/>`);
  }
  const d = o.date;
  const hA = ((d.getHours() % 12) + d.getMinutes() / 60) * 30;
  const mA = (d.getMinutes() + d.getSeconds() / 60) * 6;
  const sA = d.getSeconds() * 6;
  return `<svg class="cs-hero__fallback" viewBox="-230 -230 460 460" aria-hidden="true" focusable="false">
<defs>
<clipPath id="cs-fb-clip"><circle r="168"/></clipPath>
<radialGradient id="cs-fb-e" cx="35%" cy="25%" r="90%"><stop offset="0" stop-color="${c.light}"/><stop offset=".6" stop-color="${c.mid}"/><stop offset="1" stop-color="${c.deep}"/></radialGradient>
<linearGradient id="cs-fb-s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eef0f2"/><stop offset=".35" stop-color="#7d8288"/><stop offset=".6" stop-color="#d9dde1"/><stop offset="1" stop-color="#4a4e53"/></linearGradient>
<linearGradient id="cs-fb-b" x1="0" y1="0" x2="1" y2="1">${giltStops}</linearGradient>
<linearGradient id="cs-fb-h" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4b67b5"/><stop offset="1" stop-color="#1f3b73"/></linearGradient>
</defs>
<circle r="196" fill="url(#cs-fb-s)"/>
<circle r="178" fill="#0a0a0b" opacity=".55"/>
<g clip-path="url(#cs-fb-clip)">
<circle r="168" fill="url(#cs-fb-e)"/>
<g transform="translate(-200 -200)"><path d="${p.grooves}" fill="none" stroke="${c.deep}" stroke-opacity=".6" stroke-width="1.5"/><path d="${p.crests}" fill="none" stroke="${c.crest}" stroke-opacity=".28" stroke-width=".7"/></g>
</g>
<g stroke="#ede8df">${ticks.join('')}</g>
<g fill="url(#cs-fb-b)">${idx.join('')}</g>
<circle cy="76" r="38" fill="#d8d6d0"/>
<circle cy="76" r="38" fill="none" stroke="#1d1f22" stroke-opacity=".3"/>
<g stroke="#1d1f22">${subTicks.join('')}</g>
<text y="-64" text-anchor="middle" font-family="'Bodoni Moda Variable', serif" font-size="${o.client.length > 11 ? 13 : 17}" letter-spacing="${o.client.length > 11 ? 1.6 : 3}" fill="#c8a24a">${o.client.toUpperCase()}</text>
<text y="-46" text-anchor="middle" font-family="'Geist Mono', monospace" font-size="7" letter-spacing="1.4" fill="#ede8df">${o.code} · ${o.workshop}</text>
<g fill="url(#cs-fb-h)">
<path transform="rotate(${f(hA)})" d="M-2.6 16 L2.6 16 L3 0 L1.6 -64 L0 -88 L-1.6 -64 L-3 0 Z"/>
<path transform="rotate(${f(mA)})" d="M-2 20 L2 20 L2.4 0 L1.2 -112 L0 -140 L-1.2 -112 L-2.4 0 Z"/>
<path transform="translate(0 76) rotate(${sA})" d="M-.6 8 L.6 8 L.5 -30 L0 -33 L-.5 -30 Z"/>
<circle r="5"/><circle cy="76" r="2.4"/>
</g>
</svg>`;
}
