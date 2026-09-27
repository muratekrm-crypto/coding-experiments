// Collision provider for the airport structures (ctx.world.addObstacle): vertical cylinders, oriented
// boxes and polygon prisms, bucketed in a 64 m grid. test() is allocation-free; a quick altitude
// reject makes it ~free for aircraft in flight.

const CELL = 64;

/**
 * @param {string} name provider name
 * @param {object[]} shapes {kind:'cyl', x, z, r, y0, y1} | {kind:'obox', cx, cz, dx, dz, hl, hw, y0, y1}
 *                          | {kind:'poly', ring:[[x,z]…], y0, y1}; each with name + label
 */
export function createObstacleProvider(name, shapes) {
  let minX = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxZ = -Infinity;
  let maxY = -Infinity;
  const boxes = shapes.map((s) => {
    let b;
    if (s.kind === 'cyl') b = [s.x - s.r, s.z - s.r, s.x + s.r, s.z + s.r];
    else if (s.kind === 'obox') {
      const ex = Math.abs(s.dx) * s.hl + Math.abs(s.dz) * s.hw;
      const ez = Math.abs(s.dz) * s.hl + Math.abs(s.dx) * s.hw;
      b = [s.cx - ex, s.cz - ez, s.cx + ex, s.cz + ez];
    } else {
      b = [Infinity, Infinity, -Infinity, -Infinity];
      for (const [x, z] of s.ring) {
        b[0] = Math.min(b[0], x);
        b[1] = Math.min(b[1], z);
        b[2] = Math.max(b[2], x);
        b[3] = Math.max(b[3], z);
      }
    }
    minX = Math.min(minX, b[0]);
    minZ = Math.min(minZ, b[1]);
    maxX = Math.max(maxX, b[2]);
    maxZ = Math.max(maxZ, b[3]);
    maxY = Math.max(maxY, s.y1);
    s.hit = Object.freeze({ name: s.name, label: s.label });
    return b;
  });
  const PAD = 30; // max query radius handled by the grid padding
  minX -= PAD;
  minZ -= PAD;
  const nx = Math.max(1, Math.ceil((maxX + PAD - minX) / CELL));
  const nz = Math.max(1, Math.ceil((maxZ + PAD - minZ) / CELL));
  const cells = Array.from({ length: nx * nz }, () => []);
  shapes.forEach((s, i) => {
    const b = boxes[i];
    const i0 = Math.max(0, Math.floor((b[0] - PAD - minX) / CELL));
    const i1 = Math.min(nx - 1, Math.floor((b[2] + PAD - minX) / CELL));
    const j0 = Math.max(0, Math.floor((b[1] - PAD - minZ) / CELL));
    const j1 = Math.min(nz - 1, Math.floor((b[3] + PAD - minZ) / CELL));
    for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) cells[j * nx + k].push(s);
  });

  function hitShape(s, x, y, z, r) {
    if (y + r < s.y0 || y - r > s.y1) return false;
    if (s.kind === 'cyl') {
      const dx = x - s.x;
      const dz = z - s.z;
      const rr = s.r + r;
      return dx * dx + dz * dz <= rr * rr;
    }
    if (s.kind === 'obox') {
      const px = x - s.cx;
      const pz = z - s.cz;
      const a = Math.abs(px * s.dx + pz * s.dz) - s.hl;
      const b = Math.abs(-px * s.dz + pz * s.dx) - s.hw;
      if (a > r || b > r) return false;
      if (a <= 0 || b <= 0) return true;
      return a * a + b * b <= r * r;
    }
    // polygon prism: inside, or within r of an edge
    const ring = s.ring;
    let inside = false;
    let d2min = Infinity;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0];
      const zi = ring[i][1];
      const xj = ring[j][0];
      const zj = ring[j][1];
      if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
      const ex = xj - xi;
      const ez = zj - zi;
      const t = Math.max(0, Math.min(1, ((x - xi) * ex + (z - zi) * ez) / (ex * ex + ez * ez || 1)));
      const qx = xi + ex * t - x;
      const qz = zi + ez * t - z;
      d2min = Math.min(d2min, qx * qx + qz * qz);
    }
    return inside || d2min <= r * r;
  }

  return {
    name,
    shapes,
    maxHeight: maxY,
    /** @returns {null | {name:string, label?:string}} */
    test(x, y, z, r) {
      if (y - r > maxY) return null;
      const i = Math.floor((x - minX) / CELL);
      const j = Math.floor((z - minZ) / CELL);
      if (i < 0 || j < 0 || i >= nx || j >= nz) return null;
      const list = cells[j * nx + i];
      for (let k = 0; k < list.length; k++) {
        if (hitShape(list[k], x, y, z, Math.min(r, PAD))) return list[k].hit;
      }
      return null;
    },
  };
}
