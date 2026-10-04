// Terrain system (owner: terrain agent). Real DEM + bathymetry (terrain.bin: FAR 240 m ⊃ BASE 30 m ⊃
// HI 10 m nested grids) with the airport flatten zones baked in, rendered as a GPU CDLOD quadtree
// (2 draw calls out to the ~150 km horizon) and shaded with the Sentinel-2 imagery + land cover.
//
// Sets ctx.world.terrain = { getHeight, isWater, getNormal, bounds, heightTexture, … } before init
// resolves. Heavy decoding runs in Web Workers (loader.js / worker.js).
import * as THREE from 'three';
import { FLATTEN_ZONES } from '../airports/flatten.js';
import { createHeightField, WATER_LEVEL } from './heightfield.js';
import { jobPrepare, jobDetailTexture } from './jobs.js';
import { createJobRunner } from './loader.js';
import { createHeightTexture, createDataTexture, createTerrainUniforms, setRaster } from './material.js';
import { createTerrainRenderer } from './mesh.js';
import { LOD_DEFAULTS } from './cdlod.js';

export { loadTerrainData, createHeightField, bakeFlattenZones, buildWaterMasks } from './heightfield.js';

const LANDCOVER = [
  { name: 'landcover-hi', png: 'landcover-hi.png', json: 'landcover-hi.json', slot: 'LcHi' },
  { name: 'landcover', png: 'landcover.png', json: 'landcover.json', slot: 'LcBase' },
];
const POLL_MS = 5000;
const POLL_TRIES = 120; // keep looking for late data files for ~10 minutes

/**
 * @param {object} ctx engine context (CONTRACTS.md)
 * @returns {Promise<{update(dt:number, ctx:object):void}>}
 */
