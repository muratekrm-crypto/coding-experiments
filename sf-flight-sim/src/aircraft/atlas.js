// Per-aircraft texture atlas: one colour map (livery, panel, swatches), one ORM map
// (G = roughness, B = metalness — three.js convention) and one emissive map, all sharing the same
// UV layout so every opaque part of an aircraft uses ONE material (-> very few draw calls).
//
// Layout (normalised, flipY = false so v = 0 is the top row of the canvas):
//   fuselage  x 0..1,     y 0..0.625    (u along the body, v around it: 0..0.5 left side, 0.5..1 right)
//   extra1    x 0..0.25,  y 0.625..1    (tail / fin art)
//   extra2    x 0.25..0.5,y 0.625..0.8125 (nacelle art)
//   extra3    x 0.25..0.5,y 0.8125..1   (misc)
//   swatches  x 0.5..0.625, y 0.625..1  (8 x 8 flat material swatches: colour white + ORM preset)
//   panel     x 0.625..1, y 0.625..1    (instrument panel)
import * as THREE from 'three';

export const SWATCHES = {
  paint: { r: 0.32, m: 0.0 },
  gloss: { r: 0.18, m: 0.0 },
  satin: { r: 0.5, m: 0.0 },
  matte: { r: 0.8, m: 0.0 },
  metal: { r: 0.32, m: 1.0 },
  brushed: { r: 0.5, m: 0.9 },
  chrome: { r: 0.12, m: 1.0 },
  rubber: { r: 0.92, m: 0.0 },
  plastic: { r: 0.55, m: 0.0 },
  glass: { r: 0.05, m: 0.25 },
  lamp: { r: 0.2, m: 0.0, e: '#fff6e0' },
  lampRed: { r: 0.2, m: 0.0, e: '#ff2a1a' },
  lampGreen: { r: 0.2, m: 0.0, e: '#2aff55' },
  hud: { r: 0.3, m: 0.0, e: '#3dff6a' },
  screen: { r: 0.15, m: 0.0, e: '#ffffff' },
};

const REGIONS = {
  fuselage: [0, 0, 1, 0.625],
  extra1: [0, 0.625, 0.25, 0.375],
  extra2: [0.25, 0.625, 0.25, 0.1875],
  extra3: [0.25, 0.8125, 0.25, 0.1875],
  swatches: [0.5, 0.625, 0.125, 0.375],
  panel: [0.625, 0.625, 0.375, 0.375],
};

export class Atlas {
  constructor(width = 2048, height = 1024) {
    this.W = width;
    this.H = height;
    const mk = (w, h) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      return c;
    };
    this.color = mk(width, height);
    this.orm = mk(width / 4, height / 4);
    this.emi = mk(width / 4, height / 4);
    this.c = this.color.getContext('2d');
    this.o = this.orm.getContext('2d');
    this.e = this.emi.getContext('2d');
    this.c.fillStyle = '#ffffff';
    this.c.fillRect(0, 0, width, height);
    this.o.fillStyle = ormStyle(0.32, 0);
    this.o.fillRect(0, 0, width, height);
    this.e.fillStyle = '#000';
    this.e.fillRect(0, 0, width, height);
    this._swatchUV = {};
    this._drawSwatches();
  }

  /** Pixel rect of a named region in the colour canvas. */
  rect(name) {
    const [x, y, w, h] = REGIONS[name];
    return { x: x * this.W, y: y * this.H, w: w * this.W, h: h * this.H };
  }

  /** UV transform for a region: uv(0..1) -> atlas uv. */
  regionUV(name) {
    const [x, y, w, h] = REGIONS[name];
    // inset half a texel to avoid bleeding at region borders
    const ix = 1 / this.W;
    const iy = 1 / this.H;
    return { x: x + ix, y: y + iy, w: w - 2 * ix, h: h - 2 * iy };
  }

  swatchUV(name) {
    return this._swatchUV[name] || this._swatchUV.paint;
  }

  _drawSwatches() {
    const r = this.rect('swatches');
    const names = Object.keys(SWATCHES);
    const cols = 4;
    const sw = r.w / cols;
    const sh = r.h / 8;
    names.forEach((name, i) => {
      const cx = r.x + (i % cols) * sw;
      const cy = r.y + Math.floor(i / cols) * sh;
      const s = SWATCHES[name];
      this.c.fillStyle = '#ffffff';
      this.c.fillRect(cx, cy, sw, sh);
      this.o.fillStyle = ormStyle(s.r, s.m);
      this.o.fillRect(cx / 4, cy / 4, sw / 4, sh / 4);
      this.e.fillStyle = s.e || '#000000';
      this.e.fillRect(cx / 4, cy / 4, sw / 4, sh / 4);
      this._swatchUV[name] = [(cx + sw / 2) / this.W, (cy + sh / 2) / this.H];
    });
  }

  /**
   * Paint into a region. fn(c, w, h, { orm, emi, ormStyle }) draws in region-local pixel coords on
   * the colour canvas; `orm`/`emi` are pre-transformed so the same coordinates work there.
   */
  paint(name, fn) {
    const r = this.rect(name);
    const setup = (g, s) => {
      g.save();
      g.beginPath();
      g.rect(r.x * s, r.y * s, r.w * s, r.h * s);
      g.clip();
      g.translate(r.x * s, r.y * s);
      g.scale(s, s);
    };
    setup(this.c, 1);
    setup(this.o, 0.25);
    setup(this.e, 0.25);
    fn(this.c, r.w, r.h, { orm: this.o, emi: this.e, ormStyle });
    this.c.restore();
    this.o.restore();
    this.e.restore();
  }

  textures(renderer) {
    const mk = (canvas, srgb) => {
      const t = new THREE.CanvasTexture(canvas);
      t.flipY = false;
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.anisotropy = Math.min(8, renderer?.capabilities?.getMaxAnisotropy?.() ?? 4);
      t.generateMipmaps = true;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.magFilter = THREE.LinearFilter;
      return t;
    };
    return { map: mk(this.color, true), ormMap: mk(this.orm, false), emissiveMap: mk(this.emi, true) };
  }
}

