// Terrain system: real elevation + bathymetry of the Bay Area (public/data/terrain.bin) rendered as a
// GPU CDLOD quadtree (1 draw call), with physics queries on ctx.world.terrain.
//
// ctx.world.terrain = {
//   getHeight(x, z)       meters MSL (negative = seabed), bilinear, zero-alloc, includes airport flatten
//                         zones; valid everywhere (real data out to ~123 km, edge-extended beyond)
//   isWater(x, z)         open water (Bay / ocean / lakes / salt ponds) per landcover R channel, else
//                         height <= 0.5 m; airport flatten-zone interiors are always land
//   getNormal(x, z, out)  unit terrain normal {x, y, z}
//   bounds                {minX, maxX, minZ, maxZ} = WORLD_BOUNDS (extent of heightTexture)
//   heightTexture         THREE.DataTexture, RedFormat, FloatType (HalfFloatType if float-linear is
//                         unsupported), LinearFilter. R = height in meters. Node-centred samples:
//                         uv = ((x - minX) / dx + 0.5) / width, same for z/v (row 0 = north = minZ);
//                         userData = {minX, minZ, maxX, maxZ, dx, dz, width, height}.
//                         u ~= (x - minX) / (maxX - minX) is within half a texel (15 m).
//   levels                raw height grids {far, base, hi} (Float32Array, see data.js)
//   landcover             {width, height, bounds, rgba} or null
//   mesh                  the terrain THREE.Mesh
//   stats                 {instances, triangles, byLevel[]}
// }
import * as THREE from 'three';
import { FLATTEN_ZONES } from '../airports/flatten.js';
import { createTerrainData } from './data.js';
import { createPatchGeometry, CdlodSelector } from './lod.js';
import { createTerrainMaterial, createTerrainDepthMaterial } from './material.js';
import { heightTexture, halfHeightTexture, shadeTexture, noiseTexture, landcoverTexture, blankTexture } from './textures.js';

/** fetch with download progress -> ArrayBuffer */
async function fetchWithProgress(url, onProgress) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  const total = Number(res.headers.get('content-length')) || 0;
  if (!res.body || !total) return res.arrayBuffer();
  const reader = res.body.getReader();
  const chunks = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    got += value.length;
    onProgress?.(Math.min(1, got / total));
  }
  const out = new Uint8Array(got);
  let o = 0;
  for (const c of chunks) {
    out.set(c, o);
    o += c.length;
  }
  return out.buffer;
}

/** Load public/data/landcover.png (+json) as raw RGBA bytes. Returns null if unavailable. */
export async function loadLandcover(dataUrl) {
  try {
    const [metaRes, pngRes] = await Promise.all([fetch(dataUrl('landcover.json')), fetch(dataUrl('landcover.png'))]);
    if (!metaRes.ok || !pngRes.ok) return null;
    const meta = await metaRes.json();
    const blob = await pngRes.blob();
    const bmp = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    const canvas =
      typeof OffscreenCanvas !== 'undefined'
        ? new OffscreenCanvas(bmp.width, bmp.height)
        : Object.assign(document.createElement('canvas'), { width: bmp.width, height: bmp.height });
    const g = canvas.getContext('2d', { willReadFrequently: true });
    g.drawImage(bmp, 0, 0);
    const img = g.getImageData(0, 0, bmp.width, bmp.height);
    bmp.close?.();
    const rgba = new Uint8Array(img.data.buffer, img.data.byteOffset, img.data.byteLength);
    return { width: bmp.width || img.width, height: img.height, bounds: meta.bounds, meta, rgba };
  } catch (err) {
    console.warn('[terrain] landcover unavailable, using height-based water mask', err);
    return null;
  }
}

/**
 * Build the terrain (data + GPU mesh). Exposed separately from init() for sandboxes/tools.
 * @param {object} ctx engine context
 * @param {{buffer?: ArrayBuffer, meta?: object}} [opts]
 */
