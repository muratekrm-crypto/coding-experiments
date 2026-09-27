// Glass primary flight display drawn with Canvas 2D (cheap: ~3–4 k draw ops per frame).
// Base layout 440 × 250 CSS px at scale k = 1:
//   top strip (ILS ident / DME / PAPI or GS / wind) · speed tape · attitude (pitch ladder, bank scale,
//   slip, flight path vector, ILS deviation, radio altitude) · altitude tape (+ ground band) · VSI ·
//   heading tape (track + target bugs).
// All inputs arrive pre-converted to display units in `d` (see hud/index.js makePfdData()).

export const PFD_W = 440;
export const PFD_H = 250;

const RAD = Math.PI / 180;
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", "Noto Sans", "Liberation Sans", Arial, sans-serif';

const C = {
  white: '#f4f7fb',
  dim: 'rgba(244,247,251,0.62)',
  faint: 'rgba(244,247,251,0.32)',
  tape: 'rgba(8,11,16,0.55)',
  box: '#070a0f',
  magenta: '#ea6cff',
  cyan: '#5fd3ff',
  green: '#3ee08b',
  amber: '#ffb547',
  red: '#ff5046',
  sym: '#ffb21e',
  orange: '#ff6a3d',
  skyTop: '#1b4f95',
  skyHor: '#4d9be6',
  gndHor: '#8a5a2e',
  gndBot: '#4a2f17',
};

function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

const fontCache = new Map();
/** Cached CSS font strings (no per-frame string building). */
const font = (px, weight = 600) => {
  const key = px * 10000 + weight;
  let f = fontCache.get(key);
  if (!f) fontCache.set(key, (f = `${weight} ${px}px ${FONT}`));
  return f;
};
const gradCache = new WeakMap();
/** Sky / ground gradients depend only on the attitude box height: build them once per context. */
function attitudeGradients(g, h) {
  let c = gradCache.get(g);
  if (!c || c.h !== h) {
    const sky = g.createLinearGradient(0, -h * 0.9, 0, 0);
    sky.addColorStop(0, C.skyTop);
    sky.addColorStop(1, C.skyHor);
    const gnd = g.createLinearGradient(0, 0, 0, h * 0.9);
    gnd.addColorStop(0, C.gndHor);
    gnd.addColorStop(1, C.gndBot);
    c = { h, sky, gnd };
    gradCache.set(g, c);
  }
  return c;
}

/** Text with a subtle dark halo for legibility over the sky/ground. */
function haloText(g, text, x, y, color = C.white) {
  g.lineWidth = 3;
  g.strokeStyle = 'rgba(0,0,0,0.55)';
  g.strokeText(text, x, y);
  g.fillStyle = color;
  g.fillText(text, x, y);
}

/**
 * @param {CanvasRenderingContext2D} g
 * @param {object} d display data
 * @param {number} k scale factor (CSS px per base px)
 */
export function drawPFD(g, d, k) {
  const W = PFD_W * k;
  const H = PFD_H * k;
  g.clearRect(0, 0, W, H);
  g.save();
  g.scale(k, k);
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineCap = 'round';

  drawAttitude(g, d, 78, 28, 240, 184);
  drawSpeedTape(g, d, 8, 28, 64, 184);
  drawAltTape(g, d, 324, 28, 72, 184);
  drawVsi(g, d, 400, 36, 32, 168);
  drawHeading(g, d, 78, 216, 240, 30);
  drawTopStrip(g, d, 0, 2, 440, 22);
  drawCorners(g, d);
  g.restore();
}

// ---- attitude --------------------------------------------------------------------------------

