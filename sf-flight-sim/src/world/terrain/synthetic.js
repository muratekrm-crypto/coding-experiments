// Synthetic "SF-like" world data (dev only, ?terrainSynth=1): same structure as engine.data
// (terrain / imagery / landclass / waterSdf) so the terrain + water can be developed and
// tested before the real baked data exists. Coarse approximations of the real coastline.

const INNER = { minX: -18000, minZ: -18000, maxX: 18000, maxZ: 18000 };
const OUTER = { minX: -64000, minZ: -64000, maxX: 64000, maxZ: 64000 };

// Land polygons (km, x east, z south). Rough shapes of SF, Marin, East Bay, islands.
const POLYS = [
  // SF + peninsula
  [[-11.5, 70], [-11.4, 20], [-12.4, 9], [-11.4, 4], [-11.6, -2], [-11.3, -7.5], [-10.4, -9.0], [-8.6, -9.7], [-6.5, -9.4],
    [-4.5, -9.5], [-2.8, -9.3], [-1.3, -8.3], [-0.8, -6.5], [-0.6, -3.5], [0.4, -2.0], [-0.2, 1.0], [-0.5, 4.0], [0.3, 7.0],
    [1.6, 10.0], [2.4, 12.6], [1.2, 14.6], [3.0, 20], [8, 30], [14, 45], [20, 70]],
  // Marin
  [[-70, -11.8], [-9.6, -11.7], [-8.1, -12.8], [-8.6, -14.6], [-7.1, -17.2], [-5.8, -17.6], [-5.1, -14.2], [-4.3, -13.2],
    [-3.5, -15.6], [-2.1, -20.0], [-1.5, -32], [2, -45], [0, -70], [-70, -70]],
  // East Bay
  [[4.8, -70], [4.6, -30], [4.4, -18], [5.4, -10], [6.4, -6], [6.0, -2], [8.6, 3], [12.2, 8], [14.5, 20], [16, 32], [22, 45], [26, 70], [70, 70], [70, -70]],
];
const CIRCLES = [[-4.6, -15.3, 1.0], [1.3, -9.6, 0.55], [0.9, -11.1, 0.7], [-3.75, -11.3, 0.16]]; // Angel, YBI, TI, Alcatraz
const HILLS = [ // x, z (km), height (m), sigma (km)
  [-6.1, -3.0, 240, 0.9], [-6.6, 0.2, 200, 0.8], [-3.6, 8.6, 360, 1.4], [-5.2, -7.6, 90, 1.2], [-2.6, -7.2, 80, 0.5],
  [-10.5, -14.5, 300, 2.0], [-7.0, -16.0, 220, 1.5], [-17.4, -22.6, 740, 4.0], [-14, -18, 380, 3.0],
  [12.5, -8, 420, 3.5], [14.5, 2, 460, 4.0], [17, 12, 400, 4.0], [-9, 16, 280, 3.5], [-13, 30, 450, 6.0], [-4.6, -15.3, 200, 0.5],
];

