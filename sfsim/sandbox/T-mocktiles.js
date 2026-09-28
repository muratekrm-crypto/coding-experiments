// T's development stand-in for engine.data.tiles (ARCHITECTURE §4.4) — used only by T's tests until A1's
// data exists. Heights come from local mosaics (terrarium-derived, NOT committed; see docs/agents/T.md);
// imagery and masks are synthesised on the fly (elevation colours + a 250 m world grid to check seams).
//   const m = await import('/sandbox/T-mocktiles.js'); const tiles = await m.createMockTiles('shots/T/mock/');
const ROOT = { x0: -65536, z0: -65536, size: 131072 };
const CLASSES = { 10: 'tree cover', 30: 'grassland', 50: 'built-up', 60: 'bare / sparse vegetation', 80: 'permanent water bodies', 200: 'paved', 201: 'sand / beach', 202: 'rock' };

export async function createMockTiles(base = 'shots/T/mock/', { latency = 40, gridLines = true } = {}) {
  const meta = await (await fetch(base + 'meta.json')).json();
  const mos = {};
  for (const n of ['root', 'l7', 'l8']) {
    const m = meta[n];
    const buf = await (await fetch(base + n + '.u16')).arrayBuffer();
    mos[n] = { ...m, data: new Uint16Array(buf) };
  }
  const order = [mos.l8, mos.l7, mos.root];
  const inside = (m, x0, z0, x1, z1) => x0 >= m.x0 && z0 >= m.z0 && x1 <= m.x1 && z1 <= m.z1;
  const sampleM = (m, x, z) => {
    let fx = (x - m.x0) / m.step, fz = (z - m.z0) / m.step;
    fx = Math.max(0, Math.min(m.w - 1.0001, fx)); fz = Math.max(0, Math.min(m.h - 1.0001, fz));
    const ix = Math.floor(fx), iz = Math.floor(fz), ax = fx - ix, az = fz - iz, d = m.data, w = m.w;
    const a = d[iz * w + ix], b = d[iz * w + ix + 1], c = d[(iz + 1) * w + ix], e = d[(iz + 1) * w + ix + 1];
    return -300 + 0.025 * ((a * (1 - ax) + b * ax) * (1 - az) + (c * (1 - ax) + e * ax) * az);
  };
  const finestAt = (x, z) => { for (const m of order) if (x >= m.x0 && z >= m.z0 && x <= m.x1 && z <= m.z1) return m; return mos.root; };
  const getHeight = (x, z) => sampleM(finestAt(x, z), x, z);
  const tileBox = (L, i, j) => { const S = ROOT.size / (1 << L); return [ROOT.x0 + i * S, ROOT.z0 + j * S, ROOT.x0 + (i + 1) * S, ROOT.z0 + (j + 1) * S]; };
  const levelIn = (kind, L, i, j) => {
    if (L < 0 || i < 0 || j < 0 || i >= 1 << L || j >= 1 << L) return false;
    const b = tileBox(L, i, j);
    const lim = kind === 0 ? [5, 7, 8] : kind === 1 ? [5, 7, 9] : [5, 7, 7];
    if (L <= lim[0]) return true;
    if (L <= lim[1] && inside(mos.l7, ...b)) return true;
    if (L <= lim[2] && inside(mos.l8, ...b)) return true;
    return false;
  };
  const hcache = new Map();
  const getHeightTile = (L, i, j) => {
    if (!levelIn(0, L, i, j)) return null;
    const k = L * 16777216 + i * 4096 + j;
    let t = hcache.get(k);
    if (t) return t;
    const [x0, z0, x1, z1] = tileBox(L, i, j), S = x1 - x0;
    let src = mos.root; for (const m of order) if (inside(m, x0, z0, x1, z1)) { src = m; break; }
    t = new Float32Array(129 * 129);
    for (let l = 0; l < 129; l++) for (let kk = 0; kk < 129; kk++) t[l * 129 + kk] = sampleM(src, x0 + kk * S / 128, z0 + l * S / 128);
    if (hcache.size > 6000) hcache.clear();
    hcache.set(k, t);
    return t;
  };
  const sfUrban = (x, z) => x > -11800 && x < 2000 && z > -11900 && z < 2000;
  const classify = (x, z, h, slope) => {
    if (h < 0) return 80;
    if (h < 2.5) return 201;
    if (sfUrban(x, z) && h < 200 && slope < 0.25) return 50;
    if (slope > 0.6) return 202;
    if (slope > 0.3) return 10;
    return 30;
  };
  // --- masks (sync, ImageData) ---
  const mcache = new Map();
  const getMaskTile = (L, i, j) => {
    if (!levelIn(2, L, i, j)) return null;
    const k = L * 16777216 + i * 4096 + j;
    let img = mcache.get(k); if (img) return img;
    const [x0, z0, x1] = tileBox(L, i, j), S = x1 - x0, px = S / 256;
    const d = new Uint8ClampedArray(260 * 260 * 4);
    for (let y = 0; y < 260; y++) for (let x = 0; x < 260; x++) {
      const wx = x0 + (x - 2 + 0.5) * px, wz = z0 + (y - 2 + 0.5) * px;
      const h = getHeight(wx, wz), hx = getHeight(wx + px, wz), hz = getHeight(wx, wz + px);
      const slope = Math.hypot(hx - h, hz - h) / px;
      const c = classify(wx, wz, h, slope), o = (y * 260 + x) * 4;
      d[o] = h < 0 ? 255 : 0; d[o + 1] = c; d[o + 2] = c === 10 ? 200 : 0; d[o + 3] = c === 50 ? 230 : 0;
    }
    img = new ImageData(d, 260, 260);
    if (mcache.size > 2000) mcache.clear();
    mcache.set(k, img);
    return img;
  };
  // --- imagery (async, synthesised) ---
  const queue = []; let busy = false;
  const pump = async () => {
    if (busy) return; busy = true;
    while (queue.length) {
      queue.sort((a, b) => a.p - b.p);
      const q = queue.shift();
      await new Promise((r) => setTimeout(r, latency));
      try { q.resolve(await makeImagery(q.L, q.i, q.j)); } catch (e) { q.reject(e); }
    }
    busy = false;
  };
  const makeImagery = async (L, i, j) => {
    const [x0, z0, x1] = tileBox(L, i, j), S = x1 - x0, px = S / 512;
    const N = 516, H = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) H[y * N + x] = getHeight(x0 + (x - 2 + 0.5) * px, z0 + (y - 2 + 0.5) * px);
    const d = new Uint8ClampedArray(N * N * 4);
    const grid = 250;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const k = y * N + x, h = H[k];
      const hx = H[y * N + Math.min(N - 1, x + 1)] - H[y * N + Math.max(0, x - 1)], hz = H[Math.min(N - 1, y + 1) * N + x] - H[Math.max(0, y - 1) * N + x];
      const sx = hx / (2 * px), sz = hz / (2 * px);
      const shade = Math.max(0.35, Math.min(1.25, 1 + (-sx * 0.6 - sz * 0.6) * 0.6));
      const wx = x0 + (x - 2 + 0.5) * px, wz = z0 + (y - 2 + 0.5) * px;
      const slope = Math.hypot(sx, sz), c = classify(wx, wz, h, slope);
      const n1 = hashf(Math.floor(wx / 40), Math.floor(wz / 40)), n2 = hashf(Math.floor(wx / 7), Math.floor(wz / 7));
      let r, g, b;
      if (c === 80) { const t = Math.min(1, -h / 25); r = 60 - 35 * t; g = 92 - 40 * t; b = 96 - 30 * t; }
      else if (c === 201) { r = 196; g = 184; b = 150; }
      else if (c === 50) { const blk = (((wx % 110) + 110) % 110 < 12 || ((wz % 110) + 110) % 110 < 12) ? 0.72 : 1; r = (150 + 40 * n1) * blk; g = (145 + 35 * n1) * blk; b = (138 + 30 * n1) * blk; }
      else if (c === 10) { r = 58 + 20 * n2; g = 74 + 22 * n2; b = 44 + 12 * n2; }
      else if (c === 202) { r = 120 + 20 * n2; g = 112 + 18 * n2; b = 98 + 15 * n2; }
      else { const dry = Math.min(1, Math.max(0, h / 300)); r = 118 + 50 * dry + 20 * n1; g = 122 + 25 * dry + 16 * n1; b = 72 + 20 * dry + 8 * n1; }
      if (c !== 80) { r *= shade; g *= shade; b *= shade; }
      if (gridLines) {
        const gx = ((wx % grid) + grid) % grid, gz = ((wz % grid) + grid) % grid, lw = Math.max(1.5 * px, 0.6);
        if (gx < lw || gz < lw) { r = r * 0.35 + 150; g *= 0.35; b *= 0.35; }
      }
      const o = k * 4; d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = 255;
    }
    return createImageBitmap(new ImageData(d, N, N), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  };
  const loadImagery = (L, i, j, { priority = 0 } = {}) => {
    if (!levelIn(1, L, i, j)) return Promise.resolve(null);
    return new Promise((resolve, reject) => { queue.push({ L, i, j, p: priority, resolve, reject }); pump(); });
  };
  const tiles = {
    root: ROOT, mock: true, maxLevel: [8, 9, 7],
    manifest: { version: 1, root: ROOT, height: { samples: 129, offset: -300, scale: 0.025, maxLevel: 8 }, imagery: { size: 512, border: 2, format: 'webp', maxLevel: 9 }, mask: { size: 256, border: 2, maxLevel: 7, classes: CLASSES } },
    getHeight,
    getNormal(x, z, out = { x: 0, y: 1, z: 0 }) {
      const e = 4, hx = getHeight(x + e, z) - getHeight(x - e, z), hz = getHeight(x, z + e) - getHeight(x, z - e);
      let nx = -hx / (2 * e), nz = -hz / (2 * e); const l = Math.hypot(nx, 1, nz); out.x = nx / l; out.y = 1 / l; out.z = nz / l; return out;
    },
    getSurface(x, z, out = {}) { const h = getHeight(x, z); out.water = h < 0 ? 1 : 0; out.landcover = classify(x, z, h, 0); out.canopy = 0; out.builtup = out.landcover === 50 ? 0.9 : 0; return out; },
    isWater: (x, z) => getHeight(x, z) < 0,
    has: (kind, L, i, j) => levelIn(kind, L, i, j),
    maxLevelAt(kind, x, z) {
      const lim = kind === 0 ? [5, 7, 8] : kind === 1 ? [5, 7, 9] : [5, 7, 7];
      if (x >= mos.l8.x0 && z >= mos.l8.z0 && x <= mos.l8.x1 && z <= mos.l8.z1) return lim[2];
      if (x >= mos.l7.x0 && z >= mos.l7.z0 && x <= mos.l7.x1 && z <= mos.l7.z1) return lim[1];
      return lim[0];
    },
    getHeightTile, getMaskTile, loadImagery,
    prefetch() {},
  };
  return tiles;
}
function hashf(a, b) { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

/** Install into a running engine (tests): sets engine.data.tiles and the world ground provider. */
export async function install(engine, opts) {
  const tiles = await createMockTiles(opts?.base, opts);
  engine.data = engine.data || {};
  engine.data.tiles = tiles;
  engine.world.setTerrain({ getHeight: tiles.getHeight, getNormal: tiles.getNormal, isWater: tiles.isWater });
  return tiles;
}
