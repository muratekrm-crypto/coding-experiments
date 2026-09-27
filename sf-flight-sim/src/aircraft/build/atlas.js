// Generated texture atlas per aircraft: one sRGB colour canvas (livery, panel lines, windows,
// registration) + one linear "ORM" canvas (R = ambient occlusion, G = roughness, B = metalness)
// with the SAME layout, so a single MeshStandardMaterial covers every opaque part.
//
// Regions map MODEL coordinates (metres, body frame) to canvas pixels; the geometry UV mappers
// and the livery painters use the same Region, so paint lands exactly where the geometry is.
// In Node (unit tests) there is no canvas: painting becomes a no-op but UVs still work.
import * as THREE from 'three';

function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  if (typeof document !== 'undefined') return Object.assign(document.createElement('canvas'), { width: w, height: h });
  return null;
}

/** CSS colour of an ORM texel. */
export function ormStyle(ao = 1, rough = 0.5, metal = 0) {
  return `rgb(${Math.round(ao * 255)},${Math.round(rough * 255)},${Math.round(metal * 255)})`;
}

export class Region {
  /**
   * @param {Atlas} atlas
   * @param {number} x pixel rect
   * @param {number} y
   * @param {number} w
   * @param {number} h
   * @param {number} a0 model coordinate at the LEFT edge (a1 at the right edge; a1 < a0 mirrors)
   * @param {number} a1
   * @param {number} b0 model coordinate at the BOTTOM edge (b1 at the top)
   * @param {number} b1
   */
  constructor(atlas, x, y, w, h, a0, a1, b0, b1) {
    Object.assign(this, { atlas, x, y, w, h, a0, a1, b0, b1 });
    this.sx = w / (a1 - a0); // px per model unit (signed)
    this.sy = h / (b1 - b0);
  }

  px(a) {
    return this.x + (a - this.a0) * this.sx;
  }

  py(b) {
    return this.y + this.h - (b - this.b0) * this.sy;
  }

  /** Atlas UV of model point (a, b). Clamped half a texel inside the rect (no bleeding). */
  uv(a, b, out) {
    const S = this.atlas.size;
    const px = Math.min(Math.max(this.px(a), this.x + 0.5), this.x + this.w - 0.5);
    const py = Math.min(Math.max(this.py(b), this.y + 0.5), this.y + this.h - 0.5);
    out[0] = px / S;
    out[1] = 1 - py / S;
    return out;
  }

  /** Metres → pixels (absolute) along a / b. */
  pxLen(m) {
    return Math.abs(m * this.sx);
  }

  pyLen(m) {
    return Math.abs(m * this.sy);
  }

  /** Runs fn(g, o) with both contexts clipped to this region. */
  paint(fn) {
    const { g, o } = this.atlas;
    if (!g) return;
    g.save();
    o.save();
    for (const c of [g, o]) {
      c.beginPath();
      c.rect(this.x, this.y, this.w, this.h);
      c.clip();
    }
    try {
      fn(g, o, this);
    } finally {
      g.restore();
      o.restore();
    }
  }

  /** Fills the whole region. */
  fill(color, rough = 0.4, metal = 0, ao = 1) {
    this.paint((g, o) => {
      g.fillStyle = color;
      g.fillRect(this.x, this.y, this.w, this.h);
      o.fillStyle = ormStyle(ao, rough, metal);
      o.fillRect(this.x, this.y, this.w, this.h);
    });
  }

  /** Builds a canvas path from model-space points [[a, b], …] on context c. */
  path(c, pts, close = true) {
    c.beginPath();
    pts.forEach(([a, b], i) => (i ? c.lineTo(this.px(a), this.py(b)) : c.moveTo(this.px(a), this.py(b))));
    if (close) c.closePath();
  }

  /** Fills a model-space polygon in colour (+ ORM when orm given as [ao, rough, metal]). */
  poly(pts, color, orm = null) {
    this.paint((g, o) => {
      if (color) {
        this.path(g, pts);
        g.fillStyle = color;
        g.fill();
      }
      if (orm) {
        this.path(o, pts);
        o.fillStyle = ormStyle(...orm);
        o.fill();
      }
    });
  }

  /** Model-space axis-aligned rectangle. */
  rect(a0, b0, a1, b1, color, orm = null) {
    this.poly(
      [
        [a0, b0],
        [a1, b0],
        [a1, b1],
        [a0, b1],
      ],
      color,
      orm,
    );
  }

  /** Rounded rectangle centred at (a, b) of size (wa, hb) in model units, corner radius r (m). */
  roundRect(a, b, wa, hb, r, color, orm = null) {
    this.paint((g, o) => {
      const x = this.px(a) - this.pxLen(wa) / 2;
      const y = this.py(b) - this.pyLen(hb) / 2;
      const w = this.pxLen(wa);
      const h = this.pyLen(hb);
      const rr = Math.min(this.pxLen(r), w / 2, h / 2);
      for (const [c, style] of [
        [g, color],
        [o, orm && ormStyle(...orm)],
      ]) {
        if (!style) continue;
        c.beginPath();
        c.roundRect(x, y, w, h, rr);
        c.fillStyle = style;
        c.fill();
      }
    });
  }

