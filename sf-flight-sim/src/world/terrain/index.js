// Terrain system: real DEM (AWS Terrain Tiles, 7.5 m / 30 m / 240 m nested grids) rendered as a GPU
// CDLOD mesh (one instanced draw call) with satellite imagery, landcover-driven detail and a
// procedural far ring out to ~150 km. See CONTRACTS.md (world.terrain) and tools/terrain/.
import * as THREE from 'three';
import { FLATTEN_ZONES } from '../airports/flatten.js';
import { WORLD_BOUNDS } from '../../core/geo.js';
import { buildTerrain } from './build.js';
import { createHeightfield } from './heightfield.js';
import { createMinMaxQuery, CDLODSelector, QUAD_QUADS, validateRanges, pyramidRelief } from './lod.js';
import { createTerrainMaterial, createTerrainDepthMaterial, setMorphUniforms, setMaterialQuality } from './material.js';
import { generateCanopyTexture, generateGroundTexture } from './detail.js';
import { createSunShadow } from './sunshadow.js';
import { decodeLandcover, landcoverFromPixels } from './landcover.js';

/**
 * LOD distance of the finest (7.5 m) level per quality; every coarser level doubles it.
 * >= 900 m keeps the CDLOD morph condition valid on the steepest real slopes (Montara Mtn, Mt Tam,
 * Mt Diablo: ~240 m of relief per 240 m node) — see validateRanges() / lod.test.js.
 */
export const LOD_R0 = { low: 900, medium: 1000, high: 1150 };

/** Where the aircraft can be: the map plus a margin (for the LOD crack-free validation). */
export const FLYABLE_REGION = Object.freeze({
  minX: WORLD_BOUNDS.minX - 25000,
  maxX: WORLD_BOUNDS.maxX + 25000,
  minZ: WORLD_BOUNDS.minZ - 25000,
  maxZ: WORLD_BOUNDS.maxZ + 25000,
});
const LEVELS = 11; // 7.5 m … 7.68 km vertex spacing; level-10 nodes are 245 km wide
const MAX_INSTANCES = 256 * 16;

/**
 * Decodes terrain.bin (ArrayBuffer / Uint8Array, e.g. read from disk in Vitest) and bakes the flatten
 * zones + grid-edge blends; returns the CPU query object. Main-thread / Node helper — init() does the
 * same work in a worker.
 * @param {ArrayBuffer|Uint8Array} buffer terrain.bin
 * @param {object} meta terrain.json
 * @param {{zones?:object[], landcover?:object|null}} [opts] landcover: src/data/landcover.js object
 * @returns {Promise<ReturnType<typeof createHeightfield>>} { getHeight, getNormal, isWater, grids, … }
 */
export async function loadTerrainData(buffer, meta, { zones = FLATTEN_ZONES, landcover = null } = {}) {
  const built = await buildTerrain(buffer, meta, zones, { normals: false, minmax: false });
  return createHeightfield(built.grids, { zones, landcover });
}

/** Texel-edge bounds of a vertex-lattice grid texture (u = (x - minX) / (maxX - minX)). */
function textureBounds(g) {
  return {
    minX: g.x0 - g.dx / 2,
    maxX: g.x0 + (g.nx - 0.5) * g.dx,
    minZ: g.z0 - g.dx / 2,
    maxZ: g.z0 + (g.nz - 0.5) * g.dx,
  };
}

function heightTexture(g, filter) {
  const t = new THREE.DataTexture(g.h, g.nx, g.nz, THREE.RedFormat, THREE.FloatType);
  t.internalFormat = 'R16F'; // half float: filterable everywhere, driver converts the Float32 upload
  t.minFilter = filter;
  t.magFilter = filter;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.generateMipmaps = false;
  t.colorSpace = THREE.NoColorSpace;
  t.name = `terrain-height-${g.name}`;
  const b = textureBounds(g);
  t.userData = {
    ...b,
    bounds: { ...b },
    spacing: g.dx,
    width: g.nx,
    height: g.nz,
    units: 'metres MSL (negative = seabed)',
    mapping: 'u = (x - minX) / (maxX - minX), v = (z - minZ) / (maxZ - minZ); v = 0 is the NORTH edge (row 0); texel centres = DEM samples',
    // uv = xz * uvScale + uvOffset
    uvScale: [1 / (b.maxX - b.minX), 1 / (b.maxZ - b.minZ)],
    uvOffset: [-b.minX / (b.maxX - b.minX), -b.minZ / (b.maxZ - b.minZ)],
  };
  t.needsUpdate = true;
  return t;
}

