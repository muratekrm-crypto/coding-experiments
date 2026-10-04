// Static airport structures, merged into ONE mesh per airfield with one shared "facade" material:
// SFO terminals (glass curtain walls with mullions, fascia, membrane roofs, rooftop plant), the
// International Terminal main hall with its wing-shaped roof, the 2016 air traffic control tower
// (hourglass shaft, slanted glass cab, flared roof, antennas), jet bridges, apron light masts,
// windsock poles, PAPI housings and the approach-light piers in the Bay with their light stands.
// The material shades by a per-vertex `kind` and wall coordinates (u along the wall, v height).
import * as THREE from 'three';
import { TERMINAL_STYLE, PIER, padsBefore } from './airfield.js';
import { APPROACH_LIGHTS, approachLightLayout, rwPoint } from './layout.js';
import { papiFor } from './papi.js';

/** Surface kinds understood by the facade shader. */
export const K = { roof: 0, glass: 1, panel: 2, metalRoof: 3, soffit: 4, concrete: 5, darkMetal: 6, bridge: 7, white: 8, cabGlass: 9 };

class GeoBuilder {
  constructor() {
    this.pos = [];
    this.nrm = [];
    this.wall = [];
    this.idx = [];
  }

  get vcount() {
    return this.pos.length / 3;
  }

  vert(x, y, z, nx, ny, nz, u, v, kind, top = 0) {
    this.pos.push(x, y, z);
    this.nrm.push(nx, ny, nz);
    this.wall.push(u, v, kind, top);
    return this.vcount - 1;
  }

