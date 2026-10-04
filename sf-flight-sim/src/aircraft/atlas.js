// Generated texture atlas for one aircraft: a colour canvas (sRGB livery, panel lines, windows,
// registration) plus a half-resolution "ORM" canvas (R = bump height, G = roughness, B = metalness),
// both sharing the same UV layout. In Node (Vitest) there is no canvas: layout/UVs still work and
// every paint call is a no-op, so geometry can be tested headless.
import * as THREE from 'three';

function makeCanvas(w, h) {
  if (typeof document !== 'undefined' && document.createElement) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  return null;
}

const BUMP_BASE = 200;

/**
 * @typedef {{x:number,y:number,w:number,h:number, px:number,py:number,pw:number,ph:number}} Rect
 *   x/y/w/h: UV space (y up); px/py/pw/ph: colour-canvas pixels (y down).
 */
export class Atlas {
  /** @param {number} W colour canvas width, H height (powers of two) */
  constructor(W = 2048, H = W, { ormScale = 0.5 } = {}) {
    this.W = W;
    this.H = H;
    this.ormScale = ormScale;
    this.canvas = makeCanvas(W, H);
    this.orm = this.canvas ? makeCanvas(Math.round(W * ormScale), Math.round(H * ormScale)) : null;
    this.c = this.canvas?.getContext('2d', { willReadFrequently: true }) ?? null;
    this.o = this.orm?.getContext('2d') ?? null;
    this.enabled = !!(this.c && this.o);
    this.swatches = {};
    this._sw = null;
    if (this.enabled) {
      this.c.fillStyle = '#808080';
      this.c.fillRect(0, 0, W, H);
      this.o.fillStyle = `rgb(${BUMP_BASE},128,0)`;
      this.o.fillRect(0, 0, this.orm.width, this.orm.height);
    }
  }

  /** Rect from colour-canvas pixel coordinates (top-left origin). */
  rect(px, py, pw, ph) {
    const { W, H } = this;
    return { x: px / W, y: 1 - (py + ph) / H, w: pw / W, h: ph / H, px, py, pw, ph };
  }

  /** Reserve an area for solid swatches: cells of `cell` px. */
  swatchArea(px, py, pw, ph, cell = 16) {
    this._sw = { px, py, pw, ph, cell, next: 0 };
  }

  /**
   * Solid colour swatch (returns {u, v} at the cell centre). rough/metal 0..1.
   * Optional `grad`: [colorTop, colorBottom] paints a vertical gradient instead (unused by UVs).
   */
  swatch(name, color, rough = 0.5, metal = 0) {
    if (this.swatches[name]) return this.swatches[name];
    const a = this._sw;
    if (!a) throw new Error('Atlas.swatch: call swatchArea first');
    const perRow = Math.floor(a.pw / a.cell);
    const i = a.next++;
    const cx = a.px + (i % perRow) * a.cell;
    const cy = a.py + Math.floor(i / perRow) * a.cell;
    if (cy + a.cell > a.py + a.ph) throw new Error('Atlas.swatch: swatch area full');
    if (this.enabled) {
      this.c.fillStyle = color;
      this.c.fillRect(cx, cy, a.cell, a.cell);
      const k = this.ormScale;
      this.o.fillStyle = this.ormStyle(rough, metal);
      this.o.fillRect(cx * k, cy * k, a.cell * k, a.cell * k);
    }
    const sw = { u: (cx + a.cell / 2) / this.W, v: 1 - (cy + a.cell / 2) / this.H, name };
    this.swatches[name] = sw;
    return sw;
  }

  ormStyle(rough, metal, bump = BUMP_BASE) {
    return `rgb(${Math.round(bump)},${Math.round(rough * 255)},${Math.round(metal * 255)})`;
  }

  /** Canvas pixel position of region-local (a, b) (b up), in colour pixels. */
  P(r, a, b) {
    return [r.px + a * r.pw, r.py + (1 - b) * r.ph];
  }

