// Atmosphere LUT manager: transmittance, multiple scattering, sky-view and aerial-perspective
// LUTs (Hillaire 2020), plus env capture (equirect + PMREM) and a CPU probe for engine.env colours.
import * as THREE from 'three';
import {
  TRANSMITTANCE_FRAG, MULTISCAT_FRAG, SKYVIEW_FRAG, AERIAL_LUT_FRAG, ATMO_COMMON, ATMO_AP_LOOKUP,
  SKY_LUT_W, SKY_LUT_H, AP_AZ, AP_EL, AP_SLICES, AP_MAX_KM, TRANS_W, TRANS_H, MS_RES,
} from './atmosphereGLSL.js';
import { SKY_DOME_VERT, SKY_DOME_FRAG, SKY_EQUIRECT_FRAG, SKY_PROBE_FRAG } from './skyShaders.js';
import { FullScreenPass, passMaterial, fullScreenTriangle } from '../pipeline/fullscreen.js';
import { GLSL_LOGDEPTH } from '../../core/glsl.js';
import { sharedUniforms } from '../../core/env.js';

export const R_BOTTOM = 6360;
// Rayleigh at effective sRGB-ish wavelengths (~630/550/455 nm): slightly lighter, less navy zenith
// than the classic 680/550/440 nm triple.
export const RAYLEIGH_SCAT = [6.9e-3, 13.558e-3, 30.2e-3];
export const OZONE_ABS = [0.65e-3 * 1.5, 1.881e-3 * 1.5, 0.085e-3 * 1.5]; // ~1.5x standard column: deeper twilight blue

function lutTarget(w, h, opts = {}) {
  const rt = new THREE.WebGLRenderTarget(w, h, {
    type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, stencilBuffer: false,
    minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false,
    wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, ...opts,
  });
  for (const t of rt.textures) { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; }
  return rt;
}

/**
 * Atmosphere parameters derived from weather. Visibility (m) drives the aerosol (Mie) density with
 * a marine-haze single-scattering albedo; marine layer adds boundary-layer haze.
 */
export function atmosphereParams(weather = {}, out = {}) {
  const vis = Math.max(2000, weather.visibility ?? 50000);
  const marine = weather.marineLayer ?? 0;
  const cover = weather.cloudCover ?? 0;
  // Effective extinction at 550 nm (Koschmieder, 2% contrast), softened so "clear" still shows distant hills.
  const effVisKm = (vis / 1000) * 2.3;
  const mieExt = Math.min(0.8, Math.max(0.006, 3.912 / effVisKm - 0.0116)) * (1 + 0.6 * marine);
  out.mieExt = mieExt;
  out.mieScat = mieExt * 0.93;
  out.mieH = 1.05 + 0.25 * cover - 0.35 * marine;
  out.mieG = 0.8;
  out.rayleighH = 8.0;
  out.groundAlbedo = 0.12;
  return out;
}

/** CPU transmittance from altitude hKm along zenith-cosine mu (for the sun colour at the camera). */
export function transmittanceCPU(hKm, mu, p, out) {
  const r = R_BOTTOM + hKm;
  const muH = -Math.sqrt(Math.max(0, 1 - (R_BOTTOM / r) ** 2));
  if (mu < muH - 0.006) { out[0] = out[1] = out[2] = 0; return out; }
  const muC = Math.max(mu, muH + 1e-4);
  // distance to the top of the atmosphere
  const top = 6460;
  const b = r * muC;
  const tMax = -b + Math.sqrt(Math.max(0, b * b - (r * r - top * top)));
  const N = 64;
  let oR = 0, oM = 0, oO = 0;
  for (let i = 0; i < N; i++) {
    const a0 = i / N, a1 = (i + 1) / N;
    const t0 = a0 * a0 * tMax, t1 = a1 * a1 * tMax, dt = t1 - t0, t = t0 + 0.5 * dt;
    const px = t * Math.sqrt(Math.max(0, 1 - muC * muC)), py = r + t * muC;
    const h = Math.max(0, Math.hypot(px, py) - R_BOTTOM);
    oR += Math.exp(-h / p.rayleighH) * dt;
    oM += Math.exp(-h / p.mieH) * dt;
    oO += Math.max(0, 1 - Math.abs(h - 25) / 15) * dt;
  }
  // soft sun disc crossing the horizon
  const vis = Math.min(1, Math.max(0, (mu - (muH - 0.0047)) / 0.0094));
  for (let c = 0; c < 3; c++) out[c] = Math.exp(-(RAYLEIGH_SCAT[c] * oR + p.mieExt * oM + OZONE_ABS[c] * oO)) * vis;
  return out;
}

