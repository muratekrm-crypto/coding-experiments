// Terrain system (owner: terrain agent). Real DEM + bathymetry (terrain.bin: FAR 240 m ⊃ BASE 30 m ⊃
// HI 10 m nested grids) with the airport flatten zones baked in, rendered as a GPU CDLOD quadtree
// (2 draw calls out to the ~150 km horizon) and shaded with the Sentinel-2 imagery + land cover.
//
// Sets ctx.world.terrain = { getHeight, isWater, getNormal, bounds, heightTexture, … } before init
// resolves. Heavy decoding runs in Web Workers (loader.js / worker.js).
import * as THREE from 'three';
import { FLATTEN_ZONES } from '../airports/flatten.js';
import { createHeightField, conformCoast, WATER_LEVEL } from './heightfield.js';
import { jobPrepare, jobDetailTextures, CANOPY_SHADOW_ELEVATIONS } from './jobs.js';
import { createJobRunner } from './loader.js';
import { createHeightTexture, createDataTexture, createTerrainUniforms, setRaster } from './material.js';
import { createTerrainRenderer } from './mesh.js';
import { LOD_DEFAULTS } from './cdlod.js';

export { loadTerrainData, createHeightField, bakeFlattenZones, buildWaterMasks, conformCoast } from './heightfield.js';

const LANDCOVER = [
  { name: 'landcover-hi', png: 'landcover-hi.png', json: 'landcover-hi.json', slot: 'LcHi' },
  { name: 'landcover', png: 'landcover.png', json: 'landcover.json', slot: 'LcBase' },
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
  const detailP = runB.run('detail', { size: 256 }).catch(() => jobDetailTextures(256));
  const grids = await gridsP;
  timings.decode = Math.round(performance.now() - t1);
  const lc = await lcP;
  timings.landcover = Math.round(performance.now() - t1);
  // Coastline conformance against the land cover actually loaded (heightfield.js conformCoast): the
  // main-thread copy here (CPU queries + height textures), worker A's own copy in stage 2 (shading
  // maps + node bounds) — the masks are copied to it, not transferred (isWater keeps using them).
  const masks = lc?.masks ?? [];
  if (masks.length) timings.coast = conformCoast(grids, masks);
  const prepP = runA
    .run('prepare', { grids: runA.threaded ? undefined : grids, masks: runA.threaded ? masks : undefined }, { transfer: false })
    .catch((err) => {
      console.warn('[terrain] prepare in worker failed, running inline', err);
      return jobPrepare(grids);
    });

  // ---- CPU query API (set before init resolves) ----------------------------------------------
  let field = createHeightField(grids, { waterMasks: masks, flattenZones: zones });
  // The BASE grid's R32F texture doubles as the contract heightTexture when float textures can be
  // linearly filtered (texelFetch in the terrain shader ignores the filter): one 12 MB copy, not two.
  const floatLinear = !!ctx.renderer?.extensions?.has?.('OES_texture_float_linear');
  const baseIndex = grids.length > 1 ? grids.length - 2 : 0;
  let baseHeightTex = null;
  const getBaseHeightTexture = () => {
    if (!baseHeightTex) {
      baseHeightTex = createHeightTexture(grids[baseIndex]);
      if (floatLinear) {
        baseHeightTex.minFilter = baseHeightTex.magFilter = THREE.LinearFilter;
        describeHeightTexture(baseHeightTex, grids[baseIndex], 'float32');
      }
    }
    return baseHeightTex;
  };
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
      if (floatLinear) return getBaseHeightTexture();
      return (heightTex ??= makeHalfHeightTexture(grids[baseIndex]));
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
  const lcTextures = {};
  const imgTextures = {};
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
    const heightTextures = grids.map((g, k) => (k === baseIndex ? getBaseHeightTexture() : createHeightTexture(g)));
    const shadingTextures = grids.map((g, k) => releaseAfterUpload(createDataTexture(prep.shading[k], g.width, g.height, `terrain-shading-${g.name}`, anisotropy)));
    const tiled = (t, name) => {
      const tex = createDataTexture(t.data ?? t, t.size ?? 256, t.size ?? 256, name, anisotropy);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      return tex;
    };
    const detailTexture = tiled(details.detail ?? details, 'terrain-detail');
    const canopyTexture = details.canopy ? tiled(details.canopy, 'terrain-canopy') : null;
    const grassTexture = details.grass ? tiled(details.grass, 'terrain-grass') : null;
    owned.push(...heightTextures.filter((t) => t !== baseHeightTex), ...shadingTextures, detailTexture);
    for (const t of [canopyTexture, grassTexture]) if (t) owned.push(t);
    const uniforms = createTerrainUniforms({
      grids,
      heightTextures,
      shadingTextures,
      nodeTexture: null,
      detailTexture,
      canopyTexture,
      grassTexture,
      root: { x: LOD_DEFAULTS.rootX, z: LOD_DEFAULTS.rootZ },
    });
    canopyShadowTable = details.canopy?.shadowMean ?? null;
    uniforms.uImgGain.value = Math.PI / (PHOTO_REFERENCE.exposure * PHOTO_REFERENCE.irradiance);
    uniforms.uNight.value = ctx.env?.nightFactor ?? 0;
    updateLighting(uniforms, ctx, canopyShadowTable);
    const renderer = createTerrainRenderer({ uniforms, nGrids: grids.length, pyramids: prep.pyramids, quality: ctx.settings?.quality ?? 'high' });

    // land cover textures (+ late arrival)
    const applyLandcover = (res) => {
      if (!res?.rasters?.length) return false;
      for (const r of res.rasters) {
        const spec = LANDCOVER.find((x) => x.name === r.name);
        if (!spec) continue;
        lcTextures[spec.slot]?.dispose();
        const tex = releaseAfterUpload(createDataTexture(r.data, r.width, r.height, `terrain-${r.name}`, anisotropy));
        lcTextures[spec.slot] = tex;
        setRaster(uniforms, spec.slot, tex, r.bounds);
      }
      return true;
    };
    applyLandcover(lc);
    const missingLandcover = () => LANDCOVER.filter((spec) => !lcTextures[spec.slot]);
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
          for (const t of heightTextures) t.needsUpdate = true;
          if (heightTex) {
            const src = grids[baseIndex].data;
            const dst = heightTex.image.data;
            for (let i = 0; i < dst.length; i++) dst[i] = THREE.DataUtils.toHalfFloat(src[i]);
            heightTex.needsUpdate = true;
          }
          field = createHeightField(grids, { waterMasks: lcMasks, flattenZones: zones });
          api.hasLandcover = field.hasLandcover;
          return missingLandcover().length === 0;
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
        const tex = bitmapTexture(entry.bitmap, `terrain-${slot}`, imgAnisotropy);
        imgTextures[slot] = tex;
        setRaster(uniforms, slot, tex, entry.bounds);
        any = true;
      }
      return any;
    };
    const im = await imageryP;
    if (!applyImagery(im) || !im.hi || !im.base) {
      const have = { hi: !!im?.hi, base: !!im?.base };
      poll('imagery', async () => {
        // only the rasters still missing (one cheap .json request when none is there yet)
        const again = await fetchImagery(ctx, have);
        applyImagery(again);
        have.hi ||= !!again?.hi;
        have.base ||= !!again?.base;
        return have.hi && have.base;
      });
    }
    const far = await farMetaP;
    if (far) {
      imgTextures.ImgFar = bitmapTexture(far.bitmap, 'terrain-far', imgAnisotropy);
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
    for (const t of pollTimers) clearTimeout(t);
    pollTimers.clear();
    offSettings?.();
    gpu?.renderer.dispose();
    for (const t of [...owned, ...Object.values(lcTextures), ...Object.values(imgTextures)]) t?.dispose();
    heightTex?.dispose();
    baseHeightTex?.dispose();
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

/** imagery.json + its rasters; `skip` {hi, base}: rasters already loaded (not fetched again). */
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
      return { bitmap: await ctx.data.bitmap(e.file), bounds: e.bounds };
    } catch {
      return null;
    }
  };
  const [hi, base] = await Promise.all([load(meta.hi, skip.hi), load(meta.base, skip.base)]);
  return { hi, base, meta };
}