export async function init(ctx) {
  const t0 = performance.now();
  const timings = {};
  const emit = (label, fraction) => ctx.bus?.emit('loading:progress', { label, fraction });
  emit('Terrain…', 0);
  const zones = Array.isArray(FLATTEN_ZONES) ? FLATTEN_ZONES : [];
  const anisotropy = Math.min(8, ctx.renderer?.capabilities?.getMaxAnisotropy?.() ?? 4);

  // ---- fetch everything in parallel -------------------------------------------------------
  const metaP = ctx.data.json('terrain.json');
  const binP = ctx.data.binary('terrain.bin', { onProgress: (f) => emit('Terrain…', 0.05 + 0.45 * f) });
  const lcBytesP = fetchLandcover(ctx);
  const imageryP = fetchImagery(ctx);

  let meta;
  let buffer;
  try {
    [meta, buffer] = await Promise.all([metaP, binP]);
  } catch (err) {
    // no terrain data: flat, dry fallback so the rest of the sim still runs
    ctx.world.terrain = flatFallback();
    throw err;
  }
  timings.fetch = Math.round(performance.now() - t0);
  const farMetaP = meta.far?.file ? fetchFarImagery(ctx, meta.far) : Promise.resolve(null);

  // ---- decode (worker A) || land cover + detail (worker B) ---------------------------------
  emit('Terrain: decoding…', 0.55);
  const runA = createJobRunner();
  const runB = createJobRunner();
  const t1 = performance.now();
  const gridsP = runA.run('decode', { buffer, meta, zones });
  const lcP = lcBytesP.then((pngs) => (pngs.length ? runB.run('landcover', { pngs, zones }) : null)).catch((err) => {
    console.warn('[terrain] land cover unavailable', err);
    return null;
  });
  const detailP = runB.run('detail', { size: 256 }).catch(() => jobDetailTexture(256));
  const grids = await gridsP;
  timings.decode = Math.round(performance.now() - t1);
  const prepP = runA.run('prepare', { grids: runA.threaded ? undefined : grids }).catch((err) => {
    console.warn('[terrain] prepare in worker failed, running inline', err);
    return jobPrepare(grids);
  });
  const lc = await lcP;
  timings.landcover = Math.round(performance.now() - t1);

  // ---- CPU query API (set before init resolves) ----------------------------------------------
  let field = createHeightField(grids, { waterMasks: lc?.masks ?? [], flattenZones: zones });
  let heightTex = null;
  const api = {
    /** Terrain / seabed height (m MSL), bilinear, flatten zones baked in. */
    getHeight: field.getHeight,
    /** Open water at sea level? (land cover R when present, else height <= 0.5 m; airports dry) */
    isWater: (x, z) => field.isWater(x, z),
    /** Unit normal into out {x, y, z}. */
    getNormal: field.getNormal,
    /** Extent of the 30 m BASE grid (contains WORLD_BOUNDS). */
    bounds: field.bounds,
    /** Extent of the 240 m FAR grid (±123 km). */
    farBounds: field.farBounds,
    /** Extent of the finest grid. */
    hiBounds: field.hiBounds,
    /** Decoded grids, finest first ({name, minX, minZ, spacing, width, height, data}). */
    grids: field.grids,
    waterLevel: WATER_LEVEL,
    hasLandcover: field.hasLandcover,
    /**
     * Linear-filtered height texture over `bounds` (BASE grid incl. flatten zones). R = metres MSL.
     * Mapping in userData: uv = ((x - minX) / (maxX - minX), (z - minZ) / (maxZ - minZ)), texel
     * centres at +0.5, row 0 = north (flipY false). Created on first access.
     */
    get heightTexture() {
      return (heightTex ??= makeLinearHeightTexture(ctx, field));
    },
    timings,
    stats: () => null,
    ready: null,
  };
  ctx.world.terrain = api;
  emit('Terrain: shading maps…', 0.8);

  // ---- GPU side: finishes in the background (manual/test mode: awaited) ----------------------
  // The CPU API above is all the other systems need during their init; shading maps, textures and
  // the CDLOD renderer complete while they load (worker A keeps working on stage 2).
  let gpu = null; // { uniforms, renderer }
  let disposed = false;
  let pollTimer = 0;
  const owned = [];
  const lcTextures = {};
  const imgTextures = {};
  let offSettings = null;

  function poll(label, attempt, onDone) {
    let tries = 0;
    const tick = async () => {
      if (disposed) return;
      tries++;
      let ok = false;
      try {
        ok = await attempt();
      } catch {
        ok = false;
      }
      if (ok) {
        console.info(`[terrain] ${label} loaded (late)`);
        onDone?.();
      } else if (tries < POLL_TRIES) pollTimer = setTimeout(tick, POLL_MS);
      else onDone?.();
    };
    pollTimer = setTimeout(tick, POLL_MS);
  }

  async function buildGpu() {
    const [prep, detail] = await Promise.all([prepP, detailP]);
    timings.prepare = Math.round(performance.now() - t1);
    runA.terminate();
    if (disposed) return;
    const heightTextures = grids.map((g) => createHeightTexture(g));
    const shadingTextures = grids.map((g, k) => createDataTexture(prep.shading[k], g.width, g.height, `terrain-shading-${g.name}`, anisotropy));
    const detailTexture = createDataTexture(detail, 256, 256, 'terrain-detail', anisotropy);
    detailTexture.wrapS = detailTexture.wrapT = THREE.RepeatWrapping;
    owned.push(...heightTextures, ...shadingTextures, detailTexture);
    const uniforms = createTerrainUniforms({
      grids,
      heightTextures,
      shadingTextures,
      nodeTexture: null,
      detailTexture,
      root: { x: LOD_DEFAULTS.rootX, z: LOD_DEFAULTS.rootZ },
    });
    uniforms.uNight.value = ctx.env?.nightFactor ?? 0;
    const renderer = createTerrainRenderer({ uniforms, nGrids: grids.length, pyramids: prep.pyramids, quality: ctx.settings?.quality ?? 'high' });

    // land cover textures (+ late arrival)
    const applyLandcover = (res) => {
      if (!res?.rasters?.length) return false;
      for (const r of res.rasters) {
        const spec = LANDCOVER.find((x) => x.name === r.name);
        if (!spec) continue;
        lcTextures[spec.slot]?.dispose();
        const tex = createDataTexture(r.data, r.width, r.height, `terrain-${r.name}`, anisotropy);
        lcTextures[spec.slot] = tex;
        setRaster(uniforms, spec.slot, tex, r.bounds);
      }
      return true;
    };
    if (applyLandcover(lc)) runB.terminate();
    else {
      poll(
        'land cover',
        async () => {
          const pngs = await fetchLandcover(ctx);
          if (!pngs.length) return false;
          const res = await runB.run('landcover', { pngs, zones });
          if (!applyLandcover(res)) return false;
          field = createHeightField(grids, { waterMasks: res.masks, flattenZones: zones });
          api.hasLandcover = field.hasLandcover;
          return true;
        },
        () => runB.terminate(),
      );
    }

    // imagery (+ late arrival)
    const applyImagery = (im) => {
      if (!im) return false;
      let any = false;
      for (const [slot, entry] of [
        ['ImgBase', im.base],
        ['ImgHi', im.hi],
      ]) {
        if (!entry?.bitmap) continue;
        imgTextures[slot]?.dispose();
        const tex = bitmapTexture(entry.bitmap, `terrain-${slot}`, anisotropy);
        imgTextures[slot] = tex;
        setRaster(uniforms, slot, tex, entry.bounds);
        any = true;
      }
      return any;
    };
    const im = await imageryP;
    if (!applyImagery(im) || !im.hi || !im.base) {
      poll('imagery', async () => {
        const again = await fetchImagery(ctx);
        return applyImagery(again) && !!again.hi && !!again.base;
      });
    }
    const far = await farMetaP;
    if (far) {
      imgTextures.ImgFar = bitmapTexture(far.bitmap, 'terrain-far', anisotropy);
      setRaster(uniforms, 'ImgFar', imgTextures.ImgFar, far.bounds);
    }
    if (disposed) {
      renderer.dispose();
      return;
    }
    ctx.scene.add(renderer.group);
    gpu = { uniforms, renderer };
    offSettings = ctx.bus?.on?.('settings:changed', ({ key, value }) => {
      if (key === 'quality') renderer.setQuality(value);
    });
    api.object = renderer.group;
    api.uniforms = uniforms;
    api.stats = () => ({ ...renderer.stats, drawCalls: 2, lod: renderer.config });
    api.debug.renderer = renderer;
    timings.gpu = Math.round(performance.now() - t0);
  }

  api.debug = {
    /** 0 off, 1 LOD levels, 2 normals, 3 land cover, 4 imagery only */
    mode: (m) => gpu && (gpu.uniforms.uDebug.value = m | 0),
    freeze: (on = true) => gpu?.renderer.freeze(on),
    renderer: null,
  };
  api.dispose = () => {
    disposed = true;
    clearTimeout(pollTimer);
    offSettings?.();
    gpu?.renderer.dispose();
    for (const t of [...owned, ...Object.values(lcTextures), ...Object.values(imgTextures)]) t?.dispose();
    heightTex?.dispose();
    runA.terminate();
    runB.terminate();
    if (ctx.world.terrain === api) ctx.world.terrain = null;
  };
  let seaPlane; // undefined until first looked up
  /** Resolves when the terrain is drawable (textures + renderer built). */
  api.ready = buildGpu().catch((err) => console.error('[terrain] GPU setup failed', err));
  if (ctx.manual) await api.ready; // deterministic tests: draw from the first frame
  timings.total = Math.round(performance.now() - t0);
  emit('Terrain ready', 1);

  return {
    update(dt, c = ctx) {
      if (!gpu) return;
      gpu.uniforms.uNight.value = c.env?.nightFactor ?? 0;
      // shoreline cut only when an opaque sea plane is there to show through the cut
      if ((c.time?.frame ?? 0) % 60 === 0 || seaPlane === undefined) {
        seaPlane = c.scene.getObjectByName('env-water') ?? c.scene.getObjectByName('sea') ?? null;
        gpu.uniforms.uCoastCut.value = seaPlane?.visible !== false && seaPlane && !seaPlane.material?.transparent ? 1 : 0;
      }
    },
    dispose: api.dispose,
  };
}

