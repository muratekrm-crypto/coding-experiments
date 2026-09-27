// Small, allocation-free 2D helpers on the world XZ plane (x east, z south), shared by the city
// modules, their Web Worker and the unit tests. Rings are flat coordinate arrays (xs[], zs[])
// addressed by (start, length) — exactly how src/data/buildings.js and roads.js store polylines.

/**
 * Shoelace sum over a ring: 2 × signed area in the (x, z) plane.
 * NOTE: because +z points south, a ring that runs counter-clockwise on a north-up map gives a
 * NEGATIVE value here. Only the sign relative to the outward-normal formula below matters.
 */
export function ringArea2(xs, zs, start, length) {
  let a = 0;
  const end = start + length;
  for (let i = start, j = end - 1; i < end; j = i++) a += xs[j] * zs[i] - xs[i] * zs[j];
  return a;
}

/** Unsigned area (m²) of a ring. */
export function ringArea(xs, zs, start, length) {
  return Math.abs(ringArea2(xs, zs, start, length)) * 0.5;
}

/**
 * Even-odd point-in-polygon test (ray casting along +x). Works for either winding.
 * The ring may or may not repeat its first vertex at the end.
 */
export function pointInRing(x, z, xs, zs, start, length) {
  let inside = false;
  const end = start + length;
  for (let i = start, j = end - 1; i < end; j = i++) {
    const zi = zs[i];
    const zj = zs[j];
    if (zi > z !== zj > z) {
      const xi = xs[i];
      const xCross = xi + ((z - zi) * (xs[j] - xi)) / (zj - zi);
      if (x < xCross) inside = !inside;
    }
  }
  return inside;
}

/** Squared distance from point (px, pz) to segment (ax, az)-(bx, bz). */
export function distSqPointSegment(px, pz, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz;
  let t = len2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / len2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const ex = ax + t * dx - px;
  const ez = az + t * dz - pz;
  return ex * ex + ez * ez;
}

/** Squared distance from a point to the boundary of a ring. */
export function distSqPointRing(x, z, xs, zs, start, length) {
  let best = Infinity;
  const end = start + length;
  for (let i = start, j = end - 1; i < end; j = i++) {
    const d = distSqPointSegment(x, z, xs[j], zs[j], xs[i], zs[i]);
    if (d < best) best = d;
  }
  return best;
}

/**
 * Does a disc (x, z, r) overlap the polygon? (inside, or within r of its boundary)
 */
export function discOverlapsRing(x, z, r, xs, zs, start, length) {
  if (pointInRing(x, z, xs, zs, start, length)) return true;
  return r > 0 && distSqPointRing(x, z, xs, zs, start, length) <= r * r;
}

/** Point-in-polygon for an array of [x, z] pairs (exclusion polygons, parks…). */
export function pointInPolygon(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const zi = poly[i][1];
    const zj = poly[j][1];
    if (zi > z !== zj > z) {
      const xi = poly[i][0];
      if (x < xi + ((z - zi) * (poly[j][0] - xi)) / (zj - zi)) inside = !inside;
    }
  }
  return inside;
}

/** Axis-aligned bounds of a ring → out {minX, maxX, minZ, maxZ}. */
export function ringBounds(xs, zs, start, length, out = {}) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = start, end = start + length; i < end; i++) {
    const x = xs[i];
    const z = zs[i];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  out.minX = minX;
  out.maxX = maxX;
  out.minZ = minZ;
  out.maxZ = maxZ;
  return out;
}

/** Deterministic 32-bit integer hash (lowbias32). */
export function hash32(n) {
  n = (n ^ (n >>> 16)) >>> 0;
  n = Math.imul(n, 0x7feb352d) >>> 0;
  n = (n ^ (n >>> 15)) >>> 0;
  n = Math.imul(n, 0x846ca68b) >>> 0;
  return (n ^ (n >>> 16)) >>> 0;
}

/** Deterministic float in [0, 1) from integers. */
export function hash01(a, b = 0) {
  return hash32((a * 374761393 + b * 668265263) >>> 0) / 4294967296;
}