function normalTexture(g, rg8) {
  const t = new THREE.DataTexture(rg8, g.nx, g.nz, THREE.RGFormat, THREE.UnsignedByteType);
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.colorSpace = THREE.NoColorSpace;
  t.name = `terrain-normal-${g.name}`;
  t.needsUpdate = true;
  return t;
}

/** Shared 17x17-vertex quadrant grid; position.xz = integer lattice coordinates. */
function createQuadrantGeometry() {
  const n = QUAD_QUADS + 1;
  const pos = new Float32Array(n * n * 3);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const k = (j * n + i) * 3;
      pos[k] = i;
      pos[k + 2] = j;
    }
  }
  const idx = [];
  for (let j = 0; j < QUAD_QUADS; j++) {
    for (let i = 0; i < QUAD_QUADS; i++) {
      const a = j * n + i;
      const b = a + 1;
      const c = a + n;
      const d = c + 1;
      // counter-clockwise seen from above (+Y): a(i,j) -> c(i,j+1) -> b(i+1,j)
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.instanceCount = 0;
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e7);
  geo.boundingBox = new THREE.Box3(new THREE.Vector3(-1e7, -1e3, -1e7), new THREE.Vector3(1e7, 1e4, 1e7));
  return geo;
}

/** Runs one job in a fresh module worker; rejects if workers are unavailable (caller falls back). */
function runWorker(message) {
  return new Promise((resolve, reject) => {
    let worker;
    try {
      worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    } catch (err) {
      reject(err);
      return;
    }
    worker.onmessage = (e) => {
      worker.terminate();
      if (e.data.ok) resolve(e.data.result);
      else reject(new Error(e.data.error));
    };
    worker.onerror = (e) => {
      worker.terminate();
      reject(e.error ?? new Error(e.message || 'terrain worker failed'));
    };
    worker.postMessage({ id: 1, ...message }); // copies (no transfer): the inline fallback can reuse the input
  });
}

async function buildInWorkerOrInline(buffer, meta, zones) {
  if (typeof Worker !== 'undefined') {
    try {
      return { ...(await runWorker({ type: 'terrain', buffer, meta, zones })), worker: true };
    } catch (err) {
      console.warn('[terrain] worker build failed, building on the main thread', err);
    }
  }
  return { ...(await buildTerrain(buffer, meta, zones)), worker: false };
}

async function makeDetailTextures(size = 512) {
  if (typeof Worker !== 'undefined') {
    try {
      return await runWorker({ type: 'detail', size });
    } catch (err) {
      console.warn('[terrain] detail worker failed, generating on the main thread', err);
    }
  }
  return { canopy: generateCanopyTexture(size), ground: generateGroundTexture(size) };
}

function detailTexture(renderer, data, size, name) {
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  t.colorSpace = THREE.NoColorSpace;
  t.name = name;
  t.needsUpdate = true;
  return t;
}

/** landcover.png -> src/data/landcover.js object (PNG decoded in the worker when possible). */
async function loadLandcoverData(ctx) {
  const bytes = await ctx.data.binary('landcover.png');
  let px = null;
  if (typeof Worker !== 'undefined') {
    try {
      px = await runWorker({ type: 'landcover', bytes });
    } catch (err) {
      console.warn('[terrain] landcover worker failed, decoding on the main thread', err);
    }
  }
  return landcoverFromPixels(px ?? decodeLandcover(bytes));
}

/**
 * @param {object} ctx engine context (CONTRACTS.md)
 */
