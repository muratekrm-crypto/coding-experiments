// Collision primitives for landmark obstacles (ctx.world.addObstacle). Everything here is
// allocation-free in the query path: tests return booleans and the provider returns a constant
// hit object. Each provider rejects on its own AABB first so the world query stays ~ns per
// landmark when far away.

/** Oriented box rotated about Y. rot: three.js Y rotation (radians) of the local X axis. */
export function obb(cx, cy, cz, hx, hy, hz, rot = 0) {
  return { type: 0, cx, cy, cz, hx, hy, hz, c: Math.cos(rot), s: Math.sin(rot) };
}
/** Axis-aligned box from min/max. */
export function aabb(x0, y0, z0, x1, y1, z1) {
  return obb((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2, 0);
}
/** Capsule (segment a-b, radius). */
export function capsule(ax, ay, az, bx, by, bz, radius) {
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  const l2 = dx * dx + dy * dy + dz * dz || 1e-9;
  return { type: 1, ax, ay, az, dx, dy, dz, l2, radius };
}
/** Vertical (tapered) cylinder / cone frustum. */
export function cylinder(cx, cz, y0, y1, r0, r1 = r0) {
  return { type: 2, cx, cz, y0, y1, r0, r1 };
}

function hitPrim(p, x, y, z, r) {
  if (p.type === 0) {
    const dx = x - p.cx;
    const dz = z - p.cz;
    // world -> local: inverse Y rotation
    const lx = dx * p.c - dz * p.s;
    const lz = dx * p.s + dz * p.c;
    return Math.abs(lx) <= p.hx + r && Math.abs(y - p.cy) <= p.hy + r && Math.abs(lz) <= p.hz + r;
  }
  if (p.type === 1) {
    const px = x - p.ax;
    const py = y - p.ay;
    const pz = z - p.az;
    let t = (px * p.dx + py * p.dy + pz * p.dz) / p.l2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = px - p.dx * t;
    const qy = py - p.dy * t;
    const qz = pz - p.dz * t;
    const rr = p.radius + r;
    return qx * qx + qy * qy + qz * qz <= rr * rr;
  }
  if (p.type === 2) {
    if (y < p.y0 - r || y > p.y1 + r) return false;
    const t = p.y1 > p.y0 ? Math.min(Math.max((y - p.y0) / (p.y1 - p.y0), 0), 1) : 0;
    const rad = p.r0 + (p.r1 - p.r0) * t + r;
    const dx = x - p.cx;
    const dz = z - p.cz;
    return dx * dx + dz * dz <= rad * rad;
  }
  return false;
}

function primBounds(p) {
  if (p.type === 0) {
    const ex = Math.abs(p.c) * p.hx + Math.abs(p.s) * p.hz;
    const ez = Math.abs(p.s) * p.hx + Math.abs(p.c) * p.hz;
    return [p.cx - ex, p.cy - p.hy, p.cz - ez, p.cx + ex, p.cy + p.hy, p.cz + ez];
  }
  if (p.type === 1) {
    const r = p.radius;
    const bx = p.ax + p.dx;
    const by = p.ay + p.dy;
    const bz = p.az + p.dz;
    return [Math.min(p.ax, bx) - r, Math.min(p.ay, by) - r, Math.min(p.az, bz) - r, Math.max(p.ax, bx) + r, Math.max(p.ay, by) + r, Math.max(p.az, bz) + r];
  }
  const r = Math.max(p.r0, p.r1);
  return [p.cx - r, p.y0, p.cz - r, p.cx + r, p.y1, p.cz + r];
}

/**
 * A set of primitives with an XZ grid for fast queries.
 */
export class ShapeSet {
  constructor(prims = [], cell = 60) {
    this.prims = [];
    this.bounds = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    this.cell = cell;
    this.grid = null;
    this.custom = [];
    for (const p of prims) this.add(p);
  }

  add(p) {
    this.prims.push(p);
    const b = primBounds(p);
    p._b = b;
    for (let i = 0; i < 3; i++) this.bounds[i] = Math.min(this.bounds[i], b[i]);
    for (let i = 3; i < 6; i++) this.bounds[i] = Math.max(this.bounds[i], b[i]);
    this.grid = null;
    return this;
  }

  /** Adds a custom analytic test: { bounds: [x0,y0,z0,x1,y1,z1], test(x,y,z,r) -> bool }. */
  addCustom(c) {
    this.custom.push(c);
    for (let i = 0; i < 3; i++) this.bounds[i] = Math.min(this.bounds[i], c.bounds[i]);
    for (let i = 3; i < 6; i++) this.bounds[i] = Math.max(this.bounds[i], c.bounds[i]);
    return this;
  }

  _buildGrid() {
    const [x0, , z0, x1, , z1] = this.bounds;
    const c = this.cell;
    const nx = Math.max(1, Math.ceil((x1 - x0) / c));
    const nz = Math.max(1, Math.ceil((z1 - z0) / c));
    const cells = new Array(nx * nz);
    for (let i = 0; i < cells.length; i++) cells[i] = [];
    for (const p of this.prims) {
      const b = p._b;
      const i0 = Math.max(0, Math.floor((b[0] - x0) / c) - 1);
      const i1 = Math.min(nx - 1, Math.floor((b[3] - x0) / c) + 1);
      const k0 = Math.max(0, Math.floor((b[2] - z0) / c) - 1);
      const k1 = Math.min(nz - 1, Math.floor((b[5] - z0) / c) + 1);
      for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) cells[k * nx + i].push(p);
    }
    this.grid = { x0, z0, nx, nz, cells };
  }

  /** True when a sphere (x, y, z, r) touches anything in the set. */
  test(x, y, z, r) {
    const b = this.bounds;
    if (x < b[0] - r || x > b[3] + r || y < b[1] - r || y > b[4] + r || z < b[2] - r || z > b[5] + r) return false;
    for (let i = 0; i < this.custom.length; i++) {
      const c = this.custom[i];
      const cb = c.bounds;
      if (x < cb[0] - r || x > cb[3] + r || y < cb[1] - r || y > cb[4] + r || z < cb[2] - r || z > cb[5] + r) continue;
      if (c.test(x, y, z, r)) return true;
    }
    const prims = this.prims;
    if (prims.length <= 12) {
      for (let i = 0; i < prims.length; i++) if (hitPrim(prims[i], x, y, z, r)) return true;
      return false;
    }
    if (!this.grid) this._buildGrid();
    const g = this.grid;
    const i = Math.floor((x - g.x0) / this.cell);
    const k = Math.floor((z - g.z0) / this.cell);
    if (i < 0 || k < 0 || i >= g.nx || k >= g.nz) return false;
    const list = g.cells[k * g.nx + i];
    for (let n = 0; n < list.length; n++) if (hitPrim(list[n], x, y, z, r)) return true;
    return false;
  }
}

