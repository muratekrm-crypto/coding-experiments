// Collision primitives for landmarks (registered with ctx.world.addObstacle).
//
// Each landmark gets one obstacle provider: an AABB early-out, then a uniform 2D grid (XZ) of
// primitive indices so a query only tests the few primitives near the point (≤ ~1 µs typical).
// Primitives (world coordinates, metres):
//   obb       oriented box: centre, half extents (hx along `ax`, hy up, hz along `az`)
//   capsule   segment a–b with radius
//   cyl       vertical cylinder (x, z, radius, y0, y1)
//   row       a regular row of vertical capsules (suspenders): origin, unit axis, spacing, count,
//             y0(i)/y1(i) arrays, radius — tested in O(1) by index
// All tests are allocation-free.

export class ObstacleSet {
  /**
   * @param {string} id stable id (obstacle hit `name`)
   * @param {string} label human-readable English name (crash messages: "Collided with <label>")
   */
  constructor(id, label) {
    this.id = id;
    this.label = label;
    this.prims = [];
    this.hit = { name: id, label };
    this.min = [Infinity, Infinity, Infinity];
    this.max = [-Infinity, -Infinity, -Infinity];
    this.grid = null;
  }

  _grow(x0, y0, z0, x1, y1, z1, p) {
    p.bb = [x0, y0, z0, x1, y1, z1];
    const mn = this.min, mx = this.max;
    if (x0 < mn[0]) mn[0] = x0;
    if (y0 < mn[1]) mn[1] = y0;
    if (z0 < mn[2]) mn[2] = z0;
    if (x1 > mx[0]) mx[0] = x1;
    if (y1 > mx[1]) mx[1] = y1;
    if (z1 > mx[2]) mx[2] = z1;
    this.prims.push(p);
    this.grid = null;
    return p;
  }

  /** Oriented box. ax = unit horizontal axis (x, z) of the box's local x; hy is vertical. */
  obb(cx, cy, cz, hx, hy, hz, axX = 1, axZ = 0) {
    const l = Math.hypot(axX, axZ) || 1;
    axX /= l;
    axZ /= l;
    const ex = Math.abs(axX) * hx + Math.abs(axZ) * hz;
    const ez = Math.abs(axZ) * hx + Math.abs(axX) * hz;
    return this._grow(cx - ex, cy - hy, cz - ez, cx + ex, cy + hy, cz + ez, { t: 0, cx, cy, cz, hx, hy, hz, axX, axZ });
  }

  /** Box between two points along a horizontal-ish centreline with width (across) and y range. */
  obbAlong(x0, z0, x1, z1, halfWidth, y0, y1) {
    const dx = x1 - x0, dz = z1 - z0;
    const L = Math.hypot(dx, dz) || 1e-6;
    return this.obb((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, L / 2, (y1 - y0) / 2, halfWidth, dx / L, dz / L);
  }

  capsule(ax, ay, az, bx, by, bz, r) {
    return this._grow(
      Math.min(ax, bx) - r, Math.min(ay, by) - r, Math.min(az, bz) - r,
      Math.max(ax, bx) + r, Math.max(ay, by) + r, Math.max(az, bz) + r,
      { t: 1, ax, ay, az, dx: bx - ax, dy: by - ay, dz: bz - az, r },
    );
  }

  /** Polyline of capsules (cables). pts: [[x,y,z], …] */
  capsuleChain(pts, r) {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      this.capsule(a[0], a[1], a[2], b[0], b[1], b[2], r);
    }
  }

  cyl(x, z, r, y0, y1) {
    return this._grow(x - r, y0, z - r, x + r, y1, z + r, { t: 2, x, z, r, y0, y1 });
  }

  /**
   * Row of vertical capsules at origin + i·spacing·axis (i = 0..n-1), each from y0[i] to y1[i].
   * Split long rows into chunks so the grid stays tight.
   */
  row(ox, oz, axX, axZ, spacing, y0, y1, r) {
    const n = y0.length;
    const l = Math.hypot(axX, axZ) || 1;
    axX /= l;
    axZ /= l;
    let ymin = Infinity, ymax = -Infinity;
    for (let i = 0; i < n; i++) {
      ymin = Math.min(ymin, y0[i]);
      ymax = Math.max(ymax, y1[i]);
    }
    const ex = ox + axX * spacing * (n - 1), ez = oz + axZ * spacing * (n - 1);
    return this._grow(
      Math.min(ox, ex) - r, ymin, Math.min(oz, ez) - r, Math.max(ox, ex) + r, ymax, Math.max(oz, ez) + r,
      { t: 3, ox, oz, axX, axZ, spacing, n, y0, y1, r },
    );
  }

