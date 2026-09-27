// Small 2D polygon helpers shared by the city builder, the obstacle grid and the landmarks.
// Polygons are stored as flat coordinate arrays (xs[], zs[]) addressed by (start, n) so the
// hot paths never allocate. Coordinates are local metres (x east, z south).

/** Signed area in the (x, z) plane (shoelace). Positive = counter-clockwise when x → right, z → up. */
export function signedArea(xs, zs, start, n) {
  let a = 0;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    a += xs[start + j] * zs[start + i] - xs[start + i] * zs[start + j];
  }
  return a * 0.5;
}

/** Even-odd point-in-polygon test (ring need not be closed). */
export function pointInPolygon(x, z, xs, zs, start, n) {
  let inside = false;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = xs[start + i];
    const zi = zs[start + i];
    const xj = xs[start + j];
    const zj = zs[start + j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** Squared distance from (x, z) to the segment (ax, az)-(bx, bz). */
export function distToSegment2(x, z, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const l2 = dx * dx + dz * dz;
  let t = l2 > 0 ? ((x - ax) * dx + (z - az) * dz) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const px = ax + t * dx - x;
  const pz = az + t * dz - z;
  return px * px + pz * pz;
}

/** Squared distance from (x, z) to the polygon outline (0 on the edge). */
export function distToPolygonEdges2(x, z, xs, zs, start, n) {
  let best = Infinity;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const d = distToSegment2(x, z, xs[start + j], zs[start + j], xs[start + i], zs[start + i]);
    if (d < best) best = d;
  }
  return best;
}

/** True if a circle (x, z, r) overlaps the polygon (inside or touching an edge). */
export function circleHitsPolygon(x, z, r, xs, zs, start, n) {
  if (pointInPolygon(x, z, xs, zs, start, n)) return true;
  return r > 0 && distToPolygonEdges2(x, z, xs, zs, start, n) <= r * r;
}

/** Point-in-polygon for an array of [x, z] pairs (convenience, not for hot loops). */
export function pointInPoly2(x, z, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i];
    const [xj, zj] = pts[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
