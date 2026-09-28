// engine.clouds (agent C): weather presets + transitions, wind, volumetric clouds (cumulus/stratocumulus layer),
// the San Francisco marine layer ("Karl the Fog"), cirrus, cloud shadows. See docs/agents/C.md.
//
// Rendering: R's pipeline hook (stage 'volumetrics'): reduced-resolution raymarch (blue-noise jitter, MRT
// radiance+transmittance / depth) -> temporal reprojection (3x3 clamp) -> depth-aware (joint bilateral) upsample
// + composite over the HDR colour. Cloud shadows: 2D transmittance map around the camera, rendered in update().
import * as THREE from 'three';
import { ORDER } from '../../core/engine.js';
import { WEATHER_PRESETS } from '../../core/env.js';
import { createNoiseTextures, FullscreenDrawer } from './noise.js';
import { buildGroundMaps, loadBakedGroundMaps, MAP_X0, MAP_Z0, MAP_SIZE, FOG_TOP } from './maps.js';
import * as S from './shaders.js';

/** Quality presets (settings key `clouds`). scale = march resolution per axis. */
export const CLOUD_QUALITY = {
  low:    { scale: 0.25, steps: 40,  lightSteps: 3, detail: 0, octaves: 2, minStep: 60, baseSize: 64,  shadowSize: 128, maxDist: 50000,  blend: 0.14 },
  medium: { scale: 0.25, steps: 64,  lightSteps: 4, detail: 1, octaves: 3, minStep: 45, baseSize: 128, shadowSize: 256, maxDist: 70000,  blend: 0.12 },
  high:   { scale: 0.5,  steps: 72,  lightSteps: 5, detail: 1, octaves: 3, minStep: 40, baseSize: 128, shadowSize: 256, maxDist: 90000,  blend: 0.1 },
  ultra:  { scale: 0.5,  steps: 112, lightSteps: 6, detail: 1, octaves: 4, minStep: 28, baseSize: 128, shadowSize: 512, maxDist: 120000, blend: 0.08 },
};
/** C's per-preset extras (WEATHER_PRESETS in core/env.js is the lead's table). */
export const WEATHER_EXTRAS = {
  clear: { cirrus: 0.3 }, fewClouds: { cirrus: 0.5 }, scattered: { cirrus: 0.35 }, overcast: { cirrus: 0.0 }, karlFog: { cirrus: 0.35 },
};
const KEYS = ['cloudCover', 'cloudBase', 'cloudTop', 'marineLayer', 'visibility', 'windDir', 'windSpeed', 'turbulence', 'cirrus'];
const TRANSITION_S = 30;
const SHADOW_SIZE_M = 32000;
const CIRRUS_H = 9000;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerpAngle = (a, b, t) => { const d = ((((b - a) % 360) + 540) % 360) - 180; return (a + d * t + 360) % 360; };

function presetValues(id) {
  const p = WEATHER_PRESETS[id]; if (!p) return null;
  const o = {}; for (const k of KEYS) o[k] = p[k] ?? 0;
  o.cirrus = WEATHER_EXTRAS[id]?.cirrus ?? 0.3;
  return o;
}

class CloudSystem {
  constructor(engine) {
    this.engine = engine; this.name = 'clouds'; this.order = ORDER.ENV + 10;
    this.enabled = true; this.gpu = false; this.qualityName = 'high'; this.q = CLOUD_QUALITY.high;
    const env = engine.env;
    const id = WEATHER_PRESETS[env.weatherPreset] ? env.weatherPreset : 'fewClouds';
    this.preset = id;
    this.cur = presetValues(id); this.from = { ...this.cur }; this.to = { ...this.cur }; this.k = 1;
    this.weatherObj = { label: WEATHER_PRESETS[id].label, ...this.cur };
    env.weather = this.weatherObj; env.weatherPreset = id;
    this._writeEnv();
    // drift / evolution state (float64 on the CPU)
    this.offCu = new THREE.Vector2(); this.offFog = new THREE.Vector2(); this.offCi = new THREE.Vector2();
    this.evo = 0; this.accum = 0; this.frame = 0;
    this._lastCam = new THREE.Vector3(1e9, 0, 0); this._lastQuat = new THREE.Quaternion();
    this._prevViewProj = new THREE.Matrix4(); this._tmpM = new THREE.Matrix4(); this._v = new THREE.Vector3();
    this.stats = { marchW: 0, marchH: 0, cpuMs: 0 };
  }