  /** Builds the XZ grid (call after adding primitives; done lazily on first query). */
  build(cell = 40) {
    const [x0, , z0] = this.min;
    const [x1, , z1] = this.max;
    const nx = Math.max(1, Math.min(512, Math.ceil((x1 - x0) / cell)));
    const nz = Math.max(1, Math.min(512, Math.ceil((z1 - z0) / cell)));
    const cx = (x1 - x0) / nx || 1, cz = (z1 - z0) / nz || 1;
    const cells = Array.from({ length: nx * nz }, () => []);
    this.prims.forEach((p, idx) => {
      const [a, , c, b, , d] = p.bb;
      const i0 = Math.max(0, Math.floor((a - x0) / cx)), i1 = Math.min(nx - 1, Math.floor((b - x0) / cx));
      const j0 = Math.max(0, Math.floor((c - z0) / cz)), j1 = Math.min(nz - 1, Math.floor((d - z0) / cz));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) cells[j * nx + i].push(idx);
    });
    this.grid = { x0, z0, nx, nz, cx, cz, cells: cells.map((c) => Int32Array.from(c)) };
    return this;
  }

  /** world.addObstacle provider test. Returns this.hit or null. Never throws, no allocation. */
  test(x, y, z, r = 0) {
    const mn = this.min, mx = this.max;
    if (x < mn[0] - r || x > mx[0] + r || y < mn[1] - r || y > mx[1] + r || z < mn[2] - r || z > mx[2] + r) return null;
    if (!this.grid) this.build();
    const g = this.grid;
    // the sphere may straddle cells: test the cells overlapped by its footprint (usually 1–4)
    const i0 = Math.max(0, Math.floor((x - r - g.x0) / g.cx)), i1 = Math.min(g.nx - 1, Math.floor((x + r - g.x0) / g.cx));
    const j0 = Math.max(0, Math.floor((z - r - g.z0) / g.cz)), j1 = Math.min(g.nz - 1, Math.floor((z + r - g.z0) / g.cz));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const cell = g.cells[j * g.nx + i];
        for (let k = 0; k < cell.length; k++) {
          if (testPrim(this.prims[cell[k]], x, y, z, r)) return this.hit;
        }
      }
    }
    return null;
  }

  /** The provider object for ctx.world.addObstacle. */
  provider() {
    return { name: this.id, label: this.label, test: (x, y, z, r) => this.test(x, y, z, r) };
  }
}

function testPrim(p, x, y, z, r) {
  const b = p.bb;
  if (x < b[0] - r || x > b[3] + r || y < b[1] - r || y > b[4] + r || z < b[2] - r || z > b[5] + r) return false;
  switch (p.t) {
    case 0: {
      // OBB: local coordinates
      const dx = x - p.cx, dy = y - p.cy, dz = z - p.cz;
      const lx = dx * p.axX + dz * p.axZ;
      const lz = -dx * p.axZ + dz * p.axX;
      const qx = Math.max(Math.abs(lx) - p.hx, 0);
      const qy = Math.max(Math.abs(dy) - p.hy, 0);
      const qz = Math.max(Math.abs(lz) - p.hz, 0);
      return qx * qx + qy * qy + qz * qz <= r * r;
    }
    case 1: {
      const px = x - p.ax, py = y - p.ay, pz = z - p.az;
      const dd = p.dx * p.dx + p.dy * p.dy + p.dz * p.dz;
      let t = dd > 0 ? (px * p.dx + py * p.dy + pz * p.dz) / dd : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = px - p.dx * t, ey = py - p.dy * t, ez = pz - p.dz * t;
      const rr = p.r + r;
      return ex * ex + ey * ey + ez * ez <= rr * rr;
    }
    case 2: {
      const dx = x - p.x, dz = z - p.z;
      const rr = p.r + r;
      if (dx * dx + dz * dz > rr * rr) return false;
      return y >= p.y0 - r && y <= p.y1 + r;
    }
    case 3: {
      const dx = x - p.ox, dz = z - p.oz;
      const s = dx * p.axX + dz * p.axZ;
      const lat = -dx * p.axZ + dz * p.axX;
      const rr = p.r + r;
      if (Math.abs(lat) > rr) return false;
      const i0 = Math.max(0, Math.floor((s - rr) / p.spacing)), i1 = Math.min(p.n - 1, Math.ceil((s + rr) / p.spacing));
      for (let i = i0; i <= i1; i++) {
        const ds = s - i * p.spacing;
        if (ds * ds + lat * lat > rr * rr) continue;
        if (y >= p.y0[i] - r && y <= p.y1[i] + r) return true;
      }
      return false;
    }
    default:
      return false;
  }
}