  /** Flat-shaded quad a-b-c-d (CCW seen from the front), wall coords per corner. */
  quad(a, b, c, d, kind, uv = null, top = 0) {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = d[0] - a[0];
    const vy = d[1] - a[1];
    const vz = d[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    const q = uv ?? [0, 0, 0, 0, 0, 0, 0, 0];
    const i0 = this.vert(a[0], a[1], a[2], nx, ny, nz, q[0], q[1], kind, top);
    const i1 = this.vert(b[0], b[1], b[2], nx, ny, nz, q[2], q[3], kind, top);
    const i2 = this.vert(c[0], c[1], c[2], nx, ny, nz, q[4], q[5], kind, top);
    const i3 = this.vert(d[0], d[1], d[2], nx, ny, nz, q[6], q[7], kind, top);
    this.idx.push(i0, i1, i2, i0, i2, i3);
  }

  /** Oriented box: centre, half extents along (dir, up, side); `pitch` tilts dir upward. */
  box(cx, cy, cz, dx, dz, hl, hw, hh, kind, pitch = 0) {
    const l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    // right-handed basis f × up = s
    const f = [dx * cp * hl, sp * hl, dz * cp * hl];
    const up = [-dx * sp * hh, cp * hh, -dz * sp * hh];
    const s = [-dz * hw, 0, dx * hw];
    const neg = (a) => [-a[0], -a[1], -a[2]];
    const face = (n, t1, t2, w1, w2) => {
      const P = (a, b) => [cx + n[0] + t1[0] * a + t2[0] * b, cy + n[1] + t1[1] * a + t2[1] * b, cz + n[2] + t1[2] * a + t2[2] * b];
      this.quad(P(-1, -1), P(1, -1), P(1, 1), P(-1, 1), kind, [0, 0, w1, 0, w1, w2, 0, w2]);
    };
    face(f, up, s, 2 * hh, 2 * hw);
    face(neg(f), s, up, 2 * hw, 2 * hh);
    face(up, s, f, 2 * hw, 2 * hl);
    face(neg(up), f, s, 2 * hl, 2 * hw);
    face(s, f, up, 2 * hl, 2 * hh);
    face(neg(s), up, f, 2 * hh, 2 * hl);
  }

  /** Surface of revolution around (cx, cz): profile [[r, y], ...] bottom→top, smooth normals. */
  lathe(cx, cz, profile, seg, kind, phase = 0) {
    const base = this.vcount;
    const ring = profile.length;
    for (let i = 0; i <= seg; i++) {
      const a = phase + (i / seg) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      for (let j = 0; j < ring; j++) {
        const [r, y] = profile[j];
        const [r0, y0] = profile[Math.max(j - 1, 0)];
        const [r1, y1] = profile[Math.min(j + 1, ring - 1)];
        // profile tangent (dr, dy) -> outward normal (dy, -dr)
        let nr = y1 - y0;
        let ny = -(r1 - r0);
        const nl = Math.hypot(nr, ny) || 1;
        nr /= nl;
        ny /= nl;
        this.vert(cx + ca * r, y, cz + sa * r, ca * nr, ny, sa * nr, (a - phase) * Math.max(r, 0.5), y, kind);
      }
    }
    for (let i = 0; i < seg; i++) {
      for (let j = 0; j + 1 < ring; j++) {
        const a = base + i * ring + j;
        const b = base + (i + 1) * ring + j;
        this.idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  }

  /** Prism ring (n sides) between two radii/heights, flat-shaded (glass cab, drums). */
  prism(cx, cz, n, r0, y0, r1, y1, kind, phase = 0) {
    let u = 0;
    for (let i = 0; i < n; i++) {
      const a0 = phase + (i / n) * Math.PI * 2;
      const a1 = phase + ((i + 1) / n) * Math.PI * 2;
      const p = (a, r, y) => [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r];
      const w = 2 * r0 * Math.sin(Math.PI / n);
      this.quad(p(a1, r0, y0), p(a0, r0, y0), p(a0, r1, y1), p(a1, r1, y1), kind, [u + w, 0, u, 0, u, y1 - y0, u + w, y1 - y0], y1);
      u += w;
    }
  }

  /** Flat horizontal polygon (ring flat [x,z…]) at height y facing up (or down). */
  cap(ring, y, kind, down = false) {
    const pts = [];
    for (let i = 0; i < ring.length; i += 2) pts.push(new THREE.Vector2(ring[i], ring[i + 1]));
    const faces = THREE.ShapeUtils.triangulateShape(pts, []);
    const base = this.vcount;
    for (const p of pts) this.vert(p.x, y, p.y, 0, down ? -1 : 1, 0, p.x, p.y, kind);
    for (const f of faces) {
      const a = pts[f[0]];
      const b = pts[f[1]];
      const c = pts[f[2]];
      const cross = (b.y - a.y) * (c.x - a.x) - (b.x - a.x) * (c.y - a.y);
      const up = cross >= 0;
      if (up !== down) this.idx.push(base + f[0], base + f[1], base + f[2]);
      else this.idx.push(base + f[0], base + f[2], base + f[1]);
    }
  }

  /**
   * Extruded walls along a closed ring from y0 to topFn(x, z) (edges subdivided every `step` m so
   * curved tops follow), outward normals.
   */
  walls(ring, y0, topFn, kind, step = 1e9) {
    const n = ring.length / 2;
    let area = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      area += ring[2 * i] * ring[2 * j + 1] - ring[2 * j] * ring[2 * i + 1];
    }
    const sgn = area > 0 ? 1 : -1;
    let u = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const ax = ring[2 * i];
      const az = ring[2 * i + 1];
      const bx = ring[2 * j];
      const bz = ring[2 * j + 1];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 0.05) continue;
      const k = Math.max(1, Math.ceil(len / step));
      for (let s = 0; s < k; s++) {
        const t0 = s / k;
        const t1 = (s + 1) / k;
        const x0 = ax + (bx - ax) * t0;
        const z0 = az + (bz - az) * t0;
        const x1 = ax + (bx - ax) * t1;
        const z1 = az + (bz - az) * t1;
        const h0 = topFn(x0, z0);
        const h1 = topFn(x1, z1);
        const w = len / k;
        const P0 = [x0, y0, z0];
        const P1 = [x1, y0, z1];
        const Q1 = [x1, h1, z1];
        const Q0 = [x0, h0, z0];
        // positive signed area (x·z' − x'·z) => clockwise in a north-up map; the outward normal of
        // edge i -> i+1 is (dz, -dx)·sgn. quad() derives the normal from the winding, so order
        // the corners to face outward.
        if (sgn > 0) this.quad(P1, P0, Q0, Q1, kind, [u + w, 0, u, 0, u, h0 - y0, u + w, h1 - y0], Math.max(h0, h1));
        else this.quad(P0, P1, Q1, Q0, kind, [u, 0, u + w, 0, u + w, h1 - y0, u, h0 - y0], Math.max(h0, h1));
        u += w;
      }
    }
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('aWall', new THREE.Float32BufferAttribute(this.wall, 4));
    g.setIndex(this.vcount > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    return g;
  }
}

/** Minimum-area oriented rectangle of a ring (rotating calipers over the hull edges). */
export function orientedRect(ring) {
  const pts = [];
  for (let i = 0; i < ring.length; i += 2) pts.push([ring[i], ring[i + 1]]);
  let best = null;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    let dx = pts[j][0] - pts[i][0];
    let dz = pts[j][1] - pts[i][1];
    const l = Math.hypot(dx, dz);
    if (l < 1) continue;
    dx /= l;
    dz /= l;
    let a0 = Infinity;
    let a1 = -Infinity;
    let b0 = Infinity;
    let b1 = -Infinity;
    for (const [x, z] of pts) {
      const a = x * dx + z * dz;
      const b = -x * dz + z * dx;
      a0 = Math.min(a0, a);
      a1 = Math.max(a1, a);
      b0 = Math.min(b0, b);
      b1 = Math.max(b1, b);
    }
    const area = (a1 - a0) * (b1 - b0);
    if (!best || area < best.area) best = { area, dx, dz, a0, a1, b0, b1 };
  }
  // long axis = a
  let { dx, dz, a0, a1, b0, b1 } = best;
  if (b1 - b0 > a1 - a0) {
    [dx, dz] = [-dz, dx];
    [a0, a1, b0, b1] = [b0, b1, -a1, -a0];
  }
  const ca = (a0 + a1) / 2;
  const cb = (b0 + b1) / 2;
  return { cx: ca * dx - cb * dz, cz: ca * dz + cb * dx, ax: dx, az: dz, ha: (a1 - a0) / 2, hb: (b1 - b0) / 2 };
}

