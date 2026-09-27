// Base layer for the moving map: Sentinel-2 imagery (public/data/imagery-base.jpg over WORLD_BOUNDS,
// metadata in imagery.json) or, when that is missing, a hill-shaded terrain rendering generated
// progressively from ctx.world.terrain (time-sliced: a few rows per frame, never a long hitch).
import { WORLD_BOUNDS, boundsFromLatLon } from '../../core/geo.js';

/** Extracts a local-meter bounds box from whatever shape imagery.json uses. */
export function parseImageryBounds(meta) {
  if (!meta || typeof meta !== 'object') return WORLD_BOUNDS;
  const cand = meta.images?.base ?? meta.base ?? meta.imageryBase ?? meta['imagery-base'] ?? meta;
  const b = cand.bounds ?? cand.localBounds ?? cand.extent ?? cand;
  if (b && [b.minX, b.maxX, b.minZ, b.maxZ].every(Number.isFinite)) return b;
  const ll = cand.latlon ?? cand.latLon ?? cand.bbox ?? b;
  if (ll && [ll.south, ll.north, ll.west, ll.east].every(Number.isFinite)) return boundsFromLatLon(ll);
  if (Array.isArray(ll) && ll.length === 4 && ll.every(Number.isFinite)) {
    // [west, south, east, north] (GeoJSON bbox order)
    return boundsFromLatLon({ west: ll[0], south: ll[1], east: ll[2], north: ll[3] });
  }
  return WORLD_BOUNDS;
}

/**
 * @returns {{ready:boolean, kind:'imagery'|'terrain'|'none', image:(CanvasImageSource|null), bounds:object,
 *   update():void}}
 */
export function createBasemap(ctx) {
  const state = { ready: false, kind: 'none', image: null, bounds: WORLD_BOUNDS, update };
  let loading = false;
  let failed = false;
  let gen = null; // progressive terrain shading job
  let retryT = 0;

  async function loadImagery() {
    loading = true;
    try {
      let bounds = WORLD_BOUNDS;
      try {
        bounds = parseImageryBounds(await ctx.data.json('imagery.json'));
      } catch {
        /* metadata optional: contract says the base image covers WORLD_BOUNDS */
      }
      const bmp = await ctx.data.bitmap('imagery-base.jpg');
      state.image = bmp;
      state.bounds = bounds;
      state.kind = 'imagery';
      state.ready = true;
      gen = null;
    } catch {
      failed = true;
    } finally {
      loading = false;
    }
  }

  function startTerrainShading() {
    const terrain = ctx.world?.terrain;
    if (!terrain?.getHeight) return false;
    const b = terrain.bounds && Number.isFinite(terrain.bounds.minX) ? terrain.bounds : WORLD_BOUNDS;
    const aspect = (b.maxZ - b.minZ) / (b.maxX - b.minX);
    const W = 480;
    const H = Math.round(W * aspect);
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const g = canvas.getContext('2d');
    gen = { canvas, g, img: g.createImageData(W, H), W, H, b, row: 0, heights: new Float32Array(W * H), water: new Uint8Array(W * H) };
    state.bounds = b;
    return true;
  }

  function stepTerrain() {
    const j = gen;
    const t = ctx.world.terrain;
    const dx = (j.b.maxX - j.b.minX) / j.W;
    const dz = (j.b.maxZ - j.b.minZ) / j.H;
    const rows = 24;
    // pass 1: sample heights for `rows` rows
    const end = Math.min(j.H, j.row + rows);
    for (let r = j.row; r < end; r++) {
      const z = j.b.minZ + (r + 0.5) * dz;
      for (let c = 0; c < j.W; c++) {
        const x = j.b.minX + (c + 0.5) * dx;
        const i = r * j.W + c;
        const hgt = t.getHeight(x, z);
        j.heights[i] = hgt;
        j.water[i] = t.isWater ? (t.isWater(x, z) && hgt < 0.5 ? 1 : 0) : hgt < 0 ? 1 : 0;
      }
    }
    // pass 2: shade the rows whose neighbours are known
    const shadeEnd = end === j.H ? j.H : end - 1;
    for (let r = Math.max(0, j.row - 1); r < shadeEnd; r++) shadeRow(j, r, dx);
    j.row = end;
    if (j.row >= j.H) {
      j.g.putImageData(j.img, 0, 0);
      state.image = j.canvas;
      state.kind = 'terrain';
      state.ready = true;
      gen = null;
    }
  }

  function shadeRow(j, r, cell) {
    const W = j.W;
    const d = j.img.data;
    for (let c = 0; c < W; c++) {
      const i = r * W + c;
      const hgt = j.heights[i];
      let R;
      let G;
      let B;
      if (j.water[i]) {
        const depth = Math.min(1, Math.max(0, -hgt / 60));
        R = 22 - 12 * depth;
        G = 66 - 30 * depth;
        B = 104 - 34 * depth;
      } else {
        const e = Math.min(1, Math.max(0, hgt / 700));
        // lowland olive -> mid khaki -> high sand
        R = 70 + 110 * e;
        G = 88 + 70 * e;
        B = 62 + 60 * e;
        const hl = j.heights[i - 1 >= r * W ? i - 1 : i];
        const hr = j.heights[c + 1 < W ? i + 1 : i];
        const hu = j.heights[r > 0 ? i - W : i];
        const hd = j.heights[r + 1 < j.H ? i + W : i];
        // hillshade, light from the north-west
        const sx = (hr - hl) / (2 * cell);
        const sz = (hd - hu) / (2 * cell);
        const shade = Math.max(0.45, Math.min(1.35, 1 + (-sx * 0.7 - sz * 0.7) * 2.2));
        R *= shade;
        G *= shade;
        B *= shade;
      }
      const o = i * 4;
      d[o] = R;
      d[o + 1] = G;
      d[o + 2] = B;
      d[o + 3] = 255;
    }
  }

  function update() {
    if (state.ready && state.kind === 'imagery') return;
    if (!loading && !failed && state.kind !== 'imagery') {
      loadImagery();
      return;
    }
    if (failed && !gen && !state.ready) {
      if (retryT-- <= 0) {
        retryT = 60;
        startTerrainShading();
      }
    }
    if (gen) stepTerrain();
  }

  // start fetching right away (async; the map only needs it once the player opens it)
  loadImagery();
  return state;
}
