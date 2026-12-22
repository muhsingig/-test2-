/** The engraving's subject as a grey canvas drawing. No three.js here: the static fallback uses it too. */

/**
 * A watchmaker at the bench in strict profile, an eyeglass loupe at the eye, lit from the left by the
 * bench lamp: a type, not a likeness of anyone.
 */
export function drawProfile(g: CanvasRenderingContext2D, s: number) {
  const k = s / 512;
  const grey = (v: number, a = 1) => {
    const c = Math.round(v * 255);
    return `rgba(${c},${c},${c},${a})`;
  };
  const blur = (px: number) => (g.filter = px ? `blur(${px * k}px)` : 'none');
  const across = (x0: number, x1: number, ...stops: [number, number][]) => {
    const gr = g.createLinearGradient(x0, 0, x1, 60);
    for (const [at, v] of stops) gr.addColorStop(at, grey(v));
    return gr;
  };
  g.save();
  g.scale(k, k);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  // the lamp's pool of light on the wall, brightest behind the shaded back of the head
  const bg = g.createRadialGradient(430, 190, 20, 380, 220, 330);
  bg.addColorStop(0, grey(0.34));
  bg.addColorStop(1, grey(0.03));
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 512);

  // shoulders: a work coat
  g.fillStyle = across(120, 470, [0, 0.86], [0.45, 0.6], [1, 0.28]);
  g.beginPath();
  g.moveTo(96, 512);
  g.bezierCurveTo(120, 462, 168, 432, 222, 418);
  g.lineTo(364, 398);
  g.bezierCurveTo(424, 416, 470, 452, 492, 512);
  g.closePath();
  g.fill();

  // face and neck, one contour from the hairline round the chin to the nape
  const face = new Path2D(
    'M214 104 C190 112 172 132 167 158 C164 172 163 182 160 192 C158 199 160 206 160 212' +
      ' C154 228 142 244 132 258 C128 265 134 271 146 272 C150 273 151 277 149 282' +
      ' C146 287 142 291 143 296 C145 300 150 301 152 303 C148 306 144 311 146 317' +
      ' C149 323 155 324 155 330 C152 338 150 348 154 358 C160 372 180 376 200 370' +
      ' C218 366 232 362 240 360 C244 384 240 408 224 424 C262 446 330 440 368 406' +
      ' C352 380 350 340 362 300 C384 250 384 170 344 126 C306 90 250 88 214 104 Z',
  );
  g.fillStyle = across(140, 350, [0, 1], [0.3, 0.88], [0.62, 0.6], [1, 0.34]);
  g.fill(face);
  g.save();
  g.clip(face);
  blur(9);
  // planes: under the cheekbone, the jaw's shadow on the neck, the temple
  g.fillStyle = grey(0.12, 0.42);
  g.beginPath();
  g.moveTo(196, 300);
  g.quadraticCurveTo(250, 282, 300, 300);
  g.quadraticCurveTo(258, 338, 206, 336);
  g.closePath();
  g.fill();
  g.beginPath();
  g.moveTo(176, 378);
  g.quadraticCurveTo(262, 358, 318, 286);
  g.quadraticCurveTo(352, 400, 300, 416);
  g.quadraticCurveTo(250, 400, 176, 378);
  g.fill();
  g.strokeStyle = grey(0.95, 0.5);
  g.lineWidth = 12;
  g.beginPath();
  g.moveTo(190, 252);
  g.quadraticCurveTo(226, 268, 262, 254); // the cheekbone catches the lamp
  g.moveTo(178, 356);
  g.quadraticCurveTo(222, 354, 268, 322); // the edge of the jaw
  g.stroke();
  blur(1.2);
  g.strokeStyle = grey(0.05, 0.85);
  g.lineWidth = 3.5;
  g.beginPath();
  g.moveTo(148, 297);
  g.quadraticCurveTo(162, 297, 174, 302); // the mouth, set in concentration
  g.moveTo(148, 268);
  g.quadraticCurveTo(158, 260, 164, 268); // the nostril
  g.stroke();
  blur(0);
  g.restore();

  // hair, combed back: strands follow the skull
  const hair = new Path2D(
    'M176 134 C196 84 268 64 326 92 C392 124 402 210 372 292 C362 312 350 312 344 296' +
      ' C342 268 336 246 322 236 C312 214 300 206 290 214 C284 190 268 160 236 146 C212 138 192 136 176 134 Z',
  );
  g.fillStyle = across(180, 390, [0, 0.72], [0.4, 0.42], [1, 0.26]);
  g.fill(hair);
  g.save();
  g.clip(hair);
  for (let i = 0; i < 20; i++) {
    const o = i * 8;
    g.strokeStyle = grey(0.95 - i * 0.035, 0.6);
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(170 + o * 0.35, 138 - o * 0.42);
    g.bezierCurveTo(230 + o * 0.5, 118 - o * 0.42, 306 + o * 0.42, 142 - o * 0.3, 330 + o * 0.45, 244);
    g.lineTo(346 + o * 0.3, 320);
    g.stroke();
  }
  g.restore();

  // ear
  g.fillStyle = across(286, 334, [0, 0.72], [1, 0.2]);
  g.beginPath();
  g.ellipse(306, 244, 16, 28, 0.18, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = grey(0.06, 0.8);
  g.lineWidth = 3;
  g.beginPath();
  g.ellipse(308, 242, 8, 17, 0.18, -1.9, 1.7);
  g.stroke();

  // the loupe: a turned barrel at the eye, its wire round the head
  g.strokeStyle = grey(0.03);
  g.lineWidth = 8;
  g.beginPath();
  g.moveTo(182, 196);
  g.quadraticCurveTo(270, 176, 382, 208);
  g.stroke();
  g.strokeStyle = grey(0.95);
  g.lineWidth = 3;
  g.stroke();
  g.save();
  g.translate(172, 203);
  g.rotate(-0.09);
  const barrel = g.createLinearGradient(0, -30, 0, 30);
  for (const [at, v] of [
    [0, 0.2],
    [0.2, 1],
    [0.36, 0.45],
    [0.7, 0.1],
    [1, 0.4],
  ])
    barrel.addColorStop(at, grey(v));
  g.strokeStyle = grey(0.02);
  g.lineWidth = 5;
  g.fillStyle = barrel;
  g.beginPath();
  g.moveTo(16, -17);
  g.lineTo(-34, -25);
  g.lineTo(-34, 25);
  g.lineTo(16, 17);
  g.closePath();
  g.stroke();
  g.fill();
  g.beginPath();
  g.rect(-46, -29, 13, 58);
  g.stroke();
  g.fill();
  g.restore();
  g.restore();
}

/** draw `img` (cover-fit) in grey */
export function drawPhoto(g: CanvasRenderingContext2D, s: number, img: HTMLImageElement) {
  const r = Math.max(s / img.naturalWidth, s / img.naturalHeight);
  const w = img.naturalWidth * r;
  const h = img.naturalHeight * r;
  g.filter = 'grayscale(1) contrast(1.15)';
  g.drawImage(img, (s - w) / 2, (s - h) / 2, w, h);
  g.filter = 'none';
}