/** NACA-style wing section: returns { lower, upper } heights (m) at chord fraction x (0 = LE). */
function airfoil(x, chord, thick, camber) {
  const t = 5 * thick * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4) * chord;
  const p = 0.4;
  const yc = (x < p ? (camber / (p * p)) * (2 * p * x - x * x) : (camber / ((1 - p) ** 2)) * (1 - 2 * p + 2 * p * x - x * x)) * chord;
  return { lower: yc - t, upper: yc + t };
}

/**
 * The International Terminal main hall roof: an airfoil-section "wing" spanning the hall, rising
 * toward both ends like gull wings, overhanging the facades. Returns the soffit height function.
 */
function itbRoof(b, rect, e) {
  const { cx, cz, ax, az, ha, hb } = rect;
  const HA = ha + 6;
  const HB = hb + 9;
  const base = (u) => e + 20.0 + 9.0 * Math.abs(u) ** 1.7;
  const chordF = (u) => 1 - 0.3 * Math.abs(u) ** 4;
  const sample = (u, x) => {
    // u: -1..1 along the hall, x: 0..1 across (leading edge on the -b side)
    const cf = chordF(u);
    const chord = 2 * HB * cf;
    const af = airfoil(x, chord, 0.042, 0.035);
    const by = -HB * cf + x * chord;
    const a = u * HA;
    return { x: cx + ax * a - az * by, z: cz + az * a + ax * by, lo: base(u) + af.lower, hi: base(u) + af.upper + 0.4 };
  };
  const NA = 56;
  const NB = 26;
  const xs = [];
  for (let j = 0; j <= NB; j++) xs.push(0.5 - 0.5 * Math.cos((j / NB) * Math.PI)); // cosine spacing: dense at LE/TE
  const grid = (upper) => {
    const start = b.vcount;
    for (let i = 0; i <= NA; i++) {
      const u = -1 + (2 * i) / NA;
      for (let j = 0; j <= NB; j++) {
        const s = sample(u, xs[j]);
        b.vert(s.x, upper ? s.hi : s.lo, s.z, 0, upper ? 1 : -1, 0, u * HA, xs[j] * 2 * HB, upper ? K.metalRoof : K.soffit);
      }
    }
    for (let i = 0; i < NA; i++) {
      for (let j = 0; j < NB; j++) {
        const a = start + i * (NB + 1) + j;
        const c = a + NB + 1;
        if (upper) b.idx.push(a, a + 1, c, c, a + 1, c + 1);
        else b.idx.push(a, c, a + 1, c, c + 1, a + 1);
      }
    }
    return start;
  };
  const s0 = b.vcount;
  grid(true);
  grid(false);
  // smooth normals for the two roof grids
  const geoTmp = new THREE.BufferGeometry();
  const n = b.vcount - s0;
  geoTmp.setAttribute('position', new THREE.Float32BufferAttribute(b.pos.slice(s0 * 3), 3));
  const idx = [];
  for (let k = b.idx.length - (NA * NB * 12); k < b.idx.length; k++) idx.push(b.idx[k] - s0);
  geoTmp.setIndex(idx);
  geoTmp.computeVertexNormals();
  const nn = geoTmp.attributes.normal.array;
  for (let k = 0; k < n * 3; k++) b.nrm[s0 * 3 + k] = nn[k];
  // trailing-edge closing strip
  for (let i = 0; i < NA; i++) {
    const u0 = -1 + (2 * i) / NA;
    const u1 = -1 + (2 * (i + 1)) / NA;
    const p0 = sample(u0, 1);
    const p1 = sample(u1, 1);
    b.quad([p0.x, p0.lo, p0.z], [p1.x, p1.lo, p1.z], [p1.x, p1.hi, p1.z], [p0.x, p0.hi, p0.z], K.panel);
    b.quad([p1.x, p1.lo, p1.z], [p0.x, p0.lo, p0.z], [p0.x, p0.hi, p0.z], [p1.x, p1.hi, p1.z], K.panel);
  }
  // soffit height at a world point (for the hall walls)
  return (x, z) => {
    const px = x - cx;
    const pz = z - cz;
    const a = (px * ax + pz * az) / HA;
    const by = -px * az + pz * ax;
    const u = Math.max(-0.999, Math.min(0.999, a));
    const cf = chordF(u);
    const xx = Math.max(0, Math.min(1, (by + HB * cf) / (2 * HB * cf)));
    return base(u) + airfoil(xx, 2 * HB * cf, 0.042, 0.035).lower;
  };
}