function segDist(px, pz, ax, az, bx, bz) {
  const abx = bx - ax, abz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / (abx * abx + abz * abz)));
  const dx = px - ax - abx * t, dz = pz - az - abz * t;
  return Math.sqrt(dx * dx + dz * dz);
}
function polySd(px, pz, poly) {
  let d = Infinity, inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    d = Math.min(d, segDist(px, pz, xi, zi, xj, zj));
    if ((zi > pz) !== (zj > pz) && px < ((xj - xi) * (pz - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside ? d : -d;
}
function hash(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}
function fbm(x, z, o = 5) { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * vnoise(x, z); x = x * 2.03 + 7.1; z = z * 2.03 + 3.3; a *= 0.5; } return s; }

/** Land SDF in meters (+ land) — approximate (polygon distance + small noise on the coast). */
function landSd(x, z) {
  const kx = x / 1000, kz = z / 1000;
  let d = -Infinity;
  for (const p of POLYS) d = Math.max(d, polySd(kx, kz, p));
  for (const [cx, cz, r] of CIRCLES) d = Math.max(d, r - Math.hypot(kx - cx, kz - cz));
  return d * 1000 + (fbm(kx * 3, kz * 3, 3) - 0.5) * 160;
}

function sample(reg, n, fn) {
  const out = new Float32Array(n * n);
  const dx = (reg.maxX - reg.minX) / n, dz = (reg.maxZ - reg.minZ) / n;
  for (let r = 0; r < n; r++) {
    const z = reg.minZ + (r + 0.5) * dz;
    for (let c = 0; c < n; c++) out[r * n + c] = fn(reg.minX + (c + 0.5) * dx, z);
  }
  return out;
}

function heightAt(x, z, sd) {
  const kx = x / 1000, kz = z / 1000;
  if (sd < 0) {
    // bathymetry: bay shallow, Golden Gate channel deep, Pacific deeper offshore
    let depth = 2 + Math.min(-sd, 4000) * 0.004 + fbm(kx, kz, 3) * 4;
    const gg = Math.exp(-(((kx + 8.3) / 1.6) ** 2 + ((kz + 10.6) / 0.9) ** 2));
    depth += gg * 90;
    if (kx < -11) depth += Math.min(50, (-11 - kx) * 3);
    return -Math.max(1.0, depth);
  }
  let h = 4 + fbm(kx * 0.7, kz * 0.7, 4) * 30;
  for (const [hx, hz, hh, s] of HILLS) h += hh * Math.exp(-(((kx - hx) ** 2 + (kz - hz) ** 2) / (2 * s * s)));
  h += (fbm(kx * 2.5, kz * 2.5, 5) - 0.5) * 60 * Math.min(1, h / 150);
  // flat airport
  const sfo = Math.exp(-(((kx - 0.9) / 1.4) ** 6 + ((kz - 12.0) / 2.0) ** 6));
  h = h * (1 - sfo) + 4 * sfo;
  h *= Math.min(1, 0.25 + sd / 500);
  return Math.max(0.3, h);
}

// LANDCLASS: 0 WATER, 1 URBAN_DENSE, 2 RESIDENTIAL, 3 GRASS, 4 FOREST, 5 SHRUB, 6 SAND, 7 ROCK,
// 10 AIRPORT_PAVED, 11 AIRPORT_GRASS, 13 GOLF
function classAt(x, z, sd, h) {
  if (sd < 0) return 0;
  const kx = x / 1000, kz = z / 1000;
  const n = fbm(kx * 1.3 + 11, kz * 1.3, 4);
  if (Math.abs(kx - 0.9) < 1.3 && Math.abs(kz - 12.0) < 1.8) return (Math.abs((kx - 0.9) * 0.9 + (kz - 12) * 0.45) % 0.5) < 0.08 ? 10 : 11;
  if (sd < 70 + n * 60 && (kx < -10.5 || (kz > -12 && kz < -9.4 && kx < -8))) return 6; // beaches (Ocean Beach, Baker)
  if (kz > -5.5 && kz < -4.6 && kx > -11 && kx < -5.5) return n > 0.45 ? 4 : 13;           // Golden Gate Park
  if (kx > -9 && kx < -6.2 && kz > -9.4 && kz < -7) return n > 0.4 ? 4 : 3;                 // Presidio
  const inSF = kx > -11.6 && kx < 3 && kz > -9.6 && kz < 20;
  const eastBay = kx > 4.5;
  if (inSF || (eastBay && h < 120 + n * 60)) {
    if (h > 200 + n * 60) return n > 0.5 ? 5 : 3;
    if (kx > -3.5 && kz < -5 && kz > -9.6) return 1;
    return 2;
  }
  if (h > 250 && n > 0.55) return 4;
  return n > 0.52 ? 5 : n > 0.4 ? 3 : 4;
}

const PAL = { 0: [40, 58, 62], 1: [138, 134, 128], 2: [150, 140, 128], 3: [168, 150, 100], 4: [58, 76, 48], 5: [110, 112, 80],
  6: [214, 198, 162], 7: [130, 120, 110], 10: [150, 150, 146], 11: [150, 146, 104], 13: [96, 132, 70] };

function imagery(n, cls, hts, sdf, reg) {
  const canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(n, n) : Object.assign(document.createElement('canvas'), { width: n, height: n });
  const ctx = canvas.getContext('2d');
  const im = ctx.createImageData(n, n);
  const dx = (reg.maxX - reg.minX) / n;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const i = r * n + c;
      const x = reg.minX + (c + 0.5) * dx, z = reg.minZ + (r + 0.5) * dx;
      const k = cls[i];
      const p = PAL[k] || PAL[3];
      let v = 0.8 + 0.4 * fbm(x / 90, z / 90, 4);
      if (k === 1 || k === 2) v *= 0.85 + 0.3 * hash(Math.floor(x / 60), Math.floor(z / 60)) - ((Math.abs(x % 110) < 14 || Math.abs(z % 110) < 14) ? 0.18 : 0);
      if (k === 0) { const d = Math.min(1, -sdf[i] / 600); v = 1.3 - 0.5 * d; }
      im.data[i * 4] = Math.min(255, p[0] * v); im.data[i * 4 + 1] = Math.min(255, p[1] * v); im.data[i * 4 + 2] = Math.min(255, p[2] * v); im.data[i * 4 + 3] = 255;
    }
  }
  ctx.putImageData(im, 0, 0);
  return canvas;
}

/** Build the synthetic dataset (≈1-3 s). */
export function createSyntheticData({ innerN = 1024, outerN = 512 } = {}) {
  const t0 = performance.now();
  const sdI = sample(INNER, innerN, landSd);
  const sdO = sample(OUTER, outerN, landSd);
  const hI = new Float32Array(innerN * innerN), hO = new Float32Array(outerN * outerN);
  const lcI = new Uint8Array(innerN * innerN), lcO = new Uint8Array(outerN * outerN);
  const fill = (reg, n, sd, h, lc) => {
    const dx = (reg.maxX - reg.minX) / n;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const i = r * n + c, x = reg.minX + (c + 0.5) * dx, z = reg.minZ + (r + 0.5) * dx;
      h[i] = heightAt(x, z, sd[i]);
      lc[i] = classAt(x, z, sd[i], h[i]);
    }
  };
  fill(INNER, innerN, sdI, hI, lcI);
  fill(OUTER, outerN, sdO, hO, lcO);
  const grid = (reg, n, data) => ({ ...reg, cols: n, rows: n, data });
  const data = {
    manifest: { version: 'synthetic', inner: INNER, outer: OUTER },
    terrain: { inner: grid(INNER, innerN, hI), outer: grid(OUTER, outerN, hO) },
    waterSdf: { inner: grid(INNER, innerN, sdI), outer: grid(OUTER, outerN, sdO) },
    landclass: { inner: grid(INNER, innerN, lcI), outer: grid(OUTER, outerN, lcO) },
    imagery: {
      inner: { ...INNER, image: imagery(innerN, lcI, hI, sdI, INNER) },
      outer: { ...OUTER, image: imagery(outerN, lcO, hO, sdO, OUTER) },
    },
  };
  console.info(`[terrain] synthetic data built in ${Math.round(performance.now() - t0)} ms`);
  return data;
}