export async function init(ctx) {
  const t0 = performance.now();
  const progress = (label, fraction) => ctx.bus.emit('loading:progress', { label, fraction });
  progress('Terrain', 0);
  const detailPromise = makeDetailTextures(512);
  const landcoverPromise = loadLandcoverData(ctx).catch((err) => {
    console.warn('[terrain] landcover unavailable, using height-based water test', err);
    return null;
  });
  const [meta, buffer] = await Promise.all([
    ctx.data.json('terrain.json'),
    ctx.data.binary('terrain.bin', { onProgress: (f) => progress('Terrain', 0.75 * f) }),
  ]);
  const tLoaded = performance.now();
  const built = await buildInWorkerOrInline(buffer, meta, FLATTEN_ZONES);
  const grids = built.grids;
  const [hi, base, far] = grids;
  const hf = createHeightfield(grids, { zones: FLATTEN_ZONES });
  const landcover = await landcoverPromise;
  if (landcover) hf.setLandcover(landcover);
  progress('Terrain', 0.85);

  // ---- GPU resources ---------------------------------------------------------------------
  const renderer = ctx.renderer;
  const maxTex = renderer.capabilities.maxTextureSize;
  if (Math.max(hi.nx, hi.nz) > maxTex) console.warn(`[terrain] hi grid ${hi.nx}x${hi.nz} exceeds MAX_TEXTURE_SIZE ${maxTex}`);
  const nodeData = new Float32Array(MAX_INSTANCES * 4);
  const nodesTex = new THREE.DataTexture(nodeData, 256, MAX_INSTANCES / 256, THREE.RGBAFormat, THREE.FloatType);
  nodesTex.minFilter = nodesTex.magFilter = THREE.NearestFilter;
  nodesTex.generateMipmaps = false;
  nodesTex.needsUpdate = true;
  const detail = await detailPromise;

  const textures = {
    nodes: nodesTex,
    hiH: heightTexture(hi, THREE.LinearFilter),
    baseH: heightTexture(base, THREE.LinearFilter), // == world.terrain.heightTexture
    farH: heightTexture(far, THREE.LinearFilter),
    hiN: normalTexture(hi, built.normals[0]),
    baseN: normalTexture(base, built.normals[1]),
    farN: normalTexture(far, built.normals[2]),
    canopy: detailTexture(renderer, detail.canopy, 512, 'terrain-canopy'),
    ground: detailTexture(renderer, detail.ground, 512, 'terrain-ground'),
  };

  const minmax = createMinMaxQuery(built.minmax);
  const zm = built.zoneMasks;
  const zonesTex = new THREE.DataTexture(zm.data, zm.width, zm.height, THREE.RedFormat, THREE.UnsignedByteType);
  zonesTex.minFilter = zonesTex.magFilter = THREE.LinearFilter;
  zonesTex.generateMipmaps = false;
  zonesTex.unpackAlignment = 1;
  zonesTex.name = 'terrain-zone-mask';
  zonesTex.needsUpdate = true;
  const extent = {
    minX: far.x0,
    minZ: far.z0,
    maxX: far.x0 + (far.nx - 1) * far.dx,
    maxZ: far.z0 + (far.nz - 1) * far.dx,
  };
  const quality = () => ctx.settings?.quality ?? 'high';
  const selector = new CDLODSelector(minmax, extent, { r0: LOD_R0[quality()] ?? LOD_R0.high, levels: LEVELS, maxInstances: MAX_INSTANCES });
  const relief = pyramidRelief(minmax, { region: FLYABLE_REGION });
  const problems = validateRanges(selector.ranges, relief);
  if (problems.length) console.warn('[terrain] LOD ranges violate the CDLOD morph condition', problems);

  const { material, uniforms } = createTerrainMaterial({ grids: { hi, base, far }, textures, ranges: selector.ranges, quality: quality() });
  uniforms.tZones.value = zonesTex;
  zm.tiles.forEach((t, i) => {
    uniforms.uZoneR.value[i].set(t.minX, t.minZ, t.maxX, t.maxZ);
    uniforms.uZoneV.value[i].set(t.v0, t.v1, t.uMax);
  });
  uniforms.uZoneN.value = zm.tiles.length;
  const geometry = createQuadrantGeometry();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'terrain';
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  // Casting is cheap: the shadow pass gets its own selection culled to the (600 m) shadow frustum,
  // with LOD levels still decided by the main camera so caster and rendered surface are identical.
  mesh.castShadow = true;
  mesh.customDepthMaterial = createTerrainDepthMaterial(uniforms);
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = -10; // opaque, drawn early (big occluder)

  // ---- per-render LOD selection with the camera that is actually rendering -------------------
  const frustum = new THREE.Frustum();
  const projScreen = new THREE.Matrix4();
  const camPos = new THREE.Vector3();
  const stats = { instances: 0, triangles: 0, drawCalls: 1, selectMs: 0, shadowInstances: 0 };
  let frozen = false;
  let warnedOverflow = false;
  /** Selects nodes around `lodCamera` inside `cullCamera`'s frustum and uploads them. */
  const selectFor = (lodCamera, cullCamera) => {
    lodCamera.getWorldPosition(camPos);
    projScreen.multiplyMatrices(cullCamera.projectionMatrix, cullCamera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projScreen, cullCamera.coordinateSystem, cullCamera.reversedDepth);
    const n = selector.select(camPos, frustum.planes);
    if (selector.overflow && !warnedOverflow) {
      warnedOverflow = true;
      console.warn(`[terrain] LOD selection exceeded ${MAX_INSTANCES} instances; distant terrain may be missing`);
    }
    nodeData.set(selector.instances.subarray(0, n * 4));
    nodesTex.needsUpdate = true;
    geometry.instanceCount = n;
    uniforms.uLodCam.value.copy(camPos);
    return n;
  };
  mesh.onBeforeRender = (_r, _scene, camera) => {
    if (frozen) return;
    const ts = performance.now();
    const n = selectFor(camera, camera);
    stats.instances = n;
    stats.triangles = n * QUAD_QUADS * QUAD_QUADS * 2;
    stats.selectMs = performance.now() - ts;
  };
  mesh.onBeforeShadow = (_r, _obj, camera, shadowCamera) => {
    if (frozen) return;
    stats.shadowInstances = selectFor(camera, shadowCamera);
  };
  ctx.scene.add(mesh);

  // ---- world.terrain -----------------------------------------------------------------------
  const heightTex = textures.baseH;
  const terrain = {
    getHeight: hf.getHeight,
    isWater: hf.isWater,
    getNormal: hf.getNormal,
    /** Extent of heightTexture (texel edges); the modelled map is WORLD_BOUNDS. */
    bounds: Object.freeze(textureBounds(base)),
    heightTexture: heightTex,
    /** All height textures (R16F, linear): hi 7.5 m (SF core), base 30 m (map), far 240 m (±120 km). */
    heightTextures: { hi: textures.hiH, base: textures.baseH, far: textures.farH },
    dataBounds: Object.freeze(extent),
    worldBounds: WORLD_BOUNDS,
    mesh,
    material,
    uniforms,
    stats,
    grids,
    /** Data spacing (m) at (x, z): 7.5 inside HI, 30 inside the map, 240 beyond. */
    spacingAt: hf.spacingAt,
    /** Freezes the LOD selection (debugging cracks / culling from a second viewpoint). */
    freeze(v = true) {
      frozen = v;
    },
    /** 0 = normal, 1 = LOD levels, 2 = normals */
    setDebug(mode) {
      uniforms.uDebug.value = mode | 0;
    },
    selector,
  };
  ctx.world.terrain = terrain;

  // ---- landcover texture + imagery (imagery streams in after init; procedural until then) ---------
  if (landcover) {
    const lt = new THREE.DataTexture(landcover.data, landcover.width, landcover.height, THREE.RGBAFormat, THREE.UnsignedByteType);
    lt.minFilter = THREE.LinearMipmapLinearFilter;
    lt.magFilter = THREE.LinearFilter;
    lt.generateMipmaps = true;
    lt.colorSpace = THREE.NoColorSpace;
    lt.name = 'terrain-landcover';
    lt.needsUpdate = true;
    uniforms.tLand.value = lt;
    const b = landcover.bounds;
    uniforms.uLandR.value.set(b.minX, b.minZ, b.maxX, b.maxZ);
    uniforms.uLandOn.value = 1;
  }
  const imagery = { target: [0, 0] }; // fade targets (hi, base)
  if (ctx.terrainConfig?.imagery !== false) {
    loadImagery(ctx, renderer, uniforms, imagery).catch((err) => {
      console.warn('[terrain] imagery unavailable, procedural colouring only', err);
      ctx.bus.emit('terrain:imagery', { loaded: false });
    });
  }

  // terrain-scale sun shadows (off on 'low')
  const SUN_QUALITY = { low: null, medium: { nearSize: 1024, farSize: 512, steps: 36 }, high: { nearSize: 1536, farSize: 1024, steps: 48 } };
  let sunShadow = null;
  let sunShadowsEnabled = true;
  terrain.setSunShadows = (v) => {
    sunShadowsEnabled = !!v;
  };
  const setupSunShadow = () => {
    sunShadow?.dispose();
    sunShadow = null;
    uniforms.uSunOn.value = 0;
    const cfg = SUN_QUALITY[quality()];
    if (!cfg) return;
    const nearR = { ...WORLD_BOUNDS };
    const farR = { minX: extent.minX, minZ: extent.minZ, maxX: extent.maxX, maxZ: extent.maxZ };
    sunShadow = createSunShadow(renderer, { hi: textures.hiH, base: textures.baseH, far: textures.farH }, { near: nearR, far: farR }, cfg);
    uniforms.tSunNear.value = sunShadow.textures.near;
    uniforms.tSunFar.value = sunShadow.textures.far;
    uniforms.uSunNearR.value.set(nearR.minX, nearR.minZ, nearR.maxX, nearR.maxZ);
    uniforms.uSunFarR.value.set(farR.minX, farR.minZ, farR.maxX, farR.maxZ);
  };
  setupSunShadow();
  terrain.sunVisibility = () =>
    sunShadow?.ready
      ? { near: { texture: sunShadow.textures.near, bounds: sunShadow.rects.near }, far: { texture: sunShadow.textures.far, bounds: sunShadow.rects.far } }
      : null;

  const applyQuality = () => {
    selector.setRanges(LOD_R0[quality()] ?? LOD_R0.high, LEVELS);
    setMorphUniforms(uniforms, selector.ranges);
    setMaterialQuality(material, quality());
    setupSunShadow();
  };
  ctx.bus.on('settings:changed', ({ key }) => {
    if (key === 'quality') applyQuality();
  });

  ctx.bootTimings = ctx.bootTimings ?? {};
  ctx.bootTimings.terrainCpu = Math.round(performance.now() - tLoaded);
  progress('Terrain', 1);
  terrain.timings = { ...built.timings, worker: built.worker, total: Math.round(performance.now() - t0), afterDownload: ctx.bootTimings.terrainCpu };

  return {
    terrain,
    update(dt) {
      uniforms.uNight.value = ctx.env?.nightFactor ?? 0;
      const key = ctx.env?.sun;
      if (key?.isDirectionalLight) uniforms.uKeyDir.value.subVectors(key.position, key.target.position).normalize();
      else if (ctx.env?.sunDirection) uniforms.uKeyDir.value.copy(ctx.env.sunDirection).normalize();
      if (sunShadow) {
        sunShadow.update(uniforms.uKeyDir.value, ctx.manual);
        uniforms.uSunOn.value = sunShadow.ready && sunShadowsEnabled ? 1 : 0;
      }
      // fade imagery in once loaded (avoids a pop)
      const k = Math.min(1, (dt > 0 ? dt : 1 / 60) * 2.5);
      uniforms.uImgOn.value.x += (imagery.target[0] - uniforms.uImgOn.value.x) * (imagery.target[0] === 1 && uniforms.uImgOn.value.x > 0.98 ? 1 : k);
      uniforms.uImgOn.value.y += (imagery.target[1] - uniforms.uImgOn.value.y) * (imagery.target[1] === 1 && uniforms.uImgOn.value.y > 0.98 ? 1 : k);
    },
  };
}

/** Loads imagery.json + both JPEGs as mip-mapped sRGB textures and hands them to the material. */
async function loadImagery(ctx, renderer, uniforms, state) {
  const meta = await ctx.data.json('imagery.json');
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const load = async (key, uniformTex, uniformRect, slot) => {
    const info = meta.images?.[key];
    if (!info) return;
    const bmp = await ctx.data.bitmap(info.file);
    const tex = new THREE.Texture(bmp);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.flipY = false;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = aniso;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.name = `imagery-${key}`;
    tex.needsUpdate = true;
    renderer.initTexture?.(tex);
    const b = info.bounds;
    uniforms[uniformRect].value.set(b.minX, b.minZ, b.maxX, b.maxZ);
    uniforms[uniformTex].value = tex;
    state.target[slot] = 1;
    if (ctx.manual) uniforms.uImgOn.value.setComponent(slot, 1); // deterministic captures
  };
  await Promise.all([load('base', 'tImgBase', 'uImgBaseR', 1), load('hi', 'tImgHi', 'uImgHiR', 0)]);
  ctx.bus.emit('terrain:imagery', { loaded: true });
}