function drawAttitude(g, d, x, y, w, h) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const ppd = h / 40; // ±20° of pitch visible
  g.save();
  rr(g, x, y, w, h, 12);
  g.clip();

  const horizonFrame = () => {
    g.translate(cx, cy);
    g.rotate(-d.roll * RAD);
    g.translate(0, d.pitch * ppd);
  };
  // pass 1: sky / ground / horizon
  g.save();
  horizonFrame();
  const big = 700;
  const grads = attitudeGradients(g, h);
  g.fillStyle = grads.sky;
  g.fillRect(-big, -big, big * 2, big);
  g.fillStyle = grads.gnd;
  g.fillRect(-big, 0, big * 2, big);
  g.strokeStyle = C.white;
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(-big, 0);
  g.lineTo(big, 0);
  g.stroke();
  g.restore();

  // pass 2: pitch ladder (5° / 10°) inside a screen-space window that keeps the bank scale,
  // the radio altitude and the ILS scales clear
  g.save();
  g.beginPath();
  g.rect(cx - 66, cy - 58, 132, 104);
  g.clip();
  horizonFrame();
  g.font = font(10.5, 700);
  g.textAlign = 'center';
  const p0 = Math.max(-90, Math.floor((d.pitch - 20) / 5) * 5);
  const p1 = Math.min(90, d.pitch + 20);
  for (let a = p0; a <= p1; a += 5) {
    if (Math.abs(a) < 0.01) continue;
    const yy = -a * ppd;
    const major = Math.abs(a % 10) < 0.01;
    const half = major ? 30 : 13;
    g.strokeStyle = C.white;
    g.lineWidth = major ? 1.6 : 1.2;
    if (a < 0) g.setLineDash(major ? [7, 4] : [4, 3]);
    g.beginPath();
    g.moveTo(-half, yy);
    g.lineTo(half, yy);
    g.stroke();
    g.setLineDash([]);
    if (major) {
      const lbl = String(Math.abs(a));
      haloText(g, lbl, -half - 11, yy + 0.5);
      haloText(g, lbl, half + 11, yy + 0.5);
    }
  }
  g.restore();

  // pass 3: flight path vector (horizon frame, not window-clipped)
  if (d.fpa != null) {
    g.save();
    horizonFrame();
    const fx = Math.max(-w * 0.42, Math.min(w * 0.42, d.drift * ppd));
    const fy = -d.fpa * ppd;
    g.strokeStyle = C.green;
    g.lineWidth = 2;
    g.shadowColor = 'rgba(0,0,0,0.6)';
    g.shadowBlur = 3;
    g.beginPath();
    g.arc(fx, fy, 6, 0, Math.PI * 2);
    g.moveTo(fx - 6, fy);
    g.lineTo(fx - 16, fy);
    g.moveTo(fx + 6, fy);
    g.lineTo(fx + 16, fy);
    g.moveTo(fx, fy - 6);
    g.lineTo(fx, fy - 12);
    g.stroke();
    g.restore();
  }

  // bank scale (fixed) + sky pointer (rotates with the horizon)
  const R = h * 0.4;
  g.strokeStyle = C.white;
  g.fillStyle = C.white;
  g.lineWidth = 1.5;
  g.beginPath();
  g.arc(cx, cy, R, (-90 - 60) * RAD, (-90 + 60) * RAD);
  g.stroke();
  for (const b of [-60, -45, -30, -20, -10, 10, 20, 30, 45, 60]) {
    const len = Math.abs(b) === 30 || Math.abs(b) === 60 ? 10 : 6;
    const a = (-90 + b) * RAD;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
    g.lineTo(cx + Math.cos(a) * (R + len), cy + Math.sin(a) * (R + len));
    g.stroke();
  }
  // zero mark
  g.beginPath();
  g.moveTo(cx, cy - R - 1);
  g.lineTo(cx - 5, cy - R - 9);
  g.lineTo(cx + 5, cy - R - 9);
  g.closePath();
  g.fill();
  // pointer
  g.save();
  g.translate(cx, cy);
  g.rotate(-d.roll * RAD);
  const bankWarn = Math.abs(d.roll) > 35;
  g.fillStyle = bankWarn ? C.amber : C.white;
  g.beginPath();
  g.moveTo(0, -R + 1);
  g.lineTo(-6, -R + 11);
  g.lineTo(6, -R + 11);
  g.closePath();
  g.fill();
  // slip / skid brick under the pointer
  const slip = Math.max(-1, Math.min(1, (d.slip ?? 0) / 8)) * 14;
  g.fillRect(-6 + slip, -R + 13, 12, 3.5);
  g.restore();

  // aircraft symbol (fixed)
  g.fillStyle = C.sym;
  g.strokeStyle = '#000';
  g.lineWidth = 1.2;
  const wing = (dir) => {
    g.beginPath();
    g.moveTo(cx + dir * 22, cy - 2.5);
    g.lineTo(cx + dir * 58, cy - 2.5);
    g.lineTo(cx + dir * 58, cy + 2.5);
    g.lineTo(cx + dir * 28, cy + 2.5);
    g.lineTo(cx + dir * 28, cy + 11);
    g.lineTo(cx + dir * 22, cy + 11);
    g.closePath();
    g.fill();
    g.stroke();
  };
  wing(-1);
  wing(1);
  g.fillRect(cx - 3, cy - 3, 6, 6);
  g.strokeRect(cx - 3, cy - 3, 6, 6);

  // ILS deviation scales
  if (d.ils) drawIls(g, d.ils, cx, cy, x, y, w, h);

  // radio altitude
  if (d.ra != null) {
    const txt = `${d.ra}`;
    g.font = font(15, 800);
    g.textAlign = 'center';
    const bw = Math.max(60, g.measureText(txt).width + 34);
    const by = cy + 60;
    g.fillStyle = 'rgba(0,0,0,0.55)';
    rr(g, cx - bw / 2, by - 11, bw, 22, 6);
    g.fill();
    g.font = font(9, 750);
    g.fillStyle = C.green;
    g.textAlign = 'left';
    g.fillText('RA', cx - bw / 2 + 6, by + 0.5);
    g.font = font(15, 800);
    g.textAlign = 'right';
    g.fillStyle = d.raLow ? C.amber : C.green;
    g.fillText(txt, cx + bw / 2 - 6, by + 1);
  }

  g.restore();
  // frame
  g.strokeStyle = 'rgba(255,255,255,0.14)';
  g.lineWidth = 1;
  rr(g, x + 0.5, y + 0.5, w - 1, h - 1, 12);
  g.stroke();
}