/**
 * Deck along a polyline centreline: |lateral| <= halfWidth and
 * roadY(S) - below <= y <= roadY(S) + above, S = arc length along the line.
 * @param {{x:number,z:number}[]} line
 * @param {(S:number)=>number} roadY
 */
export function deckTest(line, halfWidth, roadY, below, above, { cell = 150 } = {}) {
  const belowFn = typeof below === 'function' ? below : null;
  const aboveFn = typeof above === 'function' ? above : null;
  const segs = [];
  let S = 0;
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i];
    const b = line[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    if (len < 1e-6) continue;
    segs.push({ ax: a.x, az: a.z, ux: dx / len, uz: dz / len, len, s0: S });
    S += len;
  }
  let minY = Infinity;
  let maxY = -Infinity;
  for (let s = 0; s <= S; s += 5) {
    const y = roadY(s);
    minY = Math.min(minY, y - (belowFn ? belowFn(s) : below));
    maxY = Math.max(maxY, y + (aboveFn ? aboveFn(s) : above));
  }
  let x0 = Infinity;
  let z0 = Infinity;
  let x1 = -Infinity;
  let z1 = -Infinity;
  for (const p of line) {
    x0 = Math.min(x0, p.x - halfWidth);
    x1 = Math.max(x1, p.x + halfWidth);
    z0 = Math.min(z0, p.z - halfWidth);
    z1 = Math.max(z1, p.z + halfWidth);
  }
  // grid of candidate segments
  const nx = Math.max(1, Math.ceil((x1 - x0) / cell));
  const nz = Math.max(1, Math.ceil((z1 - z0) / cell));
  const cells = Array.from({ length: nx * nz }, () => []);
  for (const sg of segs) {
    const n = Math.ceil(sg.len / (cell * 0.5)) + 1;
    const seen = new Set();
    for (let k = 0; k <= n; k++) {
      const t = (k / n) * sg.len;
      const px = sg.ax + sg.ux * t;
      const pz = sg.az + sg.uz * t;
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++) {
          const i = Math.floor((px - x0) / cell) + dx;
          const j = Math.floor((pz - z0) / cell) + dz;
          if (i < 0 || j < 0 || i >= nx || j >= nz) continue;
          const id = j * nx + i;
          if (seen.has(id)) continue;
          seen.add(id);
          cells[id].push(sg);
        }
    }
  }
  return {
    bounds: [x0, minY, z0, x1, maxY, z1],
    length: S,
    test(x, y, z, r) {
      const i = Math.floor((x - x0) / cell);
      const j = Math.floor((z - z0) / cell);
      if (i < 0 || j < 0 || i >= nx || j >= nz) return false;
      const list = cells[j * nx + i];
      for (let n = 0; n < list.length; n++) {
        const sg = list[n];
        const px = x - sg.ax;
        const pz = z - sg.az;
        const along = px * sg.ux + pz * sg.uz;
        if (along < -r || along > sg.len + r) continue;
        const lat = -px * sg.uz + pz * sg.ux;
        if (Math.abs(lat) > halfWidth + r) continue;
        const st = sg.s0 + Math.min(Math.max(along, 0), sg.len);
        const ry = roadY(st);
        const lo = ry - (belowFn ? belowFn(st) : below) - r;
        const hi = ry + (aboveFn ? aboveFn(st) : above) + r;
        if (y >= lo && y <= hi) return true;
      }
      return false;
    },
  };
}

/**
 * Registers an obstacle provider on the world: one landmark = one provider.
 * @returns {{name:string, label:string, test:Function, remove:Function}}
 */
export function registerObstacle(world, id, label, shapeSet) {
  const hit = Object.freeze({ name: id, label });
  const provider = {
    name: id,
    label,
    shapes: shapeSet,
    test(x, y, z, r) {
      return shapeSet.test(x, y, z, r) ? hit : null;
    },
  };
  const remove = world?.addObstacle ? world.addObstacle(provider) : () => {};
  provider.remove = remove;
  return provider;
}