export function ormStyle(rough, metal) {
  return `rgb(255,${Math.round(rough * 255)},${Math.round(metal * 255)})`;
}

// ---------------------------------------------------------------------------------------------
// Drawing helpers shared by the liveries

/** Draw text that reads correctly on BOTH sides of a fuselage region (see body() uv convention).
 *  xFrac: along the body (0 = nose), vLeft: v (0..0.5) of the text centre line on the left side. */
export function sideText(c, w, h, text, { xFrac, vLeft, size, font = 'bold', color = '#123', family = 'Arial, Helvetica, sans-serif', align = 'center', italic = false, spacing = 0 }) {
  c.save();
  c.fillStyle = color;
  c.font = `${italic ? 'italic ' : ''}${font} ${size}px ${family}`;
  c.textAlign = align;
  c.textBaseline = 'middle';
  if ('letterSpacing' in c) c.letterSpacing = `${spacing}px`;
  // left side: v = vLeft, reading nose -> tail = +x
  c.fillText(text, xFrac * w, vLeft * h);
  // right side: v = 1 - vLeft, rotated 180° so it reads upright from the right
  c.translate(xFrac * w, (1 - vLeft) * h);
  c.rotate(Math.PI);
  c.textAlign = align === 'left' ? 'right' : align === 'right' ? 'left' : 'center';
  // after rotation the "start" moves: mirror alignment so the text still starts near the nose
  c.fillText(text, 0, 0);
  c.restore();
}

/** Symmetric horizontal band on both sides: v range [v0, v1] on the left and mirrored on the right. */
export function band(c, w, h, x0, x1, v0, v1, style) {
  c.fillStyle = style;
  c.fillRect(x0 * w, v0 * h, (x1 - x0) * w, (v1 - v0) * h);
  c.fillRect(x0 * w, (1 - v1) * h, (x1 - x0) * w, (v1 - v0) * h);
}

/** Symmetric path: fn(c, w, h, mirror) is called twice, the second time with y mirrored (v -> 1 - v). */
export function symmetric(c, w, h, fn) {
  fn((x, v) => [x * w, v * h]);
  fn((x, v) => [x * w, (1 - v) * h]);
}

export function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