export async function createTerrain(ctx, opts = {}) {
  const progress = (label, fraction) => ctx.bus?.emit('loading:progress', { label, fraction });
  progress('Terrain: downloading elevation…', 0.02);
  const meta = opts.meta ?? (await (await fetch(ctx.dataUrl('terrain.json'))).json());
  const lcPromise = opts.landcover !== undefined ? Promise.resolve(opts.landcover) : loadLandcover(ctx.dataUrl.bind(ctx));
  const buffer =
    opts.buffer ??
    (await fetchWithProgress(ctx.dataUrl('terrain.bin'), (f) => progress('Terrain: downloading elevation…', 0.02 + 0.6 * f)));
  const landcover = await lcPromise;
  progress('Terrain: decoding…', 0.65);
  const t = await createTerrainData(buffer, meta, { flattenZones: FLATTEN_ZONES, landcover });

  // ---- textures
  progress('Terrain: building textures…', 0.75);
  const renderer = ctx.renderer;
  const floatLinear = !!renderer?.extensions?.has?.('OES_texture_float_linear');
  const aniso = Math.min(8, renderer?.capabilities?.getMaxAnisotropy?.() ?? 1);
  const baseHeightTex = floatLinear ? heightTexture(t.base, { linear: true }) : halfHeightTexture(t.base);
  baseHeightTex.name = 'terrain-height';
  baseHeightTex.userData = {
    minX: t.base.minX,
    minZ: t.base.minZ,
    maxX: t.base.maxX,
    maxZ: t.base.maxZ,
    dx: t.base.dx,
    dz: t.base.dz,
    width: t.base.width,
    height: t.base.height,
  };
  const tex = {
    hHi: heightTexture(t.hi),
    hBase: floatLinear ? baseHeightTex : heightTexture(t.base),
    hFar: heightTexture(t.far),
    sHi: shadeTexture(t.hi, aniso),
    sBase: shadeTexture(t.base, aniso),
    sFar: shadeTexture(t.far, aniso),
    noise: noiseTexture(aniso),
    lc: landcover ? landcoverTexture(landcover, aniso) : blankTexture(),
  };
  progress('Terrain: building mesh…', 0.9);
  const geo4 = (l) => new THREE.Vector4(l.minX, l.minZ, l.dx, l.dz);
  const size2 = (l) => new THREE.Vector2(l.width, l.height);
  const lcB = landcover?.bounds ?? t.bounds;
  const uniforms = {
    tHeightHi: { value: tex.hHi },
    tHeightBase: { value: tex.hBase },
    tHeightFar: { value: tex.hFar },
    tShadeHi: { value: tex.sHi },
    tShadeBase: { value: tex.sBase },
    tShadeFar: { value: tex.sFar },
    tLandcover: { value: tex.lc },
    tNoise: { value: tex.noise },
    uHasLandcover: { value: landcover ? 1 : 0 },
    uLcRect: { value: new THREE.Vector4(lcB.minX, lcB.minZ, 1 / (lcB.maxX - lcB.minX), 1 / (lcB.maxZ - lcB.minZ)) },
    uDetail: { value: 1 },
    uHiGeo: { value: geo4(t.hi) },
    uBaseGeo: { value: geo4(t.base) },
    uFarGeo: { value: geo4(t.far) },
    uHiSize: { value: size2(t.hi) },
    uBaseSize: { value: size2(t.base) },
    uFarSize: { value: size2(t.far) },
  };

  const geometry = createPatchGeometry();
  const material = createTerrainMaterial(uniforms);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'terrain';
  mesh.frustumCulled = false; // culled per patch by the CDLOD selector
  mesh.matrixAutoUpdate = false;
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.customDepthMaterial = createTerrainDepthMaterial(uniforms);
  const selector = new CdlodSelector(t, geometry);
  selector.setQuality(ctx.settings?.quality ?? 'high');

  return { t, mesh, selector, uniforms, textures: tex, heightTexture: baseHeightTex, floatLinear };
}

export async function init(ctx) {
  const terrain = await createTerrain(ctx);
  const { t, mesh, selector } = terrain;
  ctx.scene.add(mesh);

  ctx.world.terrain = {
    getHeight: t.getHeight,
    isWater: t.isWater,
    getNormal: t.getNormal,
    bounds: t.bounds,
    heightTexture: terrain.heightTexture,
    levels: { far: t.far, base: t.base, hi: t.hi },
    landcover: t.landcover,
    mesh,
    stats: selector.stats,
  };

  // LOD selection must use the camera of *this* render (the camera system updates after us), so
  // select in scene.onBeforeRender (chained); fall back to update() if someone replaces the hook.
  let hookFrame = -1;
  let frame = 0;
  const prevHook = ctx.scene.onBeforeRender;
  ctx.scene.onBeforeRender = function (renderer, scene, camera, target) {
    prevHook?.call(this, renderer, scene, camera, target);
    if (camera?.isCamera) {
      selector.update(camera);
      hookFrame = frame;
    }
  };
  ctx.bus.on('settings:changed', ({ key, value }) => {
    if (key === 'quality') selector.setQuality(value);
  });
  selector.update(ctx.camera);
  ctx.bus.emit('loading:progress', { label: 'Terrain ready', fraction: 1 });

  return {
    terrain,
    update(dt, ctx) {
      if (hookFrame < frame - 1) selector.update(ctx.camera);
      frame++;
    },
  };
}
