// Per-building preparation: terrain base/roof heights, landmark exclusion, LOD class, facade style,
// tint colour and window parameters. Pure JS (no three.js) so it runs in tests and workers.
//
// Output arrays are indexed by building index i (same as the loader's arrays).

export const STYLE = Object.freeze({
  ROWHOUSE: 0, // SF pastel rowhouses / small residential
  MIDRISE: 1, // apartments, offices, retail
  GLASS: 2, // glass curtain-wall towers
  INDUSTRIAL: 3, // warehouses, sheds, hangars
  MECH: 4, // rooftop mechanical boxes (no windows)
  STONE: 5, // older masonry/stone downtown offices
});

/** LOD classes: 0 = small (short range), 1 = medium, 2 = tall/big (always), 255 = skipped. */
export const LOD = Object.freeze({ SMALL: 0, MEDIUM: 1, TALL: 2, SKIP: 255 });

// Loader kind codes (src/data/buildings.js BUILDING_KIND)
const K_GENERIC = 0;
const K_RES = 1;
const K_COM = 2;
const K_IND = 3;
const K_CIVIC = 4;
const K_TRANSPORT = 5;

const srgb = (hex) => {
  const f = (c) => {
    c /= 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return [f((hex >> 16) & 255), f((hex >> 8) & 255), f(hex & 255)];
};

// Palettes (sRGB) — SF: whites, creams, soft blues/pinks/yellows/greens; stone & glass downtown.
const PAL_ROW = [
  0xf4f1e8, 0xf2ecdc, 0xefe3c8, 0xe9dcc0, 0xf5efe0, 0xe3e6e3, 0xdfe7ec, 0xcddce6, 0xc6d6de, 0xe8d6d2,
  0xf0d9cf, 0xecd9bd, 0xf1e4b3, 0xe8e2a9, 0xd8e3cf, 0xc9d8c3, 0xe6dcea, 0xd6d0c4, 0xfafaf6, 0xbfc9cf,
  0xd9c2a8, 0xf6e7d6,
].map(srgb);
const PAL_MID = [
  0xd9d4c7, 0xcfc8b8, 0xc4bdae, 0xe2ddd0, 0xb9b3a7, 0xbfb2a0, 0xa9a397, 0xd8d8d4, 0xc6ccd0, 0xa67a68,
  0xe6e1d3, 0xd2c3a6, 0xece8de, 0xc9cfd2, 0xdcd3c0, 0xbdb9b0, 0xf0ede4, 0xd4c9b8,
].map(srgb);
const PAL_GLASS = [
  0x7f9aa9, 0x6f8694, 0x8fa8b6, 0x62788a, 0x9cb3c0, 0x7c8f8c, 0x8b9a9f, 0x9e9888, 0xb9c8d2, 0x708c9f,
  0xaab9c1, 0x5d6d78, 0xc4ccd0,
].map(srgb);
const PAL_STONE = [0xd8cfbd, 0xcdc2ab, 0xbfb4a0, 0xe0d8c8, 0xb3a896, 0xc9c5bc, 0xa99f8f, 0xd6cbb6].map(srgb);
const PAL_IND = [0xa8a39a, 0x9c9488, 0xb4ab98, 0x8a8f93, 0xb9b3a6, 0x9a7d66, 0xc2c0b8, 0x8f9aa0, 0xa38f7a].map(srgb);

// City of San Francisco (approx. bbox, local metres): OSM heights there are often defaults (~6-7 m)
// while the real fabric is 2-3 storey rowhouses over garages.
const SF_BOX = (() => {
  const phi = (37.6213 * Math.PI) / 180;
  const mLat = 111132.954 - 559.822 * Math.cos(2 * phi) + 1.175 * Math.cos(4 * phi);
  const mLon = 111412.84 * Math.cos(phi) - 93.5 * Math.cos(3 * phi) + 0.118 * Math.cos(5 * phi);
  return {
    minX: (-122.516 + 122.379) * mLon,
    maxX: (-122.355 + 122.379) * mLon,
    minZ: -(37.812 - 37.6213) * mLat,
    maxZ: -(37.7075 - 37.6213) * mLat,
  };
})();

function hash32(i) {
  let h = (i + 0x9e3779b9) | 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * Test whether (x, z) is inside any landmark exclusion zone.
 * zones: [{x, z, r}] circles or [{poly: [[x,z],...], minX,maxX,minZ,maxZ}] polygons (local metres).
 */
export function makeExclusionTest(zones = []) {
  const circles = [];
  const polys = [];
  for (const zn of zones) {
    if (zn.poly) {
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      for (const [x, z] of zn.poly) {
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minZ = Math.min(minZ, z);
        maxZ = Math.max(maxZ, z);
      }
      polys.push({ poly: zn.poly, minX, maxX, minZ, maxZ });
    } else circles.push(zn);
  }
  return (x, z) => {
    for (const c of circles) {
      const dx = x - c.x;
      const dz = z - c.z;
      if (dx * dx + dz * dz < c.r * c.r) return true;
    }
    for (const p of polys) {
      if (x < p.minX || x > p.maxX || z < p.minZ || z > p.maxZ) continue;
      let inside = false;
      const pts = p.poly;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, zi] = pts[i];
        const [xj, zj] = pts[j];
        if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
      }
      if (inside) return true;
    }
    return false;
  };
}