/** Round analog gauge face. */
export function gauge(c, cx, cy, r, { label = '', arcs = [], needle = -0.6 } = {}) {
  c.save();
  const grd = c.createRadialGradient(cx, cy - r * 0.3, r * 0.1, cx, cy, r);
  grd.addColorStop(0, '#2a2d31');
  grd.addColorStop(1, '#0c0d0f');
  c.fillStyle = '#44484e';
  c.beginPath();
  c.arc(cx, cy, r * 1.12, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = grd;
  c.beginPath();
  c.arc(cx, cy, r, 0, Math.PI * 2);
  c.fill();
  for (const [a0, a1, col] of arcs) {
    c.strokeStyle = col;
    c.lineWidth = r * 0.09;
    c.beginPath();
    c.arc(cx, cy, r * 0.8, a0, a1);
    c.stroke();
  }
  c.strokeStyle = '#e8e8e8';
  c.lineWidth = Math.max(1, r * 0.03);
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const r0 = i % 3 === 0 ? r * 0.72 : r * 0.82;
    c.beginPath();
    c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    c.lineTo(cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92);
    c.stroke();
  }
  if (label) {
    c.fillStyle = '#d8d8d8';
    c.font = `bold ${Math.round(r * 0.22)}px Arial, sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(label, cx, cy + r * 0.42);
  }
  c.strokeStyle = '#f4f4f4';
  c.lineWidth = r * 0.06;
  c.beginPath();
  c.moveTo(cx, cy);
  c.lineTo(cx + Math.cos(needle) * r * 0.78, cy + Math.sin(needle) * r * 0.78);
  c.stroke();
  c.restore();
}

/** Attitude-indicator style face (sky / ground). */
export function attitude(c, cx, cy, r, square = false) {
  c.save();
  c.beginPath();
  if (square) c.rect(cx - r, cy - r, 2 * r, 2 * r);
  else c.arc(cx, cy, r, 0, Math.PI * 2);
  c.clip();
  c.fillStyle = '#2f7fd6';
  c.fillRect(cx - r, cy - r, 2 * r, r);
  c.fillStyle = '#8a5a2b';
  c.fillRect(cx - r, cy, 2 * r, r);
  c.strokeStyle = '#fff';
  c.lineWidth = Math.max(1, r * 0.03);
  c.beginPath();
  c.moveTo(cx - r, cy);
  c.lineTo(cx + r, cy);
  for (let i = 1; i <= 3; i++) {
    const y = cy - i * r * 0.18;
    const hw = r * (i % 2 ? 0.2 : 0.35);
    c.moveTo(cx - hw, y);
    c.lineTo(cx + hw, y);
    c.moveTo(cx - hw, cy + i * r * 0.18);
    c.lineTo(cx + hw, cy + i * r * 0.18);
  }
  c.stroke();
  c.strokeStyle = '#ffcc00';
  c.lineWidth = r * 0.07;
  c.beginPath();
  c.moveTo(cx - r * 0.55, cy);
  c.lineTo(cx - r * 0.2, cy);
  c.lineTo(cx - r * 0.1, cy + r * 0.1);
  c.moveTo(cx + r * 0.55, cy);
  c.lineTo(cx + r * 0.2, cy);
  c.lineTo(cx + r * 0.1, cy + r * 0.1);
  c.stroke();
  c.restore();
}

/** Glass-cockpit display: dark bezel with coloured symbology (emissive). */
export function display(c, emi, x, y, w, h, kind = 'pfd') {
  c.save();
  c.fillStyle = '#1b1d20';
  c.fillRect(x - 6, y - 6, w + 12, h + 12);
  c.fillStyle = '#05070a';
  c.fillRect(x, y, w, h);
  const draw = (g) => {
    if (kind === 'pfd') {
      attitude(g, x + w * 0.5, y + h * 0.48, Math.min(w, h) * 0.34, true);
      g.fillStyle = '#20252b';
      g.fillRect(x + 4, y + h * 0.15, w * 0.14, h * 0.66);
      g.fillRect(x + w * 0.82, y + h * 0.15, w * 0.14, h * 0.66);
      g.fillStyle = '#e8e8e8';
      g.font = `${Math.round(h * 0.07)}px monospace`;
      g.fillText('140', x + 8, y + h * 0.5);
      g.fillText('2500', x + w * 0.83, y + h * 0.5);
      g.strokeStyle = '#e8e8e8';
      g.beginPath();
      g.arc(x + w * 0.5, y + h * 1.05, w * 0.3, Math.PI * 1.2, Math.PI * 1.8);
      g.stroke();
    } else if (kind === 'nd') {
      g.strokeStyle = '#e8e8e8';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(x + w / 2, y + h * 0.85, h * 0.7, Math.PI * 1.15, Math.PI * 1.85);
      g.stroke();
      g.strokeStyle = '#d65cd6';
      g.beginPath();
      g.moveTo(x + w / 2, y + h * 0.85);
      g.lineTo(x + w * 0.62, y + h * 0.35);
      g.lineTo(x + w * 0.55, y + h * 0.12);
      g.stroke();
      g.fillStyle = '#39d353';
      g.fillRect(x + w * 0.2, y + h * 0.3, 6, 6);
      g.fillStyle = '#35c7e6';
      g.fillRect(x + w * 0.75, y + h * 0.25, 6, 6);
    } else if (kind === 'eicas') {
      for (let i = 0; i < 2; i++) {
        for (let k = 0; k < 2; k++) {
          const cx = x + w * (0.3 + 0.4 * i);
          const cy = y + h * (0.27 + 0.4 * k);
          g.strokeStyle = '#e8e8e8';
          g.lineWidth = 2;
          g.beginPath();
          g.arc(cx, cy, h * 0.13, Math.PI, Math.PI * 2.2);
          g.stroke();
          g.strokeStyle = '#39d353';
          g.beginPath();
          g.moveTo(cx, cy);
          g.lineTo(cx + h * 0.1, cy - h * 0.06);
          g.stroke();
        }
      }
    } else if (kind === 'mfd') {
      g.strokeStyle = '#39d353';
      g.lineWidth = 2;
      g.strokeRect(x + w * 0.1, y + h * 0.1, w * 0.8, h * 0.8);
      g.beginPath();
      g.arc(x + w / 2, y + h / 2, w * 0.25, 0, Math.PI * 2);
      g.moveTo(x + w / 2, y + h * 0.2);
      g.lineTo(x + w / 2, y + h * 0.8);
      g.stroke();
      g.fillStyle = '#39d353';
      g.font = `${Math.round(h * 0.08)}px monospace`;
      for (let i = 0; i < 5; i++) g.fillText('▭', x + 2, y + h * (0.2 + i * 0.15));
    }
  };
  draw(c);
  if (emi) {
    // emissive: the whole screen content glows softly
    emi.save();
    emi.globalAlpha = 0.9;
    draw(emi);
    emi.restore();
  }
  c.restore();
}
