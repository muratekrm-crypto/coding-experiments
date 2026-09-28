// Terrain system (owner: T) — CDLOD quadtree terrain over the §4 tile pyramid with vertex texture fetch
// from a GPU height cache, an imagery virtual texture (streamed, faded, LOD-morphed), close-range detail
// texturing, R's lighting API and a distant city-light carpet at night.
// API: engine.terrain.getHeight(x,z), .groundTexture {uniforms, glsl, glslLod}, .requestDetail(x,z,r),
//      .pending (tiles still streaming for the current view), .waitIdle(ms), .stats
import * as THREE from 'three';
import { ORDER } from '../../core/engine.js';
import { GLSL_NOISE } from '../../core/glsl.js';
import { HeightCache, MaskCache, ImageryCache, IMG_STATE, PT_LEVEL, tileMeta } from './caches.js';
import { Selector } from './select.js';
import { TERRAIN_VERT, terrainFrag, FALLBACK_LIGHTING, GROUND_TEXTURE_GLSL } from './shaders.js';
import { createDetailTexture, createClassLUT } from './detail.js';
import { maxArrayLayers } from './gpu.js';
import { createFallbackGround } from './fallback.js';
import { createFarLand } from './far.js';

const STRIDE = 32;          // floats per instance (8 x vec4)
const MAX_INST = 3072;
const FADE_S = 0.3;
const { RESIDENT } = IMG_STATE;
export const REFLECT_LAYER = 1;   // camera layer rendered into planar water reflections

export async function create(engine, { onProgress } = {}) {
  const sys = new TerrainSystem(engine);
  try { sys.init(); } catch (err) { console.error('[terrain] init failed', err); }
  onProgress?.(1);
  return sys;
}

class TerrainSystem {
  constructor(engine) {
    this.engine = engine;
    this.name = 'terrain';
    this.order = ORDER.WORLD - 10;
    this.tiles = null; this._src = undefined;
    this.pending = 0;
    this.frame = 0;
    this.stats = { nodes: 0, instances: 0, heightUploads: 0, imageryUploads: 0, maskUploads: 0, imageryResident: 0, inFlight: 0, lodC: 0, cpuMs: 0 };
    this._idleWaiters = [];
    this._idleFrames = 0;
    this._hints = [];
    this._prevCam = new THREE.Vector3(); this._vel = new THREE.Vector3(); this._camFwd = new THREE.Vector3();
    this._predict = null; this._predictT = 0;
    this.group = new THREE.Group(); this.group.name = 'terrain';
    this.group.matrixAutoUpdate = false;
    engine.scene.add(this.group);
    // ground texture API (stable uniform objects; values are filled once imagery exists)
    const emptyPT = new THREE.DataTexture(new Uint8Array(4), 1, 1); emptyPT.needsUpdate = true;
    const emptyArr = new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1); emptyArr.needsUpdate = true;
    this.groundTexture = {
      uniforms: {
        tgPageTable: { value: emptyPT }, tgImagery: { value: emptyArr },
        tgRoot: { value: new THREE.Vector4(-65536, -65536, 1 / 131072, 1) },
        tgImg: { value: new THREE.Vector3(2, 512, 516) },
        tgFallback: { value: new THREE.Vector3(0.09, 0.1, 0.07) },
      },
      glsl: GROUND_TEXTURE_GLSL,
      glslLod: GROUND_TEXTURE_GLSL.replace(/vec3 groundAlbedo\(vec2 worldXZ\) \{[\s\S]*$/, '') + GROUND_LOD_FN,
    };
    this.groundTexture.glsl += GROUND_LOD_FN;
    this.getHeight = (x, z) => (this.tiles ? this.tiles.getHeight(x, z) : 0);
  }

  init() {
    const e = this.engine;
    this._onSettings = ({ key }) => {
      if (['quality', 'terrainDetail', 'imageryCache'].includes(key)) this._needRebind = true;
      if (['quality', 'terrainDetail', 'cityFarRadius'].includes(key)) this._settingsDirty = true;
    };
    e.events.on('settings', this._onSettings);
    this._bind(e.data?.tiles || null);
  }

