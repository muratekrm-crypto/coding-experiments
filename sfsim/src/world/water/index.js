// Water system (owner: T): sea level y = 0 wherever the surface mask says water, extended to the horizon.
// Near field: flat patches of the terrain's CDLOD selection (nodes whose min height < 1.5 m), same
// crack-free morph as the terrain, FFT-displaced near the camera. Far field: a ring mesh from the root
// edge to ~500 km. Shading: see shaders.js. API: engine.water.getWaveHeight(x, z, t), .waitIdle(),
// .setPlanarReflection(on). Reflections of bridges/city: objects on camera layer 1 (REFLECT_LAYER) are
// drawn into a half-res planar reflection on water 'ultra' (and 'high' when enabled).
import * as THREE from 'three';
import { ORDER } from '../../core/engine.js';
import { GLSL_NOISE, GLSL_SKY_UV } from '../../core/glsl.js';
import { lonLatToLocal, dirOfHeading } from '../../core/geo.js';
import { OceanFFT } from './ocean-fft.js';
import { WATER_VERT, waterFrag } from './shaders.js';
import { FALLBACK_LIGHTING } from '../terrain/shaders.js';

export const REFLECT_LAYER = 1;
const STRIDE = 32;
// Ocean / Bay dividing line (north -> south; west = open Pacific). Crosses water only in the Golden Gate.
const POLY_LONLAT = [[-123.8, 40.4], [-122.62, 38.02], [-122.535, 37.905], [-122.495, 37.845], [-122.4805, 37.8325],
  [-122.4775, 37.806], [-122.47, 37.785], [-122.48, 37.70], [-122.40, 37.30], [-121.5, 35.8]];

export async function create(engine, { onProgress } = {}) {
  const sys = new WaterSystem(engine);
  try { sys.init(); } catch (err) { console.error('[water] init failed', err); }
  onProgress?.(1);
  return sys;
}

class WaterSystem {
  constructor(engine) {
    this.engine = engine;
    this.name = 'water';
    this.order = ORDER.WORLD;
    this.group = new THREE.Group(); this.group.name = 'water'; this.group.matrixAutoUpdate = false;
    engine.scene.add(this.group);
    this.stats = { instances: 0, fft: 0, reflection: false };
    this._poly = POLY_LONLAT.map(([lon, lat]) => lonLatToLocal(lon, lat));
    this.getWaveHeight = (x, z, t) => this._waveHeight(x, z, t);
  }

  init() {
    this._onSettings = ({ key }) => { if (key === 'water' || key === 'quality') this._dirty = true; };
    this.engine.events.on('settings', this._onSettings);
    this._build();
  }

