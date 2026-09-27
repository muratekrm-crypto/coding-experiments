// Livery painter: draws on a body() uv region using real side-view coordinates (z along the body,
// y = height), so stripes / windows / titles land exactly where intended on the 3D surface.
// Everything is drawn twice: on the left half (v 0..0.5) and mirrored/rotated on the right half
// (v 0.5..1) so text reads correctly from both sides.
import { ormStyle } from './atlas.js';

export class BodyPainter {
  /**
   * @param {import('./atlas.js').Atlas} atlas
   * @param {string} region atlas region name
   * @param {object} prof geometry.profileFns(keys) of the body the region is mapped on
   */
  constructor(atlas, region, prof) {
    this.atlas = atlas;
    this.region = region;
    this.prof = prof;
  }

  /** Run drawing commands: fn(painter). */
  paint(fn) {
    this.atlas.paint(this.region, (c, w, h, { orm, emi }) => {
      this.c = c;
      this.o = orm;
      this.e = emi;
      this.w = w;
      this.h = h;
      fn(this);
    });
  }

  X(z) {
    return ((z - this.prof.z0) / (this.prof.z1 - this.prof.z0)) * this.w;
  }
  /** left-side v of height y at station z */
  v(z, y) {
    return this.prof.v(z, y);
  }

  _both(fn) {
    fn(false);
    fn(true);
  }

  _layers(style, rough, metal, emissive, draw) {
    this.c.fillStyle = style;
    draw(this.c);
    if (rough != null || metal != null) {
      this.o.fillStyle = ormStyle(rough ?? 0.32, metal ?? 0);
      draw(this.o);
    }
    if (emissive) {
      this.e.fillStyle = emissive;
      draw(this.e);
    }
  }

  /** Fill everything. */
  fill(style, rough = null, metal = null) {
    this._layers(style, rough, metal, null, (g) => g.fillRect(0, 0, this.w, this.h));
  }

  /**
   * Fill the band between two boundary functions (each returns left-side v for station z) for z in
   * [zA, zB]. Use this.v(z, y) inside the functions to work in heights; return 0 for "top centre"
   * and 0.5 for "bottom centre".
   */
  band(zA, zB, vTop, vBot, style, { rough = null, metal = null, emissive = null, steps = 48 } = {}) {
    this._both((right) => {
      this._layers(style, rough, metal, emissive, (g) => {
        g.beginPath();
        for (let i = 0; i <= steps; i++) {
          const z = zA + ((zB - zA) * i) / steps;
          const v = vTop(z);
          const y = (right ? 1 - v : v) * this.h;
          if (i === 0) g.moveTo(this.X(z), y);
          else g.lineTo(this.X(z), y);
        }
        for (let i = steps; i >= 0; i--) {
          const z = zA + ((zB - zA) * i) / steps;
          const v = vBot(z);
          g.lineTo(this.X(z), (right ? 1 - v : v) * this.h);
        }
        g.closePath();
        g.fill();
      });
    });
  }

  /** Band between two heights (functions of z or constants). */
  hband(zA, zB, yTop, yBot, style, opts) {
    const ft = typeof yTop === 'function' ? yTop : () => yTop;
    const fb = typeof yBot === 'function' ? yBot : () => yBot;
    this.band(zA, zB, (z) => this.v(z, ft(z)), (z) => this.v(z, fb(z)), style, opts);
  }

  /** Closed polygon in side-view (z, y) coordinates, edges densified. */
  poly(pts, style, { rough = null, metal = null, emissive = null, sub = 6, stroke = null, lineWidth = 2 } = {}) {
    const dense = [];
    for (let i = 0; i < pts.length; i++) {
      const [z0, y0] = pts[i];
      const [z1, y1] = pts[(i + 1) % pts.length];
      for (let k = 0; k < sub; k++) dense.push([z0 + ((z1 - z0) * k) / sub, y0 + ((y1 - y0) * k) / sub]);
    }
    this._both((right) => {
      const path = (g) => {
        g.beginPath();
        dense.forEach(([z, y], i) => {
          const v = this.v(z, y);
          const py = (right ? 1 - v : v) * this.h;
          if (i === 0) g.moveTo(this.X(z), py);
          else g.lineTo(this.X(z), py);
        });
        g.closePath();
      };
      if (style) {
        this._layers(style, rough, metal, emissive, (g) => {
          path(g);
          g.fill();
        });
      }
      if (stroke) {
        this.c.strokeStyle = stroke;
        this.c.lineWidth = lineWidth;
        path(this.c);
        this.c.stroke();
      }
    });
  }

