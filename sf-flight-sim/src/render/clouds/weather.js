// Weather state: presets (extends core WEATHER_PRESETS with cloud-shape parameters), smooth
// transitions, env.weather / env.wind writes, the tileable 2D weather map (coverage / type /
// per-cloud height) and CPU density queries (turbulence, IMC).

import * as THREE from 'three';
import { WEATHER_PRESETS } from '../../core/env.js';

/**
 * Cloud-specific parameters per preset (merged over core WEATHER_PRESETS).
 *   cloudType   0 = stratus, 0.5 = stratocumulus, 1 = cumulus (bias; the weather map varies it)
 *   density     extinction multiplier of the main layer
 *   topVar      how much individual cloud tops vary (0 = flat layer, 1 = towering variety)
 */
const CLOUD_EXTRA = {
  clear:     { cloudType: 1.0, density: 1.0, topVar: 0.6 },
  fewClouds: { cloudType: 0.95, density: 1.0, topVar: 0.7 },
  scattered: { cloudType: 0.85, density: 1.0, topVar: 0.6 },
  overcast:  { cloudType: 0.35, density: 1.25, topVar: 0.25 },
  karlFog:   { cloudType: 0.9, density: 0.9, topVar: 0.5 },
};

export const PRESETS = {};
for (const [id, p] of Object.entries(WEATHER_PRESETS)) PRESETS[id] = { ...p, ...(CLOUD_EXTRA[id] || {}) };

const NUM_KEYS = ['cloudCover', 'cloudBase', 'cloudTop', 'marineLayer', 'visibility', 'windSpeed', 'turbulence', 'cloudType', 'density', 'topVar'];
const DEFAULTS = { cloudCover: 0, cloudBase: 1500, cloudTop: 2600, marineLayer: 0, visibility: 40000, windDir: 270, windSpeed: 5, turbulence: 0.1, cloudType: 0.9, density: 1, topVar: 0.6 };

function normalize(p) {
  const o = { ...DEFAULTS, ...p };
  o.cloudCover = THREE.MathUtils.clamp(o.cloudCover, 0, 1);
  o.marineLayer = THREE.MathUtils.clamp(o.marineLayer, 0, 1);
  o.cloudTop = Math.max(o.cloudTop, o.cloudBase + 200);
  return o;
}

export class WeatherController {
  constructor(engine) {
    this.engine = engine;
    this.presetId = engine.env.weatherPreset || 'fewClouds';
    const init = normalize(PRESETS[this.presetId] || engine.env.weather || PRESETS.fewClouds);
    this.cur = { ...init };
    this.from = { ...init };
    this.to = { ...init };
    this.k = 1; this.dur = 0;
    // Accumulated wind offsets (meters, wrapped by the renderer to texture tile sizes).
    this.offWeather = new THREE.Vector2();
    this.offShape = new THREE.Vector3();
    this.offDetail = new THREE.Vector3();
    this.offMarine = new THREE.Vector3();
    this.cloudWind = new THREE.Vector3();
    this.version = 0;   // bumps on instant changes (renderer resets history)
    this._write();
  }

  /** @param {string|object} p preset id or object (merged over the current target) */
  set(p, { transition } = {}) {
    let target, id;
    if (typeof p === 'string') {
      if (!PRESETS[p]) { console.warn(`[clouds] unknown weather preset "${p}"`); return; }
      id = p; target = PRESETS[p];
    } else if (p && typeof p === 'object') {
      id = p.id || p.preset || 'custom';
      target = { ...(PRESETS[p.preset] || this.to), ...p };
    } else return;
    this.presetId = id;
    this.from = { ...this.cur };
    this.to = normalize(target);
    const dur = transition ?? (this.engine.ready ? 8 : 0);
    this.dur = dur; this.k = dur > 0 ? 0 : 1;
    if (dur <= 0) { this.cur = { ...this.to }; this.version++; }
    this._write();
    this.engine.events?.emit('weather', { preset: id, weather: this.engine.env.weather });
  }

  /** Finish any running transition immediately (e.g. on a new flight / spawn). */
  snap() { if (this.k < 1) { this.k = 1; this.cur = { ...this.to }; this.version++; this._write(); } }