export class Atmosphere {
  constructor(renderer, { test = false } = {}) {
    this.renderer = renderer;
    this.test = test;
    this.params = atmosphereParams({});
    this._paramKey = '';
    this.trans = lutTarget(TRANS_W, TRANS_H);
    this.ms = lutTarget(MS_RES, MS_RES);
    this.skyView = lutTarget(SKY_LUT_W, SKY_LUT_H);
    this.ap = lutTarget(AP_AZ * AP_SLICES, AP_EL, { count: 2 });
    this.equirect = lutTarget(256, 128);
    this.equirect.texture.wrapS = THREE.RepeatWrapping;
    this.equirect.texture.name = 'skyEquirect';
    this.probeRT = new THREE.WebGLRenderTarget(8, 1, { type: THREE.FloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.probeBuf = new Float32Array(32);
    this.probe = { zenith: new THREE.Color(0.2, 0.4, 0.8), horizon: new THREE.Color(0.6, 0.7, 0.85), skyIrr: new THREE.Color(0.6, 0.7, 0.9), haze: new THREE.Color(0.7, 0.8, 0.9), groundIrr: new THREE.Color(0.1, 0.1, 0.1), valid: false };
    this._probePending = false;

    const v3 = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) });
    /** Uniforms shared BY REFERENCE by every atmosphere material (also usable by other modules). */
    this.uniforms = {
      uRayleighScat: v3(...RAYLEIGH_SCAT), uRayleighH: { value: 8 }, uMieScat: { value: 0.02 }, uMieExt: { value: 0.022 },
      uMieH: { value: 1.1 }, uMieG: { value: 0.76 }, uOzoneAbs: v3(...OZONE_ABS), uGroundAlbedo: v3(0.12, 0.12, 0.12),
      uTransLUT: { value: this.trans.texture }, uMsLUT: { value: this.ms.texture }, uSkyViewLUT: { value: this.skyView.texture },
      uAPScatter: { value: this.ap.textures[0] }, uAPTrans: { value: this.ap.textures[1] },
      uSunIll: v3(3.8, 3.8, 3.8), uMoonIll: v3(), uCamR: { value: R_BOTTOM + 0.1 }, uMuHorizon: { value: -0.005 },
      uSunMu: { value: 0.5 }, uMoonMu: { value: -0.5 }, uSunHoriz: v3(1, 0, 0), uSunSide: v3(0, 0, 1),
      uSunDirW: v3(0, 1, 0), uMoonDirW: v3(0, -1, 0), uSunDiskRadiance: v3(), uSunRadius: { value: 0.004654 },
      uMoonRadiance: v3(), uMoonRadius: { value: 0.0045 }, uMoonRight: v3(1, 0, 0), uMoonUp: v3(0, 1, 0), uMoonAureole: v3(),
      uNightZenith: v3(), uCityGlow: v3(), uCityDir: v3(0.3, 0, -1), uCamH: { value: 0.1 },
      uGroundIrr: v3(1, 1, 1), uGroundAlb: v3(0.15, 0.135, 0.115), uOvercast: { value: 0 }, uOvercastZenith: v3(0.3, 0.3, 0.32),
      uNightF: { value: 0 },
    };
    const U = this.uniforms;
    const pick = (...names) => Object.fromEntries(names.map((n) => [n, U[n]]));
    const base = pick('uRayleighScat', 'uRayleighH', 'uMieScat', 'uMieExt', 'uMieH', 'uMieG', 'uOzoneAbs', 'uGroundAlbedo', 'uTransLUT', 'uMsLUT');
    const integ = { ...base, ...pick('uSunIll', 'uMoonIll', 'uCamR', 'uSunMu', 'uMoonMu') };