// ------------------------------------------------------------------------------------------ helpers
function flatFallback() {
  const b = Object.freeze({ minX: -1e5, maxX: 1e5, minZ: -1e5, maxZ: 1e5 });
  return {
    getHeight: () => 0,
    isWater: () => false,
    getNormal: (x, z, out = { x: 0, y: 1, z: 0 }) => ((out.x = 0), (out.y = 1), (out.z = 0), out),
    bounds: b,
    heightTexture: null,
    fallback: true,
  };
}

async function fetchLandcover(ctx) {
  const out = [];
  await Promise.all(
    LANDCOVER.map(async (s) => {
      try {
        const [bytes, meta] = await Promise.all([ctx.data.binary(s.png), ctx.data.json(s.json).catch(() => null)]);
        out.push({ name: s.name, bytes: new Uint8Array(bytes), meta });
      } catch {
        /* not there (yet) */
      }
    }),
  );
  return out;
}

async function fetchImagery(ctx) {
  let meta;
  try {
    meta = await ctx.data.json('imagery.json');
  } catch {
    return null;
  }
  const load = async (e) => {
    if (!e?.file || !e.bounds) return null;
    try {
      return { bitmap: await ctx.data.bitmap(e.file), bounds: e.bounds };
    } catch {
      return null;
    }
  };
  const [hi, base] = await Promise.all([load(meta.hi), load(meta.base)]);
  return { hi, base, meta };
}