  // ------------------------------------------------------------------------------------------------
  _bind(src) {
    this._teardown();
    this._src = src;
    const tiles = src && src.root && src.getHeightTile && src.has ? src : null;
    this.tiles = tiles;
    if (!tiles) {
      if (src) console.warn('[terrain] engine.data.tiles is incomplete; using the flat fallback ground');
      this.fallback = createFallbackGround(this.engine);
      this.group.add(this.fallback.mesh);
      return;
    }
    const e = this.engine, r = e.renderer, set = e.settings;
    this.root = { x0: tiles.root.x0, z0: tiles.root.z0, size: tiles.root.size };
    const detail = set.get('terrainDetail') ?? 2;
    this.G = detail <= 0 ? 16 : 32;
    this.q = [0.65, 0.85, 1.0, 1.25][Math.max(0, Math.min(3, detail))];
    const layersMax = maxArrayLayers(r);
    const imgCap = Math.max(24, Math.min(layersMax, set.get('imageryCache') ?? 160));
    const hCap = Math.min(layersMax, Math.max(160, Math.round(imgCap * 1.6)));
    const aniso = Math.min(8, r.capabilities.getMaxAnisotropy());
    this.heights = new HeightCache(r, tiles, hCap);
    const meta = tileMeta(tiles);
    this.masks = new MaskCache(r, tiles, Math.min(layersMax, 160), (meta.mask?.size || 256) + 2 * (meta.mask?.border ?? 2));
    this.imagery = new ImageryCache(r, tiles, imgCap, aniso);
    this.imagery.maxInFlight = detail >= 3 ? 12 : 8;
    this.selector = new Selector(tiles, this.root, 9);
    this.maxL = Math.min(11, Math.max(this.selector.iMax, this.selector.hMax + 1));
    this.selector.maxL = this.maxL;
    this.detailTex = createDetailTexture(aniso);
    this.classLUT = createClassLUT(meta.mask?.classes);
    // pin the coarse levels (ultimate fallbacks)
    this.frame++;
    for (let L = 0; L <= 2; L++) for (let j = 0; j < 1 << L; j++) for (let i = 0; i < 1 << L; i++) {
      if (tiles.has(0, L, i, j)) this.heights.pin(L, i, j, this.frame);
      if (L <= 1 && tiles.has(2, L, i, j)) this.masks.pin(L, i, j, this.frame);
    }
    this._pinImg = [];
    const pinMax = imgCap >= 96 ? 2 : imgCap >= 48 ? 1 : 0;
    for (let L = 0; L <= pinMax; L++) for (let j = 0; j < 1 << L; j++) for (let i = 0; i < 1 << L; i++) if (tiles.has(1, L, i, j)) this._pinImg.push(this.imagery.entry(L, i, j));
    this._buildMeshes();
    // ground texture uniforms
    const gu = this.groundTexture.uniforms;
    gu.tgPageTable.value = this.imagery.ptTex; gu.tgImagery.value = this.imagery.arr.texture;
    gu.tgRoot.value.set(this.root.x0, this.root.z0, 1 / this.root.size, 1 << PT_LEVEL);
    gu.tgImg.value.set(this.imagery.border, this.imagery.inner, this.imagery.size);
    // far ring: A1's far data when available (todo), else a coarse land ring from the root edge
    this.far = null;
    try { this.farLand = createFarLand(this.engine, tiles, this.root, this.groundTexture); this.group.add(this.farLand.mesh); } catch (err) { console.warn('[terrain] far land ring failed', err); }
  }

  _teardown() {
    if (this.fallback) { this.group.remove(this.fallback.mesh); this.fallback.dispose(); this.fallback = null; }
    if (this.mesh) { this.group.remove(this.mesh); this.mesh.geometry.dispose(); this.material.dispose(); this.mesh = null; }
    if (this.farLand) { this.group.remove(this.farLand.mesh); this.farLand.dispose(); this.farLand = null; }
    this.heights?.dispose(); this.masks?.dispose(); this.imagery?.dispose(); this.detailTex?.dispose(); this.classLUT?.dispose();
    this.heights = this.masks = this.imagery = this.selector = null;
  }