  _build() {
    this._teardown();
    const e = this.engine, r = e.renderer;
    const q = e.settings.get('water') || 'high';
    this.quality = q;
    const floatRT = !!r.extensions.get('EXT_color_buffer_float');
    this.fft = null;
    if (q !== 'low' && floatRT) {
      try {
        const N = 256;
        this.fft = new OceanFFT(r, { N, anisotropy: Math.min(8, r.capabilities.getMaxAnisotropy()), cascades: [
          { L: 1024, kLow: 0, kHigh: (2 * Math.PI) / 35, fetch: 300000, chop: 1.0 },
          { L: 128, kLow: (2 * Math.PI) / 35, kHigh: (2 * Math.PI) / 1.2, fetch: 20000, chop: 1.0 },
          { L: 16, kLow: (2 * Math.PI) / 1.2, kHigh: 0.95 * Math.PI * N / 16, fetch: 20000, chop: 0.7 }] });
      } catch (err) { console.warn('[water] FFT ocean unavailable, using the simple surface', err); this.fft = null; }
    }
    const polyU = [];
    for (let k = 0; k < 5; k++) { const a = this._poly[2 * k], b = this._poly[2 * k + 1]; polyU.push(new THREE.Vector4(a.x, a.z, b.x, b.z)); }
    const dummyArr = new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1); dummyArr.needsUpdate = true;
    this._dummyArr = dummyArr;
    const dummySky = new THREE.DataTexture(new Uint8Array([90, 120, 170, 255]), 1, 1); dummySky.needsUpdate = true;
    this._dummySky = dummySky;
    const su = e.sharedUniforms;
    const lighting = e.sky?.lighting;
    this._lighting = lighting || null;
    const N = this.fft ? this.fft.N : 1;
    this.uniforms = {
      uGrid: { value: 32 }, uLodC: { value: 3 }, uMorphFrac: { value: 0.2 },
      uDisp: { value: this.fft ? this.fft.disp : dummyArr }, uSlope: { value: this.fft ? this.fft.slope : dummyArr },
      uTNormal: { value: dummyArr }, uTMask: { value: dummyArr }, uMaskN: { value: 256 },
      uCascInvL: { value: new THREE.Vector3(1 / 1024, 1 / 128, 1 / 16) },
      uAmp: { value: new THREE.Vector4(0.15, 1.0, 1.0, 1.0) },
      uDispCfg: { value: new THREE.Vector4(1500, 4000, N, this.fft ? 1 : 0) },
      uPoly: { value: polyU }, uFarMode: { value: 0 },
      uSky: { value: dummySky }, uHasSky: { value: 0 },
      uRefl: { value: dummySky }, uReflOn: { value: 0 }, uReflMat: { value: new THREE.Matrix4() },
      uWave: { value: new THREE.Vector4(6, 0.2, 0.8, this.fft ? 1 : 0) },
      uSurf: { value: new THREE.Vector4(12, 70, 1 / 60, 0.9) },
      tTime: { value: 0 },
      tHorizon: { value: new THREE.Vector3(0.5, 0.6, 0.75) }, tZenith: { value: new THREE.Vector3(0.15, 0.3, 0.6) },
      uColOceanDeep: { value: new THREE.Vector3(0.004, 0.016, 0.038) },
      uColOceanShallow: { value: new THREE.Vector3(0.02, 0.075, 0.08) },
      uColBayDeep: { value: new THREE.Vector3(0.016, 0.032, 0.038) },
      uColBayShallow: { value: new THREE.Vector3(0.032, 0.062, 0.05) },
      tSunDir: su.uSunDir, tSunColor: su.uSunColor, tAmbient: su.uAmbient,
      ...(lighting?.uniforms || {}),
    };
    const frag = waterFrag(lighting?.glsl || FALLBACK_LIGHTING, GLSL_NOISE, GLSL_SKY_UV);
    const mk = (defines) => new THREE.ShaderMaterial({
      name: 'water', uniforms: this.uniforms, vertexShader: WATER_VERT, fragmentShader: frag, defines,
      transparent: true, depthWrite: true, clipping: true, fog: false, lights: false,
    });
    this.matNear = mk({});
    this.matFar = mk({ FAR_RING: '' });
    // far ring (outside the root; the whole world when there is no terrain data)
    this.farMesh = new THREE.Mesh(makeRing(), this.matFar);
    this.farMesh.name = 'water-far'; this.farMesh.frustumCulled = false; this.farMesh.renderOrder = 5;
    this.group.add(this.farMesh);
    this.nearMesh = null;
    this._bindTerrain();
    this._initReflection();
  }

  _bindTerrain() {
    const t = this.engine.terrain;
    this._terrainRef = t?.water || null;
    if (this.nearMesh) { this.group.remove(this.nearMesh); this.nearMesh.geometry.dispose(); this.nearMesh = null; }
    if (!t?.water || !t.geometry) return;
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', t.geometry.getAttribute('position'));
    geo.setIndex(t.geometry.getIndex());
    this.instBuf = new THREE.InstancedInterleavedBuffer(t.water.array, STRIDE, 1).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iNode', new THREE.InterleavedBufferAttribute(this.instBuf, 4, 0));
    geo.setAttribute('iHtS', new THREE.InterleavedBufferAttribute(this.instBuf, 4, 4));
    geo.setAttribute('iMask', new THREE.InterleavedBufferAttribute(this.instBuf, 4, 20));
    geo.instanceCount = 0;
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e7);
    this.nearMesh = new THREE.Mesh(geo, this.matNear);
    this.nearMesh.name = 'water-near'; this.nearMesh.frustumCulled = false; this.nearMesh.renderOrder = 5;
    this.group.add(this.nearMesh);
    const u = this.uniforms;
    u.uTNormal.value = t.heights.n.texture; u.uTMask.value = t.masks.arr.texture; u.uMaskN.value = t.masks.size - 4;
    u.uGrid.value = t.G;
    u.uFarMode.value = t.far ? 0 : 1;      // no far terrain: draw the far sea only on the Pacific side
    // far ring starts at the root edge
    const root = t.root;
    this.farMesh.scale.set(root.size / 131072, 1, root.size / 131072);
    this.farMesh.position.set(root.x0 + root.size / 2, 0, root.z0 + root.size / 2);
    this.farMesh.updateMatrix();
  }

  // ---------------------------------------------------------------- planar reflection (ultra / optional high)
  _initReflection() {
    this.reflOn = this.quality === 'ultra';
    this.reflRT = null;
    if (!this.reflOn) return;
    this.reflRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: true, samples: 0 });
    this.reflRT.texture.name = 'T-water-reflection';
    this.reflCam = new THREE.PerspectiveCamera();
    this.reflCam.layers.set(REFLECT_LAYER);
  }
  setPlanarReflection(on) { if (on !== this.reflOn) { this.quality = on ? 'ultra' : this.quality; this._dirty = true; } }

  _renderReflection() {
    const e = this.engine, r = e.renderer, cam = e.camera, rc = this.reflCam;
    const w = Math.max(64, Math.floor(e.width / 2)), h = Math.max(64, Math.floor(e.height / 2));
    if (this.reflRT.width !== w || this.reflRT.height !== h) this.reflRT.setSize(w, h);
    const cp = _v1.setFromMatrixPosition(cam.matrixWorld);
    if (cp.y < 0.5) { this.uniforms.uReflOn.value = 0; return; }
    // virtual camera mirrored about y = 0 (three.js Reflector construction, no handedness flip)
    _rot.extractRotation(cam.matrixWorld);
    _look.set(0, 0, -1).applyMatrix4(_rot).add(cp);
    rc.position.set(cp.x, -cp.y, cp.z);
    rc.up.set(0, 1, 0).applyMatrix4(_rot); rc.up.y = -rc.up.y;
    rc.lookAt(_look.x, -_look.y, _look.z);
    rc.near = cam.near; rc.far = cam.far;
    rc.updateMatrixWorld();
    rc.projectionMatrix.copy(cam.projectionMatrix);
    // oblique near plane = water plane (Lengyel), slightly below to hide seams at the shore
    _plane.set(_up, 0.3).applyMatrix4(rc.matrixWorldInverse);
    const clip = _clip.set(_plane.normal.x, _plane.normal.y, _plane.normal.z, _plane.constant);
    const pe = rc.projectionMatrix.elements;
    _q.set((Math.sign(clip.x) + pe[8]) / pe[0], (Math.sign(clip.y) + pe[9]) / pe[5], -1, (1 + pe[10]) / pe[14]);
    clip.multiplyScalar(2 / clip.dot(_q));
    pe[2] = clip.x; pe[6] = clip.y; pe[10] = clip.z + 1; pe[14] = clip.w;
    rc.projectionMatrixInverse.copy(rc.projectionMatrix).invert();
    this.uniforms.uReflMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(rc.projectionMatrix).multiply(rc.matrixWorldInverse);
    const prevRT = r.getRenderTarget(), prevShadow = r.shadowMap.autoUpdate;
    r.getClearColor(_cc); const prevA = r.getClearAlpha();
    r.shadowMap.autoUpdate = false;
    r.setRenderTarget(this.reflRT);
    r.setClearColor(0x000000, 0); r.clear(true, true, false);
    this.group.visible = false;
    r.render(e.scene, rc);
    this.group.visible = true;
    r.setRenderTarget(prevRT); r.setClearColor(_cc, prevA); r.shadowMap.autoUpdate = prevShadow;
    this.uniforms.uRefl.value = this.reflRT.texture; this.uniforms.uReflOn.value = 1;
  }

  // ---------------------------------------------------------------- per frame
  update(dt, t) {
    const e = this.engine;
    if (this._dirty) { this._dirty = false; this._build(); }
    const terr = e.terrain;
    if ((terr?.water || null) !== this._terrainRef || (terr?.water && !this.nearMesh)) this._bindTerrain();
    if (e.sky?.lighting && e.sky.lighting !== this._lighting) { this._build(); }
    const u = this.uniforms, env = e.env;
    const time = e.time.simTime;
    u.tTime.value = time;
    // sky
    if (env.skyEquirect) { u.uSky.value = env.skyEquirect; u.uHasSky.value = 1; } else { u.uSky.value = this._dummySky; u.uHasSky.value = 0; }
    u.tHorizon.value.set(env.skyHorizonColor.r, env.skyHorizonColor.g, env.skyHorizonColor.b);
    u.tZenith.value.set(env.skyZenithColor.r, env.skyZenithColor.g, env.skyZenithColor.b);
    // wind & waves
    let wx = env.wind.x, wz = env.wind.z, U = Math.hypot(wx, wz);
    if (U < 0.2) { const w = env.weather || {}; U = w.windSpeed ?? 5; const d = dirOfHeading(((w.windDir ?? 290) + 180) % 360); wx = d.x; wz = d.z; }
    const swellHs = 1.1 + 0.06 * U;
    u.uWave.value.set(U, THREE.MathUtils.lerp(-0.3, 0.55, THREE.MathUtils.smoothstep(U, 4, 16)), THREE.MathUtils.smoothstep(U, 5, 12) * 0.9, this.fft ? 1 : 0);
    if (this.fft) {
      const sd = dirOfHeading(110);
      this.fft.setConditions({ windDirX: wx, windDirZ: wz, windSpeed: U, swellDirX: sd.x, swellDirZ: sd.z, swellPeriod: 12, swellHs });
      this.fft.render(time);
      this.stats.fft++;
    }
    // near instances come from the terrain selection (filled in terrain.update, which runs just before)
    if (this.nearMesh && terr?.water) {
      const n = terr.water.count;
      this.nearMesh.geometry.instanceCount = n;
      if (n > 0) { this.instBuf.clearUpdateRanges(); this.instBuf.addUpdateRange(0, n * STRIDE); this.instBuf.needsUpdate = true; }
      const tu = terr.material?.uniforms;
      if (tu) { u.uLodC.value = tu.uLodC.value; u.uMorphFrac.value = tu.uMorphFrac.value; u.uGrid.value = tu.uGrid.value; }
      this.stats.instances = n;
    }
    if (this.reflOn && this.reflRT) this._renderReflection();
  }

  _waveHeight(x, z, t = this.engine.time.simTime) {
    if (!this.fft) return 0;
    const tiles = this.engine.data?.tiles;
    const h = tiles ? tiles.getHeight(x, z) : -50;
    if (h > 0.5) return 0;
    const depth = Math.max(0, -h);
    const ex = exposureCPU(this._poly, x, z);
    const a = this.uniforms.uAmp.value;
    const s0 = a.x + (a.y - a.x) * ex;
    return this.fft.heightAt(x, z, t, s0, a.z) * THREE.MathUtils.smoothstep(depth, 0, 4);
  }

  waitIdle(timeoutMs = 30000) { return new Promise((r) => setTimeout(() => r(true), Math.min(timeoutMs, 50))); }

  _teardown() {
    if (this.farMesh) { this.group.remove(this.farMesh); this.farMesh.geometry.dispose(); this.farMesh = null; }
    if (this.nearMesh) { this.group.remove(this.nearMesh); this.nearMesh.geometry.dispose(); this.nearMesh = null; }
    this.matNear?.dispose(); this.matFar?.dispose();
    this.fft?.dispose(); this.fft = null;
    this.reflRT?.dispose(); this.reflRT = null;
    this._terrainRef = null;
  }
  dispose() { this.engine.events.off?.('settings', this._onSettings); this._teardown(); this.engine.scene.remove(this.group); }
}