async function fetchFarImagery(ctx, far) {
  try {
    return { bitmap: await ctx.data.bitmap(far.file), bounds: far.bounds };
  } catch {
    return null;
  }
}

function bitmapTexture(bitmap, name, anisotropy) {
  const t = new THREE.Texture(bitmap);
  t.colorSpace = THREE.SRGBColorSpace;
  t.flipY = false;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = anisotropy;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.name = name;
  t.needsUpdate = true;
  return t;
}

/** Contract heightTexture: BASE grid, linear filtered (float if filterable, else half float). */
function makeLinearHeightTexture(ctx, field) {
  const g = field.grids.length > 1 ? field.grids[field.grids.length - 2] : field.grids[0];
  const floatLinear = !!ctx.renderer?.extensions?.has?.('OES_texture_float_linear');
  let tex;
  if (floatLinear) {
    tex = new THREE.DataTexture(g.data, g.width, g.height, THREE.RedFormat, THREE.FloatType);
  } else {
    const half = new Uint16Array(g.data.length);
    for (let i = 0; i < half.length; i++) half[i] = THREE.DataUtils.toHalfFloat(g.data[i]);
    tex = new THREE.DataTexture(half, g.width, g.height, THREE.RedFormat, THREE.HalfFloatType);
  }
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.name = 'terrain-height-linear';
  const bounds = { minX: g.minX, minZ: g.minZ, maxX: g.minX + g.width * g.spacing, maxZ: g.minZ + g.height * g.spacing };
  tex.userData = {
    bounds,
    spacing: g.spacing,
    channel: 'r',
    units: 'metres MSL (negative = seabed)',
    type: floatLinear ? 'float32' : 'float16',
    mapping: 'uv = ((x - minX) / (maxX - minX), (z - minZ) / (maxZ - minZ)); texel centres at +0.5; row 0 = north (v = 0), flipY false',
    // vec4 for shaders: uv = (xz - b.xy) * b.zw
    uvTransform: [bounds.minX, bounds.minZ, 1 / (bounds.maxX - bounds.minX), 1 / (bounds.maxZ - bounds.minZ)],
  };
  tex.needsUpdate = true;
  return tex;
}
