// Decoding of the baked airport geometry (airport-geometry.js): base64 little-endian int16
// decimeters relative to the airport `center`. Pure JS (works in browsers and Node/Vitest).

function b64ToBinary(b64) {
  if (typeof atob === 'function') return atob(b64);
  return Buffer.from(b64, 'base64').toString('binary'); // eslint-disable-line no-undef
}

/**
 * Decodes one packed coordinate list into a Float64Array [x0, z0, x1, z1, …] in local meters.
 * @param {string} b64
 * @param {[number, number]} center
 */
export function decodeCoords(b64, center) {
  const bin = b64ToBinary(b64);
  const n = bin.length >> 1;
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let v = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8);
    if (v >= 32768) v -= 65536;
    out[i] = v / 10 + center[i & 1];
  }
  return out;
}

/** Polygon list [[outerB64, holeB64…], …] -> [[Float64Array ring…], …]. */
export function decodePolygons(list, center) {
  return list.map((rings) => rings.map((r) => decodeCoords(r, center)));
}

/** Signed area of a flat ring [x, z, …] (positive = counter-clockwise in the x/z plane as stored). */
export function ringArea(ring) {
  let a = 0;
  const n = ring.length;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) a += ring[j] * ring[i + 1] - ring[i] * ring[j + 1];
  return a / 2;
}

/** Axis-aligned bounds of a set of rings. */
export function ringsBounds(rings, b = { minX: Infinity, minZ: Infinity, maxX: -Infinity, maxZ: -Infinity }) {
  for (const r of rings) {
    for (let i = 0; i < r.length; i += 2) {
      if (r[i] < b.minX) b.minX = r[i];
      if (r[i] > b.maxX) b.maxX = r[i];
      if (r[i + 1] < b.minZ) b.minZ = r[i + 1];
      if (r[i + 1] > b.maxZ) b.maxZ = r[i + 1];
    }
  }
  return b;
}

/** Cumulative arc lengths of a flat polyline [x, z, …]. */
export function polylineLengths(pts) {
  const n = pts.length >> 1;
  const out = new Float64Array(n);
  for (let i = 1; i < n; i++) {
    out[i] = out[i - 1] + Math.hypot(pts[2 * i] - pts[2 * i - 2], pts[2 * i + 1] - pts[2 * i - 1]);
  }
  return out;
}

/**
 * Points every `spacing` meters along a polyline (plus both ends when `ends`), with tangent.
 * Calls fn(x, z, tx, tz, s) — tx/tz unit tangent, s arc length.
 */
export function walkPolyline(pts, spacing, fn, { ends = true, offset = 0 } = {}) {
  const lens = polylineLengths(pts);
  const total = lens[lens.length - 1];
  if (!(total > 0)) return;
  const count = Math.max(1, Math.round((total - offset) / spacing));
  const step = (total - offset) / count;
  let seg = 1;
  const first = ends ? 0 : 1;
  const last = ends ? count : count - 1;
  for (let k = first; k <= last; k++) {
    const s = offset + k * step;
    while (seg < lens.length - 1 && lens[seg] < s) seg++;
    const l0 = lens[seg - 1];
    const l1 = lens[seg];
    const f = l1 > l0 ? Math.min(Math.max((s - l0) / (l1 - l0), 0), 1) : 0;
    const x0 = pts[2 * seg - 2];
    const z0 = pts[2 * seg - 1];
    const x1 = pts[2 * seg];
    const z1 = pts[2 * seg + 1];
    const L = Math.hypot(x1 - x0, z1 - z0) || 1;
    fn(x0 + (x1 - x0) * f, z0 + (z1 - z0) * f, (x1 - x0) / L, (z1 - z0) / L, s);
  }
}