  update(dt) {
    if (this.k < 1) {
      this.k = Math.min(1, this.k + dt / Math.max(0.001, this.dur));
      const s = this.k * this.k * (3 - 2 * this.k);
      for (const key of NUM_KEYS) this.cur[key] = this.from[key] + (this.to[key] - this.from[key]) * s;
      let dd = ((this.to.windDir - this.from.windDir + 540) % 360) - 180;
      this.cur.windDir = (this.from.windDir + dd * s + 360) % 360;
      this._write();
    }
    // Wind at cloud level: stronger and veered ~15 deg; the marine layer drifts with the sea breeze.
    const w = this.engine.env.wind;
    const r = ((this.cur.windDir + 15) * Math.PI) / 180;
    const cs = Math.max(3, this.cur.windSpeed * 1.8);
    this.cloudWind.set(-Math.sin(r) * cs, 0, Math.cos(r) * cs);
    this.offWeather.x += this.cloudWind.x * dt; this.offWeather.y += this.cloudWind.z * dt;
    this.offShape.x += this.cloudWind.x * dt * 0.9; this.offShape.z += this.cloudWind.z * dt * 0.9; this.offShape.y -= 0.6 * dt;
    this.offDetail.x += this.cloudWind.x * dt * 1.25; this.offDetail.z += this.cloudWind.z * dt * 1.25; this.offDetail.y -= 1.5 * dt;
    this.offMarine.x += w.x * dt * 0.8; this.offMarine.z += w.z * dt * 0.8; this.offMarine.y -= 0.25 * dt;
  }

  _write() {
    const env = this.engine.env;
    const c = this.cur;
    env.weatherPreset = this.presetId;
    if (!env.weather || typeof env.weather !== 'object') env.weather = {};
    const label = (PRESETS[this.presetId] || {}).label;
    Object.assign(env.weather, {
      cloudCover: c.cloudCover, cloudBase: c.cloudBase, cloudTop: c.cloudTop, marineLayer: c.marineLayer,
      visibility: c.visibility, windDir: c.windDir, windSpeed: c.windSpeed, turbulence: c.turbulence,
      cloudType: c.cloudType, preset: this.presetId,
    });
    if (label) env.weather.label = label;
    // env.wind: direction the air moves TO (windDir is where it comes FROM, true degrees).
    const r = (c.windDir * Math.PI) / 180;
    env.wind.set(-Math.sin(r) * c.windSpeed, 0, Math.cos(r) * c.windSpeed);
  }
}

// ------------------------------------------------------------------------------------------
// Weather map: tileable RGBA8, `size`^2 texels covering WEATHER_TILE meters.
//   R = cumulus coverage potential (histogram-equalised -> uniform 0..1, so thresholding at
//       1 - cloudCover gives ~cloudCover of the sky), G = cloud-type variation,
//   B = per-cloud top height (random per cell), A = large-scale variation.
export const WEATHER_TILE = 36000;