async function fetchFarImagery(ctx, far) {
  try {
    return { bitmap: await ctx.data.bitmap(far.file), bounds: far.bounds };
  } catch {
    return null;
  }
}

/**
 * Drops the CPU-side pixels (typed array / ImageBitmap) once three has uploaded the texture: only
 * the GPU copy is sampled, and on integrated GPUs both copies would sit in the same system RAM
 * (~140 MB for the imagery, land cover and shading maps). Only for textures that are never
 * re-uploaded (a late raster gets a NEW texture); the height textures stay intact (shared with the
 * CPU height field).
 */
function releaseAfterUpload(tex) {
  const prev = tex.onUpdate;
  tex.onUpdate = (t) => {
    t.onUpdate = prev ?? null;
    prev?.(t);
    const img = t.image;
    if (typeof ImageBitmap !== 'undefined' && img instanceof ImageBitmap) img.close();
    else if (img?.data) t.image = { width: img.width, height: img.height, data: null };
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
    units: 'metres MSL (negative = seabed)',
    type,
    mapping: 'uv = ((x - minX) / (maxX - minX), (z - minZ) / (maxZ - minZ)); texel centres at +0.5; row 0 = north (v = 0), flipY false',
    // vec4 for shaders: uv = (xz - b.xy) * b.zw
    uvTransform: [bounds.minX, bounds.minZ, 1 / (bounds.maxX - bounds.minX), 1 / (bounds.maxZ - bounds.minZ)],
  };
  return tex;
}

/** Contract heightTexture when float32 textures cannot be filtered: a linear half-float copy. */
function makeHalfHeightTexture(g) {
  const half = new Uint16Array(g.data.length);
  for (let i = 0; i < half.length; i++) half[i] = THREE.DataUtils.toHalfFloat(g.data[i]);
  const tex = new THREE.DataTexture(half, g.width, g.height, THREE.RedFormat, THREE.HalfFloatType);
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.name = 'terrain-height-linear';
  describeHeightTexture(tex, g, 'float16');
  tex.needsUpdate = true;
  return tex;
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
  const sun = env?.sun;
  const hemi = env?.hemi;
  const out = u.uWB.value;
  if (!sun?.color || !hemi?.color) {
    out.set(1, 1, 1);
    u.uSunShare.value = 0;
    return;
  }
  const elev = Number.isFinite(env.sunElevation) ? env.sunElevation : 45;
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
  const k = WB_STRENGTH * smoothstep(4, 22, elev) * (1 - (env.nightFactor ?? 0));
  if (!(L > 1e-5) || !(r > 1e-6 && g > 1e-6 && b > 1e-6) || k <= 0) return out.set(1, 1, 1);
  const f = (ch) => Math.min(1.35, Math.max(0.75, 1 + (L / ch - 1) * k));
  return out.set(f(r), f(g), f(b));
}