const _v1 = new THREE.Vector3(), _look = new THREE.Vector3(), _rot = new THREE.Matrix4(), _up = new THREE.Vector3(0, 1, 0);
const _plane = new THREE.Plane(), _clip = new THREE.Vector4(), _q = new THREE.Vector4(), _cc = new THREE.Color();

function exposureCPU(poly, x, z) {
  let best = 1e9, sg = 1;
  for (let k = 1; k < poly.length; k++) {
    const a = poly[k - 1], b = poly[k];
    const abx = b.x - a.x, abz = b.z - a.z, apx = x - a.x, apz = z - a.z;
    const t = Math.max(0, Math.min(1, (apx * abx + apz * abz) / Math.max(abx * abx + abz * abz, 1)));
    const dx = apx - abx * t, dz = apz - abz * t, d = Math.hypot(dx, dz);
    if (d < best) { best = d; sg = abx * apz - abz * apx >= 0 ? 1 : -1; }
  }
  return THREE.MathUtils.smoothstep(best * sg, -1500, 2500);
}

/** Square ring of quads from the unit root square (±65536 m) out to ±524288 m (16 segments per side and ring). */
function makeRing() {
  const pos = [], idx = [];
  const radii = [65536, 131072, 262144, 524288];
  const seg = 16;
  const ringPts = (R) => { const pts = []; for (let s = 0; s < seg; s++) pts.push([-R + (2 * R * s) / seg, -R]); for (let s = 0; s < seg; s++) pts.push([R, -R + (2 * R * s) / seg]);
    for (let s = 0; s < seg; s++) pts.push([R - (2 * R * s) / seg, R]); for (let s = 0; s < seg; s++) pts.push([-R, R - (2 * R * s) / seg]); return pts; };
  const rings = radii.map(ringPts), n = rings[0].length;
  for (const r of rings) for (const [x, z] of r) pos.push(x, 0, z);
  for (let k = 0; k < rings.length - 1; k++) for (let s = 0; s < n; s++) {
    const a = k * n + s, b = k * n + ((s + 1) % n), c = (k + 1) * n + ((s + 1) % n), d = (k + 1) * n + s;
    idx.push(a, c, b, a, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}