  /** Rounded rectangle window in side view: centre (z, y), size (lz, ly) metres, corner radius. */
  window(z, y, lz, ly, r, style, opts = {}) {
    const pts = [];
    const seg = 4;
    const corners = [
      [z + lz / 2 - r, y + ly / 2 - r, 0],
      [z - lz / 2 + r, y + ly / 2 - r, Math.PI / 2],
      [z - lz / 2 + r, y - ly / 2 + r, Math.PI],
      [z + lz / 2 - r, y - ly / 2 + r, (3 * Math.PI) / 2],
    ];
    for (const [cz, cy, a0] of corners) {
      for (let k = 0; k <= seg; k++) {
        const a = a0 + (k / seg) * (Math.PI / 2);
        pts.push([cz + Math.cos(a) * r, cy + Math.sin(a) * r]);
      }
    }
    this.poly(pts, style, { sub: 1, ...opts });
  }

  /** Text centred (align) at side-view (z, y), cap height `size` metres, reading correctly on both sides. */
  text(str, z, y, size, { style = '#123', weight = 'bold', family = 'Arial, Helvetica, sans-serif', italic = false, align = 'center', stretch = 1, spacing = 0 } = {}) {
    const eps = 0.02;
    const dv = Math.abs(this.v(z, y + eps) - this.v(z, y - eps)) / (2 * eps);
    const sx = this.w / (this.prof.z1 - this.prof.z0) / 100;
    const sy = (dv * this.h) / 100;
    const px = size * 100 * 1.36; // font px so that cap height ~= size
    const x = this.X(z);
    const c = this.c;
    for (const right of [false, true]) {
      c.save();
      const v = this.v(z, y);
      c.translate(x, (right ? 1 - v : v) * this.h);
      if (right) c.rotate(Math.PI);
      c.scale(sx * stretch, sy);
      c.fillStyle = style;
      c.font = `${italic ? 'italic ' : ''}${weight} ${px}px ${family}`;
      if ('letterSpacing' in c) c.letterSpacing = `${spacing * 100}px`;
      c.textBaseline = 'middle';
      c.textAlign = right ? (align === 'left' ? 'right' : align === 'right' ? 'left' : 'center') : align;
      c.fillText(str, 0, 0);
      c.restore();
    }
  }
}

/** Glass window style: dark with a subtle sky reflection towards the top of the body (both sides). */
export function glassStyle(c, h, dark = '#0e1720', light = '#46607a') {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, light);
  g.addColorStop(0.2, dark);
  g.addColorStop(0.8, dark);
  g.addColorStop(1, light);
  return g;
}

/**
 * Planar uv projection for parts painted with flat art (fins, nacelles...). axes: 'zy' (side view),
 * 'zx' (top view). bounds [u0, u1, v0, v1] in metres (model/ground coords of the geometry passed).
 */
export function planarUV(geo, axes, [u0, u1, v0, v1]) {
  const P = geo.attributes.position;
  const uv = geo.attributes.uv;
  const ia = { x: 0, y: 1, z: 2 }[axes[0]];
  const ib = { x: 0, y: 1, z: 2 }[axes[1]];
  for (let i = 0; i < P.count; i++) {
    const a = P.array[i * 3 + ia];
    const b = P.array[i * 3 + ib];
    uv.setXY(i, Math.min(1, Math.max(0, (a - u0) / (u1 - u0))), Math.min(1, Math.max(0, (b - v0) / (v1 - v0))));
  }
  return geo;
}