function drawIls(g, ils, cx, cy, x, y, w, h) {
  const dot = 20;
  // glideslope: vertical scale near the right edge
  if (ils.gsValid) {
    const gx = x + w - 16;
    g.strokeStyle = C.white;
    g.fillStyle = 'rgba(0,0,0,0.35)';
    rr(g, gx - 8, cy - dot * 2 - 10, 16, dot * 4 + 20, 8);
    g.fill();
    g.lineWidth = 1.4;
    for (const i of [-2, -1, 1, 2]) {
      g.beginPath();
      g.arc(gx, cy + i * dot, 3, 0, Math.PI * 2);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(gx - 7, cy);
    g.lineTo(gx + 7, cy);
    g.stroke();
    diamond(g, gx, cy + clampDots(ils.gsDots) * dot, Math.abs(ils.gsDots) > 2.3);
  }
  // localizer: horizontal scale near the bottom
  if (ils.locValid) {
    const ly = y + h - 11;
    g.fillStyle = 'rgba(0,0,0,0.35)';
    rr(g, cx - dot * 2 - 12, ly - 7, dot * 4 + 24, 14, 7);
    g.fill();
    g.strokeStyle = C.white;
    g.lineWidth = 1.4;
    for (const i of [-2, -1, 1, 2]) {
      g.beginPath();
      g.arc(cx + i * dot, ly, 3, 0, Math.PI * 2);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(cx, ly - 7);
    g.lineTo(cx, ly + 7);
    g.stroke();
    // course is LEFT on the display when the aircraft is right of it
    diamond(g, cx - clampDots(ils.locDots) * dot, ly, Math.abs(ils.locDots) > 2.3);
  }
}

const clampDots = (v) => Math.max(-2.3, Math.min(2.3, v));

function diamond(g, x, y, hollow) {
  g.beginPath();
  g.moveTo(x, y - 7);
  g.lineTo(x + 6, y);
  g.lineTo(x, y + 7);
  g.lineTo(x - 6, y);
  g.closePath();
  g.lineWidth = 1.6;
  g.strokeStyle = C.magenta;
  if (hollow) {
    g.stroke();
  } else {
    g.fillStyle = C.magenta;
    g.fill();
    g.strokeStyle = '#000';
    g.lineWidth = 0.8;
    g.stroke();
  }
}

// ---- speed tape --------------------------------------------------------------------------------

function drawSpeedTape(g, d, x, y, w, h) {
  const cy = y + h / 2;
  const metric = d.units === 'metric';
  const range = metric ? 160 : 84;
  const ppu = h / range;
  const tick = metric ? 20 : 10;
  const label = metric ? 40 : 20;
  const v = d.ias;
  g.save();
  rr(g, x, y, w, h, 10);
  g.fillStyle = C.tape;
  g.fill();
  g.clip();
  const yOf = (s) => cy - (s - v) * ppu;

  // speed bands on the right edge
  const bx = x + w - 6;
  const band = (from, to, color, barber) => {
    const y0 = Math.max(y, Math.min(y + h, yOf(to)));
    const y1 = Math.max(y, Math.min(y + h, yOf(from)));
    if (y1 - y0 < 0.5) return;
    g.fillStyle = color;
    g.fillRect(bx, y0, 6, y1 - y0);
    if (barber) {
      g.fillStyle = '#fff';
      for (let yy = y0 - ((y0 - y) % 8); yy < y1; yy += 8) g.fillRect(bx, Math.max(y0, yy), 6, Math.min(4, y1 - Math.max(y0, yy)));
    }
  };
  if (d.vStall > 0) band(Math.max(0, v - range), d.vStall, C.red, true);
  if (d.vStall > 0) band(d.vStall, d.vStall * 1.13, C.amber, false);
  if (d.vne > 0) band(d.vne, d.vne + range * 2, C.red, true);

  // ticks + labels
  g.strokeStyle = C.white;
  g.fillStyle = C.white;
  g.lineWidth = 1.3;
  g.font = font(12, 650);
  g.textAlign = 'right';
  const s0 = Math.max(0, Math.floor((v - range / 2) / tick) * tick);
  for (let s = s0; s <= v + range / 2; s += tick) {
    const yy = yOf(s);
    const major = s % label === 0;
    g.beginPath();
    g.moveTo(bx - (major ? 10 : 6), yy);
    g.lineTo(bx, yy);
    g.stroke();
    if (major) g.fillText(String(s), bx - 13, yy + 0.5);
  }

  // V-speed bugs
  g.font = font(9.5, 800);
  g.textAlign = 'left';
  for (const bug of d.bugs ?? []) {
    const yy = yOf(bug.v);
    // skip off-scale bugs and those hidden behind the readout box
    if (yy < y + 6 || yy > y + h - 6 || Math.abs(yy - cy) < 21) continue;
    g.fillStyle = C.cyan;
    g.beginPath();
    g.moveTo(bx - 1, yy);
    g.lineTo(bx + 5, yy - 4);
    g.lineTo(bx + 5, yy + 4);
    g.closePath();
    g.fill();
    g.fillText(bug.label, x + 4, yy + 0.5);
  }

  // trend vector (10 s)
  if (Math.abs(d.iasTrend) > 1.5) {
    const ty = Math.max(y + 4, Math.min(y + h - 4, yOf(v + d.iasTrend)));
    const tx = bx - 3;
    g.strokeStyle = C.magenta;
    g.fillStyle = C.magenta;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(tx, cy);
    g.lineTo(tx, ty);
    g.stroke();
    const dir = ty < cy ? -1 : 1;
    g.beginPath();
    g.moveTo(tx, ty + dir * 1);
    g.lineTo(tx - 4, ty - dir * 6);
    g.lineTo(tx + 4, ty - dir * 6);
    g.closePath();
    g.fill();
  }
  g.restore();

  // readout box (pointer shape toward the tape)
  const txt = String(Math.max(0, Math.round(v)));
  const bh = 28;
  g.fillStyle = C.box;
  g.strokeStyle = d.speedWarn ? C.red : C.white;
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(x + 2, cy - bh / 2);
  g.lineTo(x + w - 14, cy - bh / 2);
  g.lineTo(x + w - 14, cy - 6);
  g.lineTo(x + w - 6, cy);
  g.lineTo(x + w - 14, cy + 6);
  g.lineTo(x + w - 14, cy + bh / 2);
  g.lineTo(x + 2, cy + bh / 2);
  g.closePath();
  g.fill();
  g.stroke();
  g.font = font(19, 800);
  g.textAlign = 'right';
  g.fillStyle = d.speedWarn ? C.red : C.white;
  g.fillText(txt, x + w - 18, cy + 1);

  // ground speed (+ Mach for jets) under the tape
  g.textAlign = 'center';
  g.fillStyle = C.dim;
  g.font = font(10.5, 700);
  g.fillText(`GS ${d.gs}`, x + w / 2, y + h + 12);
  if (d.mach != null) g.fillText(`M ${d.mach}`, x + w / 2, y + h + 26);
}

// ---- altitude tape -----------------------------------------------------------------------------

function drawAltTape(g, d, x, y, w, h) {
  const cy = y + h / 2;
  const metric = d.units === 'metric';
  const range = metric ? 240 : 800;
  const ppu = h / range;
  const tick = metric ? 10 : 50;
  const label = metric ? 50 : 200;
  const a = d.alt;
  const yOf = (v) => cy - (v - a) * ppu;
  g.save();
  rr(g, x, y, w, h, 10);
  g.fillStyle = C.tape;
  g.fill();
  g.clip();

  // ground band (terrain elevation under the aircraft)
  if (d.groundAlt != null) {
    const gy = yOf(d.groundAlt);
    if (gy < y + h) {
      const top = Math.max(y, gy);
      g.fillStyle = 'rgba(138,90,46,0.55)';
      g.fillRect(x, top, w, y + h - top);
      g.strokeStyle = 'rgba(255,190,120,0.5)';
      g.lineWidth = 1;
      g.beginPath();
      for (let i = -h; i < w + h; i += 9) {
        g.moveTo(x + i, y + h);
        g.lineTo(x + i + (y + h - top), top);
      }
      g.stroke();
      g.strokeStyle = C.amber;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x, top);
      g.lineTo(x + w, top);
      g.stroke();
    }
  }

  g.strokeStyle = C.white;
  g.fillStyle = C.white;
  g.lineWidth = 1.3;
  g.font = font(11.5, 650);
  g.textAlign = 'left';
  const v0 = Math.floor((a - range / 2) / tick) * tick;
  for (let v = v0; v <= a + range / 2; v += tick) {
    const yy = yOf(v);
    const major = v % label === 0;
    const mid = !major && v % (tick * 2) === 0;
    g.beginPath();
    g.moveTo(x, yy);
    g.lineTo(x + (major ? 10 : mid ? 7 : 4), yy);
    g.stroke();
    if (major) g.fillText(String(v), x + 14, yy + 0.5);
  }
  g.restore();

  // readout box (pointer toward the tape on the left)
  const txt = String(Math.round(a));
  const bh = 28;
  g.fillStyle = C.box;
  g.strokeStyle = C.white;
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(x + 6, cy);
  g.lineTo(x + 14, cy - 6);
  g.lineTo(x + 14, cy - bh / 2);
  g.lineTo(x + w - 2, cy - bh / 2);
  g.lineTo(x + w - 2, cy + bh / 2);
  g.lineTo(x + 14, cy + bh / 2);
  g.lineTo(x + 14, cy + 6);
  g.closePath();
  g.fill();
  g.stroke();
  g.font = font(txt.length > 5 ? 15 : 18, 800);
  g.textAlign = 'right';
  g.fillStyle = C.white;
  g.fillText(txt, x + w - 6, cy + 1);
}

// ---- VSI ------------------------------------------------------------------------------------------

function vsiFrac(fpm) {
  const v = Math.abs(fpm);
  const f = v <= 1000 ? (v / 1000) * 0.5 : v <= 2000 ? 0.5 + ((v - 1000) / 1000) * 0.25 : 0.75 + (Math.min(v - 2000, 4000) / 4000) * 0.25;
  return Math.sign(fpm) * f;
}

function drawVsi(g, d, x, y, w, h) {
  const cy = y + h / 2;
  const half = h / 2 - 6;
  g.save();
  g.fillStyle = C.tape;
  rr(g, x, y, w, h, 8);
  g.fill();
  g.strokeStyle = C.dim;
  g.fillStyle = C.dim;
  g.lineWidth = 1.2;
  g.font = font(9, 700);
  g.textAlign = 'left';
  for (const [fpm, lbl] of [
    [500, ''],
    [1000, '1'],
    [1500, ''],
    [2000, '2'],
    [6000, '6'],
  ]) {
    for (const s of [1, -1]) {
      const yy = cy - vsiFrac(fpm * s) * half;
      g.beginPath();
      g.moveTo(x + 3, yy);
      g.lineTo(x + (lbl ? 9 : 6), yy);
      g.stroke();
      if (lbl) g.fillText(lbl, x + 12, yy + 0.5);
    }
  }
  g.beginPath();
  g.moveTo(x + 2, cy);
  g.lineTo(x + 12, cy);
  g.stroke();
  // needle from a virtual pivot off the right edge (clipped to the scale)
  rr(g, x, y, w, h, 8);
  g.clip();
  const ny = cy - vsiFrac(d.vsFpm) * half;
  g.strokeStyle = d.vsWarn ? C.amber : C.white;
  g.lineWidth = 2.2;
  g.beginPath();
  g.moveTo(x + w + 16, cy);
  g.lineTo(x + 3, ny);
  g.stroke();
  g.restore();
  // numeric readout above/below when significant
  if (Math.abs(d.vsFpm) >= 400) {
    g.font = font(10, 750);
    g.textAlign = 'center';
    g.fillStyle = d.vsWarn ? C.amber : C.white;
    g.fillText(d.vsText, x + w / 2, d.vsFpm > 0 ? y - 8 : y + h + 9);
  }
}

// ---- heading tape --------------------------------------------------------------------------------

function drawHeading(g, d, x, y, w, h) {
  const cx = x + w / 2;
  const ppd = w / 64;
  const hdg = d.heading;
  g.save();
  rr(g, x, y, w, h, 8);
  g.fillStyle = C.tape;
  g.fill();
  g.clip();
  g.strokeStyle = C.white;
  g.lineWidth = 1.2;
  g.textAlign = 'center';
  const start = Math.floor((hdg - 34) / 5) * 5;
  for (let a = start; a <= hdg + 34; a += 5) {
    const xx = cx + (a - hdg) * ppd;
    const n = ((a % 360) + 360) % 360;
    const major = n % 10 === 0;
    g.beginPath();
    g.moveTo(xx, y);
    g.lineTo(xx, y + (major ? 7 : 4));
    g.stroke();
    if (major && Math.abs(xx - cx) > 26) {
      const card = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[n];
      g.font = card ? font(12.5, 850) : font(10.5, 650);
      g.fillStyle = card ? C.white : C.dim;
      g.fillText(card ?? String(n / 10).padStart(2, '0'), xx, y + 18);
    }
  }
  // readout box inside the tape
  g.fillStyle = C.box;
  g.strokeStyle = C.white;
  g.lineWidth = 1.3;
  g.beginPath();
  g.moveTo(cx - 23, y + 8);
  g.lineTo(cx - 4, y + 8);
  g.lineTo(cx, y + 3);
  g.lineTo(cx + 4, y + 8);
  g.lineTo(cx + 23, y + 8);
  g.lineTo(cx + 23, y + h - 3);
  g.lineTo(cx - 23, y + h - 3);
  g.closePath();
  g.fill();
  g.stroke();
  g.font = font(13.5, 800);
  g.fillStyle = C.white;
  g.fillText(d.headingText, cx, y + 18);
  // ground track diamond (top edge)
  if (d.track != null) {
    const tx = cx + Math.max(-31, Math.min(31, wrapDiff(d.track, hdg))) * ppd;
    g.fillStyle = C.magenta;
    g.strokeStyle = '#000';
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(tx, y + 0.5);
    g.lineTo(tx + 3.5, y + 4.5);
    g.lineTo(tx, y + 8.5);
    g.lineTo(tx - 3.5, y + 4.5);
    g.closePath();
    g.fill();
    g.stroke();
  }
  // mission / approach target bearing bug (bottom edge; pinned to the side when off-scale)
  if (d.targetBearing != null) {
    const off = wrapDiff(d.targetBearing, hdg);
    const tx = cx + Math.max(-30, Math.min(30, off)) * ppd;
    g.fillStyle = C.orange;
    g.strokeStyle = '#000';
    g.lineWidth = 0.8;
    g.beginPath();
    if (Math.abs(off) > 30) {
      const sgn = Math.sign(off);
      g.moveTo(tx + sgn * 3, y + h - 8);
      g.lineTo(tx - sgn * 5, y + h - 13);
      g.lineTo(tx - sgn * 5, y + h - 3);
    } else {
      g.moveTo(tx, y + h - 9);
      g.lineTo(tx + 5.5, y + h - 1);
      g.lineTo(tx - 5.5, y + h - 1);
    }
    g.closePath();
    g.fill();
    g.stroke();
  }
  g.restore();
}

function wrapDiff(a, b) {
  return ((((a - b) % 360) + 540) % 360) - 180;
}

// ---- top strip & corners ---------------------------------------------------------------------

function drawTopStrip(g, d, x, y, w, h) {
  const cy = y + h / 2;
  // tape unit labels above the tapes
  g.font = font(10, 750);
  g.textAlign = 'center';
  g.fillStyle = C.cyan;
  g.fillText(`IAS ${d.speedUnit}`, 40, cy);
  g.fillText(`ALT ${d.altUnit}`, 360, cy);
  g.fillText(d.vsUnit, 416, cy);
  // centre: approach info or basic nav data
  const x0 = 84;
  const x1 = 314;
  g.textAlign = 'left';
  let tx = x0;
  const put = (text, color, f) => {
    g.font = f;
    g.fillStyle = color;
    g.fillText(text, tx, cy);
    tx += g.measureText(text).width;
  };
  if (d.ils) {
    const ils = d.ils;
    put(ils.hasIls ? 'ILS ' : 'RNAV ', C.magenta, font(11, 850));
    put(ils.ident, C.white, font(11, 750));
    if (ils.freq) put(` ${ils.freq.toFixed(2)}`, C.dim, font(10.5, 650));
    tx += 10;
    put('DME ', C.dim, font(10.5, 700));
    put(`${ils.dme}`, C.white, font(11, 750));
    put(` ${ils.dmeUnit}`, C.dim, font(9.5, 700));
    if (ils.papi && tx < x1 - 60) {
      const px = x1 - 44;
      g.font = font(9, 800);
      g.fillStyle = C.dim;
      g.textAlign = 'right';
      g.fillText('PAPI', px - 8, cy);
      for (let i = 0; i < 4; i++) {
        g.beginPath();
        g.arc(px + i * 12, cy, 4.2, 0, Math.PI * 2);
        g.fillStyle = ils.papi[i] ? '#ffffff' : '#ff3b30';
        g.fill();
      }
    }
  } else {
    for (const [k, v] of d.info ?? []) {
      put(`${k} `, C.dim, font(10.5, 700));
      put(v, C.white, font(11, 750));
      tx += 14;
      if (tx > x1 - 40) break;
    }
  }
}

function drawCorners(g, d) {
  // flight mode annunciations under the altitude tape
  if (d.modes?.length) {
    g.font = font(9.5, 800);
    g.textAlign = 'center';
    let yy = 228;
    for (const m of d.modes.slice(0, 2)) {
      g.fillStyle = m.color;
      g.fillText(m.text, 378, yy);
      yy += 13;
    }
  }
}

// ---- compact data strip (cockpit view on small screens) ---------------------------------------

export const STRIP_H = 46;

/**
 * One-row instrument strip used instead of the PFD when the 3D cockpit panel must stay visible:
 * IAS · ALT · V/S · HDG · (RA) · THR · (ILS mini deviation). Drawn in CSS px (no k scaling).
 * @param {CanvasRenderingContext2D} g
 * @param {object} d PFD display data   @param {object|null} e engine data   @param {number} w @param {number} h
 */
export function drawDataStrip(g, d, e, w, h = STRIP_H) {
  g.clearRect(0, 0, w, h);
  g.textBaseline = 'middle';
  g.lineCap = 'round';
  const cells = STRIP_CELLS;
  cells.length = 0;
  cells.push(cell(0, 'IAS', String(Math.max(0, Math.round(d.ias))), d.speedUnit, d.speedWarn ? C.red : C.white));
  cells.push(cell(1, 'ALT', String(Math.round(d.alt)), d.altUnit, C.white));
  cells.push(cell(2, 'V/S', d.vsText, d.vsUnit, d.vsWarn ? C.amber : C.white));
  cells.push(cell(3, 'HDG', d.headingText, '', C.white));
  if (d.ra != null) cells.push(cell(4, 'RA', String(d.ra), '', C.green));
  if (e) cells.push(cell(5, 'THR', String(Math.round(e.throttle * 100)), '%', e.afterburner > 0.02 ? '#ff8a2b' : C.white));
  const ilsW = d.ils ? 112 : 0;
  const cw = (w - ilsW) / cells.length;
  const vf = cw < 74 ? 15 : 17; // narrower cells: smaller digits
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i];
    const cx = cw * i + cw / 2;
    if (i) {
      g.fillStyle = 'rgba(255,255,255,0.09)';
      g.fillRect(Math.round(cw * i), 8, 1, h - 16);
    }
    g.textAlign = 'center';
    g.font = font(9, 800);
    g.fillStyle = C.cyan;
    g.fillText(c.k, cx, 12);
    g.font = font(vf, 800);
    const vw = g.measureText(c.v).width;
    g.font = font(9, 700);
    let uw = c.u ? g.measureText(c.u).width + 3 : 0;
    if (vw + uw > cw - 8) uw = 0; // no room for the unit: the header already implies it
    const x0 = cx - (vw + uw) / 2;
    g.textAlign = 'left';
    g.font = font(vf, 800);
    g.fillStyle = c.color;
    g.fillText(c.v, x0, h / 2 + 7);
    if (uw) {
      g.font = font(9, 700);
      g.fillStyle = C.dim;
      g.fillText(c.u, x0 + vw + 3, h / 2 + 9);
    }
  }
  if (d.ils) drawStripIls(g, d.ils, w - ilsW, ilsW, h);
}

