// Canvas HUD: glass PFD (attitude, pitch ladder, bank scale, FPV, IAS tape with V-speed bugs and trend,
// altitude tape with ground band, radio altitude, VSI, heading tape, ILS/RNAV deviation), engine &
// systems panel, and the compact data strip used in the cockpit view on narrow screens.
// Everything is drawn in "design px" (see hud-layout.js) and scaled for the device pixel ratio.
import { PFD_W, PFD_H, ENG_W, ENG_H, STRIP_W, STRIP_H, STRIP2_W, STRIP2_H, PILL_W, PILL_H, PILL_GAP, boxHits, nudgeOut } from './hud-layout.js';
import { toSpeed, toAlt, toVs, ktToSpeed, isMetric, fmtHeading, group, clamp } from './format.js';

const DEG = Math.PI / 180;
export const HUD_FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", sans-serif';
const C = {
  panel: 'rgba(8, 12, 18, 0.62)',
  panelTop: 'rgba(28, 36, 48, 0.62)',
  edge: 'rgba(255, 255, 255, 0.11)',
  tape: 'rgba(0, 0, 0, 0.32)',
  white: '#f3f6f9',
  dim: 'rgba(226, 234, 242, 0.58)',
  faint: 'rgba(226, 234, 242, 0.28)',
  green: '#43e08b',
  cyan: '#53d6ff',
  magenta: '#ff63e0',
  amber: '#ffb42e',
  red: '#ff4636',
  accent: '#ff6a4d', // International Orange, lifted for contrast on dark glass
  accentDeep: '#C0362C',
  box: 'rgba(4, 6, 9, 0.92)',
};

function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h);
}

// font strings are built once per (size, weight): no string allocation per frame
const FONT_CACHE = new Map();
let curFont = '';
function font(g, size, weight = 600) {
  const k = weight * 1000 + Math.round(size * 10);
  let f = FONT_CACHE.get(k);
  if (f === undefined) {
    f = `${weight} ${size}px ${HUD_FONT}`;
    FONT_CACHE.set(k, f);
  }
  // always assigned (save/restore and canvas resizes reset the context font); setting the same
  // string again is a no-op for the browser. curFont keys the text-width cache below.
  g.font = f;
  curFont = f;
}

/** measureText(s).width for the font set by the last font() call, cached (no TextMetrics per frame). */
const WIDTHS = new Map();
function textWidth(g, s) {
  let m = WIDTHS.get(curFont);
  if (!m) WIDTHS.set(curFont, (m = new Map()));
  let w = m.get(s);
  if (w === undefined) {
    if (m.size > 600) m.clear();
    w = g.measureText(s).width;
    m.set(s, w);
  }
  return w;
}

/**
 * Number -> display string caches: the values the HUD shows repeat all the time (speeds, altitudes,
 * headings, percentages), so after warm-up a frame builds no strings at all.
 */
class StrCache {
  constructor(make, max = 3000) {
    this.map = new Map();
    this.make = make;
    this.max = max;
  }
  get(k) {
    let s = this.map.get(k);
    if (s === undefined) {
      if (this.map.size >= this.max) this.map.clear();
      s = this.make(k);
      this.map.set(k, s);
    }
    return s;
  }
}
const S = {
  int: new StrCache((n) => String(n)),
  group: new StrCache((n) => group(n)),
  tenths: new StrCache((k) => (k / 10).toFixed(1)),
  pct: new StrCache((n) => `${n}%`),
  pct1: new StrCache((k) => `${(k / 10).toFixed(1)}%`),
  deg: new StrCache((n) => `${n}°`),
  times: new StrCache((n) => `${n}×`),
  hdg: new StrCache((n) => fmtHeading(n)),
  mach: new StrCache((k) => (k / 100).toFixed(2).replace(/^0/, '')),
  // signed vertical speeds: imperial in 10 fpm steps (key = fpm / 10), metric in 0.1 m/s (key = m/s × 10)
  vsFt: new StrCache((k) => (k > 0 ? `+${k * 10}` : k < 0 ? `−${-k * 10}` : '0')),
  vsM: new StrCache((k) => (k > 0 ? `+${(k / 10).toFixed(1)}` : k < 0 ? `−${(-k / 10).toFixed(1)}` : '0.0')),
  dmeKm: new StrCache((k) => `${(k / 10).toFixed(1)} km`),
  dmeNm: new StrCache((k) => `${(k / 10).toFixed(1)} NM`),
};
/** Signed vertical speed text without the unit (rounded first: never '+0'), cached. */
const vsText = (v, metric) => (metric ? S.vsM.get(Math.round(v * 10)) : S.vsFt.get(Math.round(v / 10)));

/** Approach box texts, built once per selection (approach.js keeps the object while the runway stays selected). */
const AP_TXT = new WeakMap();
function apText(a) {
  let t = AP_TXT.get(a);
  if (!t) {
    t = {
      title: `${a.kind} ${a.runway?.id ?? ''}`,
      ident: a.freq ? `${a.ident}  ${Number(a.freq).toFixed(2)}` : a.kind === 'RNAV' ? `${a.ident}  LPV` : a.ident,
    };
    AP_TXT.set(a, t);
  }
  return t;
}
const approachTitle = (a) => apText(a).title;
const approachIdent = (a) => apText(a).ident;

// constant tables (iterated every frame — never re-created)
const CORNERS = [-1, -1, 1, -1, 1, 1, -1, 1];
// off-screen mission pointer: disc radius, tip distance, tangent angle
const TIP_R = 10;
const TIP_D = 22;
const TIP_A = Math.acos(TIP_R / TIP_D);
const BANK_TICKS = [-60, -45, -30, -20, -10, 10, 20, 30, 45, 60];
const DOTS = [-2, -1, 1, 2];
const VSI_MARKS = { imperial: [500, 1000, 2000], metric: [2.5, 5, 10] };
const STRIP_LABELS = {
  imperial: { ias: 'IAS KT', alt: 'ALT FT', vs: 'VS FPM' },
  metric: { ias: 'IAS KM/H', alt: 'ALT M', vs: 'VS M/S' },
};
const KT_MS = 0.514444;

/** VSI needle / mark offset (px from the centre): linear to `a`, compressed from `a` to `b`. */
function vsiOffset(val, a, b, full) {
  const m = Math.abs(val);
  const k = m <= a ? (m / a) * full * 0.6 : full * 0.6 + ((Math.min(m, b) - a) / (b - a)) * full * 0.4;
  return val < 0 ? -k : k;
}

/** Is (x, y) more than `inset` px inside one of the first n rects? */
function deepInside(x, y, inset, rects, n) {
  for (let i = 0; i < n; i++) {
    const r = rects[i];
    if (x > r.x + inset && x < r.x + r.w - inset && y > r.y + inset && y < r.y + r.h - inset) return true;
  }
  return false;
}

function text(g, s, x, y, align = 'left', color = C.white) {
  g.textAlign = align;
  g.fillStyle = color;
  g.fillText(s, x, y);
}

