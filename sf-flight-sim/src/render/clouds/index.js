// Volumetric clouds, San Francisco marine layer ("Karl the Fog") and weather (agent C2).
//
// engine.clouds = {
//   render(renderer, ctx) -> bool   // pipeline hook (ARCHITECTURE §6): composites clouds + fog over ctx.inputColor
//   setWeather(presetIdOrObject, { transition? })   // smooth transition (s); writes env.weather/env.wind/env.weatherPreset
//   getDensityAt(pos) -> 0..1       // CPU approximation (turbulence / IMC)
//   getWeather() -> current interpolated weather values
//   quality                         // 'off'|'low'|'medium'|'high'|'ultra' (follows settings.clouds)
// }
// Rendering: half-res buffer, raymarched in a 2x2 checkerboard (1/16 of the full-res pixels per
// frame) with interleaved-gradient-noise jitter, temporally reconstructed (reprojection with the
// cloud's own depth, neighbourhood clamp, disocclusion test) and composited with a depth-aware
// bilateral upsample. See docs/agents/C2.md.

import * as THREE from 'three';
import { ORDER } from '../../core/engine.js';
import { FullscreenPass, FS_VERTEX, createNoiseVolumes } from './noise.js';
import { WeatherController, PRESETS, generateWeatherMap, sampleWeather, coverageOf, heightGradient, smooth, WEATHER_TILE } from './weather.js';
import { bakeMarineMask, TOP_SCALE } from './marine.js';
import { DEPTH_FRAG, traceFrag, RECON_FRAG, COMPOSITE_FRAG, SHADOW_FRAG, GLSL_CLOUD_SHADOW } from './shaders.js';

export { PRESETS as CLOUD_PRESETS, GLSL_CLOUD_SHADOW };

const SHAPE_TILE = 4800;       // m per repeat of the 128^3 base-shape volume
const DETAIL_TILE = 900;       // m per repeat of the 32^3 detail volume
const MARINE_NOISE_TILE = 4200;
const SIGMA_MAIN = 0.06;       // 1/m extinction at density 1 (cumulus ~0.03-0.1)
const SIGMA_FOG = 0.03;        // 1/m in the dense top skin; x0.2 near the ground (visibility ~500-700 m inside)

const QUALITY = {
  low:    { checker: 2, steps: 48,  light: 3, detailDist: 6000,  maxDist: 60000 },
  medium: { checker: 2, steps: 72,  light: 4, detailDist: 10000, maxDist: 80000 },
  high:   { checker: 2, steps: 104, light: 5, detailDist: 16000, maxDist: 100000 },
  ultra:  { checker: 1, steps: 128, light: 6, detailDist: 24000, maxDist: 120000 },
};
const BAYER = [[0, 0], [1, 1], [1, 0], [0, 1]];
const SHADOW_SIZE = 256, SHADOW_EXTENT = 24000;   // cloud shadow map: 94 m texels, 24 km around the camera

function rawMat(frag, uniforms, defines) {
  return new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: FS_VERTEX, fragmentShader: frag, uniforms, defines: defines || {},
    depthTest: false, depthWrite: false, blending: THREE.NoBlending,
  });
}
function halfTarget(w, h, count, format = THREE.RGBAFormat, filter = THREE.NearestFilter) {
  const rt = new THREE.WebGLRenderTarget(w, h, {
    count, type: THREE.HalfFloatType, format, minFilter: filter, magFilter: filter,
    depthBuffer: false, stencilBuffer: false, generateMipmaps: false,
  });
  for (const t of rt.textures) t.colorSpace = THREE.NoColorSpace;
  return rt;
}
const wrap = (v, m) => ((v % m) + m) % m;

