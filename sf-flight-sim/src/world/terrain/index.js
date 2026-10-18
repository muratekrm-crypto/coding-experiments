// Terrain system (owner: terrain agent). Real DEM + bathymetry (terrain.bin: FAR 240 m ⊃ BASE 30 m ⊃
// HI 10 m nested grids) with the airport flatten zones baked in, rendered as a GPU CDLOD quadtree
// (2 draw calls out to the ~150 km horizon) and shaded with the Sentinel-2 imagery + land cover.
//
// Sets ctx.world.terrain = { getHeight, isWater, getNormal, bounds, heightTexture, … } before init
// resolves. Heavy decoding runs in Web Workers (loader.js / worker.js).
//
// Texture units (the critical budget: 16 per fragment shader on D3D11 / Metal): the terrain program
// binds 8 textures of its own — node list, height atlas, shading atlas, land-cover array, 3 imagery
// rasters, detail array (shaders.js TERRAIN_SAMPLERS; material.js drops optional ones on smaller GPUs).
// GPU memory (~110 MB with texture compression, ~210 MB without): imagery BC1 ~12 MB (bc1.js; RGBA8
// ~85 MB), shading atlas RGTC2 ~29 MB (rgtc.js; RGBA8 ~54 MB) — both encoded in workers where the GPU
// has the formats — land-cover array RGBA4 + mips ~37 MB, height atlas R16F ~20 MB, contract
// heightTexture ~6 MB, detail array ~6 MB.
import * as THREE from 'three';
import { FLATTEN_ZONES } from '../airports/flatten.js';
import { createHeightField, conformCoast, WATER_LEVEL } from './heightfield.js';
import { jobPrepare, jobDetailTextures, CANOPY_SHADOW_ELEVATIONS } from './jobs.js';
import { createJobRunner } from './loader.js';
import { buildHeightAtlas, composeLayers, extractTile, halfFloor } from './atlas.js';
import {
  createHeightAtlasTexture,
  createDataTexture,
  createArrayTexture,
  createTerrainUniforms,
  createShadingRGTexture,
  setRaster,
  setLandcover,
} from './material.js';
import { createTerrainRenderer } from './mesh.js';
import { LOD_DEFAULTS } from './cdlod.js';

export { loadTerrainData, createHeightField, bakeFlattenZones, buildWaterMasks, conformCoast } from './heightfield.js';

/** Land-cover rasters, in the order of the land-cover array's layers (shaders.js LANDCOVER_LAYERS). */
const LANDCOVER = [
  { name: 'landcover-hi', png: 'landcover-hi.png', json: 'landcover-hi.json' },
  { name: 'landcover', png: 'landcover.png', json: 'landcover.json' },
];
// Late data files (another agent's pipeline still running): look again after 5, 10, 20 … 160 s
// (~5 min in all) with ONE cheap request per try (the .json), so a missing file costs a handful of
// 404s, not hundreds.
const POLL_FIRST_MS = 5000;
const POLL_TRIES = 6;
/** Fraction of the env light's colour cast removed from the imagery (it already holds daylight). */
const WB_STRENGTH = 0.8;
/**
 * Reference light of the photo calibration (shaders.js tPhotoAlbedo): the env's noon on flat ground —
 * tone-mapping exposure x (sun + hemisphere + IBL sky) irradiance — so a midday view reproduces the
 * imagery's own values instead of tone-mapping the graded photo a second time.
 */
export const PHOTO_REFERENCE = Object.freeze({ exposure: 0.95, irradiance: 3.4 });
/**
 * Straw hue floor of the lit dry grass (shaders.js tStrawLit), as green/red share above blue:
 * 0.6 ≈ 36° by day; with the sun low it eases to ≈ 26° (golden-hour light stays warm, never salmon).
 */
