// Sky system (owner: R) -> engine.sky
//  * time of day / date, sun + moon (NOAA / Meeus) for ORIGIN, time flow from settings.timeFlow
//  * Hillaire 2020 atmosphere (GPU LUTs, aerial-perspective volume), visibility-driven haze
//  * in-scene sky dome (sun disc, lit moon, Milky Way, airglow, light pollution) + real star catalogue
//  * key light (sun by day, moon by night) with cascaded shadows; ShaderChunk patches give every
//    built-in lit material shadows, cloud shadows and per-fragment atmospheric transmittance
//  * scene.environment = PMREM of the sky (amortised refresh), env.skyEquirect, SH sky irradiance
//  * writes env.* each frame. See docs/agents/R.md for units and APIs.
import * as THREE from 'three';
import { ORDER } from '../../core/engine.js';
import { ORIGIN } from '../../core/geo.js';
import * as astro from './astro.js';
import { Atmosphere } from './atmosphere.js';
import { KeyLight, patchShaderChunks, installMaterialUniformHook, GLSL_LIGHTING_API } from './shadows.js';
import { SKY_VS, SKY_FS, STARS_VS, STARS_FS, ENV_FS } from './skyshaders.js';
import { STARS_B64, STAR_COUNT, MILKYWAY_B64, MILKYWAY_W, MILKYWAY_H } from './stardata.js';

// ---- HDR units (see docs/agents/R.md) ----
export const SUN_E0 = 4.0;                        // sun illuminance above the atmosphere (scene units)
const SUN_TINT = [1.0, 1.07, 1.2];               // 'camera white balance': noon sunlight ~neutral after Rayleigh
const MOON_TINT = [0.78, 0.88, 1.0];              // moonlight rendered slightly blue (night vision convention)
export const MOON_E0 = SUN_E0 * 0.022;            // full-moon illuminance (boosted ~10000x: readable moonlit terrain)
const MOON_SKY_SCALE = 0.22;                      // moonlit sky (and its haze glow) darker than the moonlit ground
const SUN_DISK_RADIANCE = 22000;                  // capped (half-float safe); true value ~ SUN_E0 / (pi r^2)
const TZ_OFFSET = 7;                              // PDT = UTC-7

const SHADOW_PRESETS = {
  off: null,
  low: { mapSize: 1024, taps: 6, radius: 1.4, bias: 1.0, normalBias: 1.2 },
  medium: { mapSize: 1536, taps: 8, radius: 1.6, bias: 1.0, normalBias: 1.2 },
  high: { mapSize: 2048, taps: 8, radius: 1.7, bias: 1.0, normalBias: 1.2 },
  ultra: { mapSize: 2048, taps: 12, radius: 1.9, bias: 1.0, normalBias: 1.2 },
};

const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Exposure hint (multiplier) vs. sun elevation (deg): ~1 at noon, ~14 at night. */
const EXPOSURE_CURVE = [[20, 1.0], [8, 1.2], [3, 1.9], [0, 2.8], [-3, 5.0], [-6, 9.0], [-9, 12.5], [-12, 14], [-18, 14.5]];
/** Artificial twilight compression: the sun's *sky* scattering is boosted below the horizon so the blue hour
 *  stays readable (physically the sky dims ~10x per 2 deg of sun depression). Direct sunlight is not boosted. */
export function twilightBoost(sunEl) { return Math.pow(2, 0.75 * Math.min(9, Math.max(0, -sunEl))); }
export function exposureHint(sunEl, moonUp = 0) {
  const pts = EXPOSURE_CURVE;
  let v;
  if (sunEl >= pts[0][0]) v = pts[0][1];
  else if (sunEl <= pts[pts.length - 1][0]) v = pts[pts.length - 1][1];
  else {
    for (let i = 0; i < pts.length - 1; i++) {
      const [e0, v0] = pts[i], [e1, v1] = pts[i + 1];
      if (sunEl <= e0 && sunEl >= e1) { const t = (e0 - sunEl) / (e0 - e1); v = Math.exp(Math.log(v0) + (Math.log(v1) - Math.log(v0)) * t); break; }
    }
  }
  const night = smoothstep(-6, -12, sunEl);
  return v * (1 - 0.25 * night * moonUp);
}