class CloudRenderer {
  constructor(engine, { noise, weatherMap, marine, ap, shadowUniforms }) {
    this.engine = engine;
    this.fs = new FullscreenPass();
    this.noise = noise;
    this.weatherMap = weatherMap;
    this.marine = marine;
    this.ap = ap;
    this.frame = 0;
    this.histIndex = 0;
    this.histValid = false;
    this.w = 0; this.h = 0;
    this.prevViewProj = new THREE.Matrix4();
    this.prevCamPos = new THREE.Vector3();
    this.reproj = new THREE.Matrix4();
    this._m = new THREE.Matrix4();
    this._t = new THREE.Matrix4();
    this.weatherVersion = -1;
    this.sunBoost = 1;          // undo C1's global sun dimming for the clouds' own lighting
    this.timer = engine.params?.c2timer === '1';
    this.gpuMs = 0;
    this.qualityName = null;
    const su = engine.sharedUniforms;
    const mb = marine.bounds;

    this.depthMat = rawMat(DEPTH_FRAG, { tDepth: { value: null }, uFullSize: { value: new THREE.Vector2() }, uLogDepthFC: su.uLogDepthFC });
    this.traceUniforms = {
      tDepthHalf: { value: null }, tShape: { value: noise.shape.texture }, tDetail: { value: noise.detail.texture },
      tWeather: { value: weatherMap.texture }, tMarine: { value: marine.texture },
      uHalfSize: { value: new THREE.Vector2() }, uCheckerOffset: { value: new THREE.Vector2() }, uChecker: { value: 2 },
      uFrame: { value: 0 }, uInvProj: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() },
      uCamPos: { value: new THREE.Vector3() },
      uLayer: { value: new THREE.Vector4() }, uLayer2: { value: new THREE.Vector4() },
      uScales: { value: new THREE.Vector4(1 / SHAPE_TILE, 1 / DETAIL_TILE, 1 / WEATHER_TILE, 1 / MARINE_NOISE_TILE) },
      uShapeOff: { value: new THREE.Vector3() }, uDetailOff: { value: new THREE.Vector3() },
      uWeatherOff: { value: new THREE.Vector2() }, uMarineOff: { value: new THREE.Vector3() },
      uMarineXf: { value: new THREE.Vector4(mb.minX, mb.minZ, 1 / (mb.maxX - mb.minX), 1 / (mb.maxZ - mb.minZ)) },
      uMarine: { value: new THREE.Vector4(SIGMA_FOG, TOP_SCALE, 520, 0) },
      uKeyDir: { value: new THREE.Vector3(0, 1, 0) }, uKeyColor: { value: new THREE.Vector3(3, 3, 3) },
      uAmbTop: { value: new THREE.Vector3() }, uAmbBottom: { value: new THREE.Vector3() }, uGlow: { value: new THREE.Vector3() },
      uPhase: { value: new THREE.Vector4(0.72, -0.28, 0.32, 0.55) },
      uLight: { value: new THREE.Vector4(2.1, 1.0, 0.55, 0.42) },
      uHazeColor: su.uHazeColor, uHazeDensity: su.uHazeDensity,
      uMaxDist: { value: 100000 }, uDetailDist: { value: 14000 },
      uSkyTex: { value: null }, uSkyOn: { value: 0 },
    };
    if (ap) Object.assign(this.traceUniforms, ap.uniforms);
    this.traceMat = rawMat(traceFrag(ap), this.traceUniforms, { MAX_STEPS: 72, LIGHT_STEPS: 5 });
    this.reconMat = rawMat(RECON_FRAG, {
      tTrace: { value: null }, tTraceAux: { value: null }, tHist: { value: null }, tHistAux: { value: null }, tDepthHalf: { value: null },
      uHalfSize: { value: new THREE.Vector2() }, uTraceSize: { value: new THREE.Vector2() }, uCheckerOffset: { value: new THREE.Vector2() },
      uChecker: { value: 2 }, uInvProj: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() },
      uReproj: { value: this.reproj }, uHistValid: { value: 0 }, uBlendMin: { value: 0.2 },
    });
    this.compMat = rawMat(COMPOSITE_FRAG, {
      tInput: { value: null }, tDepth: { value: null }, tCloud: { value: null }, tDepthHalf: { value: null },
      uFullSize: { value: new THREE.Vector2() }, uHalfSize: { value: new THREE.Vector2() }, uLogDepthFC: su.uLogDepthFC,
    });
    this.targets = null;

    // cloud shadow map (shares the density uniforms with the raymarcher)
    this.shadowRT = new THREE.WebGLRenderTarget(SHADOW_SIZE, SHADOW_SIZE, {
      type: THREE.UnsignedByteType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
      depthBuffer: false, stencilBuffer: false, generateMipmaps: false,
    });
    this.shadowRT.texture.colorSpace = THREE.NoColorSpace;
    const tu = this.traceUniforms;
    const dens = {};
    for (const k of ['tShape', 'tDetail', 'tWeather', 'tMarine', 'uCamPos', 'uLayer', 'uLayer2', 'uScales', 'uShapeOff', 'uDetailOff', 'uWeatherOff', 'uMarineOff', 'uMarineXf', 'uMarine']) dens[k] = tu[k];
    this.shadowMat = rawMat(SHADOW_FRAG, { ...dens, uSunDirS: { value: new THREE.Vector3(0, 1, 0) }, uShadowXf: { value: new THREE.Vector4(0, 0, SHADOW_EXTENT, SHADOW_SIZE) } });
    this.shadowUniforms = shadowUniforms;
    shadowUniforms.tCloudShadow.value = this.shadowRT.texture;
  }

  _renderShadow(renderer) {
    const texel = SHADOW_EXTENT / SHADOW_SIZE, c = this.traceUniforms.uCamPos.value;
    const minX = Math.floor((c.x - SHADOW_EXTENT / 2) / texel) * texel, minZ = Math.floor((c.z - SHADOW_EXTENT / 2) / texel) * texel;
    this.shadowMat.uniforms.uShadowXf.value.set(minX, minZ, SHADOW_EXTENT, SHADOW_SIZE);
    this.shadowMat.uniforms.uSunDirS.value.copy(this.engine.env.sunDir);
    this.fs.render(renderer, this.shadowMat, this.shadowRT);
    this.shadowUniforms.uCloudShadowXf.value.set(minX, minZ, 1 / SHADOW_EXTENT, 1);
  }

  setQuality(name) {
    const q = QUALITY[name] || QUALITY.high;
    if (this.qualityName === name) return;
    this.qualityName = name;
    this.q = { ...q };
    const p = this.engine.params || {};
    if (p.test && p.c2checker === undefined) this.q.checker = 1;     // screenshots converge in a few frames
    if (p.c2checker) this.q.checker = Number(p.c2checker) === 1 ? 1 : 2;
    this.traceMat.defines.MAX_STEPS = this.q.steps;
    this.traceMat.defines.LIGHT_STEPS = this.q.light;
    this.traceMat.needsUpdate = true;
    this.traceUniforms.uMaxDist.value = this.q.maxDist;
    this.traceUniforms.uDetailDist.value = this.q.detailDist;
    this._alloc(this.w, this.h, true);
  }

  _alloc(w, h, force = false) {
    if (!w || !h) return;
    const C = this.q?.checker || 2;
    if (!force && this.targets && w === this.w && h === this.h && this.targets.C === C) return;
    this._free();
    this.w = w; this.h = h;
    const hw = Math.max(1, Math.ceil(w / 2)), hh = Math.max(1, Math.ceil(h / 2));
    const tw = Math.ceil(hw / C), th = Math.ceil(hh / C);
    this.targets = {
      C, hw, hh, tw, th,
      depth: halfTarget(hw, hh, 1, THREE.RedFormat),
      trace: halfTarget(tw, th, 2),
      hist: [halfTarget(hw, hh, 2, THREE.RGBAFormat, THREE.LinearFilter), halfTarget(hw, hh, 2, THREE.RGBAFormat, THREE.LinearFilter)],
    };
    this.histValid = false;
  }

  _free() {
    if (!this.targets) return;
    this.targets.depth.dispose(); this.targets.trace.dispose();
    this.targets.hist[0].dispose(); this.targets.hist[1].dispose();
    this.targets = null;
  }

  resetHistory() { this.histValid = false; }

  /** Per-frame uniforms from env + weather. */
  _updateUniforms(weather, camera) {
    const env = this.engine.env, u = this.traceUniforms, c = weather.cur;
    u.uLayer.value.set(c.cloudBase, c.cloudTop, c.cloudCover, c.cloudType);
    u.uLayer2.value.set(SIGMA_MAIN, c.density, c.topVar, c.marineLayer);
    u.uMarine.value.z = Math.min((this.marine.maxTop || TOP_SCALE) + 60, c.cloudBase - 10);
    const ow = weather.offWeather, os = weather.offShape, od = weather.offDetail, om = weather.offMarine;
    u.uWeatherOff.value.set(wrap(ow.x, WEATHER_TILE), wrap(ow.y, WEATHER_TILE));
    u.uShapeOff.value.set(wrap(os.x, SHAPE_TILE), wrap(os.y, SHAPE_TILE), wrap(os.z, SHAPE_TILE));
    u.uDetailOff.value.set(wrap(od.x, DETAIL_TILE), wrap(od.y, DETAIL_TILE), wrap(od.z, DETAIL_TILE));
    u.uMarineOff.value.set(wrap(om.x, MARINE_NOISE_TILE), wrap(om.y, MARINE_NOISE_TILE), wrap(om.z, MARINE_NOISE_TILE));

    // Key light: the sun by day, the moon by night (C1 units: irradiance, white Lambert ~ E/pi).
    const sd = env.sunDir, sc = env.sunColor;
    const moonDir = env.moonDir || this.engine.sharedUniforms.uMoonDir?.value;
    if (sd.y > -0.035 || !moonDir) {
      u.uKeyDir.value.copy(sd);
      u.uKeyColor.value.set(sc.r, sc.g, sc.b).multiplyScalar(this.sunBoost);
    } else {
      u.uKeyDir.value.copy(moonDir);
      const mc = env.moonColor;
      const up = THREE.MathUtils.smoothstep(moonDir.y, -0.02, 0.08);
      if (mc) u.uKeyColor.value.set(mc.r, mc.g, mc.b).multiplyScalar(up * this.sunBoost);
      else u.uKeyColor.value.set(0.07, 0.08, 0.1).multiplyScalar(up);
    }
    if (u.uKeyDir.value.y < 0.02) u.uKeyDir.value.y = 0.02, u.uKeyDir.value.normalize();
    const a = env.ambientColor;
    const nf0 = env.nightFactor || 0;
    u.uAmbTop.value.set(a.r, a.g, a.b).multiplyScalar(0.95 * (1 - 0.45 * nf0));
    const bounce = Math.max(0, sd.y) * 0.05;
    u.uAmbBottom.value.set(a.r * 0.32 + sc.r * bounce, a.g * 0.32 + sc.g * bounce * 0.95, a.b * 0.3 + sc.b * bounce * 0.85).multiplyScalar(1 - 0.5 * nf0);
    const nf = env.nightFactor || 0;
    const ng = env.nightGlowColor;
    if (ng && (ng.r + ng.g + ng.b) > 1e-5) u.uGlow.value.set(ng.r, ng.g, ng.b).multiplyScalar(4.0 * nf);
    else u.uGlow.value.set(0.03, 0.017, 0.009).multiplyScalar(nf);

    u.uSkyTex.value = env.skyEquirect || null;
    u.uSkyOn.value = env.skyEquirect ? 1 : 0;
    camera.updateMatrixWorld();
    u.uCamPos.value.setFromMatrixPosition(camera.matrixWorld);
    u.uInvProj.value.copy(camera.projectionMatrixInverse);
    u.uCamWorld.value.copy(camera.matrixWorld);
  }

  render(renderer, ctx, weather) {
    const cam = ctx.camera || this.engine.camera;
    this._alloc(ctx.width, ctx.height);
    const T = this.targets;
    if (!T) return false;
    if (weather.version !== this.weatherVersion) { this.weatherVersion = weather.version; this.histValid = false; }
    this._updateUniforms(weather, cam);
    const u = this.traceUniforms;
    const camPos = u.uCamPos.value;
    if (camPos.distanceToSquared(this.prevCamPos) > 800 * 800) this.histValid = false;

    const prevRT = renderer.getRenderTarget();
    const prevAutoClear = renderer.autoClear;
    renderer.autoClear = false;
    const timing = this._timerBegin(renderer);

    // 0) cloud shadow map for other modules (every other frame)
    if ((this.frame & 1) === 0 || !this.histValid) this._renderShadow(renderer);

    // 1) half-res depth
    this.depthMat.uniforms.tDepth.value = ctx.depth;
    this.depthMat.uniforms.uFullSize.value.set(this.w, this.h);
    this.fs.render(renderer, this.depthMat, T.depth);

    // 2) raymarch (checkerboard subset of the half-res pixels)
    const bo = T.C === 2 ? BAYER[this.frame & 3] : [0, 0];
    u.tDepthHalf.value = T.depth.texture;
    u.uHalfSize.value.set(T.hw, T.hh);
    u.uCheckerOffset.value.set(bo[0], bo[1]);
    u.uChecker.value = T.C;
    u.uFrame.value = this.frame;
    this.fs.render(renderer, this.traceMat, T.trace);

    // 3) temporal reconstruction
    const cur = T.hist[this.histIndex], prev = T.hist[1 - this.histIndex];
    const r = this.reconMat.uniforms;
    r.tTrace.value = T.trace.textures[0]; r.tTraceAux.value = T.trace.textures[1];
    r.tHist.value = prev.textures[0]; r.tHistAux.value = prev.textures[1];
    r.tDepthHalf.value = T.depth.texture;
    r.uHalfSize.value.set(T.hw, T.hh); r.uTraceSize.value.set(T.tw, T.th);
    r.uCheckerOffset.value.set(bo[0], bo[1]); r.uChecker.value = T.C;
    r.uInvProj.value.copy(u.uInvProj.value); r.uCamWorld.value.copy(u.uCamWorld.value);
    this._t.makeTranslation(camPos.x, camPos.y, camPos.z);
    this.reproj.multiplyMatrices(this.prevViewProj, this._t);
    r.uHistValid.value = this.histValid ? 1 : 0;
    r.uBlendMin.value = T.C === 2 ? 0.2 : 0.1;
    this.fs.render(renderer, this.reconMat, cur);

    // 4) composite (full res) into ctx.output
    const cm = this.compMat.uniforms;
    cm.tInput.value = ctx.inputColor; cm.tDepth.value = ctx.depth; cm.tCloud.value = cur.textures[0];
    cm.tDepthHalf.value = T.depth.texture;
    cm.uFullSize.value.set(this.w, this.h); cm.uHalfSize.value.set(T.hw, T.hh);
    this.fs.render(renderer, this.compMat, ctx.output);

    if (timing) this._timerEnd(renderer);
    renderer.autoClear = prevAutoClear;
    renderer.setRenderTarget(prevRT);

    // history bookkeeping (camera-relative reprojection matrix for next frame)
    this._m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.prevViewProj.copy(this._m);
    this.prevCamPos.copy(camPos);
    this.histIndex = 1 - this.histIndex;
    this.histValid = true;
    this.frame++;
    return true;
  }

  // Opt-in GPU timing (?c2timer=1 or debug.renderer.timer = true): smoothed ms in this.gpuMs.
  _timerBegin(renderer) {
    if (!this.timer) return false;
    const gl = renderer.getContext();
    const ext = this._tq ??= renderer.extensions.get('EXT_disjoint_timer_query_webgl2') || false;
    if (!ext) return false;
    if (this._query) {
      if (!gl.getQueryParameter(this._query, gl.QUERY_RESULT_AVAILABLE)) return false;
      if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) {
        const ms = gl.getQueryParameter(this._query, gl.QUERY_RESULT) / 1e6;
        this.gpuMs = this.gpuMs ? this.gpuMs * 0.9 + ms * 0.1 : ms;
      }
    } else this._query = gl.createQuery();
    gl.beginQuery(ext.TIME_ELAPSED_EXT, this._query);
    return true;
  }
  _timerEnd(renderer) { renderer.getContext().endQuery(this._tq.TIME_ELAPSED_EXT); }

  dispose() {
    this._free();
    this.fs.dispose();
    this.depthMat.dispose(); this.traceMat.dispose(); this.reconMat.dispose(); this.compMat.dispose();
    this.shadowMat.dispose(); this.shadowRT.dispose();
    this.noise.shape.dispose(); this.noise.detail.dispose();
    this.weatherMap.texture.dispose(); this.marine.texture.dispose();
  }
}

