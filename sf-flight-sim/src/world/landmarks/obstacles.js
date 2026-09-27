// Collision primitives for the landmarks (bridge towers, decks, cables, suspenders, towers…),
// indexed in a uniform grid so ctx.world.collide() stays cheap at physics rate.
//
//   const set = new ObstacleSet();
//   set.obox('Golden Gate Bridge', center, ax, ay, az, hx, hy, hz); // oriented box (orthonormal axes)
//   set.capsule('Golden Gate Bridge', a, b, radius);                // cables, suspenders, braces
//   set.vcyl('Coit Tower', x, z, r, y0, y1);                        // vertical cylinder
//   set.finalize();  set.test(x, y, z, r) -> null | { name }

const BOX = 0;
const CAPSULE = 1;
const VCYL = 2;

export class ObstacleSet {
  constructor(cellSize = 60) {
    this.cellSize = cellSize;
    this.prims = [];
    this.hits = new Map();
    this.grid = null;
  }

  _hit(name) {
    let h = this.hits.get(name);
    if (!h) this.hits.set(name, (h = Object.freeze({ name })));
    return h;
  }

  /** Oriented box: centre c {x,y,z}, orthonormal axes ax/ay/az {x,y,z}, half extents. */
  obox(name, c, ax, ay, az, hx, hy, hz) {
    const ex = Math.abs(ax.x) * hx + Math.abs(ay.x) * hy + Math.abs(az.x) * hz;
    const ey = Math.abs(ax.y) * hx + Math.abs(ay.y) * hy + Math.abs(az.y) * hz;
    const ez = Math.abs(ax.z) * hx + Math.abs(ay.z) * hy + Math.abs(az.z) * hz;
    this.prims.push({
      type: BOX,
      hit: this._hit(name),
      c: [c.x, c.y, c.z],
      a: [ax.x, ax.y, ax.z, ay.x, ay.y, ay.z, az.x, az.y, az.z],
      h: [hx, hy, hz],
      min: [c.x - ex, c.y - ey, c.z - ez],
      max: [c.x + ex, c.y + ey, c.z + ez],
    });
  }

  /** Axis-aligned box helper with an optional yaw (radians, about +Y). */
  box(name, cx, cy, cz, sx, sy, sz, yaw = 0) {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    // three.js rotation about Y: x' = x cos + z sin, z' = -x sin + z cos
    this.obox(name, { x: cx, y: cy, z: cz }, { x: c, y: 0, z: -s }, { x: 0, y: 1, z: 0 }, { x: s, y: 0, z: c }, sx / 2, sy / 2, sz / 2);
  }