  // ------------------------------------------------------------------ weather API
  /** Change the weather. Smooth 30 s transition in flight; instant before the flight starts or with {instant:true}. */
  setWeather(id, { instant } = {}) {
    const v = presetValues(id);
    if (!v) { console.warn(`[clouds] unknown weather preset "${id}"`); return false; }
    const snap = instant ?? !this.engine.ready;
    this.preset = id;
    this.from = { ...this.cur }; this.to = v; this.k = snap ? 1 : 0;
    if (snap) { Object.assign(this.cur, v); this.accum = 0; }
    this.weatherObj.label = WEATHER_PRESETS[id].label;
    this.engine.env.weatherPreset = id;
    this._writeEnv();
    this.engine.events.emit('weather', { preset: id });
    return true;
  }
  /** Custom tweak of individual values (same keys as WEATHER_PRESETS + cirrus); transitions like setWeather. */
  setWeatherParams(values, { instant = false } = {}) {
    this.from = { ...this.cur }; this.to = { ...this.to, ...values }; this.k = instant ? 1 : 0;
    if (instant) Object.assign(this.cur, this.to);
    this._writeEnv(); this.engine.events.emit('weather', { preset: this.preset });
  }
  getWeather() { return { preset: this.preset, transition: this.k, ...this.cur }; }
  get presets() { return Object.keys(WEATHER_PRESETS); }

  _stepWeather(dt) {
    if (this.k >= 1) return;
    this.k = Math.min(1, this.k + dt / TRANSITION_S);
    const s = this.k * this.k * (3 - 2 * this.k), a = this.from, b = this.to, c = this.cur;
    for (const key of KEYS) c[key] = a[key] + (b[key] - a[key]) * s;
    c.visibility = Math.exp(Math.log(Math.max(100, a.visibility)) * (1 - s) + Math.log(Math.max(100, b.visibility)) * s);
    c.windDir = lerpAngle(a.windDir, b.windDir, s);
    this._writeEnv();
  }
  _writeEnv() {
    const w = this.weatherObj, c = this.cur, env = this.engine.env;
    for (const k of KEYS) w[k] = c[k];
    const to = ((c.windDir + 180) * Math.PI) / 180;   // wind FROM windDir -> air moves toward windDir + 180
    env.wind.set(Math.sin(to) * c.windSpeed, 0, -Math.cos(to) * c.windSpeed);
  }