export const STRAW_HUE = Object.freeze({ day: 0.6, low: 0.43 });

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
  const maxAniso = ctx.renderer?.capabilities?.getMaxAnisotropy?.() ?? 4;
  const anisotropy = Math.min(8, maxAniso);
  const imgAnisotropy = Math.min(16, maxAniso); // grazing runway views: keep the imagery crisp
  const maxTextureSize = ctx.renderer?.capabilities?.maxTextureSize ?? 4096;
  // GPU texture compression where the GPU has it (every desktop GPU): BC1 (sRGB S3TC) imagery and an
  // RGTC2 shading atlas, both encoded in workers. ?bc1=0 / ?rgtc=0 turn them off (A/B, tests).
  const urlOff = (k) => typeof location !== 'undefined' && new URLSearchParams(location.search).get(k) === '0';
  const hasExt = (name) => !!ctx.renderer?.extensions?.has?.(name);
  const bc1 = !urlOff('bc1') && hasExt('WEBGL_compressed_texture_s3tc_srgb');
  const rgtc = !urlOff('rgtc') && hasExt('EXT_texture_compression_rgtc');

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

  // BC1 compression of the imagery starts as soon as its bytes are here, in its own worker, in
  // parallel with the decode / land-cover / atlas work (buildGpu() applies the results)
  const rasterRunners = new Set(); // BC1 compression workers in flight
  /** [slot, entry] pairs -> [{slot, entry, compressed: Promise<result | null>}] (one worker per batch). */
  const compressBatch = (list) => {
    const runner = bc1 && list.some(([, e]) => e?.bytes) ? createJobRunner() : null;
    if (runner) rasterRunners.add(runner);
    const jobs = list.map(([slot, entry]) => {
      const t = performance.now();
      const compressed =
        runner && entry?.bytes
          ? runner.run('bc1', { bytes: entry.bytes, type: mimeOf(entry.file) }, { transfer: false }).then(
              (res) => ((timings[`bc1${slot}`] = Math.round(performance.now() - t)), res),
              (err) => {
                // no image decoding in workers (older browsers): the RGBA8 texture stays
                console.info(`[terrain] ${entry.file}: BC1 compression unavailable (${err?.message ?? err}), keeping RGBA8`);
                return null;
              },
            )
          : Promise.resolve(null);
      const job = { slot, entry, compressed, result: null };
      compressed.then((res) => (job.result = res));
      return job;
    });
    Promise.all(jobs.map((j) => j.compressed)).finally(() => {
      runner?.terminate();
      rasterRunners.delete(runner);
    });
    return jobs;
  };
  // the base raster first: it covers the most ground (the far ring last)
  const imageryJobsP = Promise.all([imageryP, farMetaP]).then(([im, far]) => ({
    im,
    jobs: compressBatch([
      ['ImgBase', im?.base],
      ['ImgHi', im?.hi],
      ['ImgFar', far],
    ]),
  }));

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
  const detailP = runB.run('detail', {}).catch(() => jobDetailTextures());
  const grids = await gridsP;
  timings.decode = Math.round(performance.now() - t1);
  const lc = await lcP;
  timings.landcover = Math.round(performance.now() - t1);
  // Coastline conformance against the land cover actually loaded (heightfield.js conformCoast): the
  // main-thread copy here (CPU queries), worker A's own copy in stage 2 (atlases + node bounds) — the
  // masks are copied to it, not transferred (isWater keeps using them).
  const masks = lc?.masks ?? [];
  if (masks.length) {
    const tc = performance.now();
    const r = conformCoast(grids, masks);
    timings.coast = { ms: Math.round(performance.now() - tc), lowered: r.lowered, lifted: r.lifted };
  }
  const prepP = runA
    .run('prepare', { grids: runA.threaded ? undefined : grids, masks: runA.threaded ? masks : undefined, maxSize: maxTextureSize, rgtc }, { transfer: false })
    .catch((err) => {
      console.warn('[terrain] prepare in worker failed, running inline', err);
      return jobPrepare(grids, null, { maxSize: maxTextureSize });
    });

  // ---- CPU query API (set before init resolves) ----------------------------------------------
  let field = createHeightField(grids, { waterMasks: masks, flattenZones: zones });
  const baseIndex = grids.length > 1 ? grids.length - 2 : 0;
  let heightTex = null; // contract heightTexture (R16F, linear) over the BASE grid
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
     * Linear-filtered half-float height texture over the BASE grid (incl. flatten zones). R = metres
     * MSL, rounded down to half precision (<= 2 mm low near sea level). Mapping in userData (bounds,
     * spacing): uv = ((x - minX) / (maxX - minX), (z - minZ) / (maxZ - minZ)), texel centres at +0.5,
     * row 0 = north (flipY false). Created on first access.
     */
    get heightTexture() {
      return (heightTex ??= halfHeightTexture(grids[baseIndex]));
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
  let canopyShadowTable = null; // jobCanopyTexture().shadowMean
  let disposed = false;
  const owned = [];
  const imgTextures = {};
  let lcTexture = null;
  let offSettings = null;

  const pollTimers = new Set();
  /** Retries `attempt` with exponential backoff (5 s, 10 s, 20 s … POLL_TRIES times). */
  function poll(label, attempt, onDone) {
    let tries = 0;
    let delay = POLL_FIRST_MS;
    let timer = 0;
    const tick = async () => {
      pollTimers.delete(timer);
      if (disposed) return;
      tries++;
      let ok = false;
      try {
        ok = await attempt();
      } catch {
        ok = false;
      }
      if (disposed) return;
      if (ok) {
        console.info(`[terrain] ${label} loaded (late)`);
        onDone?.();
      } else if (tries < POLL_TRIES) {
        delay *= 2;
        timer = setTimeout(tick, delay);
        pollTimers.add(timer);
      } else onDone?.();
    };
    timer = setTimeout(tick, delay);
    pollTimers.add(timer);
  }

  async function buildGpu() {
    const [prep, details] = await Promise.all([prepP, detailP]);
    timings.prepare = Math.round(performance.now() - t1);
    runA.terminate();
    if (disposed) return;
    const layout = prep.layout;
    // contract heightTexture straight from the atlas' BASE tile (no main-thread conversion)
    if (!heightTex) heightTex = halfHeightTexture(grids[baseIndex], extractTile(prep.heights, layout, baseIndex));
    const heightAtlas = releaseAfterUpload(createHeightAtlasTexture(prep.heights, layout));
    // RGTC2 2-layer array from the worker (rgtc.js), or RGBA8 (no RGTC / main-thread fallback)
    const shadingAtlas = prep.shadingRG
      ? createShadingRGTexture(prep.shadingRG, 'terrain-shading-atlas', anisotropy)
      : releaseAfterUpload(createDataTexture(prep.shading, layout.width, layout.height, 'terrain-shading-atlas', anisotropy));
    const detailTexture = releaseAfterUpload(createArrayTexture(details.data, details.size, details.size, details.depth, 'terrain-detail', { repeat: true, anisotropy }));
    owned.push(heightAtlas, shadingAtlas, detailTexture);
    const uniforms = createTerrainUniforms({
      grids,
      layout,
      heightTexture: heightAtlas,
      shadingTexture: shadingAtlas,
      nodeTexture: null,
      detailTexture,
      root: { x: LOD_DEFAULTS.rootX, z: LOD_DEFAULTS.rootZ },
      shadingSize: prep.shadingRG ? { width: prep.shadingRG.width, height: prep.shadingRG.height } : undefined,
    });
    canopyShadowTable = details.canopyShadowMean ?? null;
    uniforms.uImgGain.value = Math.PI / (PHOTO_REFERENCE.exposure * PHOTO_REFERENCE.irradiance);
    uniforms.uNight.value = ctx.env?.nightFactor ?? 0;
    updateLighting(uniforms, ctx, canopyShadowTable);
    const renderer = createTerrainRenderer({ uniforms, nGrids: grids.length, pyramids: prep.pyramids, quality: ctx.settings?.quality ?? 'high' });

    // land cover: ONE 2D array texture, a layer per raster (+ late arrival). The packed rasters stay
    // on the CPU only while a layer is still missing (a late raster rebuilds the whole array).
    const lcData = LANDCOVER.map(() => null);
    const lcHave = LANDCOVER.map(() => false);
    const applyLandcover = (res) => {
      let any = false;
      for (const r of res?.rasters ?? []) {
        const k = LANDCOVER.findIndex((x) => x.name === r.name);
        if (k < 0) continue;
        lcData[k] = r;
        lcHave[k] = true;
        any = true;
      }
      if (!any) return false;
      const arr = composeLayers(lcData, 1);
      const complete = lcHave.every(Boolean);
      lcTexture?.dispose();
      lcTexture = createArrayTexture(arr.data, arr.width, arr.height, arr.depth, 'terrain-landcover', { anisotropy });
      setLandcover(uniforms, lcTexture, lcData.map((r, k) => r && { bounds: r.bounds, scale: arr.scale[k] }));
      if (complete) {
        releaseAfterUpload(lcTexture);
        lcData.fill(null); // every layer is on the GPU now
      }
      return true;
    };
    const missingLandcover = () => LANDCOVER.filter((_, k) => !lcHave[k]);
    applyLandcover(lc);
    if (!missingLandcover().length) runB.terminate();
    else {
      // any raster still missing (another agent's pipeline still writing): fetch just those later,
      // then extend the CPU water masks and the coastline conformance with them
      let lcMasks = masks.slice();
      poll(
        'land cover',
        async () => {
          const pngs = await fetchLandcover(ctx, missingLandcover());
          if (!pngs.length) return false;
          const res = await runB.run('landcover', { pngs, zones });
          if (!applyLandcover(res)) return false;
          lcMasks = [...lcMasks, ...res.masks];
          conformCoast(grids, res.masks);
          // heights changed near the coast: refresh the GPU copies (atlas + contract texture)
          heightAtlas.image = { data: buildHeightAtlas(grids, layout), width: layout.width, height: layout.height };
          releaseAfterUpload(heightAtlas).needsUpdate = true;
          if (heightTex) {
            heightTex.image = { data: halfData(grids[baseIndex]), width: grids[baseIndex].width, height: grids[baseIndex].height };
            releaseAfterUpload(heightTex).needsUpdate = true;
          }
          field = createHeightField(grids, { waterMasks: lcMasks, flattenZones: zones });
          api.hasLandcover = field.hasLandcover;
          return missingLandcover().length === 0;
        },
        () => runB.terminate(),
      );
    }

    // imagery (+ late arrival). With WEBGL_compressed_texture_s3tc_srgb every raster is BC1-compressed
    // in a worker (bc1.js: ~85 -> ~12 MB of GPU memory); until then (and on GPUs without it) it is an
    // RGBA8 texture from an ImageBitmap. Manual / test mode waits for the final textures.
    const setTexture = (slot, tex, bounds, scale) => {
      const old = imgTextures[slot];
      imgTextures[slot] = tex;
      setRaster(uniforms, slot, tex, bounds, scale);
      if (!old || old === tex) return;
      old.dispose();
      // replaced before its first upload: release the decoded pixels now, not at the next GC
      if (typeof ImageBitmap !== 'undefined' && old.image instanceof ImageBitmap) old.image.close();
    };
    const toBitmap = async (slot, entry) => {
      try {
        const bmp = await decodeBitmap(entry);
        if (disposed) return void bmp.close?.();
        setTexture(slot, bitmapTexture(bmp, `terrain-${slot}`, imgAnisotropy), entry.bounds, [1, 1]);
      } catch (err) {
        console.warn(`[terrain] ${entry.file} could not be decoded`, err);
      }
    };
    /**
     * Shows one raster: the RGBA8 texture first (unless the BC1 result is awaited anyway: manual /
     * test mode), then the BC1 one when its worker job delivers.
     * @param {{slot:string, entry:object, compressed:Promise<object|null>, result:object|null}} job
     *   result: the compressed raster once its job has delivered
     * @returns {{quick: Promise<void>, done: Promise<boolean>}}
     */
    const applyRaster = ({ slot, entry, compressed, result }) => {
      if (!entry?.bytes) return { quick: Promise.resolve(), done: Promise.resolve(false) };
      // (no RGBA8 stand-in when the BC1 texture is already there)
      const quick = (!bc1 || !ctx.manual) && !result ? toBitmap(slot, entry) : Promise.resolve();
      const done = (async () => {
        const res = await compressed;
        await quick; // never let the RGBA8 texture replace the compressed one
        if (disposed) return false;
        if (res) setTexture(slot, compressedTexture(res, `terrain-${slot}`, imgAnisotropy), entry.bounds, [res.srcWidth / res.width, res.srcHeight / res.height]);
        else if (!imgTextures[slot]) await toBitmap(slot, entry);
        return !!imgTextures[slot];
      })();
      return { quick, done };
    };
    const { im, jobs } = await imageryJobsP;
    const applied = jobs.map(applyRaster);
    await Promise.all(applied.map((r) => (ctx.manual ? r.done : r.quick)));
    if (!im?.hi || !im?.base) {
      const have = { hi: !!im?.hi, base: !!im?.base };
      poll('imagery', async () => {
        // only the rasters still missing (one cheap .json request when none is there yet)
        const again = await fetchImagery(ctx, have);
        const late = compressBatch([
          ['ImgBase', again?.base],
          ['ImgHi', again?.hi],
        ]);
        await Promise.all(late.map((j) => applyRaster(j).done));
        have.hi ||= !!again?.hi;
        have.base ||= !!again?.base;
        return have.hi && have.base;
      });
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
    api.stats = () => ({ ...renderer.stats, drawCalls: 2, lod: renderer.config, samplers: renderer.materials[0].userData.samplerPlan ?? null });
    api.debug.renderer = renderer;
    api.debug.layout = layout;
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
    for (const t of pollTimers) clearTimeout(t);
    pollTimers.clear();
    offSettings?.();
    gpu?.renderer.dispose();
    for (const t of [...owned, lcTexture, ...Object.values(imgTextures)]) t?.dispose();
    heightTex?.dispose();
    runA.terminate();
    runB.terminate();
    for (const r of rasterRunners) r.terminate();
    rasterRunners.clear();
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
      updateLighting(gpu.uniforms, c, canopyShadowTable);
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

/** Land-cover PNG bytes + metadata of `specs` (default: all); rasters not there (yet) are skipped. */
async function fetchLandcover(ctx, specs = LANDCOVER) {
  const out = [];
  await Promise.all(
    specs.map(async (s) => {
      // the small .json first: when the raster is not there (yet) that is the only request that fails
      let meta;
      try {
        meta = await ctx.data.json(s.json);
      } catch {
        return;
      }
      try {
        out.push({ name: s.name, bytes: new Uint8Array(await ctx.data.binary(s.png)), meta });
      } catch {
        /* json without its png (pipeline still writing): try again later */
      }
    }),
  );
  return out;
}

/**
 * imagery.json + the bytes of its rasters (decoded later: ImageBitmap and / or BC1 in a worker);
 * `skip` {hi, base}: rasters already loaded (not fetched again).
 */
async function fetchImagery(ctx, skip = {}) {
  let meta;
  try {
    meta = await ctx.data.json('imagery.json');
  } catch {
    return null;
  }
  const load = async (e, done) => {
    if (done || !e?.file || !e.bounds) return null;
    try {
      return { bytes: new Uint8Array(await ctx.data.binary(e.file)), bounds: e.bounds, file: e.file };
    } catch {
      return null;
    }
  };
  const [hi, base] = await Promise.all([load(meta.hi, skip.hi), load(meta.base, skip.base)]);
  return { hi, base, meta };
}

async function fetchFarImagery(ctx, far) {
  try {
    return { bytes: new Uint8Array(await ctx.data.binary(far.file)), bounds: far.bounds, file: far.file };
  } catch {
    return null;
  }
}

const mimeOf = (file) => (/\.png$/i.test(file) ? 'image/png' : /\.webp$/i.test(file) ? 'image/webp' : 'image/jpeg');

/** ImageBitmap of fetched image bytes, read like ctx.data.bitmap() (no colour conversion / premultiply). */
function decodeBitmap(entry) {
  return createImageBitmap(new Blob([entry.bytes], { type: mimeOf(entry.file) }), {
    imageOrientation: 'from-image',
    premultiplyAlpha: 'none',
    colorSpaceConversion: 'none',
  });
}

/**
 * sRGB BC1 texture of a worker's compressImageBC1() result (bc1.js); the padded mip chain stops where a
 * level would no longer be a multiple of 4 texels. The block data is dropped once uploaded.
 */
function compressedTexture(res, name, anisotropy) {
  const t = new THREE.CompressedTexture(res.mipmaps, res.width, res.height, THREE.RGB_S3TC_DXT1_Format, THREE.UnsignedByteType);
  t.colorSpace = THREE.SRGBColorSpace;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  t.anisotropy = anisotropy;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.name = name;
  t.userData.bytes = res.mipmaps.reduce((a, m) => a + m.data.byteLength, 0);
  t.onUpdate = () => {
    t.onUpdate = null;
    t.mipmaps = t.mipmaps.map((m) => ({ width: m.width, height: m.height, data: null }));
  };
  t.needsUpdate = true;
  return t;
}

/**
 * Drops the CPU-side pixels (typed array / ImageBitmap) once three has uploaded the texture: only
 * the GPU copy is sampled, and on integrated GPUs both copies would sit in the same system RAM
 * (~140 MB for the imagery, land cover and atlases). For textures that are never re-uploaded as they
 * are (a late raster gets a NEW texture or new image data, re-armed by calling this again).
 */
function releaseAfterUpload(tex) {
  const prev = tex.onUpdate;
  tex.onUpdate = (t) => {
    t.onUpdate = prev ?? null;
    prev?.(t);
    const img = t.image;
    if (typeof ImageBitmap !== 'undefined' && img instanceof ImageBitmap) img.close();
    else if (img?.data) t.image = { width: img.width, height: img.height, depth: img.depth, data: null };
  };
  return tex;
}

function bitmapTexture(bitmap, name, anisotropy) {
  const t = releaseAfterUpload(new THREE.Texture(bitmap));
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

/** Documents the contract heightTexture mapping in texture.userData. */
function describeHeightTexture(tex, g, type) {
  const bounds = { minX: g.minX, minZ: g.minZ, maxX: g.minX + g.width * g.spacing, maxZ: g.minZ + g.height * g.spacing };
  tex.userData = {
    ...tex.userData,
    bounds,
    spacing: g.spacing,
    channel: 'r',
    units: 'metres MSL (negative = seabed), rounded down to half precision',
    type,
    mapping: 'uv = ((x - minX) / (maxX - minX), (z - minZ) / (maxZ - minZ)); texel centres at +0.5; row 0 = north (v = 0), flipY false',
    // vec4 for shaders: uv = (xz - b.xy) * b.zw
    uvTransform: [bounds.minX, bounds.minZ, 1 / (bounds.maxX - bounds.minX), 1 / (bounds.maxZ - bounds.minZ)],
  };
  return tex;
}

/** Half-float bits of a grid (rounded toward -Infinity, like the GPU height atlas). */
function halfData(g) {
  const out = new Uint16Array(g.data.length);
  for (let i = 0; i < out.length; i++) out[i] = halfFloor(g.data[i]);
  return out;
}

/** The contract heightTexture: a linear-filtered half-float copy of grid g (data: its half bits). */
function halfHeightTexture(g, data = halfData(g)) {
  const tex = new THREE.DataTexture(data, g.width, g.height, THREE.RedFormat, THREE.HalfFloatType);
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.unpackAlignment = 2;
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.name = 'terrain-height-linear';
  describeHeightTexture(tex, g, 'float16');
  tex.needsUpdate = true;
  return releaseAfterUpload(tex);
}

const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Per-frame light-dependent uniforms of the terrain material (from ctx.env, defensively):
 *  - uWB: partial white balance for the imagery albedo. The satellite colours already contain real
 *    daylight, so lighting them with the env's tinted light double-tints them (blue at noon: the sky
 *    reaches the ground twice, through the hemisphere light AND the PMREM environment map). Removes
 *    WB_STRENGTH of the light's chroma on a horizontal surface by day; fades out toward sunset (golden
 *    light stays golden) and at night (moonlight stays blue).
 *  - uStraw / uStrawHue: the dry-grass hue floor of the lit colour (off at night) and its hue, which
 *    eases from ~36° by day to ~26° with the sun low — the warm light still tints the hills golden-orange
 *    at golden hour, it only stops at salmon / rust.
 *  - uSunXZ / uSunShare / uCanopyShadowMean: sun direction, direct-sun share of the light on flat
 *    ground and the canopy pattern's mean cast shadow (crown shadows in shaders.js).
 *  - uInvTone: photo calibration only while the renderer tone-maps with ACES.
 * @param {object} u terrain uniforms (material.js createTerrainUniforms)
 * @param {{env?:object, scene?:object, renderer?:object}} c engine context
 * @param {Float32Array|null} [shadowTable] jobCanopyTexture().shadowMean
 */
export function updateLighting(u, c, shadowTable = null) {
  const env = c?.env;
  const scene = c?.scene;
  u.uInvTone.value = c?.renderer?.toneMapping === THREE.ACESFilmicToneMapping ? 1 : 0;
  const night = env?.nightFactor ?? 0;
  const elev = Number.isFinite(env?.sunElevation) ? env.sunElevation : 45;
  const day = smoothstep(4, 22, elev);
  u.uStraw.value = 1 - night;
  u.uStrawHue.value = STRAW_HUE.low + (STRAW_HUE.day - STRAW_HUE.low) * day;
  const sun = env?.sun;
  const hemi = env?.hemi;
  const out = u.uWB.value;
  if (!sun?.color || !hemi?.color) {
    out.set(1, 1, 1);
    u.uSunShare.value = 0;
    return;
  }
  const sunUp = sun.visible !== false && !env.keyIsMoon && elev > 0;
  const sunI = sunUp ? sun.intensity * Math.sin((elev * Math.PI) / 180) : 0;
  const hi = hemi.intensity ?? 1;
  let r = sun.color.r * sunI + hemi.color.r * hi;
  let g = sun.color.g * sunI + hemi.color.g * hi;
  let b = sun.color.b * sunI + hemi.color.b * hi;
  // IBL: three adds albedo x (blurred environment radiance) ~ the sky irradiance / PI once more
  const ibl = scene?.environment ? (scene.environmentIntensity ?? 1) : 0;
  const sky = env.palette?.skyIrradiance;
  if (ibl > 0) {
    if (sky?.length === 3) {
      r += sky[0] * ibl;
      g += sky[1] * ibl;
      b += sky[2] * ibl;
    } else {
      r += (hemi.color.r * hi * ibl) / 0.75;
      g += (hemi.color.g * hi * ibl) / 0.75;
      b += (hemi.color.b * hi * ibl) / 0.75;
    }
  }
  const lum = (x, y, z) => 0.2126 * x + 0.7152 * y + 0.0722 * z;
  const L = lum(r, g, b);
  u.uSunShare.value = L > 1e-5 ? Math.min(1, lum(sun.color.r, sun.color.g, sun.color.b) * sunI / L) : 0;
  // sun direction for the canopy's cast shadows
  const d = env.sunDirection;
  if (d && sunUp) {
    const hl = Math.hypot(d.x, d.z);
    if (hl > 1e-4) u.uSunXZ.value.set(d.x / hl, d.z / hl, Math.min(d.y / hl, 50));
    else u.uSunXZ.value.set(1, 0, 50);
  }
  if (shadowTable?.length === CANOPY_SHADOW_ELEVATIONS.length) {
    const E = CANOPY_SHADOW_ELEVATIONS;
    const e = Math.min(Math.max(elev, E[0]), E[E.length - 1]);
    let i = 1;
    while (i < E.length - 1 && E[i] < e) i++;
    const t = (e - E[i - 1]) / (E[i] - E[i - 1]);
    u.uCanopyShadowMean.value = shadowTable[i - 1] + (shadowTable[i] - shadowTable[i - 1]) * Math.min(Math.max(t, 0), 1);
  }
  const k = WB_STRENGTH * day * (1 - night);
  if (!(L > 1e-5) || !(r > 1e-6 && g > 1e-6 && b > 1e-6) || k <= 0) return out.set(1, 1, 1);
  const f = (ch) => Math.min(1.35, Math.max(0.75, 1 + (L / ch - 1) * k));
  return out.set(f(r), f(g), f(b));
}
