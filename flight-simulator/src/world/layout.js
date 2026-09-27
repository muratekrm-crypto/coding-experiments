// World layout (metres). x = east, z = south, y = up. Headings: 0 = north (-z), 90 = east (+x).
import { fbm, clamp, smoothstep, ridged, lerp } from '../core/util.js';

export const VALLEY = { cx: 6000, cz: -1500, r: 27000 };        // flat-ish valley floor; mountains beyond
export const WORLD_HALF = 62000;                                // terrain extends this far from the valley centre
export const RUNWAY = { x0: -1600, x1: 1600, z: 0, w: 45, heading: 90, elevation: 0 };  // 09/27, 3200 m
export const TAXI_Z = -190;                                     // parallel taxiway centre line
export const APRON = { x0: -950, x1: 520, z0: -560, z1: -290 };
export const CITY = { cx: 13600, cz: -3600, r: 7500, pitch: 150, street: 22, walk: 6 };
export const GROUND_Y = 0.0;

/** ragged outline of the dense city (radius per direction) and how far its suburbs spread */
export const cityEdge = a => CITY.r * (0.82 + 0.36 * fbm(Math.cos(a) * 1.7 + 5, Math.sin(a) * 1.7 + 9, 3));
const LIMIT_TAB = new Float32Array(1441);
for (let i = 0; i <= 1440; i++) { const a = i / 1440 * Math.PI * 2 - Math.PI; LIMIT_TAB[i] = Math.min(cityEdge(a) + 1100, CITY.r + 1750); }
export const cityLimit = a => { const f = ((((a + Math.PI) / (Math.PI * 2)) % 1 + 1) % 1) * 1440, i = Math.floor(f), t = f - i; return LIMIT_TAB[i] + (LIMIT_TAB[Math.min(i + 1, 1440)] - LIMIT_TAB[i]) * t; };
export function cityDist(x, z) { const dx = x - CITY.cx, dz = z - CITY.cz; return { d: Math.hypot(dx, dz), a: Math.atan2(dz, dx) }; }
export function inCity(x, z, pad = 0) { const { d, a } = cityDist(x, z); return d < cityLimit(a) + pad; }

export const LAKES = [
  { x: -5600, z: 6200, r: 1900, level: -1.2 },
  { x: 2600, z: -9800, r: 750, level: -1.2 },
  { x: -12500, z: -6000, r: 1100, level: -1.2 },
];
/** river centre line (from the northern mountains to the south), half width in metres */
export const RIVER = { level: 0.3, pts: [[-9800, -30000], [-9000, -21000], [-7200, -14000], [-8600, -8000], [-6800, -2500], [-7400, 2600], [-6100, 5200], [-3900, 11000], [-5200, 17500], [-2600, 24000], [-3600, 32000]], half: 55 };

/** the river's smooth centre line (Catmull-Rom through RIVER.pts, a point every ~40 m): shared by the map and the mesh */
RIVER.path = (() => {
  const P = RIVER.pts, out = [];
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
    const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 40));
    for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]); }
  }
  out.push(P[P.length - 1]); return out;
})();
/** distance from (x,z) to a polyline, with the index of the nearest segment */
export function polyDist(pts, x, z) {
  let best = 1e12, seg = 0, t = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], vx = bx - ax, vz = bz - az;
    const u = clamp(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz), 0, 1);
    const d = Math.hypot(x - ax - vx * u, z - az - vz * u);
    if (d < best) { best = d; seg = i; t = u; }
  }
  return { d: best, seg, t };
}

/** 0 where the ground must be flat (airport, city, lake and river shores), 1 in open country */
export function flatMask(x, z) {
  const ax = Math.max(0, Math.abs(x - 0) - 2600), az = Math.max(0, Math.abs(z + 150) - 1300);
  let m = smoothstep(0, 1800, Math.hypot(ax, az));
  const { d, a } = cityDist(x, z);
  m *= smoothstep(cityLimit(a) + 150, cityLimit(a) + 1500, d);
  for (const L of LAKES) m *= smoothstep(L.r + 120, L.r + 900, Math.hypot(x - L.x, z - L.z));
  m *= smoothstep(RIVER.half + 60, RIVER.half + 700, polyDist(RIVER.pts, x, z).d);
  return m;
}

/** terrain height: rolling farmland on the valley floor, a ring of ridged mountains, carved lakes and river */
export function terrainHeight(x, z) {
  const dx = x - VALLEY.cx, dz = z - VALLEY.cz, r = Math.hypot(dx, dz), a = Math.atan2(dz, dx);
  let h = 0;
  const fm = r < VALLEY.r + 2000 ? flatMask(x, z) : 1;
  if (fm > 0) h += (fbm(x * 0.00021 + 3.1, z * 0.00021 - 7.3, 4) - 0.47) * 70 * fm + (fbm(x * 0.0011, z * 0.0011, 3) - 0.5) * 8 * fm;
  const edge = VALLEY.r + (fbm(Math.cos(a) * 2.3 + 11, Math.sin(a) * 2.3 + 4, 3) - 0.5) * 9000;
  const ring = smoothstep(edge - 1500, edge + 9000, r);
  if (ring > 0) {
    const rid = ridged(x * 0.000075 + 13, z * 0.000075 - 5, 6);
    const big = fbm(x * 0.00003 + 2, z * 0.00003 + 8, 3);
    h += ring * (220 + rid * 3900 * (0.45 + big) + fbm(x * 0.0006, z * 0.0006, 4) * 320);
  }
  // lakes: bowl below the water line; river: channel
  for (const L of LAKES) { const d = Math.hypot(x - L.x, z - L.z); if (d < L.r + 200) h = Math.min(h, lerp(L.level - 9, L.level + 1.5, smoothstep(L.r * 0.55, L.r + 180, d))); }
  return h;                       // the river runs over flat ground (flatMask); its water is a ribbon just above it
}
export function terrainNormal(x, z, e = 6, out = [0, 1, 0]) {
  const hx = terrainHeight(x + e, z) - terrainHeight(x - e, z), hz = terrainHeight(x, z + e) - terrainHeight(x, z - e);
  const l = Math.hypot(hx, 2 * e, hz); out[0] = -hx / l; out[1] = 2 * e / l; out[2] = -hz / l; return out;
}