const STRIP_CELLS = [];
const STRIP_POOL = Array.from({ length: 6 }, () => ({ k: '', v: '', u: '', color: '' }));
function cell(i, k, v, u, color) {
  const c = STRIP_POOL[i];
  c.k = k;
  c.v = v;
  c.u = u;
  c.color = color;
  return c;
}

function drawStripIls(g, ils, x, w, h) {
  g.fillStyle = 'rgba(255,255,255,0.09)';
  g.fillRect(Math.round(x), 8, 1, h - 16);
  const lx = x + 12;
  g.textAlign = 'left';
  g.font = font(9, 850);
  g.fillStyle = C.magenta;
  g.fillText(ils.hasIls ? 'ILS' : 'RNAV', lx, 12);
  g.font = font(9, 700);
  g.fillStyle = C.dim;
  g.fillText(`${ils.dme} ${ils.dmeUnit}`, lx + 30, 12);
  // localizer: horizontal mini scale
  const cy = h / 2 + 8;
  const cx = x + 50;
  const dot = 11;
  g.strokeStyle = C.white;
  g.lineWidth = 1.2;
  for (const i of [-2, -1, 1, 2]) {
    g.beginPath();
    g.arc(cx + i * dot, cy, 2.2, 0, Math.PI * 2);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(cx, cy - 6);
  g.lineTo(cx, cy + 6);
  g.stroke();
  if (ils.locValid) miniDiamond(g, cx - Math.max(-2.3, Math.min(2.3, ils.locDots)) * dot, cy);
  // glideslope: vertical mini scale
  const gx = x + w - 16;
  const gy = h / 2 + 2;
  const gd = 7;
  for (const i of [-2, -1, 1, 2]) {
    g.beginPath();
    g.arc(gx, gy + i * gd, 2, 0, Math.PI * 2);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(gx - 5, gy);
  g.lineTo(gx + 5, gy);
  g.stroke();
  if (ils.gsValid) miniDiamond(g, gx, gy + Math.max(-2.3, Math.min(2.3, ils.gsDots)) * gd);
}

function miniDiamond(g, x, y) {
  g.fillStyle = C.magenta;
  g.beginPath();
  g.moveTo(x, y - 5);
  g.lineTo(x + 4.5, y);
  g.lineTo(x, y + 5);
  g.lineTo(x - 4.5, y);
  g.closePath();
  g.fill();
}
