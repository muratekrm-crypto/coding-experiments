import * as THREE from '../vendor/three.min.js';
import { U } from './render/uniforms.js';
import { Atmosphere, sunDirection } from './render/atmosphere.js';
import { Pipeline } from './render/pipeline.js';
import { SkyDome } from './render/sky.js';
import { Shadows } from './render/shadows.js';
import { Corners, DEPTH, AO_GLSL } from './render/ao.js';
import { fsMaterial, runPass, resetGL } from './render/pass.js';
import { Terrain } from './world/terrain.js';
import { Clipmap } from './world/clipmap.js';
import { City } from './world/city.js';
import { Houses } from './world/houses.js';
import { Streets } from './world/streets.js';
import { loadGround } from './world/ground.js';
import { loadLand } from './world/land.js';
import { loadFacades } from './world/facades.js';
import { makeWaves, makeNoise } from './world/water.js';
import { DataWorker, abs } from './core/worker.js';
import { load, Files } from './core/net.js';
import { PRESETS, NAMES, LIVE, choose, gpuName, handheld } from './core/quality.js';
import { clamp, smooth } from './core/geo.js';

export { U, THREE };

// Owns the renderer, the loaded world and the order in which a frame is drawn.
export class Engine {
  constructor(canvas, quality = 'auto', seen = null, fragile = 0) {
    this.canvas = canvas;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', reversedDepthBuffer: true });
    r.reversed = r.capabilities.reversedDepthBuffer; r.autoClear = true; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.sortObjects = true; r.info.autoReset = false; r.setPixelRatio(1);
    this.gl = r.getContext(); this.gpu = gpuName(this.gl); this.touch = handheld(); const max = this.maxTex = r.capabilities.maxTextureSize;
    const can = this.can = choose(quality, this.gpu, this.touch, navigator.deviceMemory, seen, fragile); this.q = { ...PRESETS[NAMES[can.top]], clip: can.clip, scale: 1 }; this.room = can.top; if (max < 4096) this.q.useHi = false; this.detail(can.d);
    this.cam = new THREE.PerspectiveCamera(60, 1, 0.8, 300000); this.cam.matrixAutoUpdate = false; this.cam.matrixWorldAutoUpdate = false; if (r.reversed) this.cam._reversedDepth = true;
    this.pos = new THREE.Vector3(0, 400, 0); this.quat = new THREE.Quaternion(); this.fov = 60; this.near = 0.8;
    this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = true; this.over = new THREE.Scene(); // over: see-through things drawn after clouds
    U.tNoise.value = makeNoise(); U.tWaves.value = makeWaves();
    const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true; U.tCloudShadow.value = white; this.white = white;
    this.atmo = new Atmosphere(r); this.atmo.setHaze(1.2, 0, 0.3); this.pipe = new Pipeline(r, this.q); this.sky = new SkyDome(r.reversed); this.scene.add(this.sky.mesh);
    this.shadows = new Shadows(r, { res: this.q.shadowRes, every: this.q.shadowEvery });
    this.frustum = new THREE.Frustum(); this.m = new THREE.Matrix4(); this.m2 = new THREE.Matrix4(); this.f = new THREE.Vector3(); this.time = 0; this.hour = 10; this.day = 172;
    this.corners = new Corners(r); this.mComp = fsMaterial(DEPTH + AO_GLSL + 'in vec2 vUv; out vec4 o; uniform sampler2D t; void main(){ vec3 c=min(max(textureLod(t,vUv,0.).rgb,vec3(0.)),vec3(6e4)); if(uAO.z>0.) c=corner(c,vUv,dist(vUv)); o=vec4(c,1.); }', { t: { value: null }, tDepth: this.corners.u.tDepth, uProjZ: U.uProjZ, ...this.corners.out });
    this.systems = []; this.dyn = 1; this.ms = 16; this.pending = new Set(); this.failed = new Map(); this.focus = null;
  }
  setTime(hour, day = this.day) { this.hour = hour; this.day = day; sunDirection(hour, day, U.uSunTrue.value); const s = U.uSunTrue.value; const a = Math.atan2(-s.x, -s.z) + 0.6, e = clamp(0.75 - s.y * 0.5, 0.35, 1.1); U.uMoonDir.value.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); U.uNight.value = smooth(0.04, -0.09, s.y); }

  async load(progress = () => { }) {
    const idx = this.index = await (await load(abs('data/index.json'))).json(); const w = this.worker = new DataWorker(), at = L => L.map(([res, x, z, ...at]) => ({ res, x, z, at })), stock = this.stock = new Files(abs('data/'), idx.files, this.touch ? 14e6 : 28e6); this.art = k => stock.part(idx.art[k], 'image/webp'); let done = 0; const total = 5; const step = (label) => progress(++done / total, label); this.grids = {};
    const names = ['hi', 'core', 'far'], fronts = loadFacades(this.renderer, this.art, this.maxTex < 4096 || this.touch || this.q.clip < 1536 ? 256 : 512, this.touch ? 2 : 8).catch(e => console.warn('fronts', e)); await Promise.all(names.map(async n => { const g = idx.dem[n], r = await w.run('dem', { url: abs(`data/dem/${n}.png`), g, name: n }); this.grids[n] = { ...g, data: r.data }; step('Arazi'); }));
    this.terrain = new Terrain(this.grids); this.scene.add(this.terrain.init(this.renderer, { useHi: this.q.useHi, r0: this.q.terrainR0 }));
    this.clip = new Clipmap(this.renderer, at(idx.img), new Files(abs('data/'), idx.files, this.touch ? 34e6 : 100e6), { size: this.q.clip, levels: this.q.clip < 2048 ? 10 : 9, aniso: this.q.aniso, cache: this.touch ? 5 : 8, loads: this.touch ? 3 : 4 });
    this.relief = new Clipmap(this.renderer, at(idx.rel).map(s => ({ ...s, n: 1024 })), stock, { size: this.q.clip < 1536 ? 1536 : 2048, levels: 2, aniso: 1, cache: this.touch ? 6 : 9, loads: 2, fine: 2, grey: true, tex: U.tRel, info: U.uRel });
    loadLand(this.renderer, abs('data/gnd/'), this.touch || this.maxTex < 4096, this.touch ? 1 : 4).then(() => resetGL(this.renderer), () => { });
    loadGround(this.renderer, abs('data/gnd/ground.webp'), this.touch ? 2 : 6).then(() => resetGL(this.renderer), () => { });
    if (this.maxTex >= 2048) this.streets = this.add(new Streets(this));
    this.city = new City(this.renderer, this.q); this.scene.add(this.city.group); this.houses = this.add(new Houses(this));
    for (const c of this.shadows.c) { c.city = this.city.shadowView(); c.scene.add(c.city); if (c.i > 0) { c.terrain = this.terrain.shadowView(); c.scene.add(c.terrain); } }
    await fronts; resetGL(this.renderer); this.ready = true; step('Şehir'); return this;
  }
  add(sys) { this.systems.push(sys); return sys; }

  // stream building files around the camera
  streamCity() {
    if (this.pending.size >= 2) return; const { x, z } = this.pos; let best = null, bd = this.q.loadR;
    for (const [fx, fz] of this.index.bld) { const key = fx + ',' + fz; if (this.city.files.has(key) || this.pending.has('c' + key) || (this.failed.get(key) || 0) > performance.now()) continue; const dx = Math.max(fx * 8192 - x, 0, x - fx * 8192 - 8192), dz = Math.max(fz * 8192 - z, 0, z - fz * 8192 - 8192), d = Math.hypot(dx, dz); if (d < bd) { bd = d; best = [fx, fz, key]; } }
    if (!best) return; const [fx, fz, key] = best; this.pending.add('c' + key);
    this.worker.run('city', { url: abs(`data/bld/${fx}_${fz}.png`) }).then(d => {
      while (!this.city.add(key, d)) { let w = null, wd = -1; for (const k of this.city.files.keys()) { const [a, b] = k.split(',').map(Number), q = Math.hypot(a * 8192 + 4096 - this.pos.x, b * 8192 + 4096 - this.pos.z); if (q > wd) { wd = q; w = k; } } if (!w || wd < Math.hypot(fx * 8192 + 4096 - this.pos.x, fz * 8192 + 4096 - this.pos.z)) { this.failed.set(key, performance.now() + 60000); break; } this.city.remove(w); }
    }, () => this.failed.set(key, performance.now() + 8000)).finally(() => this.pending.delete('c' + key));
  }
  // d, 0 to 3: how much stands in the world and how finely it is lit; may change in flight. Handhelds smooth
  // their edges with two samples, because their pixels are small and their memory is short.
  detail(d) {
    this.d = d; const q = this.q, p = PRESETS[this.qname = NAMES[d]]; for (const k of LIVE) q[k] = p[k]; q.shadowRes = Math.min(q.shadowRes, this.maxTex / 2); if (this.touch) q.samples = Math.min(q.samples, 2); this.shadows?.resize(q.shadowRes, q.shadowEvery);
    if (this.ready) { this.terrain.r0 = this.terrain.u.uR0.value = q.terrainR0; this.clip.setAniso(q.aniso); this.city.lim.value.set(q.nearCity, q.farCity, 0, 0); }
  }
  busy() { return this.clip.pendingCount + this.relief.pendingCount + this.pending.size + this.systems.reduce((a, s) => a + (s.pendingCount || 0), 0); }

  // The canvas follows the screen; the 3D picture has this.full pixels at most and the tuner's share of them.
  resize() {
    const c = this.canvas, cw = Math.max(1, c.clientWidth), ch = Math.max(1, c.clientHeight), most = this.can.most * 1e6, dpr = Math.min(window.devicePixelRatio || 1, this.touch ? 3 : 2, Math.max(1, Math.sqrt(most * 1.6 / (cw * ch)))), w = Math.max(2, Math.round(cw * dpr)), h = Math.max(2, Math.round(ch * dpr));
    if (c.width !== w || c.height !== h) this.renderer.setSize(w, h, false); const full = Math.min(w * h, most); if (Math.abs(full - this.full) > full * 0.02 || !this.full) { this.full = full; this.onsize?.(); }
    const k = Math.sqrt(full / (w * h)) * this.q.scale * this.dyn; this.pipe.resize(w * k, h * k, h);
  }

  camera() {
    const c = this.cam, p = this.pipe; c.fov = this.fov; c.aspect = p.w / p.h; c.near = this.near; c.updateProjectionMatrix(); const e = c.projectionMatrix.elements, rev = this.renderer.reversed;
    // the nearest tenth of the depth range is kept for the cockpit
    if (rev) { e[10] *= 0.9; e[14] *= 0.9; } else { e[10] = 0.95 * e[10] - 0.05; e[14] *= 0.95; }
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); c.matrixWorld.makeRotationFromQuaternion(this.quat); c.matrix.copy(c.matrixWorld); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    const q = c.matrixWorld.elements, ty = Math.tan(this.fov * Math.PI / 360), tx = ty * c.aspect; U.uRX.value.set(q[0], q[1], q[2]).multiplyScalar(tx); U.uRY.value.set(q[4], q[5], q[6]).multiplyScalar(ty); U.uRZ.value.set(-q[8], -q[9], -q[10]);
    U.uProjZ.value.set(e[10], e[14], rev ? 1 : 0, rev ? 0.9 : 0.05); U.uRes.value.set(p.w, p.h, 1 / p.w, 1 / p.h); U.uCam.value.copy(this.pos); U.uThinK.value = ty / p.h * 0.62;
    this.m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); this.frustum.setFromProjectionMatrix(this.m, THREE.WebGLCoordinateSystem, rev); this.f.set(-q[8], -q[9], -q[10]);
  }

  // where the sun stands in the picture, for the veil of light around it
  glare() {
    const F = this.pipe.mF.uniforms, s = U.uSunTrue.value, z = s.dot(U.uRZ.value), a = U.uRX.value, b = U.uRY.value, ty = b.length(), tx = a.length(), o = F.uSun.value; F.uTan.value = ty; F.uSunL.value.copy(this.atmo.sunE); if (z < 0.1) { o.set(0, 0, 0, 1); return; }
    o.set(s.dot(a) / (tx * tx) / z * 0.5 + 0.5, s.dot(b) / (ty * ty) / z * 0.5 + 0.5, 0.00466 / (2 * ty), ty / tx); if (Math.abs(o.x - 0.5) > 0.52 || Math.abs(o.y - 0.5) > 0.52) o.z = 0;
  }

  frame(dt) {
    const r = this.renderer; r.info.reset(); this.time += dt; U.uTime.value = this.time; this.resize(); this.camera(); const cam = this.pos;
    this.atmo.update(dt); const S = U.uSunCol.value, k = this.atmo.skyUp || [2, 2, 2]; // white walls facing the sun must not burn out, however dark the rest is
    this.pipe.maxE = Math.min(7, 6 / Math.max(S.x * 0.21 + S.y * 0.72 + S.z * 0.07 + k[0] * 0.21 + k[1] * 0.72 + k[2] * 0.07, 1e-3)); this.pipe.mA.uniforms.uQ.value.x = Math.min(this.pipe.maxE, 0.33 * Math.pow(14 / Math.max(this.atmo.illum, 1e-4), 0.75)); this.sky.mat.uniforms.uSunE.value.copy(this.atmo.sunE);
    this.clip.eager = this.warm; this.clip.update(cam.x, cam.z); this.clip.flush(this.warm ? 40 : 5); this.relief.eager = this.warm; this.relief.update(cam.x, cam.z); this.relief.flush(this.warm ? 40 : 4); this.streamCity(); for (const s of this.systems) s.update?.(dt, cam, this);
    this.shadows.update(cam, this.f, (c, fr) => { if (c.terrain) this.terrain.select(c.terrain, fr, cam, 0); this.city.selectShadow(c.city, fr, cam, c.i); for (const s of this.systems) s.shadow?.(c, fr, cam, this); }, this.focus);
    this.stats = { patches: this.terrain.select(this.terrain.mesh, this.frustum, cam), blocks: this.city.select(this.frustum, cam) }; for (const s of this.systems) s.view?.(this.frustum, cam, this);
    r.setRenderTarget(this.pipe.main); r.setClearColor(0, 1); r.render(this.scene, this.cam);
    this.corners.render(this.pipe, this.cam, this.q.ao); if (this.clouds) this.clouds.render(this, dt); else { this.mComp.uniforms.t.value = this.pipe.main.texture; runPass(r, this.mComp, this.pipe.comp); }
    if (this.over.children.length) { r.autoClear = false; r.setRenderTarget(this.pipe.comp); r.render(this.over, this.cam); r.autoClear = true; }
    this.glare(); this.pipe.finish(dt);
  }
}