function hash2(x, y, s) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
let _cellHash = 0;
function worley2(u, v, period, seed) {
  const x = u * period, y = v * period;
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  let d = 1e9;
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      const cx = (((ix + i) % period) + period) % period, cy = (((iy + j) % period) + period) % period;
      const px = i + hash2(cx, cy, seed) - fx, py = j + hash2(cx, cy, seed + 101) - fy;
      const dd = px * px + py * py;
      if (dd < d) { d = dd; _cellHash = hash2(cx, cy, seed + 202); }
    }
  }
  return Math.min(1, Math.sqrt(d));
}
function vnoise2(u, v, period, seed) {
  const x = u * period, y = v * period;
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const sx = fx * fx * fx * (fx * (fx * 6 - 15) + 10), sy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const m = (a) => ((a % period) + period) % period;
  const a = hash2(m(ix), m(iy), seed), b = hash2(m(ix + 1), m(iy), seed);
  const c = hash2(m(ix), m(iy + 1), seed), d = hash2(m(ix + 1), m(iy + 1), seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
function fbm2(u, v, period, oct, seed) {
  let s = 0, a = 1, n = 0;
  for (let o = 0; o < oct; o++) { s += a * vnoise2(u, v, period, seed + o * 17); n += a; a *= 0.5; period *= 2; }
  return s / n;
}
function equalize(src) {
  const n = src.length;
  const idx = new Uint32Array(n);
  for (let i = 0; i < n; i++) idx[i] = i;
  idx.sort((a, b) => src[a] - src[b]);
  const out = new Float32Array(n);
  for (let r = 0; r < n; r++) out[idx[r]] = r / (n - 1);
  return out;
}

export function generateWeatherMap(size = 256, seed = 7) {
  const n = size * size;
  const cov = new Float32Array(n), typ = new Float32Array(n), top = new Float32Array(n), big = new Float32Array(n);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size, v = (y + 0.5) / size;
      // domain warp for less regular cells
      const wu = u + (fbm2(u, v, 4, 3, seed + 5) - 0.5) * 0.06, wv = v + (fbm2(u, v, 4, 3, seed + 9) - 0.5) * 0.06;
      const c1 = 1 - worley2(wu, wv, 14, seed);          // ~2.6 km cells: individual cumulus
      const h1 = _cellHash;
      const c2 = 1 - worley2(wu, wv, 30, seed + 1);      // ~1.2 km: satellites
      const f = fbm2(u, v, 3, 4, seed + 2);              // clusters / clear zones
      const c0 = 1 - worley2(wu, wv, 6, seed + 8);       // ~6 km: occasional big cumulus
      const i = y * size + x;
      cov[i] = c1 * 0.5 + c2 * 0.22 + c0 * 0.3 + f * 0.45;
      typ[i] = fbm2(u, v, 2, 3, seed + 3);
      top[i] = fbm2(u, v, 6, 3, seed + 6);              // smooth per-cloud top variation
      big[i] = fbm2(u, v, 1, 3, seed + 4);
    }
  }
  const eCov = equalize(cov), eTyp = equalize(typ), eTop = equalize(top);
  const data = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    data[i * 4] = Math.round(eCov[i] * 255);
    data[i * 4 + 1] = Math.round(eTyp[i] * 255);
    data[i * 4 + 2] = Math.round(eTop[i] * 255);
    data[i * 4 + 3] = Math.round(big[i] * 255);
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true; tex.colorSpace = THREE.NoColorSpace; tex.flipY = false;
  tex.needsUpdate = true;
  return { texture: tex, data, size };
}

// ------------------------------------------------------------------------------------------
// Shared density model constants (CPU mirror of the shader, without 3D noise).
export function smooth(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

/** Coverage from the equalised weather value and global cloud cover (same as GLSL cloudCoverage). */
export function coverageOf(w, cover) {
  if (cover <= 0.001) return 0;
  const lo = 1 - Math.min(1, cover * 1.12);
  const cv = Math.pow(Math.min(1, Math.max(0, (w - lo) / Math.max(0.05, 1 - lo))), 0.75) * Math.min(1, 0.35 + cover);
  return Math.max(cv, smooth(0.55, 1.0, cover) * (0.7 + 0.2 * w));
}

/** Height gradient (same as GLSL heightGradient). hf 0..1 inside the layer, type 0..1. */
export function heightGradient(hf, type) {
  // [rise start, rise end, fall start, fall end] for stratus / stratocumulus / cumulus
  const st = [0.0, 0.04, 0.14, 0.26], sc = [0.0, 0.06, 0.32, 0.6], cu = [0.0, 0.03, 0.5, 1.0];
  const a = type < 0.5 ? st : sc, b = type < 0.5 ? sc : cu, k = type < 0.5 ? type * 2 : type * 2 - 1;
  const g = [0, 1, 2, 3].map((i) => a[i] + (b[i] - a[i]) * k);
  return smooth(g[0], g[1], hf) * (1 - smooth(g[2], g[3], hf));
}

export function sampleWeather(map, x, z, offX, offZ, out) {
  const s = map.size;
  const fx = (((x + offX) / WEATHER_TILE) * s - 0.5), fz = (((z + offZ) / WEATHER_TILE) * s - 0.5);
  const x0 = Math.floor(fx), z0 = Math.floor(fz), tx = fx - x0, tz = fz - z0;
  const d = map.data;
  for (let c = 0; c < 4; c++) {
    const g = (xx, zz) => d[((((zz % s) + s) % s) * s + (((xx % s) + s) % s)) * 4 + c];
    const v = (g(x0, z0) * (1 - tx) + g(x0 + 1, z0) * tx) * (1 - tz) + (g(x0, z0 + 1) * (1 - tx) + g(x0 + 1, z0 + 1) * tx) * tz;
    out[c] = v / 255;
  }
  return out;
}