  _buildMeshes() {
    const geo = new THREE.InstancedBufferGeometry();
    const patch = makePatch(this.G);
    geo.setAttribute('position', new THREE.Float32BufferAttribute(patch.pos, 3));
    geo.setIndex(patch.index);
    this.instArray = new Float32Array(MAX_INST * STRIDE);
    this.water = { array: new Float32Array(MAX_INST * STRIDE), count: 0, stride: STRIDE, frame: 0, maxH: 1.5 };
    this.instBuf = new THREE.InstancedInterleavedBuffer(this.instArray, STRIDE, 1).setUsage(THREE.DynamicDrawUsage);
    ['iNode', 'iHtS', 'iHtP', 'iImgF', 'iImgC', 'iMask', 'iMisc'].forEach((n, k) => geo.setAttribute(n, new THREE.InterleavedBufferAttribute(this.instBuf, 4, k * 4)));
    geo.instanceCount = 0;
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e7);
    geo.boundingBox = new THREE.Box3(new THREE.Vector3(-1e7, -1e4, -1e7), new THREE.Vector3(1e7, 1e4, 1e7));
    this.geometry = geo;
    this.material = this._makeMaterial();
    const mesh = new THREE.Mesh(geo, this.material);
    mesh.name = 'terrain-cdlod';
    mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
    mesh.renderOrder = -10;
    mesh.layers.enable(REFLECT_LAYER);
    this.mesh = mesh;
    this.group.add(mesh);
  }

  _makeMaterial() {
    const e = this.engine, su = e.sharedUniforms;
    const lighting = e.sky?.lighting;
    this._lighting = lighting || null;
    const lightGLSL = lighting?.glsl ? lighting.glsl : FALLBACK_LIGHTING;
    const uniforms = {
      uHeight: { value: this.heights.h.texture }, uNormal: { value: this.heights.n.texture },
      uImagery: { value: this.imagery.arr.texture }, uMask: { value: this.masks.arr.texture },
      uDetail: { value: this.detailTex }, uClassLUT: { value: this.classLUT },
      uGrid: { value: this.G }, uLodC: { value: 3 }, uMorphFrac: { value: 0.2 },
      uImgGeo: { value: new THREE.Vector3(this.imagery.border, this.imagery.inner, this.imagery.size) },
      uMaskN: { value: this.masks.size - 4 },
      uFallbackAlbedo: { value: new THREE.Vector3(0.08, 0.09, 0.065) },
      uFlatten: { value: 0.35 },
      uDetailParams: { value: new THREE.Vector4(180, 700, 0.8, 1) },
      uNightParams: { value: new THREE.Vector4(2000, 1000, 2.5, 0) },
      tSunDir: su.uSunDir, tSunColor: su.uSunColor, tAmbient: su.uAmbient, tNight: su.uNight,
      ...(lighting?.uniforms || {}),
    };
    const m = new THREE.ShaderMaterial({
      name: 'terrain', uniforms, vertexShader: TERRAIN_VERT, fragmentShader: terrainFrag(lightGLSL, GLSL_NOISE),
      clipping: true, fog: false, lights: false,
    });
    this._applySettingsToMaterial(m);
    return m;
  }

  _applySettingsToMaterial(m) {
    const s = this.engine.settings, u = m.uniforms;
    const detail = s.get('terrainDetail') ?? 2;
    u.uDetailParams.value.set(detail >= 3 ? 150 : 100, detail >= 3 ? 550 : 400, 0.85, detail >= 1 ? 1 : 0);
    const far = s.get('cityFarRadius') ?? 20000;
    const start = this.engine.city ? far * 0.85 : 1200;
    u.uNightParams.value.set(start, Math.max(500, far * 0.15), 3.0, 0);
  }

  // ------------------------------------------------------------------------------------------------
  update(dt, t) {
    const e = this.engine;
    const src = e.data?.tiles || null;
    if (src !== this._src || this._needRebind) { this._needRebind = false; this._bind(src); }
    if (!this.tiles) { this.fallback?.update(e); this._resolveIdle(true); return; }
    const t0 = performance.now();
    if (e.sky?.lighting && e.sky.lighting !== this._lighting) { this.material.dispose(); this.material = this._makeMaterial(); this.mesh.material = this.material; }
    if (this._settingsDirty) { this._settingsDirty = false; this._applySettingsToMaterial(this.material); }
    const cam = e.camera;
    cam.updateMatrixWorld();
    this.frame++;
    // camera velocity (for prefetch)
    const cp = cam.position;
    if (dt > 0) { this._vel.subVectors(cp, this._prevCam).divideScalar(dt); if (this._vel.lengthSq() > 1e6) this._vel.set(0, 0, 0); }
    this._prevCam.copy(cp);
    cam.getWorldDirection(this._camFwd);

    const c = this._lodFactor(cam);
    this.material.uniforms.uLodC.value = c;
    const img = this.imagery;
    img.pending = 0; this.heights.uploads = 0; this.masks.uploads = 0; this.masks.pending = 0;
    for (let k = 0; k < this._pinImg.length; k++) { const pe = this._pinImg[k]; img.want(pe, -1, this.frame); if (pe.state === RESIDENT) img.pin(pe); }
    this.selector.maxL = this.maxL;
    this.selector.run(cam, c);
    this._fill(t);
    this._serveHints();
    this._prefetch(dt, cam, c);
    img.update(this.frame, t);
    img.flushPageTable();
    this.pending = img.pending + (this._hPending || 0) + img.ready.length + this.masks.pending;
    const st = this.stats;
    st.nodes = this.selector.count; st.instances = this.geometry.instanceCount; st.lodC = c;
    st.heightUploads = this.heights.totalUploads; st.imageryUploads = img.totalUploads; st.inFlight = img.inFlight;
    st.imageryResident = img.slots.cap - img.slots.nFree;
    st.cpuMs += (performance.now() - t0 - st.cpuMs) * 0.05;
    this._resolveIdle(this.pending === 0 && img.inFlight === 0);
  }

  _lodFactor(cam) {
    const h = this.engine.height || 1080;
    const theta = (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) * 0.5)) / h / (cam.zoom || 1);
    const c = 2 / (512 * theta * this.q);
    return Math.max(3.0, Math.min(10, c));
  }

  /** Resolve GPU resources for every selected node and write the instance buffer. */
  _fill(t) {
    const sel = this.selector, arr = this.instArray, img = this.imagery, H = this.heights, M = this.masks;
    const frame = this.frame, root = this.root, cam = sel.cam, fwd = this._camFwd;
    let n = 0, hPending = 0, nw = 0;
    const W = this.water, warr = W.array, wMaxH = W.maxH;
    const hMaxUp = 48, mMaxUp = 24;
    for (let s = 0; s < sel.count; s++) {
      const node = sel.outNode[s], mask = sel.outMask[s];
      const L = node.L, i = node.i, j = node.j;
      // --- heights: self + parent-level tile ---
      let hsSlot = -1, hsL = node.hL, hpSlot = -1, hpL = -1;
      if (hsL >= 0) {
        for (; hsL >= 0; hsL--) { const d = L - hsL; hsSlot = H.get(hsL, i >> d, j >> d, frame, H.uploads < hMaxUp); if (hsSlot >= 0) break; }
        if (hsL < node.hL) hPending++;
        const pn = L > 0 ? sel.get(L - 1, i >> 1, j >> 1) : node;
        hpL = Math.min(pn.hL, hsL);
        if (hpL === hsL) hpSlot = hsSlot;
        else for (; hpL >= 0; hpL--) { const d = L - hpL; hpSlot = H.get(hpL, i >> d, j >> d, frame, H.uploads < hMaxUp); if (hpSlot >= 0) break; }
      }
      // --- imagery ---
      let fSlot = -1, fL = 0, fI = 0, fJ = 0, cSlot = -1, cL = 0, cI = 0, cJ = 0, fade = 1;
      if (node.imgL >= 0) {
        const d = L - node.imgL;
        const e = img.entry(node.imgL, i >> d, j >> d);
        const cx = node.x0 + node.S * 0.5 - cam.x, cz = node.z0 + node.S * 0.5 - cam.z, cy = (node.minH + node.maxH) * 0.5 - cam.y;
        const dist = Math.sqrt(cx * cx + cy * cy + cz * cz) + 1e-3;
        const ang = 1 - (cx * fwd.x + cy * fwd.y + cz * fwd.z) / dist;
        const prio = Math.sqrt(sel._dist2(node)) / node.S + ang * 1.5;
        img.want(e, prio, frame);
        let f = e.state === RESIDENT ? e : img.bestResident(e.L, e.i, e.j, true);
        if (f) {
          fSlot = f.slot; fL = f.L; fI = f.i; fJ = f.j; img.touch(f, frame);
          if (f === e) fade = Math.min(1, (t - e.fadeStart) / FADE_S);
          // coarse: parent imagery for the LOD morph / fade source
          if (e.L === L && e.L > 0) { const pe = img.entry(e.L - 1, e.i >> 1, e.j >> 1); img.want(pe, prio + 0.75, frame); }
          const cEnt = (fade < 1 || e.L === L) ? img.bestResident(f.L, f.i, f.j, true) : null;
          if (cEnt) { cSlot = cEnt.slot; cL = cEnt.L; cI = cEnt.i; cJ = cEnt.j; img.touch(cEnt, frame); }
        }
      }
      // --- mask ---
      let mSlot = -1, mL = node.maskL;
      for (; mL >= 0; mL--) { const d = L - mL; mSlot = M.get(mL, i >> d, j >> d, frame, M.uploads < mMaxUp); if (mSlot >= 0) break; }
      // --- write quadrant instances ---
      const hs = node.S * 0.5, skirt = 2 + node.S * 0.01;
      for (let q = 0; q < 4; q++) {
        if (!(mask & (1 << q)) || n >= MAX_INST) continue;
        const o = n * STRIDE;
        arr[o] = node.x0 + (q & 1) * hs; arr[o + 1] = node.z0 + (q >> 1) * hs; arr[o + 2] = hs; arr[o + 3] = L;
        putTile(arr, o + 4, hsSlot, hsL, i, j, L, root);
        putTile(arr, o + 8, hpSlot, hpL, i, j, L, root);
        putTileAbs(arr, o + 12, fSlot, fL, fI, fJ, root);
        putTileAbs(arr, o + 16, cSlot, cL, cI, cJ, root);
        putTile(arr, o + 20, mSlot, mL, i, j, L, root);
        arr[o + 24] = fade; arr[o + 25] = skirt; arr[o + 26] = 0; arr[o + 27] = 0;
        if (node.minH < wMaxH) { const ow = nw * STRIDE; for (let k = 0; k < STRIDE; k++) warr[ow + k] = arr[o + k]; nw++; }
        n++;
      }
    }
    this._hPending = hPending;
    W.count = nw; W.frame = this.frame;
    this.geometry.instanceCount = n;
    if (n > 0) { this.instBuf.clearUpdateRanges(); this.instBuf.addUpdateRange(0, n * STRIDE); this.instBuf.needsUpdate = true; }
  }

  // ------------------------------------------------------------------------------------------------
  /** Prefetch along the flight path: run a coarse selection at the predicted camera position. */
  _prefetch(dt, cam, c) {
    this._predictT += dt;
    const v = this._vel, speed = v.length();
    if (this._predictT < 0.5 || speed < 30) return;
    this._predictT = 0;
    const lead = Math.min(6, 2500 / speed);
    const px = cam.position.x + v.x * lead, pz = cam.position.z + v.z * lead;
    this.tiles.prefetch?.(px, pz, Math.max(2000, cam.position.y * 2));
    this._hint(px, cam.position.y + v.y * lead, pz, 0, 2.5);
  }
  /** Hint: make the finest imagery around (x,z) resident soon (spawns, teleports). */
  requestDetail(x, z, radius = 1500) {
    if (!this.tiles) return;
    this.tiles.prefetch?.(x, z, radius);
    this._hint(x, this.tiles.getHeight(x, z) + Math.max(150, radius * 0.3), z, radius, 0.5);
  }
  _hint(x, y, z, radius, prioBias) {
    if (this._hints.length > 8) this._hints.shift();
    this._hints.push({ x, y, z, radius, prioBias, frames: radius > 0 ? 240 : 1 });
  }
  _serveHints() {
    if (!this._hints.length || !this.imagery) return;
    const img = this.imagery, sel = this.selector, frame = this.frame;
    for (let k = this._hints.length - 1; k >= 0; k--) {
      const h = this._hints[k];
      // request tiles along the ranges around the hinted point: finest levels near, coarser farther
      const c = sel.c;
      for (let L = 3; L <= this.maxL; L++) {
        const S = this.root.size / (1 << L), R = Math.max(c * S * 0.6, 0);
        const agl = Math.max(0, h.y - this.tiles.getHeight(h.x, h.z));
        if (agl > c * S) continue;
        const i0 = Math.floor((h.x - R - this.root.x0) / S), i1 = Math.floor((h.x + R - this.root.x0) / S);
        const j0 = Math.floor((h.z - R - this.root.z0) / S), j1 = Math.floor((h.z + R - this.root.z0) / S);
        if ((i1 - i0 + 1) * (j1 - j0 + 1) > 16) continue;
        for (let jj = j0; jj <= j1; jj++) for (let ii = i0; ii <= i1; ii++) {
          if (ii < 0 || jj < 0 || ii >= 1 << L || jj >= 1 << L) continue;
          const nd = sel.get(L, ii, jj);
          if (nd.imgL !== L) continue;
          img.want(img.entry(L, ii, jj), h.prioBias + (this.maxL - L) * 0.05, frame);
        }
      }
      if (--h.frames <= 0) this._hints.splice(k, 1);
    }
  }

  // ------------------------------------------------------------------------------------------------
  /** Resolves when all tiles needed for the current view are resident (or after timeoutMs). */
  waitIdle(timeoutMs = 120000) {
    return new Promise((resolve) => {
      const w = { resolve, timer: 0 };
      w.timer = setTimeout(() => { const k = this._idleWaiters.indexOf(w); if (k >= 0) this._idleWaiters.splice(k, 1); resolve(false); }, timeoutMs);
      this._idleWaiters.push(w);
    });
  }
  _resolveIdle(idle) {
    this._idleFrames = idle ? this._idleFrames + 1 : 0;
    if (!this._idleWaiters.length || this._idleFrames < 3) return;
    for (const w of this._idleWaiters.splice(0)) { clearTimeout(w.timer); w.resolve(true); }
  }

  dispose() {
    this.engine.events.off?.('settings', this._onSettings);
    this._teardown();
    this.engine.scene.remove(this.group);
  }
}