  // ------------------------------------------------------------------ setup
  async init(onProgress) {
    const engine = this.engine, r = engine.renderer;
    const pickQuality = () => engine.params?.clouds || engine.settings.get('clouds');   // ?clouds= overrides (tests)
    this.setQualityName(pickQuality(), false);
    onProgress?.(0.1, 'clouds');
    const t0 = performance.now();
    this.noise = createNoiseTextures(r, { baseSize: this.q.baseSize });
    this.stats.noiseMs = Math.round(performance.now() - t0);
    onProgress?.(0.5, 'clouds');
    const t1 = performance.now();
    // baked copy (data/clouds/ground.png) when present, else computed from the terrain data (~1-4 s)
    this.maps = (engine.params?.cloudmaps === 'compute' ? null : await loadBakedGroundMaps()) || await buildGroundMaps(engine.data?.tiles);
    this.stats.mapsMs = Math.round(performance.now() - t1);
    onProgress?.(0.9, 'clouds');
    this.fs = new FullscreenDrawer();

    const atm = engine.sky?.atmosphere;
    const atmGlsl = atm?.glsl || S.ATMOSPHERE_FALLBACK, atmU = atm?.uniforms || {};
    // shared density uniforms (by reference in every material)
    const d = this.du = {
      tBase: { value: this.noise.base }, tDetail: { value: this.noise.detail }, tWeather: { value: this.noise.weather }, tMaps: { value: this.maps },
      uLayer: { value: new THREE.Vector4() }, uLayer2: { value: new THREE.Vector4() },
      uScales: { value: new THREE.Vector4(1 / 5200, 1 / 650, 1 / 24000, 1 / 9000) },
      uOffs: { value: new THREE.Vector4() }, uEvo: { value: new THREE.Vector4() }, uEvo3: { value: new THREE.Vector3() },
      uDetailScroll: { value: new THREE.Vector3() }, uFog: { value: new THREE.Vector4() },
      uMapXf: { value: new THREE.Vector4(MAP_X0, MAP_Z0, 1 / MAP_SIZE, 0) },
      uKeyDir: { value: new THREE.Vector3(0, 1, 0) },
    };
    const mk = (fs, uniforms) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: S.VS, fragmentShader: fs, uniforms,
      depthTest: false, depthWrite: false, blending: THREE.NoBlending });
    this.shadowRT = null;
    this.mShadow = mk(S.SHADOW_FS, { ...d, uShadowMap: { value: new THREE.Vector4(0, 0, SHADOW_SIZE_M, 0.25) } });
    this.mMarch = mk(S.MARCH_FS(atmGlsl), { ...atmU, ...d,
      tDepth: { value: null }, tBlue: { value: this.noise.blue }, tShadow: { value: null },
      uInvProj: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() }, uCamPos: { value: new THREE.Vector3() },
      uFrame: { value: 0 }, uCirrus: { value: new THREE.Vector4() }, uCirrusDir: { value: new THREE.Vector2(1, 0) },
      uKeyTOA: { value: new THREE.Vector3(4, 4.28, 4.8) },
      uAmbTop: { value: new THREE.Vector3() }, uAmbBottom: { value: new THREE.Vector3() }, uCityGlow: { value: new THREE.Vector3() },
      uLight: { value: new THREE.Vector4(2.2, 1.0, 0.8, -0.3) }, uLight2: { value: new THREE.Vector4(0.25, 0.6, 0.35, 0.55) },
      uMarch: { value: new THREE.Vector4() }, uMarch2: { value: new THREE.Vector4() },
      uShadowXf: { value: new THREE.Vector4() }, uLightSteps: { value: 4 },
    });
    this.mDown = mk(S.DOWNSAMPLE_FS, { tSrc: { value: null }, uSrcMax: { value: new THREE.Vector2() } });
    this.mResolve = mk(S.RESOLVE_FS, { tCur: { value: null }, tCurDepth: { value: null }, tHist: { value: null },
      uPrevViewProj: { value: this._prevViewProj }, uInvProj: this.mMarch.uniforms.uInvProj, uCamWorld: this.mMarch.uniforms.uCamWorld,
      uCamPos: this.mMarch.uniforms.uCamPos, uTexel: { value: new THREE.Vector2() }, uBlend: { value: 1 } });
    this.mComposite = mk(S.COMPOSITE_FS, { tColor: { value: null }, tDepth: { value: null }, tClouds: { value: null }, tLowDepth: { value: null },
      uLogDepthFC: engine.sharedUniforms.uLogDepthFC });
    this._allocShadow();

    if (engine.pipeline?.addPass) {
      engine.pipeline.addPass({ name: 'clouds', stage: 'volumetrics', order: 0, render: (renderer, ctx) => this._render(renderer, ctx) });
    } else console.warn('[clouds] no render pipeline: volumetric clouds disabled (weather still active)');
    engine.events.on('settings', ({ key }) => { if (key === 'clouds' || key === 'quality') this.setQualityName(pickQuality()); });
    engine.events.on('spawn', () => { if (this.k < 1) { Object.assign(this.cur, this.to); this.k = 1; this._writeEnv(); } this.accum = 0; });
    this.gpu = true;
    onProgress?.(1, 'clouds');
  }

  setQualityName(name, regen = true) {
    if (name === 'off') { this.enabled = false; return; }
    this.enabled = true;
    const q = CLOUD_QUALITY[name] || CLOUD_QUALITY.high;
    const prev = this.q; this.q = q; this.qualityName = CLOUD_QUALITY[name] ? name : 'high';
    if (!regen || !this.gpu) return;
    if (prev.baseSize !== q.baseSize) {
      this.noise.dispose();
      this.noise = createNoiseTextures(this.engine.renderer, { baseSize: q.baseSize });
      this.du.tBase.value = this.noise.base; this.du.tDetail.value = this.noise.detail; this.du.tWeather.value = this.noise.weather;
      this.mMarch.uniforms.tBlue.value = this.noise.blue;
    }
    if (prev.shadowSize !== q.shadowSize) this._allocShadow();
    this.accum = 0;
  }

  _allocShadow() {
    this.shadowRT?.dispose();
    const n = this.q.shadowSize;
    this.shadowRT = new THREE.WebGLRenderTarget(n, n, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false,
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, generateMipmaps: false });
    this.shadowRT.texture.name = 'clouds.shadow';
    this.mMarch.uniforms.tShadow.value = this.shadowRT.texture;
  }

  _allocTargets(w, h, needQuarterDepth, halfW, halfH) {
    const same = this.marchRT && this.marchRT.width === w && this.marchRT.height === h;
    if (same && !!this.qDepthRT === needQuarterDepth) return;
    this.marchRT?.dispose(); this.hist?.forEach((t) => t.dispose()); this.qDepthRT?.dispose();
    const o = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: false,
      wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping };
    this.marchRT = new THREE.WebGLRenderTarget(w, h, { ...o, count: 2, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.hist = [0, 1].map(() => new THREE.WebGLRenderTarget(w, h, { ...o, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }));
    this.qDepthRT = needQuarterDepth ? new THREE.WebGLRenderTarget(w, h, { ...o, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }) : null;
    this.histIdx = 0; this.accum = 0;
    this.mResolve.uniforms.uTexel.value.set(1 / w, 1 / h);
    this.stats.marchW = w; this.stats.marchH = h;
    this._halfW = halfW; this._halfH = halfH;
  }

  // ------------------------------------------------------------------ per frame
  update(dt) {
    const t0 = performance.now();
    const e = this.engine, env = e.env, c = this.cur;
    this._stepWeather(dt);
    if (!this.gpu) return;
    const run = e.time.paused ? 0 : dt;
    const w = env.wind;
    this.offCu.x += w.x * 1.4 * run; this.offCu.y += w.z * 1.4 * run;
    this.offFog.x += w.x * 0.8 * run; this.offFog.y += w.z * 0.8 * run;
    this.offCi.x += w.x * 2.6 * run; this.offCi.y += w.z * 2.6 * run;
    this.evo += run;
    const d = this.du, q = this.q;
    const cover = c.cloudCover, type = smooth(0.55, 0.88, cover);
    const base = Math.max(50, c.cloudBase), top = Math.max(base + 150, c.cloudTop);
    d.uLayer.value.set(base, top, cover > 0.005 ? cover : 0, type);
    d.uLayer2.value.set(0.036 - 0.008 * type, 0.34 - 0.12 * type, 1.5 * (1 - 0.8 * cover), 0.5 * (1 - type));
    d.uOffs.value.set(this.offCu.x, this.offCu.y, this.offFog.x, this.offFog.y);
    const ev = this.evo;
    d.uEvo.value.set(ev * 1.1e-6, ev * -0.6e-6, ev * -2.2e-6, ev * 1.4e-6);
    d.uEvo3.value.set(0, -ev * 0.5, 0);
    d.uDetailScroll.value.set(ev * 0.8, -ev * 1.6, ev * 0.5);
    const fogAmt = c.marineLayer, fogScale = FOG_TOP * (0.7 + 0.3 * fogAmt);
    d.uFog.value.set(fogAmt > 0.005 ? fogAmt : 0, fogScale, 0.02, fogScale * 1.25 + 5);

    // key light (R's: sun, moon at night) + ambient
    const ku = e.sky?.keyUniforms;
    if (ku) d.uKeyDir.value.set(ku.sfKey.value.x, ku.sfKey.value.y, ku.sfKey.value.z).normalize();
    else d.uKeyDir.value.copy(env.sunDir);
    const mu = this.mMarch.uniforms;
    if (ku) mu.uKeyTOA.value.copy(ku.sfKeyTOA.value); else mu.uKeyTOA.value.set(4, 4.28, 4.8);
    const night = env.nightFactor, amb = env.ambientColor, sun = env.sunColor;
    const ambK = (1 - 0.6 * night) / (2 * Math.PI);
    mu.uAmbTop.value.set(amb.r * ambK, amb.g * ambK, amb.b * ambK);
    const sunGround = Math.max(0, env.sunDir.y) * (1 - 0.75 * cover), alb = 0.13 + 0.25 * fogAmt;
    mu.uAmbBottom.value.set((sun.r * sunGround + amb.r) * alb * ambK, (sun.g * sunGround + amb.g) * alb * ambK, (sun.b * sunGround + amb.b) * alb * ambK);
    const glow = 0.05 * night;
    mu.uCityGlow.value.set(1.0 * glow, 0.56 * glow, 0.27 * glow);
    mu.uCirrus.value.set(c.cirrus > 0.005 ? c.cirrus : 0, CIRRUS_H, this.offCi.x, this.offCi.y);
    const ws = Math.hypot(w.x, w.z);
    if (ws > 0.1) mu.uCirrusDir.value.set(w.x / ws, w.z / ws);
    mu.uMarch.value.set(q.steps, q.lightSteps, q.maxDist, q.detail);
    mu.uMarch2.value.set(q.octaves, q.minStep, 0, 0);
    mu.uLightSteps.value = q.lightSteps;

    this.visible = this.enabled && (cover > 0.005 || fogAmt > 0.005 || c.cirrus > 0.005);
    // camera cut detection -> restart temporal accumulation
    const cam = e.camera;
    if (cam.position.distanceToSquared(this._lastCam) > 250 * 250 || cam.quaternion.angleTo(this._lastQuat) > 0.35) this.accum = 0;
    this._lastCam.copy(cam.position); this._lastQuat.copy(cam.quaternion);

    // cloud shadow map (texel-snapped, camera-centred)
    const su = e.sharedUniforms;
    if (this.visible && cover > 0.005) {
      const n = q.shadowSize, texel = SHADOW_SIZE_M / n;
      const cx = Math.round(cam.position.x / texel) * texel, cz = Math.round(cam.position.z / texel) * texel;
      this.mShadow.uniforms.uShadowMap.value.set(cx, cz, SHADOW_SIZE_M, 0.22);
      const r = e.renderer, prev = r.getRenderTarget();
      this.fs.draw(r, this.mShadow, this.shadowRT);
      r.setRenderTarget(prev);
      // above an overcast deck the (height-less) shadow lookup would darken the aircraft: fade it out there
      const above = smooth(top, top + 300, cam.position.y) * smooth(0.6, 0.85, cover);
      su.uCloudShadowTex.value = this.shadowRT.texture;
      su.uCloudShadowParams.value.set(cx, cz, 1 / SHADOW_SIZE_M, 1 - 0.9 * above);
      mu.uShadowXf.value.set(cx, cz, 1 / SHADOW_SIZE_M, 1);
    } else {
      su.uCloudShadowParams.value.w = 0;
      mu.uShadowXf.value.w = 0;
    }
    this.stats.cpuMs += (performance.now() - t0 - this.stats.cpuMs) * 0.05;
  }

  _render(renderer, ctx) {
    if (!this.gpu || !this.visible) return false;
    const q = this.q, cam = ctx.camera;
    const hw = ctx.halfRes.width, hh = ctx.halfRes.height;
    const quarter = q.scale < 0.5;
    const w = quarter ? Math.max(1, Math.ceil(hw / 2)) : hw, h = quarter ? Math.max(1, Math.ceil(hh / 2)) : hh;
    this._allocTargets(w, h, quarter, hw, hh);
    let lowDepth = ctx.halfDepthTex;
    if (quarter) {
      this.mDown.uniforms.tSrc.value = ctx.halfDepthTex;
      this.mDown.uniforms.uSrcMax.value.set(hw - 1, hh - 1);
      ctx.fullscreen(this.mDown, this.qDepthRT);
      lowDepth = this.qDepthRT.texture;
    }
    // march
    const mu = this.mMarch.uniforms;
    mu.tDepth.value = lowDepth;
    mu.uInvProj.value.copy(cam.projectionMatrixInverse);
    mu.uCamWorld.value.copy(cam.matrixWorld);
    mu.uCamPos.value.setFromMatrixPosition(cam.matrixWorld);
    mu.uFrame.value = this.frame++ % 1024;
    ctx.fullscreen(this.mMarch, this.marchRT);
    // temporal resolve
    const ru = this.mResolve.uniforms, prev = this.hist[this.histIdx], next = this.hist[1 - this.histIdx];
    ru.tCur.value = this.marchRT.textures[0]; ru.tCurDepth.value = this.marchRT.textures[1]; ru.tHist.value = prev.texture;
    ru.uBlend.value = this.accum === 0 ? 1 : Math.max(1 / (this.accum + 1), q.blend);
    ctx.fullscreen(this.mResolve, next);
    this.histIdx = 1 - this.histIdx; this.accum++;
    this._prevViewProj.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    // upsample + composite
    const cu = this.mComposite.uniforms;
    cu.tColor.value = ctx.colorTex; cu.tDepth.value = ctx.depthTex; cu.tClouds.value = next.texture; cu.tLowDepth.value = lowDepth;
    ctx.fullscreen(this.mComposite, ctx.writeTarget);
    return true;
  }

  onResize() { this.accum = 0; }

  dispose() {
    this.engine.pipeline?.removePass?.('clouds');
    this.noise?.dispose(); this.maps?.dispose(); this.fs?.dispose();
    this.marchRT?.dispose(); this.hist?.forEach((t) => t.dispose()); this.qDepthRT?.dispose(); this.shadowRT?.dispose();
    for (const m of [this.mMarch, this.mShadow, this.mResolve, this.mComposite, this.mDown]) m?.dispose();
    const su = this.engine.sharedUniforms; su.uCloudShadowParams.value.w = 0;
  }
}

export async function create(engine, { onProgress } = {}) {
  const sys = new CloudSystem(engine);
  try { await sys.init(onProgress); } catch (err) {
    console.warn('[clouds] GPU init failed; weather/wind only', err);
    sys.gpu = false;
  }
  return sys;
}