  /** Stroked polyline (model space) with width in metres. */
  line(pts, widthM, color, orm = null, dash = null) {
    this.paint((g, o) => {
      for (const [c, style] of [
        [g, color],
        [o, orm && ormStyle(...orm)],
      ]) {
        if (!style) continue;
        this.path(c, pts, false);
        c.lineWidth = Math.max(0.6, this.pyLen(widthM));
        c.strokeStyle = style;
        c.setLineDash(dash ? dash.map((d) => this.pxLen(d)) : []);
        c.stroke();
      }
    });
  }

  /**
   * Text at model point (a, b). heightM: cap height in metres. Always drawn unmirrored in the
   * canvas (regions for the right-hand side are mirrored in model space so text reads correctly).
   */
  text(str, a, b, heightM, { color = '#000', font = '700 {px}px "Arial Black", "Helvetica Neue", Arial, sans-serif', align = 'center', baseline = 'middle', orm = null, stretch = 1, italic = false } = {}) {
    this.paint((g, o) => {
      const px = this.pyLen(heightM) / 0.72;
      for (const [c, style] of [
        [g, color],
        [o, orm && ormStyle(...orm)],
      ]) {
        if (!style) continue;
        c.save();
        c.translate(this.px(a), this.py(b));
        c.scale(stretch, 1);
        if (italic) c.transform(1, 0, -0.18, 1, 0, 0);
        c.font = font.replace('{px}', px.toFixed(1));
        c.textAlign = align;
        c.textBaseline = baseline;
        c.fillStyle = style;
        c.fillText(str, 0, 0);
        c.restore();
      }
    });
  }
}

export class Atlas {
  constructor(size = 2048) {
    this.size = size;
    this.colorCanvas = makeCanvas(size, size);
    this.ormCanvas = this.colorCanvas ? makeCanvas(size, size) : null;
    // willReadFrequently: CPU-backed canvases (the livery is drawn once; some regions are
    // re-projected with getImageData)
    this.g = this.colorCanvas?.getContext('2d', { willReadFrequently: true }) ?? null;
    this.o = this.ormCanvas?.getContext('2d', { willReadFrequently: true }) ?? null;
    this.regions = {};
    this.swatches = {};
    // swatch strip: 32 px cells along the bottom rows of the atlas
    this.cell = 32;
    this.swatchRow = size - this.cell;
    this.swatchCol = 0;
    if (this.g) {
      this.g.fillStyle = '#808080';
      this.g.fillRect(0, 0, size, size);
      this.o.fillStyle = ormStyle(1, 0.5, 0);
      this.o.fillRect(0, 0, size, size);
    }
  }

  /** Defines a region: pixel rect (x, y, w, h) ↔ model coords a ∈ [a0, a1] (→ x), b ∈ [b0, b1] (↑ y). */
  region(name, x, y, w, h, a0, a1, b0, b1) {
    const r = new Region(this, x, y, w, h, a0, a1, b0, b1);
    this.regions[name] = r;
    return r;
  }

  /** Solid colour cell; returns its centre UV [u, v] (use as a constant UV for small parts). */
  swatch(name, color, rough = 0.5, metal = 0, ao = 1) {
    if (this.swatches[name]) return this.swatches[name];
    const c = this.cell;
    const x = this.swatchCol;
    const y = this.swatchRow;
    this.swatchCol += c;
    if (this.swatchCol >= this.size) {
      this.swatchCol = 0;
      this.swatchRow -= c;
    }
    if (this.g) {
      this.g.fillStyle = color;
      this.g.fillRect(x, y, c, c);
      this.o.fillStyle = ormStyle(ao, rough, metal);
      this.o.fillRect(x, y, c, c);
    }
    const uv = [(x + c / 2) / this.size, 1 - (y + c / 2) / this.size];
    this.swatches[name] = uv;
    return uv;
  }

  /** Creates the textures (null in Node). */
  toTextures(renderer) {
    if (!this.g) return { map: null, orm: null };
    const aniso = Math.min(8, renderer?.capabilities?.getMaxAnisotropy?.() ?? 4);
    const map = new THREE.CanvasTexture(this.colorCanvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = aniso;
    const orm = new THREE.CanvasTexture(this.ormCanvas);
    orm.colorSpace = THREE.NoColorSpace;
    orm.anisotropy = aniso;
    for (const t of [map, orm]) {
      t.generateMipmaps = true;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.magFilter = THREE.LinearFilter;
      t.needsUpdate = true;
    }
    return { map, orm };
  }
}

// ------------------------------------------------------------------------------------------
// UV mappers (for emitSurface): project a body-frame point into a region
// ------------------------------------------------------------------------------------------

/** Side projection: a = z (station), b = y (height). */
export const uvSide = (region) => (p, s, t, out) => region.uv(p.z, p.y, out);
/** Top projection: a = |x| (span), b = -z (so the leading edge is up). */
export const uvTop = (region) => (p, s, t, out) => region.uv(Math.abs(p.x), -p.z, out);
/** Top projection keeping the sign of x (a = x). */
export const uvPlan = (region) => (p, s, t, out) => region.uv(p.x, -p.z, out);
/** Parametric: a = s, b = t over the region's model range. */
export const uvParam = (region) => (p, s, t, out) => region.uv(s, t, out);
/** Fin projection: a = z, b = height measured along an arbitrary 'up' vector. */
export const uvFin = (region, up = [0, 1, 0], origin = [0, 0, 0]) => {
  const U = new THREE.Vector3(...up).normalize();
  const O = new THREE.Vector3(...origin);
  const d = new THREE.Vector3();
  return (p, s, t, out) => region.uv(p.z, d.copy(p).sub(O).dot(U), out);
};
