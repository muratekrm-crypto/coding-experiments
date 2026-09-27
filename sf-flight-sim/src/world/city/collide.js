// Sphere vs building collision (extruded footprints) for engine.world.addColliderProvider.
// Coverage grid: every building is listed in each 125 m cell its bounding circle overlaps;
// per-cell max roof height gives an O(1) early-out at cruise altitude.

import * as THREE from 'three';

const CELL = 125;

export function createBuildingCollider(engine, excluded) {
  const B = engine.data?.buildings;
  if (!B?.count) return null;
  const minX = -18000, minZ = -18000, cols = Math.ceil(36000 / CELL), rows = cols;
  const counts = new Uint32Array(cols * rows + 1);
  const maxTop = new Float32Array(cols * rows).fill(-1e9);
  const span = (i, fn) => {
    const r = B.radius[i];
    const c0 = Math.max(0, Math.floor((B.cx[i] - r - minX) / CELL)), c1 = Math.min(cols - 1, Math.floor((B.cx[i] + r - minX) / CELL));
    const r0 = Math.max(0, Math.floor((B.cz[i] - r - minZ) / CELL)), r1 = Math.min(rows - 1, Math.floor((B.cz[i] + r - minZ) / CELL));
    for (let y = r0; y <= r1; y++) for (let x = c0; x <= c1; x++) fn(y * cols + x);
  };
  for (let i = 0; i < B.count; i++) {
    if (excluded?.[i]) continue;
    const top = B.baseY[i] + B.height[i];
    span(i, (c) => { counts[c + 1]++; if (top > maxTop[c]) maxTop[c] = top; });
  }
  const start = new Uint32Array(cols * rows + 1);
  for (let k = 0; k < cols * rows; k++) start[k + 1] = start[k] + counts[k + 1];
  const fill = start.slice(0, cols * rows);
  const items = new Uint32Array(start[cols * rows]);
  for (let i = 0; i < B.count; i++) { if (excluded?.[i]) continue; span(i, (c) => { items[fill[c]++] = i; }); }

  const stamp = new Uint32Array(B.count);
  let sid = 0;
  const V = B.verts;

  /** nearest point on the ring to (x,z): returns [dist2, px, pz, nx, nz] via scratch */
  const near = new Float64Array(5);
  function ringNearest(i, x, z) {
    const s = B.ringStart[i], n = B.ringCount[i];
    let best = Infinity;
    for (let k = 0, j = n - 1; k < n; j = k++) {
      const ax = V[2 * (s + j)], az = V[2 * (s + j) + 1], bx = V[2 * (s + k)], bz = V[2 * (s + k) + 1];
      const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
      let t = l2 > 0 ? ((x - ax) * dx + (z - az) * dz) / l2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = ax + dx * t, pz = az + dz * t, d2 = (x - px) * (x - px) + (z - pz) * (z - pz);
      if (d2 < best) {
        best = d2; near[1] = px; near[2] = pz;
        const l = Math.sqrt(l2) || 1; near[3] = dz / l; near[4] = -dx / l;   // outward (positive-area rings)
      }
    }
    near[0] = best;
  }
  function inside(i, x, z) {
    const s = B.ringStart[i], n = B.ringCount[i];
    let c = false;
    for (let k = 0, j = n - 1; k < n; j = k++) {
      const xi = V[2 * (s + k)], zi = V[2 * (s + k) + 1], xj = V[2 * (s + j)], zj = V[2 * (s + j) + 1];
      if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
    }
    return c;
  }

  return function collideBuildings(center, radius) {
    const x = center.x, y = center.y, z = center.z;
    const c0 = Math.max(0, Math.floor((x - radius - minX) / CELL)), c1 = Math.min(cols - 1, Math.floor((x + radius - minX) / CELL));
    const r0 = Math.max(0, Math.floor((z - radius - minZ) / CELL)), r1 = Math.min(rows - 1, Math.floor((z + radius - minZ) / CELL));
    if (c0 > c1 || r0 > r1) return null;
    sid = (sid + 1) >>> 0;
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const cell = r * cols + c;
        if (y - radius > maxTop[cell]) continue;
        for (let k = start[cell]; k < start[cell + 1]; k++) {
          const i = items[k];
          if (stamp[i] === sid) continue;
          stamp[i] = sid;
          const top = B.baseY[i] + B.height[i];
          const bot = B.minHeight[i] > 0.3 ? B.baseY[i] + B.minHeight[i] : -1e9;
          if (y - radius > top || y + radius < bot) continue;
          const dxc = x - B.cx[i], dzc = z - B.cz[i], rr = B.radius[i] + radius;
          if (dxc * dxc + dzc * dzc > rr * rr) continue;
          const inPoly = inside(i, x, z);
          ringNearest(i, x, z);
          const d = Math.sqrt(near[0]);
          if (!inPoly && d > radius) continue;
          // hit: choose the shallowest way out (up through the roof or out through a wall)
          const upDepth = top + radius - y;
          const sideDepth = inPoly ? d + radius : radius - d;
          if (upDepth < sideDepth) {
            return { name: 'building', depth: upDepth, normal: new THREE.Vector3(0, 1, 0), point: new THREE.Vector3(x, top, z) };
          }
          const n = new THREE.Vector3(near[3], 0, near[4]);
          if (!inPoly && d > 1e-6) n.set((x - near[1]) / d, 0, (z - near[2]) / d);
          return { name: 'building', depth: sideDepth, normal: n, point: new THREE.Vector3(near[1], Math.min(y, top), near[2]) };
        }
      }
    }
    return null;
  };
}