/** Red/black (or amber/black) barber-pole band. */
function barber(g, x, y0, y1, w, color) {
  const top = Math.min(y0, y1);
  const h = Math.abs(y1 - y0);
  if (h < 0.5) return;
  g.save();
  g.beginPath();
  g.rect(x, top, w, h);
  g.clip();
  g.fillStyle = 'rgba(0,0,0,0.85)';
  g.fillRect(x, top, w, h);
  g.fillStyle = color;
  for (let yy = top - w * 2; yy < top + h + w; yy += w * 2) {
    g.beginPath();
    g.moveTo(x, yy);
    g.lineTo(x + w, yy - w);
    g.lineTo(x + w, yy);
    g.lineTo(x, yy + w);
    g.closePath();
    g.fill();
  }
  g.restore();
}

export class HudRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.dpr = 1;
    this.w = 0;
    this.h = 0;
    // pooled dirty rects (no allocation per frame)
    this.dirty = [];
    this.nDirty = 0;
    // reused strip segments
    this.segs = [];
    this.nSeg = 0;
    // reused point for the off-screen mission arrow
    this.pt = { x: 0, y: 0 };
    /** What the last frame drew for the mission marker (scripted checks): kind none|brackets|pointer, label centre lx/ly (NaN = no label). */
    this.lastMarker = { kind: 'none', x: 0, y: 0, lx: NaN, ly: NaN };
    // gradients are created once in design space (the transform scales them)
    const g = this.g;
    const lin = (y0, y1, c0, c1) => {
      const gr = g.createLinearGradient(0, y0, 0, y1);
      gr.addColorStop(0, c0);
      gr.addColorStop(1, c1);
      return gr;
    };
    this.grad = {
      pfd: lin(0, PFD_H, C.panelTop, C.panel),
      eng: lin(0, ENG_H, C.panelTop, C.panel),
      sky: lin(-220, 0, 'rgba(18, 70, 146, 0.80)', 'rgba(62, 138, 220, 0.80)'),
      ground: lin(0, 220, 'rgba(138, 90, 46, 0.84)', 'rgba(78, 48, 22, 0.84)'),
    };
  }

  /** Records a CSS-px rect to clear next frame. */
  markDirty(x, y, w, h) {
    let r = this.dirty[this.nDirty];
    if (!r) {
      r = { x: 0, y: 0, w: 0, h: 0 };
      this.dirty.push(r);
    }
    r.x = x;
    r.y = y;
    r.w = w;
    r.h = h;
    this.nDirty++;
  }

  resize(w, h, dpr) {
    if (w === this.w && h === this.h && dpr === this.dpr) return;
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    this.canvas.width = Math.max(1, Math.round(w * dpr));
    this.canvas.height = Math.max(1, Math.round(h * dpr));
    this.nDirty = 0;
  }

  /** Clears what the previous frame drew. */
  clear() {
    const g = this.g;
    g.setTransform(1, 0, 0, 1, 0, 0);
    for (let i = 0; i < this.nDirty; i++) {
      const r = this.dirty[i];
      g.clearRect(Math.floor(r.x * this.dpr) - 2, Math.floor(r.y * this.dpr) - 2, Math.ceil(r.w * this.dpr) + 4, Math.ceil(r.h * this.dpr) + 4);
    }
    this.nDirty = 0;
  }

  /** Sets a design-px transform for a panel rect and records it as dirty. */
  begin(r, extra = 0) {
    const s = r.scale;
    this.markDirty(r.x - extra, r.y - extra, r.w + 2 * extra, r.h + 2 * extra);
    this.g.setTransform(this.dpr * s, 0, 0, this.dpr * s, this.dpr * r.x, this.dpr * r.y);
  }

  /**
   * @param {object} d HUD data (see hud-data.js)
   * @param {object} L layout from computeHudLayout
   * @param {null|object} marker mission target marker (see drawMarker)
   * @param {null|Array<{x,y,w,h}>} occ screen boxes the marker keeps clear of (HUD panels, pills, …)
   * @param {number} [nOcc] how many entries of `occ` are in use
   */
  draw(d, L, marker = null, occ = null, nOcc = 0) {
    this.clear();
    this.g.textBaseline = 'middle';
    this.lastMarker.kind = 'none';
    if (marker) this.drawMarker(marker, occ, occ ? nOcc : 0);
    if (!d) return;
    if (L.pfd) this.drawPfd(d, L.pfd, L.mode);
    if (L.engine) this.drawEngine(d, L.engine);
    if (L.strip) this.drawStrip(d, L.strip);
  }

  /**
   * Next-checkpoint marker in screen space (CSS px): corner brackets around an on-screen target,
   * or an arrow on an ellipse around the screen centre pointing towards an off-screen one.
   * The arrow is moved clear of the HUD boxes in `occ` (it would hide under the PFD, the touch
   * controls or the mission pill); a distance label that would land under one moves to the other
   * side of the brackets, or is left out.
   * m: { on, x, y, r (px), angle (rad, screen space, 0 = right, +down), label, color, cx, cy, rx, ry }
   */
  drawMarker(m, occ = null, nOcc = 0) {
    const g = this.g;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const color = m.color ?? C.accent;
    g.lineWidth = 2.2;
    g.strokeStyle = color;
    g.fillStyle = color;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    font(g, 12, 800);
    g.textBaseline = 'middle';
    const tw = m.label ? textWidth(g, m.label) : 0;
    const lw = tw + 14;
    const LH = 18;
    if (m.on) {
      // a target well behind the HUD stack (mission pill, annunciators, PFD…) would only show
      // fragments of its brackets between the boxes: leave it to the 3D ring
      if (deepInside(m.x, m.y, 10, occ, nOcc)) return;
      const r = Math.max(13, Math.min(m.r, 220));
      const k = Math.min(14, r * 0.45);
      // label under the brackets, above them when a HUD box covers that spot
      let ly = NaN;
      if (m.label) {
        const below = m.y + r + 5;
        const above = m.y - r - 5 - LH;
        if (below + LH <= this.h && !boxHits(m.x - lw / 2, below, lw, LH, occ, nOcc)) ly = below;
        else if (above >= 0 && !boxHits(m.x - lw / 2, above, lw, LH, occ, nOcc)) ly = above;
      }
      const bw = Math.max(2 * r + 12, lw + 10);
      this.markDirty(m.x - bw / 2, m.y - r - LH - 10, bw, 2 * r + 2 * LH + 20);
      g.shadowColor = 'rgba(0,0,0,0.55)';
      g.shadowBlur = 4;
      g.beginPath();
      for (let i = 0; i < 8; i += 2) {
        const sx = CORNERS[i];
        const sy = CORNERS[i + 1];
        const cx = m.x + sx * r;
        const cy = m.y + sy * r;
        g.moveTo(cx - sx * k, cy);
        g.lineTo(cx, cy);
        g.lineTo(cx, cy - sy * k);
      }
      g.stroke();
      g.shadowBlur = 0;
      if (ly === ly) {
        rr(g, m.x - lw / 2, ly, lw, LH, 9);
        g.fillStyle = 'rgba(6, 9, 14, 0.72)';
        g.fill();
        text(g, m.label, m.x, ly + LH / 2 + 0.5, 'center', '#fff');
      }
      this.noteMarker('brackets', m.x, m.y, m.x, ly === ly ? ly + LH / 2 : NaN);
      return;
    }
    const cos = Math.cos(m.angle);
    const sin = Math.sin(m.angle);
    const p = this.pt;
    p.x = m.cx + cos * m.rx;
    p.y = m.cy + sin * m.ry;
    if (nOcc) nudgeOut(p, TIP_D, occ, nOcc, this.w, this.h);
    const ax = p.x;
    const ay = p.y;
    this.markDirty(ax - 48, ay - 48, 96, 96);
    // teardrop pointer (a disc drawn out to a point): reads the same at every angle, unlike a
    // triangle whose long edge can look like its base
    g.save();
    g.translate(ax, ay);
    g.rotate(m.angle);
    g.shadowColor = 'rgba(0,0,0,0.55)';
    g.shadowBlur = 6;
    g.beginPath();
    g.moveTo(TIP_D, 0);
    g.arc(0, 0, TIP_R, TIP_A, Math.PI * 2 - TIP_A, false);
    g.closePath();
    g.fill();
    g.shadowBlur = 0;
    g.lineWidth = 1.8;
    g.strokeStyle = 'rgba(255, 255, 255, 0.95)';
    g.stroke();
    g.fillStyle = 'rgba(255, 255, 255, 0.95)';
    g.beginPath();
    g.arc(0, 0, 3.2, 0, Math.PI * 2);
    g.fill();
    g.restore();
    this.noteMarker('pointer', ax, ay, NaN, NaN);
    if (m.label) {
      // the distance sits on the inner side of the arrow (towards the screen centre), else beside
      // it, behind its tip, above or below — the first spot clear of the HUD boxes and on screen
      let lx = NaN;
      let ly = NaN;
      // distance from the pointer centre to the label centre along the pointer axis
      const off = Math.abs(cos) * (lw / 2) + Math.abs(sin) * (LH / 2) + TIP_R + 6;
      for (let k = 0; k < 6; k++) {
        const cx = k === 0 ? ax - cos * off : k === 1 ? ax + lw / 2 + TIP_R + 8 : k === 2 ? ax - lw / 2 - TIP_R - 8 : k === 3 ? ax + cos * (off + TIP_D - TIP_R) : ax;
        const cy = k === 0 ? ay - sin * off : k === 1 || k === 2 ? ay : k === 3 ? ay + sin * (off + TIP_D - TIP_R) : k === 4 ? ay - TIP_D - LH / 2 - 4 : ay + TIP_D + LH / 2 + 4;
        if (cx - lw / 2 < 2 || cx + lw / 2 > this.w - 2 || cy - LH / 2 < 2 || cy + LH / 2 > this.h - 2) continue;
        if (boxHits(cx - lw / 2, cy - LH / 2, lw, LH, occ, nOcc)) continue;
        lx = cx;
        ly = cy;
        break;
      }
      this.noteMarker('pointer', ax, ay, lx, ly);
      if (lx !== lx) return;
      this.markDirty(lx - lw / 2 - 4, ly - LH / 2 - 4, lw + 8, LH + 8);
      rr(g, lx - lw / 2, ly - LH / 2, lw, LH, 9);
      g.fillStyle = 'rgba(6, 9, 14, 0.72)';
      g.fill();
      text(g, m.label, lx, ly + 0.5, 'center', '#fff');
    }
  }

  noteMarker(kind, x, y, lx, ly) {
    const o = this.lastMarker;
    o.kind = kind;
    o.x = x;
    o.y = y;
    o.lx = lx;
    o.ly = ly;
  }

  // ---------------------------------------------------------------- PFD
  drawPfd(d, r, mode) {
    const g = this.g;
    this.begin(r);
    // glass panel
    rr(g, 0.5, 0.5, PFD_W - 1, PFD_H - 1, 12);
    g.fillStyle = this.grad.pfd;
    g.fill();
    g.strokeStyle = C.edge;
    g.lineWidth = 1;
    g.stroke();

    const AX = 74;
    const AY = 6;
    const AW = 196;
    const AH = 166;
    this.attitude(d, AX, AY, AW, AH);
    this.speedTape(d, 8, AY, 62, AH);
    this.altTape(d, AX + AW + 4, AY, 68, AH);
    this.vsi(d, AX + AW + 4 + 68 + 3, AY, PFD_W - (AX + AW + 4 + 68 + 3) - 6, AH);
    this.headingTape(d, AX, AY + AH + 5, AW, 24);
    // footer readouts
    font(g, 9.5, 600);
    g.textBaseline = 'middle';
    const fy = AY + AH + 17;
    text(g, 'GS', 10, fy, 'left', C.dim);
    font(g, 12.5, 700);
    text(g, S.int.get(Math.round(toSpeed(d.gs, d.units))), 68, fy, 'right', C.white);
    const rx = AX + AW + 6;
    font(g, 9.5, 600);
    text(g, 'G', rx, fy, 'left', C.dim);
    font(g, 12.5, 700);
    const gl = d.gForce ?? 1;
    text(g, S.tenths.get(Math.round(gl * 10)), rx + 11, fy, 'left', gl > 4 || gl < -1 ? C.amber : C.white);
    if (d.engineKind === 'jet' && d.mach > 0.3) {
      font(g, 9.5, 600);
      text(g, 'M', rx + 46, fy, 'left', C.dim);
      font(g, 12.5, 700);
      text(g, S.mach.get(Math.round(d.mach * 100)), rx + 57, fy, 'left', C.white);
    } else {
      font(g, 9.5, 600);
      text(g, 'AOA', rx + 46, fy, 'left', C.dim);
      font(g, 12.5, 700);
      text(g, S.deg.get(Math.round(d.aoa ?? 0)), PFD_W - 8, fy, 'right', C.white);
    }
    // approach annunciator pill (only when guidance is active)
    if (d.approach) this.approachPill(d, r, mode);
  }

  approachPill(d, r, mode) {
    const g = this.g;
    const a = d.approach;
    const pw = PILL_W;
    const ph = PILL_H;
    const below = mode !== 'full';
    const py = below ? PFD_H + PILL_GAP : -ph - PILL_GAP;
    const px = (PFD_W - pw) / 2;
    this.markDirty(r.x + px * r.scale, r.y + py * r.scale, pw * r.scale, ph * r.scale);
    rr(g, px, py, pw, ph, ph / 2);
    g.fillStyle = 'rgba(8, 12, 18, 0.78)';
    g.fill();
    g.strokeStyle = 'rgba(255, 99, 224, 0.45)';
    g.stroke();
    g.textBaseline = 'middle';
    const cy = py + ph / 2 + 0.5;
    font(g, 11.5, 800);
    text(g, approachTitle(a), px + 12, cy, 'left', C.magenta);
    font(g, 11, 600);
    text(g, approachIdent(a), px + pw / 2 + 4, cy, 'center', C.white);
    const dme = a.geo.dmeNM;
    const dist = S.tenths.get(Math.round((isMetric(d.units) ? dme * 1.852 : dme) * 10));
    font(g, 11.5, 700);
    text(g, dist, px + pw - 12, cy, 'right', C.white);
    const dw = textWidth(g, dist);
    font(g, 9.5, 600);
    text(g, isMetric(d.units) ? 'DME km' : 'DME', px + pw - 16 - dw, cy, 'right', C.dim);
  }

  attitude(d, x, y, w, h) {
    const g = this.g;
    const cx = x + w / 2;
    const cy = y + h / 2;
    const ppd = 4.2;
    g.save();
    rr(g, x, y, w, h, 9);
    g.clip();
    g.save();
    g.translate(cx, cy);
    g.rotate(-(d.roll ?? 0) * DEG);
    const yo = clamp(d.pitch ?? 0, -90, 90) * ppd;
    const R = 280;
    // sky / ground (cached gradients in horizon space)
    g.save();
    g.translate(0, yo);
    g.fillStyle = this.grad.sky;
    g.fillRect(-R, -900, 2 * R, 900);
    g.fillStyle = this.grad.ground;
    g.fillRect(-R, 0, 2 * R, 900);
    g.strokeStyle = C.white;
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(-R, 0);
    g.lineTo(R, 0);
    g.stroke();
    g.restore();
    // pitch ladder
    g.lineWidth = 1.2;
    font(g, 9.5, 700);
    g.textBaseline = 'middle';
    const pitch = d.pitch ?? 0;
    const p0 = Math.ceil((pitch - 24) / 2.5) * 2.5;
    for (let p = p0; p <= pitch + 24; p += 2.5) {
      if (Math.abs(p) < 0.01 || Math.abs(p) > 90) continue;
      const ly = yo - p * ppd;
      const major = Math.abs(p % 10) < 0.01;
      const mid = Math.abs(p % 5) < 0.01;
      const half = major ? 25 : mid ? 13 : 6;
      g.strokeStyle = C.white;
      g.beginPath();
      g.moveTo(-half, ly);
      g.lineTo(half, ly);
      g.stroke();
      if (major) {
        const lab = S.int.get(Math.abs(Math.round(p)));
        text(g, lab, -half - 4, ly + 0.5, 'right', C.white);
        text(g, lab, half + 4, ly + 0.5, 'left', C.white);
      }
    }
    g.restore();

    // bank scale (fixed) + roll pointer
    const BR = 68;
    g.strokeStyle = C.white;
    g.lineWidth = 1.3;
    g.beginPath();
    g.arc(cx, cy, BR, (-90 - 60) * DEG, (-90 + 60) * DEG);
    g.stroke();
    for (let i = 0; i < BANK_TICKS.length; i++) {
      const a = BANK_TICKS[i];
      const len = Math.abs(a) === 30 || Math.abs(a) === 60 ? 8 : 5;
      const s = Math.sin(a * DEG);
      const c = -Math.cos(a * DEG);
      g.beginPath();
      g.moveTo(cx + s * BR, cy + c * BR);
      g.lineTo(cx + s * (BR + len), cy + c * (BR + len));
      g.stroke();
    }
    // zero index
    g.fillStyle = C.white;
    g.beginPath();
    g.moveTo(cx, cy - BR - 1);
    g.lineTo(cx - 5, cy - BR - 8);
    g.lineTo(cx + 5, cy - BR - 8);
    g.closePath();
    g.fill();
    // roll pointer + slip/skid bar
    g.save();
    g.translate(cx, cy);
    g.rotate(-(d.roll ?? 0) * DEG);
    const bank = Math.abs(d.roll ?? 0);
    g.fillStyle = bank > (d.bankLimit ?? 60) ? C.amber : C.white;
    g.beginPath();
    g.moveTo(0, -BR + 1);
    g.lineTo(-6, -BR + 9);
    g.lineTo(6, -BR + 9);
    g.closePath();
    g.fill();
    const slip = clamp((d.slip ?? 0) * 1.2, -10, 10);
    g.fillRect(-6 + slip, -BR + 11, 12, 3);
    g.restore();

    // flight path vector
    if (d.fpvValid) {
      const fx = clamp(cx + d.fpvX * ppd, x + 12, x + w - 12);
      const fy = clamp(cy - d.fpvY * ppd, y + 12, y + h - 12);
      g.strokeStyle = C.green;
      g.lineWidth = 1.6;
      g.beginPath();
      g.arc(fx, fy, 5, 0, Math.PI * 2);
      g.moveTo(fx - 5, fy);
      g.lineTo(fx - 13, fy);
      g.moveTo(fx + 5, fy);
      g.lineTo(fx + 13, fy);
      g.moveTo(fx, fy - 5);
      g.lineTo(fx, fy - 10);
      g.stroke();
    }

    // aircraft reference symbol (fixed)
    g.lineWidth = 1.4;
    g.strokeStyle = C.accent;
    g.fillStyle = C.box;
    for (let sgn = -1; sgn <= 1; sgn += 2) {
      g.beginPath();
      g.moveTo(cx + sgn * 62, cy - 2);
      g.lineTo(cx + sgn * 24, cy - 2);
      g.lineTo(cx + sgn * 24, cy + 9);
      g.lineTo(cx + sgn * 30, cy + 9);
      g.lineTo(cx + sgn * 30, cy + 3);
      g.lineTo(cx + sgn * 62, cy + 3);
      g.closePath();
      g.fill();
      g.stroke();
    }
    g.beginPath();
    g.rect(cx - 3, cy - 3, 6, 6);
    g.fill();
    g.stroke();

    // radio altitude
    const raFt = d.agl / 0.3048;
    if (!d.onGround && raFt < 2500 && raFt > -10) {
      const ra = isMetric(d.units) ? Math.round(d.agl) : raFt < 100 ? Math.round(raFt) : Math.round(raFt / 10) * 10;
      const s = S.int.get(ra);
      font(g, 13, 800);
      g.textBaseline = 'middle';
      const tw = textWidth(g, s);
      const by = cy + 44;
      rr(g, cx - tw / 2 - 14, by - 9, tw + 28, 18, 4);
      g.fillStyle = 'rgba(4,6,9,0.82)';
      g.fill();
      font(g, 8, 700);
      text(g, 'RA', cx - tw / 2 - 11, by + 0.5, 'left', C.dim);
      font(g, 13, 800);
      text(g, s, cx + tw / 2 + 10, by + 0.5, 'right', raFt < 200 ? C.amber : C.white);
    }

    // ILS / RNAV deviation scales
    if (d.approach) this.deviation(d, x, y, w, h);
    g.restore();
  }

  deviation(d, x, y, w, h) {
    const g = this.g;
    const a = d.approach;
    const cx = x + w / 2;
    const cy = y + h / 2;
    const sp = 17;
    // LOC (horizontal, bottom)
    const ly = y + h - 12;
    g.fillStyle = 'rgba(0,0,0,0.35)';
    rr(g, cx - 2.6 * sp, ly - 7, 5.2 * sp, 14, 7);
    g.fill();
    g.strokeStyle = C.white;
    g.lineWidth = 1.2;
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.arc(cx + DOTS[i] * sp, ly, 2.6, 0, Math.PI * 2);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(cx, ly - 6);
    g.lineTo(cx, ly + 6);
    g.stroke();
    const lx = cx - clamp(a.locDots, -2.4, 2.4) * sp;
    this.diamond(lx, ly, 6, 4.5, Math.abs(a.locDots) > 2.4);
    // GS (vertical, right)
    const gx = x + w - 13;
    g.fillStyle = 'rgba(0,0,0,0.35)';
    rr(g, gx - 7, cy - 2.6 * sp, 14, 5.2 * sp, 7);
    g.fill();
    g.strokeStyle = C.white;
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.arc(gx, cy + DOTS[i] * sp, 2.6, 0, Math.PI * 2);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(gx - 6, cy);
    g.lineTo(gx + 6, cy);
    g.stroke();
    if (a.geo.along > -50) {
      const gy = cy + clamp(a.gsDots, -2.4, 2.4) * sp;
      this.diamond(gx, gy, 4.5, 6, Math.abs(a.gsDots) > 2.4);
    }
  }

  diamond(x, y, rx, ry, pinned) {
    const g = this.g;
    g.beginPath();
    g.moveTo(x, y - ry);
    g.lineTo(x + rx, y);
    g.lineTo(x, y + ry);
    g.lineTo(x - rx, y);
    g.closePath();
    if (pinned) {
      g.strokeStyle = C.magenta;
      g.lineWidth = 1.5;
      g.stroke();
    } else {
      g.fillStyle = C.magenta;
      g.fill();
    }
  }

  speedTape(d, x, y, w, h) {
    const g = this.g;
    const metric = isMetric(d.units);
    const v = toSpeed(d.ias, d.units);
    const ppu = metric ? 1.8 : 3.3;
    const minor = metric ? 10 : 5;
    const major = metric ? 20 : 10;
    const cy = y + h / 2;
    const bh = 26; // current-value box height
    const Y = (val) => cy - (val - v) * ppu;
    const vs = d.vSpeeds;
    const ex = x + w - 7;
    // V-speed bugs: positions first so the tape numerals can make room for the bug labels.
    // REF only in a landing configuration (approach guidance, gear down on retractable gear, or
    // landing flaps on fixed gear) — never through a fixed-gear climb and cruise.
    let vrY = NaN;
    let refY = NaN;
    if (vs?.vr && (d.onGround || (d.agl < 120 && v < ktToSpeed(vs.vr, d.units) * 1.5))) vrY = Y(ktToSpeed(vs.vr, d.units));
    const landingCfg = !!d.approach || (d.retractable ? d.gearDown || (d.flapsFrac ?? 0) > 0.3 : (d.flapsFrac ?? 0) > 0.5);
    if (vs?.vref && !d.onGround && landingCfg) refY = Y(ktToSpeed(vs.vref, d.units));
    const inBox = (by) => Math.abs(by - cy) < bh / 2 + 2;
    // label beside the bug, away from the value box; above/below the box when the bug is behind it
    const labelY = (by) => (inBox(by) ? (by <= cy ? cy - bh / 2 - 6 : cy + bh / 2 + 7) : by > cy ? by + 7 : by - 6);
    const vrL = labelY(vrY);
    const refL = labelY(refY);
    g.save();
    rr(g, x, y, w, h, 7);
    g.fillStyle = C.tape;
    g.fill();
    g.clip();
    // overspeed barber pole
    if (vs?.vne) {
      const yv = Y(ktToSpeed(vs.vne, d.units));
      if (yv > y) barber(g, ex, y, yv, 6, C.red);
    }
    // low-speed band: red below the stall speed for the current flaps (the flight model's per-detent
    // table), amber up to 1.15 × stall
    const vst = d.vStallKt ?? 0;
    if (vst > 0 && !d.onGround) {
      const ys = Y(ktToSpeed(vst, d.units));
      if (ys < y + h) barber(g, ex, ys, y + h, 6, C.red);
      const ya = Y(ktToSpeed(vst * 1.15, d.units));
      g.fillStyle = C.amber;
      g.fillRect(ex + 1.5, Math.min(ya, ys), 3, Math.abs(ys - ya));
    }
    // ticks + labels
    g.strokeStyle = C.white;
    g.lineWidth = 1.2;
    font(g, 11.5, 700);
    g.textBaseline = 'middle';
    const range = h / 2 / ppu + minor;
    for (let n = Math.ceil((v - range) / minor) * minor; n <= v + range; n += minor) {
      if (n < 0) continue;
      const ty = Y(n);
      const isMaj = n % major === 0;
      g.beginPath();
      g.moveTo(ex - (isMaj ? 8 : 5), ty);
      g.lineTo(ex, ty);
      g.stroke();
      // numerals never collide with the value box, a bug label (NaN comparisons are false) or the
      // unit label in the top corner ('KM/H' is as wide as a 3-digit numeral)
      if (isMaj && n >= (metric ? 40 : 20) && ty > y + 17 && Math.abs(ty - cy) > 15 && !(Math.abs(ty - vrL) < 10) && !(Math.abs(ty - refL) < 10)) {
        text(g, S.int.get(n), ex - 11, ty + 0.5, 'right', C.white);
      }
    }
    // bugs outside the value box
    font(g, 8.5, 800);
    const bug = (by, ly, label, color) => {
      if (!(by >= y + 6 && by <= y + h - 6) || inBox(by)) return;
      g.strokeStyle = color;
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(ex - 6, by);
      g.lineTo(x + w, by);
      g.stroke();
      text(g, label, ex - 3, ly, 'right', color);
    };
    bug(vrY, vrL, 'R', C.cyan);
    bug(refY, refL, 'REF', C.green);
    // trend vector (10 s)
    const tr = toSpeed(d.iasTrend ?? 0, d.units);
    if (Math.abs(tr) * ppu > 4) {
      const ty = clamp(cy - tr * ppu, y + 4, y + h - 4);
      g.strokeStyle = C.green;
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(ex - 13, cy + (tr > 0 ? -13 : 13));
      g.lineTo(ex - 13, ty);
      g.stroke();
      g.beginPath();
      const dir = tr > 0 ? 1 : -1;
      g.moveTo(ex - 17, ty + dir * 5);
      g.lineTo(ex - 13, ty);
      g.lineTo(ex - 9, ty + dir * 5);
      g.stroke();
    }
    g.restore();
    g.textBaseline = 'middle';
    // unit label
    font(g, 8.5, 700);
    text(g, metric ? 'KM/H' : 'KT', x + 6, y + 9, 'left', C.cyan);
    // current value box (pointer to the right)
    g.beginPath();
    g.moveTo(x + 2, cy - bh / 2);
    g.lineTo(x + w - 9, cy - bh / 2);
    g.lineTo(x + w - 9, cy - 5);
    g.lineTo(x + w - 2, cy);
    g.lineTo(x + w - 9, cy + 5);
    g.lineTo(x + w - 9, cy + bh / 2);
    g.lineTo(x + 2, cy + bh / 2);
    g.closePath();
    g.fillStyle = C.box;
    g.fill();
    const low = vst > 0 && !d.onGround && d.ias / KT_MS < vst * 1.05;
    g.strokeStyle = low || d.overspeed ? C.red : C.white;
    g.lineWidth = 1.3;
    g.stroke();
    font(g, 17, 800);
    text(g, S.int.get(Math.max(0, Math.round(v))), x + w - 13, cy + 1, 'right', low || d.overspeed ? C.red : C.white);
    // a bug at (almost) the current speed: a tick on the pointer + its label beside the box
    font(g, 8.5, 800);
    const boxBug = (by, ly, label, color) => {
      if (!inBox(by)) return;
      g.strokeStyle = color;
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(x + w - 5, by);
      g.lineTo(x + w + 3, by);
      g.stroke();
      text(g, label, ex - 3, ly, 'right', color);
    };
    boxBug(vrY, vrL, 'R', C.cyan);
    boxBug(refY, refL, 'REF', C.green);
  }

  altTape(d, x, y, w, h) {
    const g = this.g;
    const metric = isMetric(d.units);
    const v = toAlt(d.alt, d.units);
    const ppu = metric ? 0.8 : 0.24;
    const minor = metric ? 10 : 100;
    const major = metric ? 50 : 200;
    const cy = y + h / 2;
    const Y = (val) => cy - (val - v) * ppu;
    g.save();
    rr(g, x, y, w, h, 7);
    g.fillStyle = C.tape;
    g.fill();
    g.clip();
    // ground band
    const groundAlt = toAlt(d.groundElev ?? -1e9, d.units);
    const gy = Y(groundAlt);
    if (gy < y + h) {
      g.fillStyle = 'rgba(176, 112, 40, 0.72)';
      g.fillRect(x, gy, w, y + h - gy);
      g.strokeStyle = C.amber;
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(x, gy);
      g.lineTo(x + w, gy);
      g.stroke();
      g.strokeStyle = 'rgba(255, 180, 46, 0.45)';
      g.lineWidth = 1;
      for (let k = -h; k < w + h; k += 7) {
        g.beginPath();
        g.moveTo(x + k, gy);
        g.lineTo(x + k + 10, gy + 10);
        g.stroke();
      }
    }
    g.strokeStyle = C.white;
    g.lineWidth = 1.2;
    font(g, 11, 700);
    g.textBaseline = 'middle';
    const range = h / 2 / ppu + minor;
    for (let n = Math.ceil((v - range) / minor) * minor; n <= v + range; n += minor) {
      const ty = Y(n);
      const isMaj = n % major === 0;
      g.beginPath();
      g.moveTo(x, ty);
      g.lineTo(x + (isMaj ? 8 : 5), ty);
      g.stroke();
      if (isMaj && ty > y + 15 && Math.abs(ty - cy) > 15) text(g, S.group.get(n), x + 11, ty + 0.5, 'left', C.white);
    }
    g.restore();
    g.textBaseline = 'middle';
    font(g, 8.5, 700);
    text(g, metric ? 'M' : 'FT', x + w - 6, y + 9, 'right', C.cyan);
    // current value box (pointer to the left)
    const bh = 26;
    g.beginPath();
    g.moveTo(x + w - 2, cy - bh / 2);
    g.lineTo(x + 9, cy - bh / 2);
    g.lineTo(x + 9, cy - 5);
    g.lineTo(x + 2, cy);
    g.lineTo(x + 9, cy + 5);
    g.lineTo(x + 9, cy + bh / 2);
    g.lineTo(x + w - 2, cy + bh / 2);
    g.closePath();
    g.fillStyle = C.box;
    g.fill();
    g.strokeStyle = C.white;
    g.lineWidth = 1.3;
    g.stroke();
    const shown = metric ? Math.round(v) : Math.round(v / 10) * 10;
    font(g, shown >= 10000 || shown <= -1000 ? 14 : 16, 800);
    text(g, S.group.get(shown), x + w - 6, cy + 1, 'right', C.white);
  }

  vsi(d, x, y, w, h) {
    const g = this.g;
    const metric = isMetric(d.units);
    const cy = y + h / 2;
    const v = toVs(d.vs, d.units);
    const full = h / 2 - 12;
    const a = metric ? 5 : 1000;
    const b = metric ? 10 : 2000;
    rr(g, x, y, w, h, 7);
    g.fillStyle = C.tape;
    g.fill();
    g.strokeStyle = C.dim;
    g.lineWidth = 1;
    font(g, 9, 700);
    g.textBaseline = 'middle';
    const marks = metric ? VSI_MARKS.metric : VSI_MARKS.imperial;
    for (let i = 0; i < marks.length; i++) {
      const m = marks[i];
      for (let sgn = -1; sgn <= 1; sgn += 2) {
        const ty = cy - vsiOffset(sgn * m, a, b, full);
        const lab = i === 0 ? null : metric ? (m === 5 ? '5' : '10') : m === 1000 ? '1' : '2';
        g.beginPath();
        g.moveTo(x + 4, ty);
        g.lineTo(x + (lab ? 11 : 8), ty);
        g.stroke();
        if (lab) text(g, lab, x + 13, ty + 0.5, 'left', C.dim);
      }
    }
    g.strokeStyle = C.white;
    g.beginPath();
    g.moveTo(x + 3, cy);
    g.lineTo(x + 13, cy);
    g.stroke();
    // needle
    const ny = cy - vsiOffset(v, a, b, full);
    g.strokeStyle = C.green;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x + w + 6, cy);
    g.lineTo(x + 4, ny);
    g.stroke();
    // numeric readout when meaningful
    const show = metric ? Math.abs(v) >= 2 : Math.abs(v) >= 400;
    if (show) {
      const s = metric ? S.tenths.get(Math.round(Math.abs(v) * 10)) : S.int.get(Math.round(Math.abs(v) / 50) * 50);
      font(g, s.length > 3 ? 9.5 : 10.5, 800);
      const ry = v > 0 ? y + 10 : y + h - 10;
      const tw = textWidth(g, s);
      rr(g, x + w / 2 + 1 - tw / 2 - 3, ry - 7, tw + 6, 14, 3);
      g.fillStyle = C.box;
      g.fill();
      text(g, s, x + w / 2 + 1, ry + 0.5, 'center', C.green);
    }
  }

  headingTape(d, x, y, w, h) {
    const g = this.g;
    const hdg = d.heading ?? 0;
    const ppd = 2.6;
    const cx = x + w / 2;
    g.save();
    rr(g, x, y, w, h, 7);
    g.fillStyle = C.tape;
    g.fill();
    g.clip();
    g.strokeStyle = C.white;
    g.lineWidth = 1.1;
    font(g, 10, 700);
    g.textBaseline = 'middle';
    const range = w / 2 / ppd + 5;
    for (let a = Math.ceil((hdg - range) / 5) * 5; a <= hdg + range; a += 5) {
      const tx = cx + (a - hdg) * ppd;
      const n = ((a % 360) + 360) % 360;
      const big = n % 10 === 0;
      g.beginPath();
      g.moveTo(tx, y + h);
      g.lineTo(tx, y + h - (big ? 7 : 4));
      g.stroke();
      if (big && Math.abs(tx - cx) > 27) {
        const lab = n === 0 ? 'N' : n === 90 ? 'E' : n === 180 ? 'S' : n === 270 ? 'W' : S.int.get(n / 10);
        text(g, lab, tx, y + h - 14, 'center', n % 90 === 0 ? C.white : C.dim);
      }
    }
    // approach course bug
    if (d.approach) {
      const bx = cx + ((((d.approach.geo.course - hdg) % 360) + 540) % 360 - 180) * ppd;
      g.strokeStyle = C.magenta;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(bx, y);
      g.lineTo(bx, y + 7);
      g.stroke();
    }
    // ground track diamond
    if (d.fpvValid) {
      const tx = cx + ((((d.track - hdg) % 360) + 540) % 360 - 180) * ppd;
      g.fillStyle = C.green;
      g.beginPath();
      g.moveTo(tx, y + h - 1);
      g.lineTo(tx - 3.5, y + h - 5);
      g.lineTo(tx, y + h - 9);
      g.lineTo(tx + 3.5, y + h - 5);
      g.closePath();
      g.fill();
    }
    g.restore();
    // heading box
    const s = S.hdg.get(Math.round(hdg));
    font(g, 13, 800);
    const bw = 40;
    rr(g, cx - bw / 2, y - 1, bw, 17, 4);
    g.fillStyle = C.box;
    g.fill();
    g.strokeStyle = C.white;
    g.lineWidth = 1.2;
    g.stroke();
    g.textBaseline = 'middle';
    text(g, s, cx, y + 8, 'center', C.white);
  }

  // ---------------------------------------------------------------- engine & systems
  drawEngine(d, r) {
    const g = this.g;
    this.begin(r);
    rr(g, 0.5, 0.5, ENG_W - 1, ENG_H - 1, 12);
    g.fillStyle = this.grad.eng;
    g.fill();
    g.strokeStyle = C.edge;
    g.lineWidth = 1;
    g.stroke();
    g.textBaseline = 'middle';
    const L = 12;
    const R = ENG_W - 12;
    // throttle
    let yy = 16;
    font(g, 9, 700);
    text(g, 'THR', L, yy, 'left', C.dim);
    const bx = L + 30;
    const bw = R - 36 - bx;
    rr(g, bx, yy - 4, bw, 8, 4);
    g.fillStyle = 'rgba(255,255,255,0.1)';
    g.fill();
    const thr = clamp(d.throttle ?? 0, 0, 1);
    if (thr > 0.005) {
      rr(g, bx, yy - 4, Math.max(8, bw * thr), 8, 4);
      g.fillStyle = (d.afterburner ?? 0) > 0.05 ? C.accent : C.green;
      g.fill();
    }
    font(g, 12, 800);
    text(g, S.pct.get(Math.round(thr * 100)), R, yy + 0.5, 'right', C.white);
    // RPM / N1
    yy = 40;
    font(g, 9, 700);
    const jet = d.engineKind === 'jet';
    text(g, jet ? 'N1' : 'RPM', L, yy, 'left', C.dim);
    font(g, 15, 800);
    const rpm = clamp(d.rpm ?? 0, 0, 1.1);
    const rpmText = jet ? S.pct1.get(Math.round(rpm * 1000)) : S.group.get(Math.round((rpm * (d.maxRpm ?? 2700)) / 10) * 10);
    text(g, rpmText, L + 30, yy + 1, 'left', C.white);
    if ((d.afterburner ?? 0) > 0.05) {
      font(g, 9.5, 800);
      this.chip(R, yy, 'A/B', C.accent, 'right');
    } else if (d.engineCount > 1) {
      font(g, 9, 700);
      text(g, S.times.get(d.engineCount), R, yy, 'right', C.dim);
    }
    // flaps + gear
    yy = 64;
    font(g, 9, 700);
    text(g, 'FLAPS', L, yy, 'left', C.dim);
    const det = d.flapDetents ?? [];
    const angle = d.flapsAngle ?? det[d.flapsDetent ?? 0] ?? 0;
    font(g, 12.5, 800);
    text(g, angle > 0.5 ? S.deg.get(Math.round(angle)) : 'UP', L + 40, yy + 0.5, 'left', angle > 0.5 ? C.cyan : C.white);
    if (d.retractable) {
      font(g, 9, 700);
      text(g, 'GEAR', R - 46, yy, 'right', C.dim);
      const gp = d.gearPos ?? (d.gearDown ? 1 : 0);
      for (let k = 0; k < 3; k++) {
        const gx = R - 38 + k * 13;
        const gyy = k === 1 ? yy - 3 : yy + 2;
        g.beginPath();
        g.rect(gx - 4, gyy - 4, 8, 8);
        if (gp > 0.99) {
          g.fillStyle = C.green;
          g.fill();
        } else if (gp > 0.01) {
          g.fillStyle = C.amber;
          g.fill();
        } else {
          g.strokeStyle = C.faint;
          g.lineWidth = 1.2;
          g.stroke();
        }
      }
    } else {
      font(g, 10, 800);
      text(g, 'FIXED', R, yy + 0.5, 'right', C.faint);
      const fw = textWidth(g, 'FIXED');
      font(g, 9, 700);
      text(g, 'GEAR', R - fw - 6, yy, 'right', C.dim);
    }
    // trim + brakes / speedbrake chips
    yy = 90;
    font(g, 9, 700);
    text(g, 'TRIM', L, yy, 'left', C.dim);
    const tx = L + 34;
    const tw = 40;
    g.strokeStyle = C.faint;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(tx, yy);
    g.lineTo(tx + tw, yy);
    g.stroke();
    g.fillStyle = C.white;
    g.fillRect(tx + tw / 2 - 0.5, yy - 4, 1, 8);
    const tpos = tx + tw / 2 + clamp(d.trim ?? 0, -1, 1) * (tw / 2);
    g.fillStyle = C.cyan;
    g.beginPath();
    g.arc(tpos, yy, 3.5, 0, Math.PI * 2);
    g.fill();
    font(g, 9, 800);
    let cx = R;
    if (d.parkingBrake) cx = this.chip(cx, yy, 'PARK BRK', C.red, 'right') - 5;
    else if ((d.brake ?? 0) > 0.1) cx = this.chip(cx, yy, 'BRAKES', C.amber, 'right') - 5;
    if ((d.speedbrake ?? 0) > 0.05) cx = this.chip(cx, yy, 'SPD BRK', C.cyan, 'right') - 5;
  }

  /** Small outlined status chip; returns its left x (for right-aligned stacking). */
  chip(x, y, label, color, align = 'left') {
    const g = this.g;
    const w = textWidth(g, label) + 10;
    const x0 = align === 'right' ? x - w : x;
    rr(g, x0, y - 7.5, w, 15, 4);
    g.strokeStyle = color;
    g.lineWidth = 1.2;
    g.stroke();
    text(g, label, x0 + w / 2, y + 0.5, 'center', color);
    return x0;
  }

  // ---------------------------------------------------------------- cockpit data strip
  /** Appends a strip segment (reused objects). */
  seg(label, value, w, color = C.white) {
    let o = this.segs[this.nSeg];
    if (!o) {
      o = { label: '', value: '', w: 0, color: '' };
      this.segs.push(o);
    }
    o.label = label;
    o.value = value;
    o.w = w;
    o.color = color;
    this.nSeg++;
  }

  /** Draws segments [i0, i1) centred in a row of width rowW starting at x0 (+ room for extra). */
  stripRow(i0, i1, x0, rowW, top, extraW) {
    const g = this.g;
    let used = 0;
    for (let i = i0; i < i1; i++) used += this.segs[i].w;
    let x = x0 + Math.max(4, (rowW - used - extraW) / 2);
    for (let i = i0; i < i1; i++) {
      const sgm = this.segs[i];
      font(g, 9.8, 700);
      text(g, sgm.label, x + sgm.w / 2, top + 12.5, 'center', C.dim);
      font(g, 17, 800);
      text(g, sgm.value, x + sgm.w / 2, top + 30, 'center', sgm.color);
      x += sgm.w;
    }
    return x;
  }

  /**
   * Cockpit data strip (narrow screens in cockpit view): IAS, ALT, VS, HDG, RA/GS, FLAPS, GEAR and
   * the approach box — one row (r.rows = 1) or two rows on portrait phones (r.rows = 2).
   */
  drawStrip(d, r) {
    const g = this.g;
    this.begin(r);
    const two = r.rows === 2;
    const W = two ? STRIP2_W : STRIP_W;
    const H = two ? STRIP2_H : STRIP_H;
    rr(g, 0.5, 0.5, W - 1, H - 1, 12);
    g.fillStyle = 'rgba(8, 12, 18, 0.72)';
    g.fill();
    g.strokeStyle = C.edge;
    g.lineWidth = 1;
    g.stroke();
    g.textBaseline = 'middle';
    const metric = isMetric(d.units);
    const lab = metric ? STRIP_LABELS.metric : STRIP_LABELS.imperial;
    const k = two ? 1.12 : 1; // wider segments on the two-row strip
    // the second row shares its width with the approach box: regular segment widths then
    const k2 = two && d.approach ? 1 : k;
    this.nSeg = 0;
    this.seg(lab.ias, S.int.get(Math.round(toSpeed(d.ias, d.units))), 74 * k, d.overspeed ? C.red : C.white);
    this.seg(lab.alt, S.group.get(metric ? Math.round(toAlt(d.alt, d.units)) : Math.round(toAlt(d.alt, d.units) / 10) * 10), 86 * k);
    this.seg(lab.vs, vsText(toVs(d.vs, d.units), metric), 80 * k, C.green);
    this.seg('HDG', S.hdg.get(Math.round(d.heading ?? 0)), 58 * k);
    const row1 = this.nSeg;
    const raFt = d.agl / 0.3048;
    if (!d.onGround && raFt < 2500) this.seg('RA', S.int.get(metric ? Math.round(d.agl) : Math.round(raFt / 10) * 10), 62 * k2, raFt < 200 ? C.amber : C.white);
    else this.seg('GS', S.int.get(Math.round(toSpeed(d.gs, d.units))), 62 * k2);
    const angle = d.flapsAngle ?? 0;
    this.seg('FLAPS', angle > 0.5 ? S.deg.get(Math.round(angle)) : 'UP', 58 * k2, angle > 0.5 ? C.cyan : C.white);
    if (d.retractable) {
      const gp = d.gearPos ?? 0;
      const gearTxt = gp > 0.99 ? 'DN' : gp > 0.01 ? '···' : 'UP';
      this.seg('GEAR', gearTxt, 52 * k2, gearTxt === 'DN' ? C.green : gearTxt === 'UP' ? C.white : C.amber);
    }
    const apW = d.approach ? 146 : 0;
    let apX;
    let apTop;
    if (two) {
      this.stripRow(0, row1, 0, W, 0, 0);
      g.strokeStyle = C.edge;
      g.beginPath();
      g.moveTo(10, H / 2);
      g.lineTo(W - 10, H / 2);
      g.stroke();
      apX = this.stripRow(row1, this.nSeg, 0, W, H / 2 - 1, apW);
      apTop = H / 2 - 1;
    } else {
      apX = this.stripRow(0, this.nSeg, 0, W, 0, apW);
      apTop = 0;
    }
    if (d.approach) this.stripApproach(d, apX + 8, apTop, metric);
  }

  /** Approach box inside the strip: kind + runway, DME, LOC (horizontal) and GS (vertical) scales. */
  stripApproach(d, x0, top, metric) {
    const g = this.g;
    const a = d.approach;
    font(g, 9.8, 800);
    text(g, approachTitle(a), x0, top + 12, 'left', C.magenta);
    font(g, 9.5, 700);
    const dme = metric ? S.dmeKm.get(Math.round(a.geo.dmeNM * 18.52)) : S.dmeNm.get(Math.round(a.geo.dmeNM * 10));
    text(g, dme, x0 + 112, top + 12, 'right', C.white);
    // LOC: horizontal scale, diamond = where the centreline is
    const sx = x0;
    const sw = 112;
    const by = top + 30;
    g.strokeStyle = C.faint;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(sx, by);
    g.lineTo(sx + sw, by);
    g.moveTo(sx + sw / 2, by - 5);
    g.lineTo(sx + sw / 2, by + 5);
    g.stroke();
    g.fillStyle = C.faint;
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.arc(sx + sw / 2 + (DOTS[i] * sw) / 5, by, 1.8, 0, Math.PI * 2);
      g.fill();
    }
    const lx = sx + sw / 2 - (clamp(a.locDots, -2.4, 2.4) * sw) / 5;
    g.fillStyle = C.magenta;
    g.beginPath();
    g.moveTo(lx, by - 5);
    g.lineTo(lx + 4, by);
    g.lineTo(lx, by + 5);
    g.lineTo(lx - 4, by);
    g.closePath();
    g.fill();
    // GS: vertical scale at the right
    const gx = x0 + 128;
    const gcy = top + 22;
    const gh = 34;
    g.strokeStyle = C.faint;
    g.beginPath();
    g.moveTo(gx, gcy - gh / 2);
    g.lineTo(gx, gcy + gh / 2);
    g.moveTo(gx - 5, gcy);
    g.lineTo(gx + 5, gcy);
    g.stroke();
    if (a.geo.along > -50) {
      const gy = gcy + (clamp(a.gsDots, -2.4, 2.4) * gh) / 5;
      g.fillStyle = C.magenta;
      g.beginPath();
      g.moveTo(gx, gy - 4);
      g.lineTo(gx + 4, gy);
      g.lineTo(gx, gy + 4);
      g.lineTo(gx - 4, gy);
      g.closePath();
      g.fill();
    }
  }
}