// --- instance helpers ---
function putTile(arr, o, slot, tl, i, j, L, root) {
  if (slot < 0 || tl < 0) { arr[o] = -1; arr[o + 1] = 0; arr[o + 2] = 0; arr[o + 3] = 1; return; }
  const d = L - tl;
  putTileAbs(arr, o, slot, tl, i >> d, j >> d, root);
}
function putTileAbs(arr, o, slot, tl, ti, tj, root) {
  if (slot < 0) { arr[o] = -1; arr[o + 1] = 0; arr[o + 2] = 0; arr[o + 3] = 1; return; }
  const S = root.size / (1 << tl);
  arr[o] = slot; arr[o + 1] = root.x0 + ti * S; arr[o + 2] = root.z0 + tj * S; arr[o + 3] = 1 / S;
}

/** G×G quads patch (vertex attrs: ix, iz, skirt) + skirt ring; '\' diagonals (CDLOD-consistent). */
function makePatch(G) {
  const V = G + 1, pos = [], index = [];
  for (let z = 0; z <= G; z++) for (let x = 0; x <= G; x++) pos.push(x, z, 0);
  const id = (x, z) => z * V + x;
  for (let z = 0; z < G; z++) for (let x = 0; x < G; x++) {
    const a = id(x, z), b = id(x + 1, z), c = id(x + 1, z + 1), d = id(x, z + 1);
    index.push(a, c, b, a, d, c);
  }
  // skirts: one skirt vertex per boundary vertex, quads facing outward
  const ring = [];
  for (let x = 0; x < G; x++) ring.push([x, 0]);
  for (let z = 0; z < G; z++) ring.push([G, z]);
  for (let x = G; x > 0; x--) ring.push([x, G]);
  for (let z = G; z > 0; z--) ring.push([0, z]);
  const base = pos.length / 3;
  for (const [x, z] of ring) pos.push(x, z, 1);
  const n = ring.length;
  for (let k = 0; k < n; k++) {
    const k2 = (k + 1) % n;
    const t0 = id(ring[k][0], ring[k][1]), t1 = id(ring[k2][0], ring[k2][1]), s0 = base + k, s1 = base + k2;
    // ring runs clockwise seen from above (x east, z south) -> outward-facing winding
    index.push(t0, t1, s1, t0, s1, s0);
  }
  return { pos: new Float32Array(pos), index };
}

const GROUND_LOD_FN = /* glsl */ `
vec3 groundAlbedoLod(vec2 worldXZ, float lod) {
  vec2 r = (worldXZ - tgRoot.xy) * tgRoot.z;
  if (r.x < 0.0 || r.y < 0.0 || r.x >= 1.0 || r.y >= 1.0) return tgFallback;
  vec4 pt = texelFetch(tgPageTable, ivec2(r * tgRoot.w), 0);
  if (pt.a < 0.5) return tgFallback;
  float layer = floor(pt.r * 255.0 + 0.5) + floor(pt.g * 255.0 + 0.5) * 256.0;
  vec2 u = r * exp2(floor(pt.b * 255.0 + 0.5));
  u -= floor(u);
  return textureLod(tgImagery, vec3((tgImg.x + u * tgImg.y) / tgImg.z, layer), lod).rgb;
}
`;