function hash(x, z) {
  const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

function pointInRing(ring, x, z) {
  let inside = false;
  const n = ring.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = ring[2 * i];
    const zi = ring[2 * i + 1];
    const xj = ring[2 * j];
    const zj = ring[2 * j + 1];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

function terminals(b, field) {
  const e = field.elevation;
  for (const t of field.data.terminals ?? []) {
    const style = TERMINAL_STYLE[t.role] ?? { wall: 16 };
    const wall = style.wall;
    for (const poly of t.poly) {
      const ring = poly[0];
      if (t.role === 'itb') {
        // the wing roof spans the main hall (largest building part); the connector arms get flat roofs
        let hall = null;
        for (const p of t.parts ?? []) {
          const r = orientedRect(p.poly[0]);
          if (!hall || r.ha * r.hb > hall.ha * hall.hb) hall = r;
        }
        const rect = hall ?? orientedRect(ring);
        const soffit = itbRoof(b, rect, e);
        const inside = (x, z) => {
          const px = x - rect.cx;
          const pz = z - rect.cz;
          return Math.abs(px * rect.ax + pz * rect.az) < rect.ha + 4 && Math.abs(-px * rect.az + pz * rect.ax) < rect.hb + 7;
        };
        b.walls(ring, e, (x, z) => (inside(x, z) ? soffit(x, z) + 0.6 : e + 17), K.glass, 6);
        b.cap(ring, e + 17, K.roof);
        continue;
      }
      b.walls(ring, e, () => e + wall, K.glass, 8);
      b.cap(ring, e + wall, K.roof);
      // rooftop plant: a few boxes inside the footprint
      let x0 = Infinity;
      let x1 = -Infinity;
      let z0 = Infinity;
      let z1 = -Infinity;
      for (let i = 0; i < ring.length; i += 2) {
        x0 = Math.min(x0, ring[i]);
        x1 = Math.max(x1, ring[i]);
        z0 = Math.min(z0, ring[i + 1]);
        z1 = Math.max(z1, ring[i + 1]);
      }
      const nBoxes = Math.min(14, Math.round(((x1 - x0) * (z1 - z0)) / 2500));
      for (let k = 0, tries = 0; k < nBoxes && tries < 80; tries++) {
        const x = x0 + hash(tries * 3.1 + x0, z0) * (x1 - x0);
        const z = z0 + hash(z1, tries * 7.7 + x1) * (z1 - z0);
        if (!pointInRing(ring, x, z) || !pointInRing(ring, x + 6, z) || !pointInRing(ring, x - 6, z) || !pointInRing(ring, x, z + 6) || !pointInRing(ring, x, z - 6)) continue;
        const w = 2 + hash(x, z) * 3;
        b.box(x, e + wall + 1.0, z, 1, 0.3, w, 1.6, 1.0, K.panel);
        k++;
      }
    }
    // higher volumes (Terminal 2's central hall etc.)
    if (t.role !== 'itb') {
      for (const p of t.parts ?? []) {
        if (!p.poly || p.h <= wall + 1) continue;
        const ring = p.poly[0];
        b.walls(ring, e + Math.max(p.minH, wall - 0.5), () => e + p.h, K.glass, 8);
        b.cap(ring, e + p.h, K.roof);
      }
    }
  }
}

function tower(b, field) {
  const t = field.tower;
  if (!t) return;
  const e = field.elevation;
  // podium drum linking the shaft to Terminal 2's roof
  b.prism(t.x, t.z, 16, 11.5, e, 11.5, e + 19, K.panel);
  b.cap(Array.from({ length: 16 }, (_, i) => [t.x + Math.cos((i / 16) * Math.PI * 2) * 11.5, t.z - Math.sin((i / 16) * Math.PI * 2) * 11.5]).flat(), e + 19, K.roof);
  // hourglass shaft ("torch"), widening into the cab floor
  const shaft = [
    [7.4, 19],
    [6.4, 26],
    [5.4, 36],
    [5.0, 44],
    [5.6, 50],
    [7.4, 54.5],
    [9.6, t.cabFloor - 0.6],
    [9.9, t.cabFloor],
  ].map(([r, y]) => [r, e + y]);
  b.lathe(t.x, t.z, shaft, 28, K.concrete);
  // cab: slanted glass (wider at the top), mullions at the corners
  b.prism(t.x, t.z, 12, 8.6, e + t.cabFloor, 9.5, e + t.cabTop, K.cabGlass, Math.PI / 12);
  // cab floor (seen from below) + roof deck with a deep overhang + drum + antennas
  b.lathe(t.x, t.z, [[0.01, e + t.cabFloor], [9.9, e + t.cabFloor]].reverse(), 12, K.panel);
  const roof = [
    [9.4, t.cabTop],
    [11.4, t.cabTop + 0.25],
    [11.6, t.cabTop + 0.9],
    [8.5, t.cabTop + 1.4],
    [5.4, t.cabTop + 1.6],
    [5.2, t.roofTop - 0.2],
    [0.01, t.roofTop],
  ].map(([r, y]) => [r, e + y]);
  b.lathe(t.x, t.z, roof, 24, K.white);
  b.box(t.x + 1.5, e + t.roofTop + 2.5, t.z + 1.0, 1, 0, 0.12, 0.12, 2.5, K.darkMetal);
  b.box(t.x - 2.0, e + t.roofTop + 1.8, t.z - 0.6, 1, 0, 0.1, 0.1, 1.8, K.darkMetal);
  b.box(t.x, e + t.roofTop + 1.1, t.z, 1, 0, 0.35, 0.35, 1.1, K.darkMetal); // beacon pedestal
}

function jetBridges(b, field) {
  const e = field.elevation;
  for (const s of field.stands) {
    const br = s.bridge;
    const rot = 2.3;
    const terminalFloor = 5.0;
    // rotunda at the facade
    b.prism(br.ax, br.az, 10, rot, e + terminalFloor - 0.6, rot, e + terminalFloor + 3.1, K.bridge);
    b.box(br.ax, e + (terminalFloor - 0.6) / 2, br.az, 1, 0, 0.45, 0.45, (terminalFloor - 0.6) / 2, K.darkMetal);
    // tunnel from the rotunda to the cab, sloping to the door sill
    const dx = br.bx - br.ax;
    const dz = br.bz - br.az;
    const len = Math.hypot(dx, dz);
    if (len < 3) continue;
    const ux = dx / len;
    const uz = dz / len;
    const startX = br.ax + ux * rot * 0.8;
    const startZ = br.az + uz * rot * 0.8;
    const endX = br.bx - ux * 1.6;
    const endZ = br.bz - uz * 1.6;
    const tl = Math.hypot(endX - startX, endZ - startZ);
    const y0 = e + terminalFloor + 1.45;
    const y1 = e + br.floor + 1.45;
    const pitch = Math.atan2(y1 - y0, tl);
    b.box((startX + endX) / 2, (y0 + y1) / 2, (startZ + endZ) / 2, ux, uz, tl / 2 / Math.cos(pitch), 1.45, 1.45, K.bridge, pitch);
    // cab at the aircraft door
    b.box(br.bx - ux * 0.4, e + br.floor + 1.5, br.bz - uz * 0.4, ux, uz, 1.7, 1.9, 1.55, K.bridge);
    // drive column + wheel bogie at 70 %
    const cx = startX + (endX - startX) * 0.72;
    const cz = startZ + (endZ - startZ) * 0.72;
    const cy = y0 + (y1 - y0) * 0.72 - 1.45;
    b.box(cx, (e + cy) / 2, cz, ux, uz, 0.25, 0.9, (cy - e) / 2, K.darkMetal);
    b.box(cx, e + 0.45, cz, ux, uz, 0.9, 1.6, 0.45, K.darkMetal);
  }
}

function masts(b, field) {
  const e = field.elevation;
  for (const m of field.data.masts ?? []) {
    if (m.kind === 'flood') {
      b.lathe(m.x, m.z, [[0.38, e], [0.3, e + m.h - 0.6], [0.01, e + m.h - 0.5]], 6, K.darkMetal);
      b.box(m.x, e + m.h - 0.1, m.z, 1, 0.2, 1.3, 1.3, 0.35, K.darkMetal);
    } else {
      b.lathe(m.x, m.z, [[0.3, e], [0.12, e + m.h], [0.01, e + m.h + 0.1]], 5, K.white);
    }
  }
  for (const w of field.windsocks) {
    b.lathe(w.x, w.z, [[0.12, e], [0.07, e + 6.2], [0.01, e + 6.3]], 6, K.white);
    b.box(w.x, e + 0.15, w.z, 1, 0, 1.2, 1.2, 0.15, K.concrete);
  }
}

function papiBoxes(b, field) {
  const e = field.elevation;
  for (const rw of field.runways) {
    if (!(rw.airport === 'SFO' || rw.lengthM > 1500)) continue;
    const p = papiFor(rw);
    for (const u of p.units) {
      b.box(u.x, e + 0.75, u.z, rw.dir.x, rw.dir.z, 0.5, 1.15, 0.38, K.white);
      b.box(u.x, e + 0.2, u.z, rw.dir.x, rw.dir.z, 0.3, 0.9, 0.2, K.darkMetal);
    }
  }
}

function piers(b, field) {
  const e = field.elevation;
  const deckTop = PIER.deck;
  for (const s of field.piers.segments) {
    const dx = s.bx - s.ax;
    const dz = s.bz - s.az;
    const len = Math.hypot(dx, dz);
    const ux = dx / len;
    const uz = dz / len;
    // deck (steel walkway) on concrete piles every 15 m
    b.box((s.ax + s.bx) / 2, deckTop - 0.25, (s.az + s.bz) / 2, ux, uz, len / 2, s.hw, 0.25, K.darkMetal);
    for (let a = 0; a <= len; a += 15) {
      const x = s.ax + ux * a;
      const z = s.az + uz * a;
      for (const side of [-1, 1]) b.box(x - uz * side * (s.hw - 0.3), (deckTop - 0.5 - 4) / 2 - 0.25, z + ux * side * (s.hw - 0.3), ux, uz, 0.3, 0.3, (deckTop - 0.5 + 4) / 2, K.concrete);
    }
    // handrails
    for (const side of [-1, 1]) b.box((s.ax + s.bx) / 2 - uz * side * s.hw, deckTop + 0.55, (s.az + s.bz) / 2 + ux * side * s.hw, ux, uz, len / 2, 0.03, 0.04, K.white);
  }
  for (const a of field.piers.arms) {
    b.box(a.x, deckTop - 0.2, a.z, a.dx, a.dz, a.hl, 0.45, 0.2, K.darkMetal);
    for (const side of [-1, 1]) b.box(a.x + a.dx * side * (a.hl - 0.4), (deckTop - 4.5) / 2, a.z + a.dz * side * (a.hl - 0.4), a.dx, a.dz, 0.3, 0.3, (deckTop + 4.5) / 2, K.concrete);
  }
  // light stands: every approach light beyond the pavement sits on a short post on the pier
  for (const rw of field.runways) {
    const kind = APPROACH_LIGHTS[rw.airport]?.[rw.id];
    if (!kind) continue;
    const paved = rw.displacedM + padsBefore(field.data, rw);
    const lay = approachLightLayout(kind);
    for (const st of lay.stations) {
      if (-st.along <= paved) continue;
      const y1 = e + 0.75;
      for (const lat of st.lat) {
        const p = rwPoint(rw, st.along, lat);
        b.box(p.x, (deckTop + y1) / 2, p.z, rw.dir.x, rw.dir.z, 0.06, 0.06, (y1 - deckTop) / 2 + 0.02, K.darkMetal);
      }
      if (st.lat.length > 1) {
        const w = Math.max(...st.lat.map(Math.abs));
        const p = rwPoint(rw, st.along, 0);
        b.box(p.x, y1 - 0.18, p.z, -rw.dir.z, rw.dir.x, w + 0.15, 0.06, 0.05, K.darkMetal);
      }
    }
  }
}

/** Builds the merged structures geometry of one airfield. */
export function buildStructuresGeometry(field) {
  const b = new GeoBuilder();
  terminals(b, field);
  tower(b, field);
  jetBridges(b, field);
  masts(b, field);
  papiBoxes(b, field);
  piers(b, field);
  return b.vcount ? b.geometry() : null;
}

const FRAG_PARS = /* glsl */ `
varying vec4 vWall;
varying vec3 vWorldP;
uniform float uNight;
float gGlass = 0.0;
float gMetal = 0.0;
float gRough = 0.8;
vec3 gEmit = vec3(0.0);
float sh(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float sline(float x, float period, float w, float fw) {
  float f = abs(fract(x / period + 0.5) - 0.5) * period;
  return 1.0 - smoothstep(w * 0.5 - fw, w * 0.5 + fw, f);
}
`;
const FRAG_MAIN = /* glsl */ `
{
  float kind = floor(vWall.z + 0.5);
  float u = vWall.x;
  float v = vWall.y;
  vec2 fu = fwidth(vWall.xy);
  vec3 c = vec3(0.7);
  float hgt = vWorldP.y;
  if (kind == 1.0 || kind == 9.0) {
    // curtain wall: plinth, glass with mullions / transoms, fascia band
    float top = vWall.w;
    float rel = hgt - (top - 1.7);
    bool cab = kind == 9.0;
    float mull = cab ? sline(u, 4.6, 0.22, fu.x) : sline(u, 1.52, 0.08, fu.x);
    float tran = cab ? 0.0 : sline(hgt, 3.8, 0.1, fu.y) * 0.7;
    float frame = max(mull, tran);
    vec3 glass = cab ? vec3(0.05, 0.11, 0.1) : vec3(0.075, 0.1, 0.12);
    float bay = sh(floor(vec2(u / 9.1, hgt / 3.8)));
    glass *= 0.9 + 0.2 * bay;
    c = mix(glass, vec3(0.2, 0.21, 0.22), frame);
    gGlass = 1.0 - frame;
    if (!cab && rel > 0.0) { c = vec3(0.62, 0.63, 0.64); gGlass = 0.0; gMetal = 0.4; }
    if (!cab && v < 0.7 + 0.0) { c = vec3(0.28, 0.29, 0.3); gGlass = 0.0; }
    // warm interior light at night (dimmer in the tower cab: displays only)
    float lit = cab ? 0.25 : mix(0.35, 1.0, smoothstep(0.1, 0.6, bay)) * (0.8 + 0.2 * sh(floor(vec2(u / 3.0, hgt / 3.8)) + 3.0));
    gEmit = (cab ? vec3(0.3, 0.9, 0.6) * 0.12 : vec3(1.0, 0.76, 0.5) * 0.3) * lit * gGlass * uNight;
    gRough = mix(0.45, 0.07, gGlass);
    gMetal = max(gMetal, gGlass * 0.6);
  } else if (kind == 0.0) {
    float n = sh(floor(vWorldP.xz / 3.0));
    float n2 = sh(floor(vWorldP.xz / 17.0) + 7.0);
    c = vec3(0.47, 0.47, 0.455) * (0.9 + 0.08 * n + 0.1 * n2);
    gRough = 0.9;
  } else if (kind == 2.0) {
    c = vec3(0.66, 0.67, 0.68);
    gRough = 0.6;
    gMetal = 0.3;
  } else if (kind == 3.0) {
    // standing-seam metal roof with the curved trusses expressed as darker ribs every 18 m
    float seam = sline(v, 0.9, 0.08, fu.y);
    float rib = sline(u, 18.0, 1.6, fu.x);
    c = vec3(0.66, 0.67, 0.68) * (1.0 - 0.15 * seam) * (1.0 - 0.28 * rib);
    gRough = 0.5;
    gMetal = 0.35;
  } else if (kind == 4.0) {
    // soffit: pale timber-like slats, lit at night
    float slat = sline(v, 1.2, 0.3, fu.y);
    c = vec3(0.82, 0.78, 0.7) * (1.0 - 0.12 * slat);
    gRough = 0.7;
    gEmit = vec3(1.0, 0.82, 0.6) * 0.25 * uNight * c;
  } else if (kind == 5.0) {
    // white precast concrete with vertical fins
    float fin = sline(u, 1.8, 0.35, fu.x);
    c = vec3(0.8, 0.8, 0.78) * (0.92 + 0.08 * fin);
    gRough = 0.75;
  } else if (kind == 6.0) {
    c = vec3(0.2, 0.21, 0.22);
    gRough = 0.5;
    gMetal = 0.6;
  } else if (kind == 7.0) {
    // jet bridge: brushed metal skin with a dark window band
    c = vec3(0.7, 0.71, 0.72);
    gRough = 0.4;
    gMetal = 0.5;
  } else if (kind == 8.0) {
    c = vec3(0.86, 0.86, 0.84);
    gRough = 0.55;
  }
  diffuseColor.rgb *= c;
}
`;

/** Shared facade material (one program for every airport structure). */
export function createStructureMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0 });
  const uniforms = { uNight: { value: 0 } };
  m.userData.uniforms = uniforms;
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aWall;\nvarying vec4 vWall;\nvarying vec3 vWorldP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWall = aWall;\nvWorldP = (modelMatrix * vec4(position, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_PARS}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${FRAG_MAIN}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = gRough;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = gMetal;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += gEmit;');
  };
  m.customProgramCacheKey = () => 'airport-structures-v1';
  return m;
}
