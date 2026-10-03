// Solid airport things for ctx.world.addObstacle() (pure JS, unit-tested in Node).
//
// Primitives: oriented boxes, vertical cylinders and extruded polygons, bucketed in a uniform
// 64 m grid. test() rejects anything above the tallest primitive first, then checks the few
// primitives of the cells the sphere touches — allocation-free, ~0.1–1 µs per query.

const CELL = 64;

/**
 * Collects primitives, then build() returns the provider.
 * Every add*() takes `hit` = { name, label? } (returned by test(), never copied).
 */
export function createObstacleSet(name = 'airport') {
  const prims = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let top = -Infinity;

  function bound(p, x0, x1, z0, z1) {
    p.x0 = x0;
    p.x1 = x1;
    p.z0 = z0;
    p.z1 = z1;
    minX = Math.min(minX, x0);
    maxX = Math.max(maxX, x1);
    minZ = Math.min(minZ, z0);
    maxZ = Math.max(maxZ, z1);
    top = Math.max(top, p.y1);
    prims.push(p);
    return p;
  }

  const api = {
    prims,
    /** Oriented box: centre (cx, cz), length along heading dir (dx, dz) = 2*hl, width 2*hw, y0..y1. */
    addBox(cx, cz, dx, dz, hl, hw, y0, y1, hit) {
      const l = Math.hypot(dx, dz) || 1;
      dx /= l;
      dz /= l;
      const ex = Math.abs(dx) * hl + Math.abs(dz) * hw;
      const ez = Math.abs(dz) * hl + Math.abs(dx) * hw;
      return bound({ kind: 0, cx, cz, dx, dz, hl, hw, y0, y1, hit }, cx - ex, cx + ex, cz - ez, cz + ez);
    },
    /** Box spanning segment (ax, az)→(bx, bz) with half-width hw. */
    addSegment(ax, az, bx, bz, hw, y0, y1, hit) {
      const len = Math.hypot(bx - ax, bz - az);
      return api.addBox((ax + bx) / 2, (az + bz) / 2, bx - ax, bz - az, len / 2, hw, y0, y1, hit);
    },
    /** Vertical cylinder. */
    addCylinder(cx, cz, radius, y0, y1, hit) {
      return bound({ kind: 1, cx, cz, r: radius, y0, y1, hit }, cx - radius, cx + radius, cz - radius, cz + radius);
    },
    /** Extruded polygon: ring = flat [x0, z0, x1, z1, …]. */
    addPolygon(ring, y0, y1, hit) {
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
      return bound({ kind: 2, ring: Float64Array.from(ring), y0, y1, hit }, x0, x1, z0, z1);
    },
    build() {
      if (!prims.length) return { name, test: () => null, prims, top: 0 };
      const gx0 = Math.floor(minX / CELL);
      const gz0 = Math.floor(minZ / CELL);
      const cols = Math.floor(maxX / CELL) - gx0 + 1;
      const rows = Math.floor(maxZ / CELL) - gz0 + 1;
      const cells = new Array(cols * rows).fill(null);
      prims.forEach((p) => {
        for (let r = Math.floor(p.z0 / CELL) - gz0; r <= Math.floor(p.z1 / CELL) - gz0; r++) {
          for (let c = Math.floor(p.x0 / CELL) - gx0; c <= Math.floor(p.x1 / CELL) - gx0; c++) {
            const k = r * cols + c;
            (cells[k] ??= []).push(p);
          }
        }
      });

      function testPrim(p, x, y, z, r) {
        if (y + r < p.y0 || y - r > p.y1) return false;
        if (x + r < p.x0 || x - r > p.x1 || z + r < p.z0 || z - r > p.z1) return false;
        if (p.kind === 0) {
          const px = x - p.cx;
          const pz = z - p.cz;
          const a = px * p.dx + pz * p.dz;
          const c = pz * p.dx - px * p.dz;
          const qa = Math.max(Math.abs(a) - p.hl, 0);
          const qc = Math.max(Math.abs(c) - p.hw, 0);
          const qy = y < p.y0 ? p.y0 - y : y > p.y1 ? y - p.y1 : 0;
          return qa * qa + qc * qc + qy * qy <= r * r;
        }
        if (p.kind === 1) {
          const dx = x - p.cx;
          const dz = z - p.cz;
          const qh = Math.max(Math.hypot(dx, dz) - p.r, 0);
          const qy = y < p.y0 ? p.y0 - y : y > p.y1 ? y - p.y1 : 0;
          return qh * qh + qy * qy <= r * r;
        }
        // polygon: inside (even-odd) or within r of an edge (horizontal distance, conservative in y)
        const ring = p.ring;
        const n = ring.length;
        let inside = false;
        let d2 = Infinity;
        for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
          const xi = ring[i];
          const zi = ring[i + 1];
          const xj = ring[j];
          const zj = ring[j + 1];
          if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
          const ex = xj - xi;
          const ez = zj - zi;
          const t = Math.min(Math.max(((x - xi) * ex + (z - zi) * ez) / (ex * ex + ez * ez || 1), 0), 1);
          const qx = xi + ex * t - x;
          const qz = zi + ez * t - z;
          const dd = qx * qx + qz * qz;
          if (dd < d2) d2 = dd;
        }
        if (inside) return true;
        return d2 <= r * r;
      }

      return {
        name,
        prims,
        top,
        bounds: { minX, maxX, minZ, maxZ },
        /** @returns {null | {name:string, label?:string}} */
        test(x, y, z, r) {
          if (y - r > top || x + r < minX || x - r > maxX || z + r < minZ || z - r > maxZ) return null;
          const c0 = Math.max(Math.floor((x - r) / CELL) - gx0, 0);
          const c1 = Math.min(Math.floor((x + r) / CELL) - gx0, cols - 1);
          const r0 = Math.max(Math.floor((z - r) / CELL) - gz0, 0);
          const r1 = Math.min(Math.floor((z + r) / CELL) - gz0, rows - 1);
          for (let row = r0; row <= r1; row++) {
            for (let col = c0; col <= c1; col++) {
              const list = cells[row * cols + col];
              if (!list) continue;
              for (let i = 0; i < list.length; i++) if (testPrim(list[i], x, y, z, r)) return list[i].hit;
            }
          }
          return null;
        },
      };
    },
  };
  return api;
}