async function loadAtmosphereGLSL(engine) {
  const uni = engine.sky?.atmosphere?.uniforms;
  if (!uni) return null;
  try {
    const m = await import('../sky/atmosphereGLSL.js');
    if (!m.ATMO_COMMON || !m.ATMO_AP_LOOKUP) return null;
    return { common: m.ATMO_COMMON, lookup: m.ATMO_AP_LOOKUP, uniforms: uni };
  } catch (e) {
    console.warn('[clouds] atmosphere GLSL unavailable, using simple haze', e);
    return null;
  }
}

export async function create(engine, { onProgress } = {}) {
  const weather = new WeatherController(engine);
  let weatherMap = null, marine = null, cr = null;
  // Stable uniform objects for other modules' materials (see GLSL_CLOUD_SHADOW / docs).
  const shadowUniforms = { tCloudShadow: { value: null }, uCloudShadowXf: { value: new THREE.Vector4(0, 0, 1 / SHADOW_EXTENT, 0) } };
  const t0 = performance.now();
  try {
    weatherMap = generateWeatherMap(256, 7);
    onProgress?.(0.2, 'clouds: weather');
    marine = bakeMarineMask(engine, 512);
    onProgress?.(0.5, 'clouds: marine layer');
  } catch (e) {
    console.warn('[clouds] weather/marine bake failed', e);
  }
  try {
    if (weatherMap && marine) {
      const fs = new FullscreenPass();
      const noise = createNoiseVolumes(engine.renderer, fs);
      fs.dispose();
      onProgress?.(0.85, 'clouds: noise');
      const ap = await loadAtmosphereGLSL(engine);
      cr = new CloudRenderer(engine, { noise, weatherMap, marine, ap, shadowUniforms });
    }
  } catch (e) {
    console.warn('[clouds] GPU init failed; clouds disabled', e);
    cr = null;
  }
  const initMs = performance.now() - t0;
  onProgress?.(1, 'clouds');

  const settings = engine.settings;
  const qualityName = () => engine.params?.c2quality || settings?.get('clouds') || 'high';
  const applyQuality = () => { if (cr && qualityName() !== 'off') cr.setQuality(qualityName()); };
  applyQuality();
  engine.events?.on('settings', ({ key }) => { if (key === 'clouds' || key === 'quality') applyQuality(); });
  engine.events?.on('spawn', () => { weather.snap(); cr?.resetHistory(); });

  const tmp4 = [0, 0, 0, 0];
  let occUsed = 0;
  const mTmp = {};

  const sys = {
    name: 'clouds',
    order: ORDER.ENV + 10,
    initMs,
    presets: PRESETS,
    get quality() { return qualityName(); },

    /** Change the weather. `p` = preset id (see WEATHER_PRESETS) or an object of values. */
    setWeather(p, opts) { weather.set(p, opts); },
    getWeather() { return { ...weather.cur, preset: weather.presetId }; },

    /** Approximate cloud/fog density 0..1 at a world position (CPU, no 3D noise). */
    getDensityAt(pos) {
      const c = weather.cur;
      let d = 0;
      if (c.cloudCover > 0.001 && weatherMap) {
        const hf = (pos.y - c.cloudBase) / (c.cloudTop - c.cloudBase);
        if (hf > 0 && hf < 1) {
          sampleWeather(weatherMap, pos.x, pos.z, weather.offWeather.x, weather.offWeather.y, tmp4);
          const cov = coverageOf(tmp4[0], c.cloudCover);
          const type = Math.min(1, Math.max(0, c.cloudType + (tmp4[1] - 0.5) * 0.5));
          const cellTop = (1 + ((0.35 + 0.65 * tmp4[2]) - 1) * c.topVar) * (0.45 + 0.55 * Math.sqrt(cov));
          const hg = heightGradient(hf / cellTop, type);
          const v = cov > 0 ? Math.min(1, Math.max(0, (0.72 * hg - (1 - cov)) / Math.max(cov, 1e-3))) * cov : 0;
          d = Math.min(1, v * 2.2 * c.density);
        }
      }
      if (c.marineLayer > 0.001 && marine && pos.y < TOP_SCALE) {
        marine.sample(pos.x, pos.z, mTmp);
        if (pos.y < mTmp.top) d = Math.max(d, mTmp.dens * c.marineLayer * smooth(mTmp.top, mTmp.top - 50, pos.y));
      }
      return d;
    },

    update(dt) {
      weather.update(dt);
      // Direct-sun dimming for C1's global sun light (env.weather.sunOcclusion, 0..1): overcast
      // dims the sun below the deck but not above it; the marine layer / being inside a cloud dim it too.
      const w = engine.env.weather, c = weather.cur, cam = engine.camera.position;
      occUsed = typeof w.sunOcclusion === 'number' ? w.sunOcclusion : 0.93 * smooth(0.5, 0.95, c.cloudCover);
      const thick = c.cloudTop - c.cloudBase;
      const above = smooth(c.cloudBase + 0.35 * thick, c.cloudTop + 150, cam.y);
      let occ = 0.93 * smooth(0.5, 0.95, c.cloudCover) * (1 - above);
      if (c.marineLayer > 0.001 && marine) {
        marine.sample(cam.x, cam.z, mTmp);
        if (cam.y < mTmp.top) {
          const od = (SIGMA_FOG * 0.8 * mTmp.dens * c.marineLayer * (mTmp.top - cam.y)) / Math.max(0.1, engine.env.sunDir.y);
          occ = Math.max(occ, 0.85 * (1 - Math.exp(-od)));
        }
      }
      occ = Math.max(occ, 0.85 * smooth(0.05, 0.45, sys.getDensityAt(cam)));
      w.sunOcclusion = Math.min(0.97, occ);
      if (cr) cr.sunBoost = 1 / Math.max(0.05, 1 - occUsed);
    },

    /** Cloud shadow map for other modules: include `glsl`, merge `uniforms`, multiply the direct sun by cloudShadow(worldPos, sunDir). */
    shadow: { uniforms: shadowUniforms, glsl: GLSL_CLOUD_SHADOW, get texture() { return shadowUniforms.tCloudShadow.value; } },

    render(renderer, ctx) {
      if (!cr || !ctx?.depth || !ctx.output || !ctx.inputColor || qualityName() === 'off') { shadowUniforms.uCloudShadowXf.value.w = 0; return false; }
      return cr.render(renderer, ctx, weather);
    },

    onResize() { cr?.resetHistory(); },
    dispose() { cr?.dispose(); },
    debug: { weather, get renderer() { return cr; }, marine, weatherMap },
  };
  // Honour the initial preset from env (main.js calls setWeather() again on startFlight).
  weather.set(engine.env.weatherPreset || 'fewClouds', { transition: 0 });
  return sys;
}
