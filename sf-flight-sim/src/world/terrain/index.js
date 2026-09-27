// Terrain system (Agent B): GPU CDLOD terrain over the baked DEM (inner high-res + outer
// low-res), imagery + procedural land-class detail, and the CPU height provider used by the
// flight model / camera / other modules (engine.world.setTerrain).
//
// Public API (engine.terrain):
//   getHeight(x, z)            m MSL, bilinear over the same data the GPU renders (water: seabed < 0)
//   getNormal(x, z, outVec3)   unit normal
//   isWater(x, z)              true where the coastline SDF says water
//   getSdf(x, z)               signed distance to the coastline (m, + land)
//   td                         prepared data (grids, textures, min/max pyramid) — shared with water
//   boundsOf(x0, z0, size, out)  conservative [minY, maxY] of a square
//   mesh, stats { patches, triangles }
//
// URL params: terrainSynth=1 force synthetic data, terrainSynth=0 never synthesize,
//             terrainWire=1 wireframe (debug).

import * as THREE from 'three';
import { ORDER } from '../../core/engine.js';
import { prepareTerrainData, createSampler, boundsOf } from './tdata.js';
import { CDLODSelector, createPatchGeometry } from './cdlod.js';
import { createTerrainMaterial } from './material.js';
import { generateDetailTextures } from './detail.js';
import { TerrainShadows } from './shadow.js';

const LEAF = 64;          // m, finest node size
const LEVELS = 12;        // root = 64 * 2^11 = 131072 m (covers +-65536 m)
const MAX_PATCHES = 2000;
const SKIP_BELOW = -18;   // nodes entirely deeper than this are hidden by the opaque deep water

const DETAIL_CFG = [      // settings.terrainDetail -> geometry density
  { gridN: 16, lodK: 2.5 },
  { gridN: 32, lodK: 2.5 },
  { gridN: 32, lodK: 3.0 },
  { gridN: 32, lodK: 4.0 },
];