/**
 * @param {object} data   loadBuildings() result (or the mock)
 * @param {object} [opt]
 * @param {(x:number,z:number)=>number} [opt.getHeight]  terrain height (m); null -> flat 0
 * @param {object[]} [opt.exclusions]  landmark zones (see makeExclusionTest)
 * @param {Set<string>} [opt.excludeNames]  building names to drop (modelled as landmarks)
 * @param {() => Promise<void>} [opt.yieldFn]  called every `yieldEvery` buildings (keeps the tab responsive)
 * @param {number} [opt.yieldEvery=15000]
 * @param {(f:number)=>void} [opt.onProgress]
 */
export async function prepareBuildings(data, opt = {}) {
  const { getHeight = null, exclusions = [], excludeNames = null, yieldFn = null, yieldEvery = 15000, onProgress } = opt;
  const n = data.count;
  const { xs, zs, start, length, height, minHeight, kind } = data;
  const excluded = makeExclusionTest(exclusions);
  const len = new Uint16Array(n);
  const base = new Float32Array(n);
  const top = new Float32Array(n);
  const area = new Float32Array(n);
  const cx = new Float32Array(n);
  const cz = new Float32Array(n);
  const style = new Uint8Array(n);
  const seed = new Uint8Array(n);
  const fh = new Uint8Array(n); // floor height, decimetres
  const cw = new Uint8Array(n); // window column width, decimetres
  const col = new Uint8Array(n * 3);
  const lod = new Uint8Array(n);
  const skip = new Uint8Array(n);
  const exNames = new Set();
  if (excludeNames && data.names) {
    for (const [i, name] of data.names) if (excludeNames.has(name)) exNames.add(i);
  }

  for (let i = 0; i < n; i++) {
    if (yieldFn && i > 0 && i % yieldEvery === 0) {
      onProgress?.(i / n);
      await yieldFn();
    }
    const s = start[i];
    let m = length[i];
    if (m > 3 && xs[s] === xs[s + m - 1] && zs[s] === zs[s + m - 1]) m--; // closing duplicate
    len[i] = m;
    // centroid + area (loader provides them; the mock provides cx/cz only)
    let ccx = data.cx ? data.cx[i] : 0;
    let ccz = data.cz ? data.cz[i] : 0;
    let a = data.area ? data.area[i] : -1;
    if (a < 0 || !data.cx) {
      let a2 = 0;
      let sx = 0;
      let sz = 0;
      const x0 = xs[s];
      const z0 = zs[s];
      for (let k = 0; k < m; k++) {
        const k1 = k + 1 < m ? k + 1 : 0;
        const ax = xs[s + k] - x0;
        const az = zs[s + k] - z0;
        const bx = xs[s + k1] - x0;
        const bz = zs[s + k1] - z0;
        const c = ax * bz - bx * az;
        a2 += c;
        sx += (ax + bx) * c;
        sz += (az + bz) * c;
      }
      a = Math.abs(a2) * 0.5;
      if (!data.cx) {
        ccx = a2 ? x0 + sx / (3 * a2) : x0;
        ccz = a2 ? z0 + sz / (3 * a2) : z0;
      }
    }
    cx[i] = ccx;
    cz[i] = ccz;
    area[i] = a;
    if (m < 3 || exNames.has(i) || excluded(ccx, ccz)) {
      lod[i] = LOD.SKIP;
      skip[i] = 1;
      continue;
    }
    // terrain: lowest ground under the footprint for the wall base, centroid ground for the roof
    let gMin = 0;
    let gRef = 0;
    if (getHeight) {
      gMin = Infinity;
      const step = m > 24 ? Math.ceil(m / 24) : 1;
      for (let k = 0; k < m; k += step) {
        const g = getHeight(xs[s + k], zs[s + k]);
        if (g < gMin) gMin = g;
      }
      const gc = getHeight(ccx, ccz);
      if (gc < gMin) gMin = gc;
      gRef = gc;
      if (!Number.isFinite(gMin)) gMin = 0;
      if (!Number.isFinite(gRef)) gRef = 0;
      // piers / fill over water: the terrain there is seabed — reference to the pier deck instead
      if (gRef < 1.5) gRef = 1.5;
    }
    let h = height[i];
    if (!(h > 0.5)) h = 6;
    const hs = hash32(i);
    const r0 = (hs & 0xffff) / 65535;
    const r1 = (hs >>> 16) / 65535;
    const k = kind ? kind[i] : 0;
    // SF residential height floor (deterministic jitter so neighbourhoods aren't squat)
    if (
      h < 9 &&
      a > 35 &&
      a < 700 &&
      (k === K_RES || k === K_GENERIC) &&
      ccx > SF_BOX.minX &&
      ccx < SF_BOX.maxX &&
      ccz > SF_BOX.minZ &&
      ccz < SF_BOX.maxZ
    ) {
      h = Math.max(h, 8.2 + r1 * 3.6);
    }
    const mh = minHeight ? minHeight[i] : 0;
    top[i] = gRef + h;
    base[i] = mh > 0.5 ? gRef + mh : Math.min(gMin, gRef) - 1.5;
    if (top[i] - base[i] < 1) top[i] = base[i] + 1;

    // classification
    let st;
    if (h >= 70) st = r0 < 0.62 ? STYLE.GLASS : STYLE.STONE;
    else if (h >= 32) st = r0 < 0.32 ? STYLE.GLASS : r0 < 0.7 ? STYLE.STONE : STYLE.MIDRISE;
    else if (k === K_IND || k === K_TRANSPORT || (a > 2500 && h < 16 && k !== K_RES)) st = STYLE.INDUSTRIAL;
    else if (k === K_COM || k === K_CIVIC || a > 700 || h >= 14) st = STYLE.MIDRISE;
    else st = STYLE.ROWHOUSE;
    style[i] = st;
    seed[i] = hs >>> 24;
    let pal;
    let floorH;
    let colW;
    switch (st) {
      case STYLE.GLASS:
        pal = PAL_GLASS;
        floorH = 3.8 + r1 * 0.5;
        colW = 1.4 + r1 * 0.6;
        break;
      case STYLE.STONE:
        pal = PAL_STONE;
        floorH = 3.7 + r1 * 0.5;
        colW = 1.7 + r1 * 0.9;
        break;
      case STYLE.MIDRISE:
        pal = PAL_MID;
        floorH = 3.2 + r1 * 0.6;
        colW = 2.2 + r1 * 1.2;
        break;
      case STYLE.INDUSTRIAL:
        pal = PAL_IND;
        floorH = 5 + r1 * 1.5;
        colW = 4.5 + r1 * 3;
        break;
      default:
        pal = PAL_ROW;
        floorH = 3.1 + r1 * 0.5;
        colW = 2.3 + r1 * 1.0;
    }
    fh[i] = Math.round(floorH * 10);
    cw[i] = Math.round(colW * 10);
    const c = pal[Math.floor(r0 * 7919 + r1 * 104729) % pal.length];
    const jit = 0.92 + ((hs >>> 8) & 255) / 255 * 0.16;
    col[i * 3] = Math.min(255, Math.round(c[0] * jit * 255));
    col[i * 3 + 1] = Math.min(255, Math.round(c[1] * jit * 255));
    col[i * 3 + 2] = Math.min(255, Math.round(c[2] * jit * 255));
    lod[i] = h >= 40 || a >= 6000 ? LOD.TALL : h >= 15 || a >= 900 ? LOD.MEDIUM : LOD.SMALL;
  }
  onProgress?.(1);
  return { count: n, xs, zs, start, len, base, top, area, cx, cz, style, seed, fh, cw, col, lod, skip };
}