function decodeB64(b64) {
  const bin = atob(b64), out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

class SkySystem {
  constructor(engine) {
    this.name = 'sky';
    this.order = ORDER.ENV;
    this.engine = engine;
    const env = engine.env;
    this.date = { year: env.date.year, month: env.date.month, day: env.date.day };
    this.timeOfDay = env.timeOfDay;
    this._lastAstroTime = -1e9;
    this._lastEmit = -1e9;
    this.sun = null; this.moon = null;
    this.sunDir = new THREE.Vector3(0, 1, 0);
    this.moonDir = new THREE.Vector3(0, -1, 0);
    this.keyIsMoon = false;
    this.eqToWorld = new THREE.Matrix3(); this.worldToEq = new THREE.Matrix3();
    this.moonNorth = new THREE.Vector3(0, 1, 0);
    this.moonBrightness = 1;
    this._tmp3 = [0, 0, 0];
    this._v = new THREE.Vector3();
    this.exposureHint = 1;
    this.forceEnv = true;
    this._envTimer = 0; this._envPhase = 0;
    this._shTimer = 0; this._shPending = false;
    this._lastEnv = { dir: new THREE.Vector3(0, 2, 0), alt: -1e9, vis: -1, cover: -1, t: -1e9 };
    this.enabled = true;
  }

  async init(onProgress) {
    const engine = this.engine, renderer = engine.renderer, scene = engine.scene;
    onProgress?.(0.05, 'sky');
    // --- chunk patches (before any lit material compiles) ---
    patchShaderChunks();
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;          // the pipeline requests the update once per frame

    // --- atmosphere ---
    this.atm = new Atmosphere(renderer);
    this.atmosphere = { uniforms: this.atm.uniforms, glsl: this.atm.glsl, model: this.atm };
    this.atm.setVisibility(engine.env.weather?.visibility ?? 50000);
    this.atm.updateStatic();
    onProgress?.(0.3, 'sky');

    // --- key light + lighting API uniforms ---
    const light = this.sunLight = new KeyLight();
    light.name = 'sky.keyLight';
    light.layers.enableAll();          // lights are layer-tested: keep it for reflection cameras (layer 1)
    scene.add(light);
    this.moonLight = light;  // single key light carries moonlight at night (see docs)
    const su = engine.sharedUniforms;
    this.keyUniforms = {
      sfCloudShadowTex: su.uCloudShadowTex,
      sfCloudShadowParams: su.uCloudShadowParams,
      sfTransLUT: { value: this.atm.transRT.texture },
      sfKey: { value: new THREE.Vector4(0, 1, 0, 1) },
      sfKeyTOA: { value: new THREE.Vector3(SUN_E0, SUN_E0, SUN_E0) },
      sfAtmCam: { value: new THREE.Vector4(0, 0, this.atm.Rg, this.atm.Rt) },
    };
    // Samplers must never be null: a null sampler2DShadow binds a texture of the wrong format/compare mode
    // (GL_INVALID_OPERATION, draw dropped). Dummy = cleared 1x1 compare-mode depth texture (always lit).
    const dDepth = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
    dDepth.compareFunction = THREE.LessEqualCompare;
    dDepth.minFilter = dDepth.magFilter = THREE.LinearFilter;
    this._dummyShadowRT = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: true, depthTexture: dDepth });
    const prevT = renderer.getRenderTarget();
    renderer.setRenderTarget(this._dummyShadowRT); renderer.clear(true, true, false); renderer.setRenderTarget(prevT);
    this._dummyShadowTex = dDepth;
    if (!su.uCloudShadowTex.value) {
      const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
      white.needsUpdate = true; white.name = 'sky.cloudShadowDefault';
      su.uCloudShadowTex.value = white;
    }
    installMaterialUniformHook(this.keyUniforms);
    const sh = [];
    for (let i = 0; i < 9; i++) sh.push(new THREE.Vector3());
    this.lighting = {
      uniforms: {
        ...this.keyUniforms,
        sfShadowMap: { value: this._dummyShadowTex },
        sfShadowMatrix: { value: light.shadow._matrices },
        sfShadowCascade: { value: light.shadow._cascadeData },
        sfShadowParams: { value: new THREE.Vector4(0, 1, 1.2, 1.7) },
        sfShadowMapSize: { value: new THREE.Vector2(1, 1) },
        sfSH: { value: sh },
      },
      glsl: GLSL_LIGHTING_API,
    };
    this.applyShadowSettings();
    engine.events.on('settings', ({ key }) => {
      if (key === 'shadows' || key === 'shadowDistance' || key === 'quality') this.applyShadowSettings();
      if (key === 'quality' || key === 'postfx') this.forceEnv = true;
    });
    engine.events.on('weather', () => { this.forceEnv = true; });

    // --- sky dome (in-scene, drawn last among opaques at the far plane) ---
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.milkyWay = new THREE.DataTexture(decodeB64(MILKYWAY_B64), MILKYWAY_W, MILKYWAY_H, THREE.RedFormat, THREE.UnsignedByteType);
    this.milkyWay.minFilter = THREE.LinearFilter; this.milkyWay.magFilter = THREE.LinearFilter;
    this.milkyWay.wrapS = THREE.RepeatWrapping; this.milkyWay.wrapT = THREE.ClampToEdgeWrapping;
    this.milkyWay.needsUpdate = true;
    this.skyUniforms = {
      ...this.atm.uniforms,
      uInvProj: { value: new THREE.Matrix4() }, uCamRot: { value: new THREE.Matrix4() },
      uSunDir: { value: this.sunDir }, uMoonDir: { value: this.moonDir },
      uSunDiskRadiance: { value: new THREE.Vector3() }, uMoonDiskRadiance: { value: new THREE.Vector3() },
      uMoonNorth: { value: this.moonNorth }, uWorldToEq: { value: this.worldToEq },
      uMilkyWay: { value: this.milkyWay },
      uNightSky: { value: new THREE.Vector4() }, uWeatherSky: { value: new THREE.Vector4(0, 0, 50, 0.1) },
    };
    this.skyMaterial = new THREE.ShaderMaterial({
      name: 'sky.dome', glslVersion: THREE.GLSL3, vertexShader: SKY_VS, fragmentShader: SKY_FS, uniforms: this.skyUniforms,
      depthWrite: false, depthTest: true, depthFunc: THREE.LessEqualDepth,
    });
    this.skyMesh = new THREE.Mesh(tri, this.skyMaterial);
    this.skyMesh.name = 'sky.dome'; this.skyMesh.frustumCulled = false; this.skyMesh.renderOrder = 1e7;
    this.skyMesh.onBeforeRender = (r, s, cam) => {
      this.skyUniforms.uInvProj.value.copy(cam.projectionMatrixInverse);
      this.skyUniforms.uCamRot.value.extractRotation(cam.matrixWorld);
    };
    this.skyMesh.layers.enable(1);   // also visible to planar-reflection cameras (T's REFLECT_LAYER = 1)
    scene.add(this.skyMesh);

    // --- stars ---
    this._buildStars();
    onProgress?.(0.6, 'sky');

    // --- environment maps ---
    this._buildEnv();
    onProgress?.(0.9, 'sky');

    this.setTimeOfDay(engine.env.timeOfDay, { silent: true });
    this._computeAstro();
    onProgress?.(1, 'sky');
  }

  _buildStars() {
    const raw = decodeB64(STARS_B64), dv = new DataView(raw.buffer);
    const n = STAR_COUNT, pos = new Float32Array(n * 3), mag = new Float32Array(n), bv = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const o = i * 6;
      const ra = (dv.getUint16(o, true) / 65535) * Math.PI * 2, dec = (dv.getInt16(o + 2, true) / 32767) * (Math.PI / 2);
      pos[i * 3] = Math.cos(dec) * Math.cos(ra); pos[i * 3 + 1] = Math.cos(dec) * Math.sin(ra); pos[i * 3 + 2] = Math.sin(dec);
      mag[i] = raw[o + 4] / 30 - 2; bv[i] = raw[o + 5] / 100 - 0.5;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aMag', new THREE.BufferAttribute(mag, 1));
    g.setAttribute('aBV', new THREE.BufferAttribute(bv, 1));
    this.starUniforms = {
      ...this.atm.uniforms,
      uEqToWorld: { value: this.eqToWorld }, uViewRot: { value: new THREE.Matrix4() }, uProj: { value: new THREE.Matrix4() },
      uStarScale: { value: 0 }, uTime: this.engine.sharedUniforms.uTime,
    };
    this.starMaterial = new THREE.ShaderMaterial({
      name: 'sky.stars', glslVersion: THREE.GLSL3, vertexShader: STARS_VS, fragmentShader: STARS_FS, uniforms: this.starUniforms,
      depthWrite: false, depthTest: true, depthFunc: THREE.LessEqualDepth, blending: THREE.AdditiveBlending,
    });
    this.stars = new THREE.Points(g, this.starMaterial);
    this.stars.name = 'sky.stars'; this.stars.frustumCulled = false; this.stars.renderOrder = 1e7 + 1;
    this.stars.onBeforeRender = (r, s, cam) => {
      this.starUniforms.uViewRot.value.extractRotation(cam.matrixWorldInverse);
      this.starUniforms.uProj.value.copy(cam.projectionMatrix);
    };
    this.stars.layers.enable(1);
    this.engine.scene.add(this.stars);
  }

  _envQuality() {
    const q = this.engine.settings.get('quality');
    return q === 'high' || q === 'ultra' ? 'high' : 'low';
  }

  _buildEnv() {
    const renderer = this.engine.renderer;
    this._envScene = new THREE.Scene();
    this._envCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.envUniforms = { ...this.skyUniforms, uMode: { value: 0 }, uSize: { value: new THREE.Vector2(1, 1) }, uEnvBoost: { value: 1 } };
    this.envMaterial = new THREE.ShaderMaterial({
      name: 'sky.env', glslVersion: THREE.GLSL3,
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: ENV_FS,
      uniforms: this.envUniforms, depthTest: false, depthWrite: false,
    });
    this._envQuad = new THREE.Mesh(tri, this.envMaterial); this._envQuad.frustumCulled = false;
    this._envScene.add(this._envQuad);
    this.pmrem = new THREE.PMREMGenerator(renderer);
    const floatOk = renderer.extensions.has('EXT_color_buffer_float');
    this._probeType = floatOk ? THREE.FloatType : THREE.HalfFloatType;
    this.probeRT = new THREE.WebGLRenderTarget(32, 16, { type: this._probeType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
    this._probeBuf = floatOk ? new Float32Array(32 * 16 * 4) : new Uint16Array(32 * 16 * 4);
    this._allocEnvTargets();
  }

  _allocEnvTargets() {
    const q = this._envQuality();
    if (this._envQ === q) return;
    this._envQ = q;
    const [ew, eh] = q === 'high' ? [512, 256] : [256, 128];
    this.equirectRT?.dispose(); this.pmremSrcRT?.dispose(); this.pmremRT?.dispose(); this.pmremRT = null;
    const opts = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, wrapS: THREE.RepeatWrapping };
    this.equirectRT = new THREE.WebGLRenderTarget(ew, eh, opts);
    this.equirectRT.texture.name = 'sky.equirect';
    this.equirectRT.texture.wrapS = THREE.RepeatWrapping;
    this.pmremSrcRT = new THREE.WebGLRenderTarget(ew, eh, opts);
    this.pmremSrcRT.texture.mapping = THREE.EquirectangularReflectionMapping;
    this.forceEnv = true;
  }

  applyShadowSettings() {
    const s = this.engine.settings, renderer = this.engine.renderer, light = this.sunLight;
    const mode = s.get('shadows') ?? 'high';
    const preset = mode === 'off' || mode === false ? null : (SHADOW_PRESETS[mode] || SHADOW_PRESETS.high);
    this._shadowPreset = preset;
    const was = renderer.shadowMap.enabled;
    if (!preset) {
      renderer.shadowMap.enabled = false; light.castShadow = false;
      this.lighting.uniforms.sfShadowParams.value.x = 0;
    } else {
      renderer.shadowMap.enabled = true; light.castShadow = true;
      light.shadow.configure(s.get('shadowDistance') ?? 2000, preset.mapSize, preset.taps);
      light.shadow.radius = preset.radius; light.shadow.bias = preset.bias; light.shadow.normalBias = preset.normalBias;
      light.shadow.intensity = 1;
      this.lighting.uniforms.sfShadowParams.value.set(1, preset.bias, preset.normalBias, preset.radius);
    }
    if (was !== renderer.shadowMap.enabled) this.engine.scene.traverse((o) => { const m = o.material; if (m) (Array.isArray(m) ? m : [m]).forEach((x) => { x.needsUpdate = true; }); });
  }

  // ------------------------------------------------------------------ time
  setTimeOfDay(hours, { silent = false } = {}) {
    let h = Number(hours);
    if (!Number.isFinite(h)) return;
    h = ((h % 24) + 24) % 24;
    this.timeOfDay = h;
    this.engine.env.timeOfDay = h;
    this._lastAstroTime = -1e9;
    this.forceEnv = true;
    this._syncProbe = true;
    if (this.sunLight) this.sunLight.shadow.forceFull = true;
    this._computeAstro();
    this._lastEmit = h;
    void silent;
    this.engine.events.emit('timeOfDay', { hours: h, jump: true });
  }
  getTimeOfDay() { return this.timeOfDay; }
  getDate() { return { ...this.date }; }

  _advanceDate(days) {
    const d = new Date(Date.UTC(this.date.year, this.date.month - 1, this.date.day + days));
    this.date.year = d.getUTCFullYear(); this.date.month = d.getUTCMonth() + 1; this.date.day = d.getUTCDate();
    Object.assign(this.engine.env.date, this.date);
  }

  _computeAstro() {
    const jd = astro.julianDay(this.date.year, this.date.month, this.date.day, this.timeOfDay + TZ_OFFSET);
    const sun = this.sun = astro.sunPosition(jd, ORIGIN.lat, ORIGIN.lon);
    const moon = this.moon = astro.moonPosition(jd, ORIGIN.lat, ORIGIN.lon, sun);
    const d = astro.dirFromAzEl(sun.az, sun.elApparent, this._v);
    this.sunDir.set(d.x, d.y, d.z).normalize();
    astro.dirFromAzEl(moon.az, moon.elApparent, this._v);
    this.moonDir.copy(this._v).normalize();
    const m = astro.equatorialToWorld(jd, ORIGIN.lat, ORIGIN.lon);
    this.eqToWorld.set(m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[7], m[8]);
    this.worldToEq.copy(this.eqToWorld).transpose();
    this.moonNorth.set(m[2], m[5], m[8]).normalize();
    this.moonBrightness = astro.moonPhaseBrightness(moon.phaseAngle);
    this._lastAstroTime = this.timeOfDay;
  }

  // ------------------------------------------------------------------ per frame
  update(dt) {
    const engine = this.engine, env = engine.env;
    // time flow
    const flow = Number(engine.settings.get('timeFlow') ?? 1);
    if (!engine.time.paused && flow > 0 && dt > 0) {
      this.timeOfDay += (dt * flow) / 3600;
      if (this.timeOfDay >= 24) { this.timeOfDay -= 24; this._advanceDate(1); }
      env.timeOfDay = this.timeOfDay;
    } else if (env.timeOfDay !== this.timeOfDay && Number.isFinite(env.timeOfDay)) {
      this.setTimeOfDay(env.timeOfDay);   // someone wrote env.timeOfDay directly
    }
    if (Math.abs(this.timeOfDay - this._lastAstroTime) * 3600 > 0.5) this._computeAstro();
    if (Math.abs(this.timeOfDay - this._lastEmit) >= 1 / 60) { this._lastEmit = this.timeOfDay; engine.events.emit('timeOfDay', { hours: this.timeOfDay }); }

    // weather -> haze
    const w = env.weather || {};
    this.atm.setVisibility(w.visibility ?? 50000, w.marineLayer ? 0.9 : 0.5);

    this._updateLightsAndEnv();
    if (!engine.pipeline) { this.beforeRender(engine.renderer, engine.camera); engine.renderer.shadowMap.needsUpdate = true; }
  }

  _updateLightsAndEnv() {
    const env = this.engine.env, cam = this.engine.camera, atm = this.atm;
    const sunEl = this.sun.elApparent, moonEl = this.moon.elApparent;
    const camAltKm = Math.max(cam.position.y, 0.5) / 1000;
    const T = this._tmp3;
    // sun / moon light at the camera
    atm.transmittance(camAltKm, this.sunDir.y, T);
    env.sunColor.setRGB(SUN_E0 * SUN_TINT[0] * T[0], SUN_E0 * SUN_TINT[1] * T[1], SUN_E0 * SUN_TINT[2] * T[2]);
    const moonE = MOON_E0 * this.moonBrightness;
    atm.transmittance(camAltKm, this.moonDir.y, T, 0.0045);
    env.moonColor.setRGB(moonE * MOON_TINT[0] * T[0], moonE * MOON_TINT[1] * T[1], moonE * MOON_TINT[2] * T[2]);
    env.sunIntensity = env.sunColor.g;
    env.sunDir.copy(this.sunDir);
    env.moonDir.copy(this.moonDir);
    env.sunElevation = sunEl;
    env.nightFactor = smoothstep(3, -7, sunEl);
    const moonUp = smoothstep(-1, 8, moonEl) * this.moonBrightness;
    this.exposureHint = exposureHint(sunEl, moonUp);
    env.exposure = this.exposureHint;
    env.hazeDensity = atm.extinctionAt(cam.position.y);

    // key light: the sun until it is well below the horizon, then the moon
    const light = this.sunLight, ku = this.keyUniforms;
    const toMoon = sunEl < -4;
    if (toMoon !== this.keyIsMoon) { this.keyIsMoon = toMoon; light.shadow.forceFull = true; }
    if (!toMoon) {
      light.position.copy(this.sunDir);
      ku.sfKeyTOA.value.set(SUN_E0 * SUN_TINT[0], SUN_E0 * SUN_TINT[1], SUN_E0 * SUN_TINT[2]);
      light.color.copy(env.sunColor);
    } else {
      const f = smoothstep(-4, -9, sunEl);
      light.position.copy(this.moonDir);
      ku.sfKeyTOA.value.set(moonE * MOON_TINT[0], moonE * MOON_TINT[1], moonE * MOON_TINT[2]).multiplyScalar(f);
      light.color.copy(env.moonColor).multiplyScalar(f);
    }
    light.intensity = 1;
    light.updateMatrixWorld();
    ku.sfKey.value.set(light.position.x, light.position.y, light.position.z, 1);
    ku.sfAtmCam.value.set(cam.position.x, cam.position.z, atm.Rg, atm.Rt);
    // no shadow work while the key light is below the horizon
    const keyEl = toMoon ? moonEl : sunEl;
    const suspended = keyEl < -2 || (toMoon && moonE * smoothstep(-4, -9, sunEl) < 1e-4);
    if (light.castShadow) {
      if (suspended === light.shadow.autoUpdate) { light.shadow.autoUpdate = !suspended; light.shadow.needsUpdate = false; if (!suspended) light.shadow.forceFull = true; }
    }
    // softer penumbrae for a low sun (long shadows): widen the PCF kernel
    if (this._shadowPreset) {
      const soft = 1 + 1.2 * (1 - smoothstep(4, 35, keyEl));
      light.shadow.radius = this._shadowPreset.radius * soft;
    }
    const lu = this.lighting.uniforms;
    lu.sfShadowParams.value.w = light.shadow.radius;
    lu.sfShadowMap.value = light.castShadow && light.shadow.map?.depthTexture ? light.shadow.map.depthTexture : this._dummyShadowTex;
    if (light.shadow.map) lu.sfShadowMapSize.value.set(light.shadow.map.width, light.shadow.map.height);
    lu.sfShadowParams.value.x = light.castShadow && !suspended ? 1 : 0;
  }

  /** Called by the pipeline right before the scene render (final camera). */
  beforeRender(renderer, camera) {
    const env = this.engine.env, atm = this.atm;
    const boost = twilightBoost(this.sun.elApparent);
    const sunSky = this._v.set(SUN_E0 * SUN_TINT[0] * boost, SUN_E0 * SUN_TINT[1] * boost, SUN_E0 * SUN_TINT[2] * boost);
    const moonE = MOON_E0 * this.moonBrightness * MOON_SKY_SCALE;
    this._moonSky = this._moonSky || new THREE.Vector3();
    this._moonSky.set(moonE * MOON_TINT[0], moonE * MOON_TINT[1], moonE * MOON_TINT[2]);
    const lutScale = this.exposureHint;
    // low post-fx (phones): alternate sky-view / aerial-perspective updates between frames
    this._lutFrame = (this._lutFrame || 0) + 1;
    const cheap = this.engine.settings.get('postfx') === 'low' && !this.forceEnv && this._lutFrame > 2;
    this._lutOpts = this._lutOpts || { skyView: true, aerial: true };
    this._lutOpts.skyView = !cheap || (this._lutFrame & 1) === 0;
    this._lutOpts.aerial = !cheap || (this._lutFrame & 1) === 1;
    atm.updateFrame(camera, this.sunDir, sunSky, this.moonDir, this._moonSky, lutScale, this._lutOpts);

    // dome uniforms
    const su = this.skyUniforms;
    su.uSunDiskRadiance.value.set(SUN_DISK_RADIANCE * SUN_TINT[0], SUN_DISK_RADIANCE * SUN_TINT[1], SUN_DISK_RADIANCE * SUN_TINT[2]);
    const moonDisk = 0.12 * (1 + 0.8 * smoothstep(-6, 10, this.sun.elApparent));
    su.uMoonDiskRadiance.value.setScalar(moonDisk);
    const night = env.nightFactor;
    const vis = (env.weather?.visibility ?? 50000) / 1000;
    const cover = env.weather?.cloudCover ?? 0;
    su.uNightSky.value.set(0.004 * (1 - 0.6 * smoothstep(0, 1, this.moonBrightness * smoothstep(-2, 15, this.moon.elApparent))), 0.0005, 0.0028 * THREE.MathUtils.clamp(40 / vis, 0.6, 2.5), night);
    const overcast = (env.sunColor.g * Math.max(this.sunDir.y, 0) * 0.55 + env.moonColor.g * Math.max(this.moonDir.y, 0) * 0.5 + 0.002) / Math.PI * 0.9 + 0.02 * smoothstep(-6, 10, this.sun.elApparent);
    su.uWeatherSky.value.set(cover, overcast, vis, 0.1);
    this.starUniforms.uStarScale.value = night > 0.02 ? 0.35 * night : 0;
    this.stars.visible = night > 0.02;

    this._updateEnvMaps(renderer, camera);
    env.skyEquirect = this.equirectRT.texture;
  }

  _renderEnv(target, mode, boost = 1) {
    const r = this.engine.renderer;
    this.envUniforms.uMode.value = mode;
    this.envUniforms.uEnvBoost.value = boost;
    this.envUniforms.uSize.value.set(target.width, target.height);
    r.setRenderTarget(target);
    r.render(this._envScene, this._envCam);
  }

  _updateEnvMaps(renderer, camera) {
    const env = this.engine.env, le = this._lastEnv;
    this._allocEnvTargets();
    const prevTarget = renderer.getRenderTarget(), prevAuto = renderer.autoClear;
    renderer.autoClear = false;
    // env.skyEquirect: every other frame (cheap)
    this._envPhase = (this._envPhase + 1) % 2;
    if (this._envPhase === 0 || this.forceEnv) this._renderEnv(this.equirectRT, 0);

    // PMREM + SH: when the sky changed noticeably (amortised: source this frame, PMREM next frame)
    const now = performance.now() / 1000;
    const vis = env.weather?.visibility ?? 50000, cover = env.weather?.cloudCover ?? 0;
    const alt = camera.position.y;
    const angle = le.dir.angleTo(this.keyIsMoon ? this.moonDir : this.sunDir) * 180 / Math.PI;
    const changed = this.forceEnv || angle > 0.4 || Math.abs(vis - le.vis) > 0.05 * le.vis || Math.abs(cover - le.cover) > 0.03 ||
      Math.abs(alt - le.alt) > Math.max(150, 0.15 * Math.abs(le.alt)) || (now - le.t > 20);
    if (this._pmremStage === 1) {
      this.pmremRT = this.pmrem.fromEquirectangular(this.pmremSrcRT.texture, this.pmremRT);
      this.engine.scene.environment = this.pmremRT.texture;
      env.envMap = this.pmremRT.texture;
      this._pmremStage = 0;
    } else if (changed) {
      // lighting-only boost at twilight/night (keeps landscapes readable; the visible sky is not boosted)
      const boost = this._envBoost = 1 + 2.5 * smoothstep(2, -7, this.sun.elApparent);
      this._renderEnv(this.pmremSrcRT, 1, boost);
      this._renderEnv(this.probeRT, 0, boost);
      le.dir.copy(this.keyIsMoon ? this.moonDir : this.sunDir); le.vis = vis; le.cover = cover; le.alt = alt; le.t = now;
      if (this.forceEnv || !this.pmremRT) {       // immediate (startup / time jump)
        this.pmremRT = this.pmrem.fromEquirectangular(this.pmremSrcRT.texture, this.pmremRT);
        this.engine.scene.environment = this.pmremRT.texture;
        env.envMap = this.pmremRT.texture;
        this._pmremStage = 0;
      } else this._pmremStage = 1;
      this._requestProbe(this.forceEnv || this._syncProbe);
      this.forceEnv = false; this._syncProbe = false;
    }
    renderer.setRenderTarget(prevTarget); renderer.autoClear = prevAuto;
  }

  _requestProbe(sync) {
    const r = this.engine.renderer, buf = this._probeBuf;
    if (sync) {
      try { r.readRenderTargetPixels(this.probeRT, 0, 0, 32, 16, buf); this._consumeProbe(buf); } catch (e) { console.warn('[sky] probe read failed', e); }
      return;
    }
    if (this._shPending) return;
    this._shPending = true;
    r.readRenderTargetPixelsAsync(this.probeRT, 0, 0, 32, 16, buf).then(() => { this._shPending = false; this._consumeProbe(buf); })
      .catch(() => { this._shPending = false; });
  }

  _consumeProbe(buf) {
    const half = buf instanceof Uint16Array, f = half ? THREE.DataUtils.fromHalfFloat : null;
    const sh = this.lighting.uniforms.sfSH.value;
    for (const v of sh) v.set(0, 0, 0);
    const W = 32, H = 16, dPhi = (2 * Math.PI) / W, dTh = Math.PI / H;
    const zen = [0, 0, 0], hor = [0, 0, 0]; let nz = 0, nh = 0;
    for (let j = 0; j < H; j++) {
      const el = ((j + 0.5) / H - 0.5) * Math.PI, ce = Math.cos(el), dOmega = dPhi * dTh * ce;
      for (let i = 0; i < W; i++) {
        const az = ((i + 0.5) / W - 0.5) * 2 * Math.PI;
        const x = Math.sin(az) * ce, y = Math.sin(el), z = -Math.cos(az) * ce;
        const o = (j * W + i) * 4;
        let r = buf[o], g = buf[o + 1], b = buf[o + 2];
        if (half) { r = f(r); g = f(g); b = f(b); }
        if (!(r >= 0) || !(g >= 0) || !(b >= 0) || r > 1e5) continue;
        const basis = this._shBasis || (this._shBasis = new Float32Array(9));
        basis[0] = 0.282095; basis[1] = 0.488603 * y; basis[2] = 0.488603 * z; basis[3] = 0.488603 * x; basis[4] = 1.092548 * x * y;
        basis[5] = 1.092548 * y * z; basis[6] = 0.315392 * (3 * z * z - 1); basis[7] = 1.092548 * x * z; basis[8] = 0.546274 * (x * x - y * y);
        for (let k = 0; k < 9; k++) { const w = basis[k] * dOmega; sh[k].x += r * w; sh[k].y += g * w; sh[k].z += b * w; }
        if (j === H - 1) { zen[0] += r; zen[1] += g; zen[2] += b; nz++; }
        if (j === H / 2) { hor[0] += r; hor[1] += g; hor[2] += b; nh++; }
      }
    }
    const env = this.engine.env;
    // irradiance for n = +Y using three's convolution constants
    const irr = (c) => sh[0].getComponent(c) * 0.886227 + sh[1].getComponent(c) * 2 * 0.511664 * 1 + sh[4].getComponent(c) * 0 + sh[6].getComponent(c) * (0.743125 * 0 - 0.247708) + sh[8].getComponent(c) * 0.429043 * (0 - 1);
    env.ambientColor.setRGB(Math.max(0, irr(0)), Math.max(0, irr(1)), Math.max(0, irr(2)));
    const ib = 1 / (this._envBoost || 1);
    if (nz) env.skyZenithColor.setRGB(zen[0] / nz * ib, zen[1] / nz * ib, zen[2] / nz * ib);
    if (nh) { env.skyHorizonColor.setRGB(hor[0] / nh * ib, hor[1] / nh * ib, hor[2] / nh * ib); env.hazeColor.copy(env.skyHorizonColor); }
  }

  onResize() {}

  dispose() {
    const scene = this.engine.scene;
    scene.remove(this.skyMesh, this.stars, this.sunLight);
    if (scene.environment === this.pmremRT?.texture) scene.environment = null;
    this.atm.dispose();
    this.pmrem.dispose(); this.pmremRT?.dispose(); this.pmremSrcRT?.dispose(); this.equirectRT?.dispose(); this.probeRT.dispose();
    this.skyMaterial.dispose(); this.starMaterial.dispose(); this.envMaterial.dispose(); this.milkyWay.dispose();
    this.stars.geometry.dispose(); this.skyMesh.geometry.dispose(); this._envQuad.geometry.dispose();
    this.sunLight.dispose();
    this._dummyShadowRT.dispose(); this._dummyShadowTex.dispose();
  }
}

export async function create(engine, { onProgress } = {}) {
  const sky = new SkySystem(engine);
  await sky.init(onProgress);
  return sky;
}