  /** Box along a segment a→b (length axis), with width w (horizontal) and height h. */
  beam(name, a, b, w, h) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    const L = Math.hypot(dx, dy, dz) || 1e-6;
    const ax = { x: dx / L, y: dy / L, z: dz / L };
    // lateral = normalize(up x ax), vertical = ax x lateral
    let lx = -ax.z;
    let lz = ax.x;
    let ll = Math.hypot(lx, lz);
    if (ll < 1e-6) {
      lx = 1;
      lz = 0;
      ll = 1;
    }
    const lat = { x: lx / ll, y: 0, z: lz / ll };
    const up = {
      x: ax.y * lat.z - ax.z * lat.y,
      y: ax.z * lat.x - ax.x * lat.z,
      z: ax.x * lat.y - ax.y * lat.x,
    };
    this.obox(name, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 }, ax, up, lat, L / 2, h / 2, w / 2);
  }

  capsule(name, a, b, r) {
    this.prims.push({
      type: CAPSULE,
      hit: this._hit(name),
      a: [a.x, a.y, a.z],
      b: [b.x, b.y, b.z],
      r,
      min: [Math.min(a.x, b.x) - r, Math.min(a.y, b.y) - r, Math.min(a.z, b.z) - r],
      max: [Math.max(a.x, b.x) + r, Math.max(a.y, b.y) + r, Math.max(a.z, b.z) + r],
    });
  }

  /** Chain of capsules through the points. */
  polyline(name, pts, r) {
    for (let i = 1; i < pts.length; i++) this.capsule(name, pts[i - 1], pts[i], r);
  }

  vcyl(name, x, z, r, y0, y1) {
    this.prims.push({
      type: VCYL,
      hit: this._hit(name),
      x,
      z,
      r,
      y0,
      y1,
      min: [x - r, y0, z - r],
      max: [x + r, y1, z + r],
    });
  }

  finalize() {
    const P = this.prims;
    if (!P.length) return this;
    let minX = Infinity;
    let minZ = Infinity;
    let maxX = -Infinity;
    let maxZ = -Infinity;
    let maxY = -Infinity;
    for (const p of P) {
      minX = Math.min(minX, p.min[0]);
      minZ = Math.min(minZ, p.min[2]);
      maxX = Math.max(maxX, p.max[0]);
      maxZ = Math.max(maxZ, p.max[2]);
      maxY = Math.max(maxY, p.max[1]);
    }
    const cs = this.cellSize;
    const nx = Math.max(1, Math.ceil((maxX - minX) / cs) + 1);
    const nz = Math.max(1, Math.ceil((maxZ - minZ) / cs) + 1);
    // sparse grid: Map cellIndex -> prim index list (bridges are long and thin)
    const cells = new Map();
    P.forEach((p, idx) => {
      const a0 = Math.floor((p.min[0] - minX) / cs);
      const a1 = Math.floor((p.max[0] - minX) / cs);
      const b0 = Math.floor((p.min[2] - minZ) / cs);
      const b1 = Math.floor((p.max[2] - minZ) / cs);
      for (let b = b0; b <= b1; b++) {
        for (let a = a0; a <= a1; a++) {
          const k = b * nx + a;
          let l = cells.get(k);
          if (!l) cells.set(k, (l = []));
          l.push(idx);
        }
      }
    });
    this.grid = { minX, minZ, nx, nz, cs, cells, maxY };
    return this;
  }

  test(x, y, z, r) {
    const g = this.grid;
    if (!g || y - r > g.maxY) return null;
    const a0 = Math.max(0, Math.floor((x - r - g.minX) / g.cs));
    const a1 = Math.min(g.nx - 1, Math.floor((x + r - g.minX) / g.cs));
    const b0 = Math.max(0, Math.floor((z - r - g.minZ) / g.cs));
    const b1 = Math.min(g.nz - 1, Math.floor((z + r - g.minZ) / g.cs));
    for (let b = b0; b <= b1; b++) {
      for (let a = a0; a <= a1; a++) {
        const l = g.cells.get(b * g.nx + a);
        if (!l) continue;
        for (let k = 0; k < l.length; k++) {
          const p = this.prims[l[k]];
          if (x + r < p.min[0] || x - r > p.max[0] || y + r < p.min[1] || y - r > p.max[1] || z + r < p.min[2] || z - r > p.max[2]) continue;
          if (hitPrim(p, x, y, z, r)) return p.hit;
        }
      }
    }
    return null;
  }
}

function hitPrim(p, x, y, z, r) {
  if (p.type === BOX) {
    const dx = x - p.c[0];
    const dy = y - p.c[1];
    const dz = z - p.c[2];
    const A = p.a;
    let d2 = 0;
    for (let i = 0; i < 3; i++) {
      const t = dx * A[i * 3] + dy * A[i * 3 + 1] + dz * A[i * 3 + 2];
      const h = p.h[i];
      const e = t > h ? t - h : t < -h ? -h - t : 0;
      d2 += e * e;
    }
    return d2 <= r * r;
  }
  if (p.type === CAPSULE) {
    const [ax, ay, az] = p.a;
    const ux = p.b[0] - ax;
    const uy = p.b[1] - ay;
    const uz = p.b[2] - az;
    const l2 = ux * ux + uy * uy + uz * uz;
    let t = l2 > 0 ? ((x - ax) * ux + (y - ay) * uy + (z - az) * uz) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = ax + ux * t - x;
    const qy = ay + uy * t - y;
    const qz = az + uz * t - z;
    const rr = p.r + r;
    return qx * qx + qy * qy + qz * qz <= rr * rr;
  }
  // VCYL
  const dx = x - p.x;
  const dz = z - p.z;
  const dh = Math.max(0, Math.hypot(dx, dz) - p.r);
  const dy = y < p.y0 ? p.y0 - y : y > p.y1 ? y - p.y1 : 0;
  return dh * dh + dy * dy <= r * r;
}