export async function create(engine, { onProgress } = {}) {
  const progress = (f, l) => onProgress?.(f, l);
  const params = engine.params || {};
  let src = engine.data;
  const forceSynth = params.terrainSynth === '1';
  if (forceSynth || (!src?.terrain?.inner && !src?.terrain?.outer && params.terrainSynth !== '0')) {
    if (!forceSynth) console.warn('[terrain] no terrain data in engine.data — using the synthetic fallback world');
    progress(0.02, 'terrain (synthetic)');
    const { createSyntheticData } = await import('./synthetic.js');
    const syn = createSyntheticData();
    src = { ...(src || {}), ...syn };
    engine.terrainSyntheticData = syn; // lets the water / debugging see what was used
  }

  const td = await prepareTerrainData(engine, src, (f, l) => progress(0.05 + f * 0.8, l));
  const sampler = createSampler(td);
  engine.world.setTerrain(sampler);

  let detailTex = null;
  try { detailTex = generateDetailTextures(engine.renderer, 512); } catch (e) { console.warn('[terrain] detail textures failed', e); }
  progress(0.9, 'terrain detail');

  const cfgFor = () => DETAIL_CFG[Math.max(0, Math.min(3, engine.settings.get('terrainDetail') ?? 2))];
  let cfg = cfgFor();
  const bounds = (level, x0, z0, size, out) => { boundsOf(td, x0, z0, size, out); return out[1] > SKIP_BELOW; };
  const selector = new CDLODSelector({ leafSize: LEAF, levels: LEVELS, gridN: cfg.gridN, lodK: cfg.lodK, bounds, maxInstances: MAX_PATCHES });
  let geometry = createPatchGeometry(cfg.gridN, MAX_PATCHES);
  const mat = createTerrainMaterial(td, detailTex, selector);
  const u = mat.uniforms;
  let shadows = null;
  try {
    shadows = new TerrainShadows(engine.renderer, u, td);
    Object.assign(u, shadows.uniforms);
  } catch (e) { console.warn('[terrain] sun visibility maps unavailable', e); }
  if (!shadows) Object.assign(u, { tSunVisI: { value: null }, tSunVisO: { value: null }, tSunVisRectI: { value: new THREE.Vector4() }, tSunVisRectO: { value: new THREE.Vector4() }, tSunVisOn: { value: 0 } });
  const mesh = new THREE.Mesh(geometry, mat.material);
  mesh.name = 'terrain';
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.matrixAutoUpdate = false;
  mesh.layers.enable(2);
  if (params.terrainWire === '1') mat.material.wireframe = true;
  if (params.terrainDebug) u.tDebug.value = Number(params.terrainDebug) || 0;
  engine.scene.add(mesh);

  const applyCfg = () => {
    const c = cfgFor();
    mat.setDetail(engine.settings.get('terrainDetail') ?? 2);
    if (c.gridN !== cfg.gridN) {
      const old = geometry;
      geometry = createPatchGeometry(c.gridN, MAX_PATCHES);
      mesh.geometry = geometry;
      old.dispose();
      selector.gridN = c.gridN;
    }
    cfg = c;
    selector.setLodK(c.lodK);
    for (let l = 0; l < 16; l++) {
      const o = Math.min(l, LEVELS - 1) * 4;
      u.tMorph.value[l].set(selector.morph[o], selector.morph[o + 1], selector.morph[o + 2], selector.morph[o + 3]);
    }
    // height mip: sample about twice as fine as the vertex spacing at that distance
    u.tLodRatio.value = 0.75 / (c.lodK * c.gridN);
  };
  applyCfg();
  const offSettings = engine.events.on('settings', ({ key }) => { if (key === 'terrainDetail' || key === 'quality') applyCfg(); });
  let forceSun = true;
  const offSpawn = engine.events.on('spawn', () => { forceSun = true; });

  const frustum = new THREE.Frustum();
  const projScreen = new THREE.Matrix4();
  const stats = { patches: 0, triangles: 0 };
  const instAttr = () => geometry.getAttribute('aPatch');

  function update() {
    const cam = engine.camera;
    cam.updateMatrixWorld();
    projScreen.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projScreen);
    const attr = instAttr();
    const n = selector.select(cam.position, frustum, attr.array);
    geometry.instanceCount = n;
    attr.clearUpdateRanges();
    attr.addUpdateRange(0, Math.max(4, n * 4));
    attr.needsUpdate = true;
    const p = cam.position;
    u.tCamAGL.value = Math.max(2, p.y - sampler.getHeight(p.x, p.z));
    u.tDetailOrigin.value.set(Math.floor(p.x / 1024) * 1024, Math.floor(p.z / 1024) * 1024);
    stats.patches = n;
    stats.triangles = n * cfg.gridN * cfg.gridN * 2;
    shadows?.update(engine.env.sunDir, forceSun);
    forceSun = false;
  }

  progress(1, 'terrain');
  return {
    name: 'terrain',
    order: ORDER.WORLD,
    td,
    mesh,
    material: mat.material,
    uniforms: u,
    stats,
    detailTextures: detailTex,
    /** Terrain sun-visibility maps (hill shadows) for other modules: uniforms + GLSL (see shadow.js SUNVIS_GLSL). */
    sunVisibility: shadows ? { uniforms: shadows.uniforms } : null,
    synthetic: !!engine.terrainSyntheticData,
    getHeight: sampler.getHeight,
    getNormal: sampler.getNormal,
    isWater: sampler.isWater,
    getSdf: sampler.getSdf,
    boundsOf: (x0, z0, size, out = new Float32Array(2)) => boundsOf(td, x0, z0, size, out),
    /**
     * Replace the imagery of a region at runtime. img = { image: ImageBitmap|canvas|{data,width,height}, minX, minZ, maxX, maxZ }
     * which = 'inner' | 'outer'
     */
    setImagery(which, img) {
      if (!img?.image) return;
      const src = img.image;
      const t = src.data ? new THREE.DataTexture(src.data, src.width, src.height, THREE.RGBAFormat) : new THREE.Texture(src);
      t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.generateMipmaps = true;
      t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
      t.anisotropy = Math.min(16, engine.renderer.capabilities.getMaxAnisotropy?.() || 1);
      t.needsUpdate = true;
      const inner = which === 'inner';
      const key = inner ? 'tImgI' : 'tImgO';
      u[key].value?.dispose?.();
      u[key].value = t;
      (inner ? u.tImgRectI : u.tImgRectO).value.set(img.minX, img.minZ, 1 / (img.maxX - img.minX), 1 / (img.maxZ - img.minZ));
      if (inner) { u.tImgHas.value.x = 1; u.tImgSizeI.value.set(src.width, src.height); } else u.tImgHas.value.y = 1;
    },
    update,
    dispose() {
      offSettings?.();
      offSpawn?.();
      engine.scene.remove(mesh);
      geometry.dispose();
      mat.material.dispose();
      detailTex?.dispose();
      shadows?.dispose();
      for (const t of Object.values(td.tex || {})) t?.dispose?.();
    },
  };
}
