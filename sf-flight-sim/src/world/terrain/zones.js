// Polygon rasterisation helpers for the airport flatten zones (pure JS, Node + worker friendly).
//
// The naive approach (signed distance to every polygon edge for every texel of the zone's box) costs
// ~45 M edge tests for SFO on the 10 m grid. Here the inside test is a per-row crossing sweep and the
// distance only looks at the edges bucketed into the texel's cell, which is ~20x faster.

/**
 * Signed distance (m) from (x, z) to a polygon [[x, z], …]: negative inside.
 * @param {number[][]} poly
 */
export function polygonSignedDistance(poly, x, z) {
  let inside = false;
  let best = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const ax = poly[j][0];
    const az = poly[j][1];
    const bx = poly[i][0];
    const bz = poly[i][1];
    if (bz > z !== az > z && x < ((ax - bx) * (z - bz)) / (az - bz) + bx) inside = !inside;
    const ex = bx - ax;
    const ez = bz - az;
    const l2 = ex * ex + ez * ez;
    let t = l2 > 0 ? ((x - ax) * ex + (z - az) * ez) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const dx = ax + ex * t - x;
    const dz = az + ez * t - z;
    const d2 = dx * dx + dz * dz;
    if (d2 < best) best = d2;
  }
  const d = Math.sqrt(best);
  return inside ? -d : d;
}

/** Axis-aligned box of a polygon, padded. */
export function polygonBox(poly, pad = 0) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const [x, z] of poly) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  return { minX: minX - pad, maxX: maxX + pad, minZ: minZ - pad, maxZ: maxZ + pad };
}

/**
 * Visits every texel (cell centre) of a raster that lies inside the polygon or within `maxDist` of it.
 * fn(i, j, d): d < 0 inside (value -1, no distance computed), else the distance to the outline (< maxDist).
 * @param {number[][]} poly [[x, z], …]
 * @param {{x0:number, z0:number, dx:number, dz:number, W:number, H:number}} r raster: texel (i, j)
 *   centre at (x0 + (i + 0.5) dx, z0 + (j + 0.5) dz)
 * @param {number} maxDist metres
 * @param {(i:number, j:number, d:number) => void} fn
 */
export function rasterizePolygon(poly, r, maxDist, fn) {
  const n = poly.length;
  if (n < 3) return;
  const box = polygonBox(poly, maxDist);
  const i0 = Math.max(0, Math.floor((box.minX - r.x0) / r.dx - 0.5));
  const i1 = Math.min(r.W - 1, Math.ceil((box.maxX - r.x0) / r.dx - 0.5));
  const j0 = Math.max(0, Math.floor((box.minZ - r.z0) / r.dz - 0.5));
  const j1 = Math.min(r.H - 1, Math.ceil((box.maxZ - r.z0) / r.dz - 0.5));
  if (i0 > i1 || j0 > j1) return;
  const ax = new Float64Array(n);
  const az = new Float64Array(n);
  const bx = new Float64Array(n);
  const bz = new Float64Array(n);
  for (let k = 0, p = n - 1; k < n; p = k++) {
    ax[k] = poly[p][0];
    az[k] = poly[p][1];
    bx[k] = poly[k][0];
    bz[k] = poly[k][1];
  }
  // edge buckets over the padded box
  const cell = Math.max(maxDist, 4 * Math.max(r.dx, r.dz), 16);
  const cw = Math.max(1, Math.ceil((box.maxX - box.minX) / cell));
  const ch = Math.max(1, Math.ceil((box.maxZ - box.minZ) / cell));
  const buckets = new Array(cw * ch);
  for (let k = 0; k < n; k++) {
    const ex0 = Math.min(ax[k], bx[k]) - maxDist;
    const ex1 = Math.max(ax[k], bx[k]) + maxDist;
    const ez0 = Math.min(az[k], bz[k]) - maxDist;
    const ez1 = Math.max(az[k], bz[k]) + maxDist;
    const c0 = Math.max(0, Math.floor((ex0 - box.minX) / cell));
    const c1 = Math.min(cw - 1, Math.floor((ex1 - box.minX) / cell));
    const r0 = Math.max(0, Math.floor((ez0 - box.minZ) / cell));
    const r1 = Math.min(ch - 1, Math.floor((ez1 - box.minZ) / cell));
    for (let rr = r0; rr <= r1; rr++) {
      for (let cc = c0; cc <= c1; cc++) {
        const b = rr * cw + cc;
        (buckets[b] ??= []).push(k);
      }
    }
  }
  const md2 = maxDist * maxDist;
  const cross = new Float64Array(n + 2);
  for (let j = j0; j <= j1; j++) {
    const z = r.z0 + (j + 0.5) * r.dz;
    // crossings of the row with the outline (even-odd rule)
    let nc = 0;
    for (let k = 0; k < n; k++) {
      if (bz[k] > z !== az[k] > z) cross[nc++] = bx[k] + ((ax[k] - bx[k]) * (z - bz[k])) / (az[k] - bz[k]);
    }
    const cs = cross.subarray(0, nc).sort();
    let ptr = 0;
    const row = Math.min(ch - 1, Math.max(0, Math.floor((z - box.minZ) / cell)));
    for (let i = i0; i <= i1; i++) {
      const x = r.x0 + (i + 0.5) * r.dx;
      while (ptr < nc && cs[ptr] <= x) ptr++;
      if (ptr & 1) {
        fn(i, j, -1);
        continue;
      }
      const col = Math.min(cw - 1, Math.max(0, Math.floor((x - box.minX) / cell)));
      const list = buckets[row * cw + col];
      if (!list) continue;
      let best = md2;
      for (let q = 0; q < list.length; q++) {
        const k = list[q];
        const ex = bx[k] - ax[k];
        const ez = bz[k] - az[k];
        const l2 = ex * ex + ez * ez;
        let t = l2 > 0 ? ((x - ax[k]) * ex + (z - az[k]) * ez) / l2 : 0;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const dx = ax[k] + ex * t - x;
        const dz = az[k] + ez * t - z;
        const d2 = dx * dx + dz * dz;
        if (d2 < best) best = d2;
      }
      if (best < md2) fn(i, j, Math.sqrt(best));
    }
  }
}