    this.transPass = new FullScreenPass(passMaterial({ fragmentShader: TRANSMITTANCE_FRAG, uniforms: base }));
    this.msPass = new FullScreenPass(passMaterial({ fragmentShader: MULTISCAT_FRAG, uniforms: base }));
    this.skyViewPass = new FullScreenPass(passMaterial({ fragmentShader: SKYVIEW_FRAG, uniforms: integ }));
    this.apPass = new FullScreenPass(passMaterial({ fragmentShader: AERIAL_LUT_FRAG, uniforms: integ, glsl3: true }));
    this.equirectPass = new FullScreenPass(passMaterial({ fragmentShader: SKY_EQUIRECT_FRAG, uniforms: U }));
    this.probePass = new FullScreenPass(passMaterial({ fragmentShader: SKY_PROBE_FRAG, uniforms: U }));

    // Env capture scene (PMREM.fromScene renders it into a cube): sky without discs.
    this.envScene = new THREE.Scene();
    const envMat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: SKY_DOME_VERT, fragmentShader: SKY_DOME_FRAG, defines: { ENV_CAPTURE: 1 }, depthWrite: false, depthTest: false, side: THREE.DoubleSide });
    const envMesh = new THREE.Mesh(fullScreenTriangle(), envMat);
    envMesh.frustumCulled = false;
    this.envScene.add(envMesh);
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.envRT = null;

    this._last = { camR: -1, sunMu: -2, moonMu: -2, capSun: new THREE.Vector3(0, -1, 0), capCamH: -1, capT: -1e9, capKey: '' };
    this.lutDirty = true;
    this.skyDirty = true;
    this.captureDirty = true;
    this.stats = { lutUpdates: 0, skyUpdates: 0, captures: 0 };
  }

  /** Sky dome mesh for the main scene (drawn after opaque geometry, at the far plane). */
  createSkyDome() {
    const mat = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: SKY_DOME_VERT, fragmentShader: SKY_DOME_FRAG, depthWrite: false, depthTest: true });
    const mesh = new THREE.Mesh(fullScreenTriangle(), mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 1e9;
    mesh.name = 'sky-dome';
    mesh.layers.enable(2);
    return mesh;
  }

  setWeather(weather) {
    const p = atmosphereParams(weather, this.params);
    const key = `${p.mieExt.toFixed(5)}|${p.mieH.toFixed(3)}|${p.mieG}`;
    if (key !== this._paramKey) {
      this._paramKey = key;
      const U = this.uniforms;
      U.uMieExt.value = p.mieExt; U.uMieScat.value = p.mieScat; U.uMieH.value = p.mieH; U.uMieG.value = p.mieG;
      U.uRayleighH.value = p.rayleighH; U.uGroundAlbedo.value.setScalar(p.groundAlbedo);
      this.lutDirty = true;
    }
  }

  /**
   * Per-frame update. s = { camY (m), sunDir, moonDir (world unit vectors), time (s) }.
   * Re-renders only the LUTs whose inputs changed.
   */
  update(s) {
    const U = this.uniforms, L = this._last, r = this.renderer;
    const camH = Math.max(2, s.camY) / 1000;
    const camR = R_BOTTOM + camH;
    U.uCamR.value = camR; U.uCamH.value = camH;
    U.uMuHorizon.value = -Math.sqrt(Math.max(0, 1 - (R_BOTTOM / camR) ** 2));
    U.uSunMu.value = s.sunDir.y; U.uMoonMu.value = s.moonDir.y;
    U.uSunDirW.value.copy(s.sunDir); U.uMoonDirW.value.copy(s.moonDir);
    const hx = s.sunDir.x, hz = s.sunDir.z, hl = Math.hypot(hx, hz);
    if (hl > 1e-6) { U.uSunHoriz.value.set(hx / hl, 0, hz / hl); U.uSunSide.value.set(-hz / hl, 0, hx / hl); }

    const prevTarget = r.getRenderTarget();
    if (this.lutDirty) {
      this.transPass.render(r, this.trans);
      this.msPass.render(r, this.ms);
      this.lutDirty = false; this.skyDirty = true; this.captureDirty = true;
      this.stats.lutUpdates++;
    }
    const altTol = Math.max(this.test ? 0.02 : 0.0008, camH * (this.test ? 0.03 : 0.004));
    if (this.skyDirty || Math.abs(camR - L.camR) > altTol || Math.abs(s.sunDir.y - L.sunMu) > 2e-5 || Math.abs(s.moonDir.y - L.moonMu) > 2e-4 || s.forceSky) {
      this.skyViewPass.render(r, this.skyView);
      this.apPass.render(r, this.ap);
      L.camR = camR; L.sunMu = s.sunDir.y; L.moonMu = s.moonDir.y;
      this.skyDirty = false;
      this.stats.skyUpdates++;
    }
    // Env capture (equirect for custom shaders, PMREM for PBR materials, CPU probe)
    const sunMoved = L.capSun.dot(s.sunDir) < Math.cos((this.test ? 0.05 : 0.35) * Math.PI / 180);
    const altChanged = Math.abs(camH - L.capCamH) > Math.max(0.15, L.capCamH * 0.25);
    const minGap = this.test ? 0 : 0.2;
    if ((this.captureDirty || sunMoved || altChanged || s.captureKey !== L.capKey) && (s.time - L.capT >= minGap || this.captureDirty)) {
      this.captureEnv();
      L.capSun.copy(s.sunDir); L.capCamH = camH; L.capT = s.time; L.capKey = s.captureKey;
      this.captureDirty = false;
    }
    r.setRenderTarget(prevTarget);
  }

  captureEnv() {
    const r = this.renderer;
    this.equirectPass.render(r, this.equirect);
    const prevAutoClear = r.autoClear;
    const prevShadowAuto = r.shadowMap.autoUpdate;
    r.shadowMap.autoUpdate = false;
    try {
      const rt = this.pmrem.fromScene(this.envScene, 0, 0.1, 1000, { size: 128, renderTarget: this.envRT });
      if (this.envRT && this.envRT !== rt) this.envRT.dispose();
      this.envRT = rt;
    } catch (e) {
      if (!this._pmremWarned) { console.warn('[sky] PMREM capture failed', e); this._pmremWarned = true; }
    }
    r.autoClear = prevAutoClear;
    r.shadowMap.autoUpdate = prevShadowAuto;
    this.readProbe();
    this.stats.captures++;
  }

  readProbe() {
    const r = this.renderer;
    this.probePass.render(r, this.probeRT);
    const decode = (buf) => {
      const P = this.probe, b = buf;
      P.zenith.setRGB(b[0], b[1], b[2]); P.horizon.setRGB(b[4], b[5], b[6]); P.skyIrr.setRGB(b[8], b[9], b[10]);
      P.haze.setRGB(b[12], b[13], b[14]); P.groundIrr.setRGB(b[16], b[17], b[18]);
      P.valid = [0, 4, 8, 12].every((i) => Number.isFinite(b[i]));
    };
    if (this.test || !r.readRenderTargetPixelsAsync) {
      try { r.readRenderTargetPixels(this.probeRT, 0, 0, 8, 1, this.probeBuf); decode(this.probeBuf); } catch (e) { /* ignore */ }
      return;
    }
    if (this._probePending) { this._probeAgain = true; return; }
    this._probePending = true;
    const buf = new Float32Array(32);
    r.readRenderTargetPixelsAsync(this.probeRT, 0, 0, 8, 1, buf).then(() => decode(buf)).catch(() => {
      try { r.readRenderTargetPixels(this.probeRT, 0, 0, 8, 1, this.probeBuf); decode(this.probeBuf); } catch (e) { /* ignore */ }
    }).finally(() => { this._probePending = false; });
  }

  /** Material for the aerial-perspective full-screen pass (pipeline). */
  createAerialPassMaterial() {
    const U = this.uniforms;
    return passMaterial({
      uniforms: {
        ...U,
        tColor: { value: null }, tDepth: { value: null },
        uLogDepthFC: sharedUniforms.uLogDepthFC,
        uProj: { value: new THREE.Matrix4() }, uCamRot: { value: new THREE.Matrix3() },
        uTexel: { value: new THREE.Vector2(1, 1) }, uNightHaze: { value: new THREE.Vector3() },
        // Cloud shadows on the ground (coordinator integration): the clouds module exposes a
        // sun-transmittance map; the ground under a cloud loses most of its direct sunlight.
        tCloudShadow: { value: null }, uCloudShadowXf: { value: new THREE.Vector4(0, 0, 1, 0) },
        uCloudShadowStrength: { value: 0.58 },
        uCamPos: sharedUniforms.uCamPos, uSunDir: sharedUniforms.uSunDir,
      },
      fragmentShader: /* glsl */ `
        ${ATMO_COMMON}
        ${ATMO_AP_LOOKUP}
        uniform float uLogDepthFC;
        ${GLSL_LOGDEPTH}
        uniform sampler2D tColor, tDepth;
        uniform mat4 uProj;
        uniform mat3 uCamRot;
        uniform vec2 uTexel;
        uniform vec3 uNightHaze;
        uniform float uNightF;
        uniform sampler2D tCloudShadow;
        uniform vec4 uCloudShadowXf;   // minX, minZ, 1/size, enabled
        uniform float uCloudShadowStrength;
        uniform vec3 uCamPos, uSunDir;
        float cloudShadow(vec3 p, vec3 sunDir) {
          if (uCloudShadowXf.w < 0.5) return 1.0;
          vec2 xz = p.xz - sunDir.xz / max(sunDir.y, 0.06) * max(p.y, 0.0);
          vec2 uv = (xz - uCloudShadowXf.xy) * uCloudShadowXf.z;
          if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return 1.0;
          return texture(tCloudShadow, uv).r;
        }
        varying vec2 vUv;
        void main() {
          vec4 col = texture(tColor, vUv);
          float d = texture(tDepth, vUv).r;
          if (d >= 0.99999) {
            // MSAA edge pixels next to geometry: haze them with the neighbouring depth
            float d1 = texture(tDepth, vUv + vec2(uTexel.x, 0.0)).r;
            float d2 = texture(tDepth, vUv - vec2(uTexel.x, 0.0)).r;
            float d3 = texture(tDepth, vUv + vec2(0.0, uTexel.y)).r;
            float d4 = texture(tDepth, vUv - vec2(0.0, uTexel.y)).r;
            float dm = min(min(d1, d2), min(d3, d4));
            if (dm >= 0.99999) { gl_FragColor = col; return; }
            d = dm;
          }
          float w = logDepthToViewZ(d);
          vec2 ndc = vUv * 2.0 - 1.0;
          vec3 vd = vec3((ndc.x + uProj[2][0]) / uProj[0][0], (ndc.y + uProj[2][1]) / uProj[1][1], -1.0);
          float dist = w * length(vd);
          vec3 dir = normalize(uCamRot * vd);
          // moving cloud shadows (direct sun blocked; ambient remains) — daytime only
          float sunUp = smoothstep(0.02, 0.2, uSunDir.y);
          if (sunUp > 0.0 && uCloudShadowXf.w > 0.5) {
            float cs = cloudShadow(uCamPos + dir * dist, uSunDir);
            col.rgb *= mix(1.0, cs, uCloudShadowStrength * sunUp);
          }
          vec3 ins, tr;
          aerialPerspective(dir, dist * 0.001, ins, tr);
          vec3 c = col.rgb * tr + ins + uNightHaze * uNightF * (1.0 - dot(tr, vec3(0.3333)));
          gl_FragColor = vec4(c, col.a);
        }`,
    });
  }

  dispose() {
    for (const t of [this.trans, this.ms, this.skyView, this.ap, this.equirect, this.probeRT, this.envRT]) t?.dispose();
    this.pmrem.dispose();
  }
}