  /** Fill a whole rect. */
  fill(r, color, rough = 0.5, metal = 0) {
    if (!this.enabled) return;
    this.c.fillStyle = color;
    this.c.fillRect(r.px, r.py, r.pw, r.ph);
    const k = this.ormScale;
    this.o.fillStyle = this.ormStyle(rough, metal);
    this.o.fillRect(r.px * k, r.py * k, r.pw * k, r.ph * k);
  }

  /**
   * Generic paint: `build(ctx, k)` builds a path in colour-pixel coordinates scaled by k
   * (use ctx.moveTo(x*k, y*k) or simply ctx.scale(k,k) is applied for you).
   * style: { color, rough, metal, bump, bumpMul, stroke (line width px), colorOp, alpha, clip: Rect }
   */
  paint(build, style = {}) {
    if (!this.enabled) return;
    const doFill = style.stroke === undefined;
    for (const which of ['c', 'o']) {
      const ctx = this[which];
      const k = which === 'c' ? 1 : this.ormScale;
      let fillStyle = null;
      let op = 'source-over';
      if (which === 'c') {
        if (style.color === undefined) continue;
        fillStyle = style.color;
        op = style.colorOp ?? 'source-over';
      } else if (style.rough !== undefined || style.metal !== undefined) {
        fillStyle = this.ormStyle(style.rough ?? 0.5, style.metal ?? 0, style.bump ?? BUMP_BASE);
      } else if (style.bumpMul !== undefined) {
        const v = Math.round(255 * style.bumpMul);
        fillStyle = `rgb(${v},255,255)`;
        op = 'multiply';
      } else continue;
      ctx.save();
      if (style.clip) {
        ctx.beginPath();
        ctx.rect(style.clip.px * k, style.clip.py * k, style.clip.pw * k, style.clip.ph * k);
        ctx.clip();
      }
      ctx.scale(k, k);
      ctx.globalCompositeOperation = op;
      ctx.globalAlpha = style.alpha ?? 1;
      ctx.beginPath();
      build(ctx);
      if (doFill) {
        ctx.fillStyle = fillStyle;
        ctx.fill(style.evenOdd ? 'evenodd' : 'nonzero');
      } else {
        ctx.strokeStyle = fillStyle;
        ctx.lineWidth = which === 'c' ? style.stroke : Math.max(style.stroke, 1 / k);
        ctx.lineCap = style.cap ?? 'butt';
        ctx.lineJoin = 'round';
        ctx.setLineDash(style.dash ?? []);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  /** Polygon of region-local points mapped through map(p) -> [a, b]; edges are subdivided. */
  poly(r, pts, map, style, subdiv = 6) {
    style = style.clip === undefined ? { ...style, clip: r } : style;
    this.paint((ctx) => {
      let first = true;
      for (let i = 0; i < pts.length; i++) {
        const p0 = pts[i];
        const p1 = pts[(i + 1) % pts.length];
        for (let s = 0; s < subdiv; s++) {
          const t = s / subdiv;
          const q = [p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t];
          const [a, b] = map(q);
          const [x, y] = this.P(r, a, b);
          if (first) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
          first = false;
        }
      }
      ctx.closePath();
    }, style);
  }

  /** Polyline (open) mapped like poly, stroked. */
  line(r, pts, map, style, subdiv = 6) {
    style = style.clip === undefined ? { ...style, clip: r } : style;
    this.paint((ctx) => {
      let first = true;
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i];
        const p1 = pts[i + 1];
        for (let s = 0; s <= subdiv; s++) {
          if (s === 0 && i > 0) continue;
          const t = s / subdiv;
          const q = [p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t];
          const [a, b] = map(q);
          const [x, y] = this.P(r, a, b);
          if (first) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
          first = false;
        }
      }
    }, style);
  }

  /**
   * Text fitted into the pixel box spanned by local corners (a0,b0)-(a1,b1) of rect r.
   * The text is drawn upright in canvas space then flipped when a1 < a0 (mirrored sides) and/or
   * b1 < b0. opts: { font ('bold 100px sans-serif'), color, stroke, strokeColor, italic }
   */
  text(r, str, a0, b0, a1, b1, opts = {}) {
    if (!this.enabled) return;
    const ctx = this.c;
    const [x0, y0] = this.P(r, a0, b0); // bottom-left of the text in canvas px
    ctx.save();
    ctx.beginPath();
    ctx.rect(r.px, r.py, r.pw, r.ph);
    ctx.clip();
    const [x1, y1] = this.P(r, a1, b1); // top-right
    const font = opts.font ?? 'bold 100px sans-serif';
    ctx.save();
    ctx.font = font;
    const m = ctx.measureText(str);
    const asc = m.actualBoundingBoxAscent ?? 70;
    const desc = m.actualBoundingBoxDescent ?? 0;
    const tw = m.width;
    const th = asc + desc;
    const sx = (x1 - x0) / tw;
    const sy = (y0 - y1) / th; // canvas y down: y0 (bottom) > y1 (top) for upright text
    ctx.translate(x0, y0);
    ctx.scale(sx, sy);
    ctx.textBaseline = 'alphabetic';
    if (opts.stroke) {
      ctx.lineWidth = opts.stroke;
      ctx.strokeStyle = opts.strokeColor ?? '#000';
      ctx.lineJoin = 'round';
      ctx.strokeText(str, 0, -desc);
    }
    ctx.fillStyle = opts.color ?? '#000';
    ctx.fillText(str, 0, -desc);
    ctx.restore();
    ctx.restore();
  }

  /** Multiply a soft gradient (grime / AO) over a region-local box. */
  grime(r, a0, b0, a1, b1, color = 'rgba(0,0,0,0.15)', radial = false) {
    if (!this.enabled) return;
    const ctx = this.c;
    const [x0, y0] = this.P(r, a0, b0);
    const [x1, y1] = this.P(r, a1, b1);
    ctx.save();
    let g;
    if (radial) {
      const cx = (x0 + x1) / 2;
      const cy = (y0 + y1) / 2;
      const rad = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / 2;
      g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
    } else {
      g = ctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
    }
    ctx.fillStyle = g;
    ctx.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0));
    ctx.restore();
  }

  /** Slight per-texel noise over a rect (breaks up flat CG paint), colour only. */
  noise(r, amount = 6, seed = 1) {
    if (!this.enabled || amount <= 0) return;
    const ctx = this.c;
    const x = Math.round(r.px);
    const y = Math.round(r.py);
    const w = Math.round(r.pw);
    const h = Math.round(r.ph);
    const img = ctx.getImageData(x, y, w, h);
    const d = img.data;
    let s = seed * 9301 + 49297;
    for (let i = 0; i < d.length; i += 4) {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      const n = ((s >> 16) / 32768 - 0.5) * amount;
      d[i] = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
    }
    ctx.putImageData(img, x, y);
  }

  /** Creates the three.js textures (null in Node). */
  textures(renderer) {
    if (!this.enabled) return { map: null, orm: null };
    // three clamps anisotropy to the GPU limit itself; querying it here would force a GL sync
    const aniso = 8;
    void renderer;
    const map = new THREE.CanvasTexture(this.canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = aniso;
    map.generateMipmaps = true;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    const orm = new THREE.CanvasTexture(this.orm);
    orm.colorSpace = THREE.NoColorSpace;
    orm.anisotropy = aniso;
    return { map, orm };
  }
}

/** A small standalone canvas texture (cockpit shells, gauges). */
export function canvasTexture(w, h, draw, { srgb = true } = {}) {
  const cv = makeCanvas(w, h);
  if (!cv) return null;
  const ctx = cv.getContext('2d');
  draw?.(ctx, w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.userData.ctx = ctx;
  t.userData.canvas = cv;
  return t;
}

export { makeCanvas };
