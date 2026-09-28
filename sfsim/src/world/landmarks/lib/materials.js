// Materials + procedural textures for the landmarks (PBR MeshStandardMaterial so R's sun, sky light and
// shadows apply automatically) and shader patches for night lighting:
//   floodlights (virtual spot lights evaluated per pixel, emissive only, scaled by uNight),
//   window / LED emissive patterns, deck light pools, and thin-cylinder min-pixel-width expansion.
import * as THREE from 'three';

const NIGHT_GATE = 'smoothstep(0.15, 0.75, uNight)';

export function canvas(w, h) {
  const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
  return c;
}
function hash(i) { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
const RND = (() => { const a = new Float32Array(8192); let x = 0x9e3779b9 | 0; for (let i = 0; i < a.length; i++) { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; a[i] = ((x >>> 0) % 100000) / 100000; } return a; })();
/** Tileable fbm (lattice period `period` cells across 256 px) 0..1, table-based value noise. */
function tfbm(x, y, period, oct = 4, seed = 1) {
  let a = 0.5, s = 0, f = 1, norm = 0;
  for (let o = 0; o < oct; o++) {
    const p = period * f;
    const fx = (x / 256) * p, fy = (y / 256) * p;
    const xi = Math.floor(fx), yi = Math.floor(fy), xf = fx - xi, yf = fy - yi;
    const x0 = ((xi % p) + p) % p, y0 = ((yi % p) + p) % p, x1 = (x0 + 1) % p, y1 = (y0 + 1) % p;
    const base = (seed * 977 + o * 131) & 8191;
    const h = (a1, b1) => RND[(base + a1 * 67 + b1 * 4099) & 8191];
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    s += a * ((h(x0, y0) * (1 - u) + h(x1, y0) * u) * (1 - v) + (h(x0, y1) * (1 - u) + h(x1, y1) * u) * v);
    norm += a; a *= 0.5; f *= 2;
  }
  return s / norm;
}
const vnoise = null;
void vnoise;

const texCache = new Map();
function cached(key, fn) { if (!texCache.has(key)) texCache.set(key, fn()); return texCache.get(key); }

function finishTex(c, { srgb = true, repeat = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** Neutral grunge (albedo multiplier ~0.8..1.0) with vertical streaks: painted steel / concrete weathering. */
export function grungeTexture(kind = 'steel') {
  return cached('grunge:' + kind, () => {
    const N = 256, c = canvas(N, N), g = c.getContext('2d'), img = g.createImageData(N, N), d = img.data;
    const seed = kind === 'steel' ? 3 : 7;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const n = tfbm(x, y, 4, 5, seed);
      const streak = tfbm(x * 4, y * 0.25, 8, 3, seed + 5);
      let v = kind === 'steel' ? 0.93 + (n - 0.5) * 0.12 - Math.max(0, streak - 0.6) * 0.18 : 0.9 + (n - 0.5) * 0.22 - Math.max(0, streak - 0.55) * 0.3;
      if (kind === 'concrete') { const sp = RND[(x * 911 + y * 37) & 8191]; if (sp > 0.985) v -= 0.12; }
      v = Math.max(0, Math.min(1, v));
      const k = (y * N + x) * 4; d[k] = d[k + 1] = d[k + 2] = Math.round(v * 255); d[k + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return finishTex(c);
  });
}

/** Riveted steel plate normal map (tileable 4 m): plate seams + rivet rows. Linear (data). */
export function plateNormalTexture() {
  return cached('plateN', () => {
    const N = 256, H = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let h = 0;
      const sx = x % 128, sy = y % 64;                           // plates 2 m x 1 m (64 px/m)
      if (sx < 2 || sy < 2) h -= 0.6;                            // seams
      const rx = (x % 8) - 4, ry1 = sy - 6, ry2 = sy - 58;       // rivet rows near horizontal seams
      for (const ry of [ry1, ry2]) { const r2 = rx * rx + ry * ry; if (r2 < 6) h += 0.9 * (1 - r2 / 6); }
      const cx1 = sx - 6, cx2 = sx - 122, cy = (y % 8) - 4;       // rivet columns near vertical seams
      for (const cx of [cx1, cx2]) { const r2 = cx * cx + cy * cy; if (r2 < 6) h += 0.9 * (1 - r2 / 6); }
      h += (tfbm(x, y, 16, 3, 9) - 0.5) * 0.15;
      H[y * N + x] = h;
    }
    return normalFromHeight(H, N, 2.0, 'plateN');
  });
}
function normalFromHeight(H, N, strength) {
  const c = canvas(N, N), g = c.getContext('2d'), img = g.createImageData(N, N), d = img.data;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const hx = H[y * N + ((x + 1) % N)] - H[y * N + ((x - 1 + N) % N)];
    const hy = H[((y + 1) % N) * N + x] - H[((y - 1 + N) % N) * N + x];
    let nx = -hx * strength, ny = hy * strength, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const k = (y * N + x) * 4; d[k] = (nx * 0.5 + 0.5) * 255; d[k + 1] = (ny * 0.5 + 0.5) * 255; d[k + 2] = (nz * 0.5 + 0.5) * 255; d[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return finishTex(c, { srgb: false });
}

/**
 * Road surface texture. spec = { width (m), period (m, along), lines: [{ v (m from left edge), w, color, dash: [on, off] | null }],
 *   base: '#3b3b3d' }. UV: u = metres along / period, v = 0..1 across (left -> right).
 */
export function roadTexture(spec) {
  const key = 'road:' + JSON.stringify(spec);
  return cached(key, () => {
    const W = 512, L = 256, c = canvas(W, L), g = c.getContext('2d');
    const img = g.createImageData(W, L), d = img.data;
    const base = new THREE.Color(spec.base || '#3a3a3c');
    for (let y = 0; y < L; y++) for (let x = 0; x < W; x++) {
      const n = tfbm(x * 2, y * 4, 16, 4, 11) - 0.5, speck = RND[(x * 37 + y * 7919) & 8191] > 0.97 ? 0.06 : 0;
      // wheel-path darkening: two bands per lane
      let wp = 0;
      for (const lane of spec.wheelPaths || []) { const px = (lane / spec.width) * W; const dd = Math.abs(x - px) / (W / spec.width); wp += Math.exp(-dd * dd * 3) * 0.06; }
      const k = (y * W + x) * 4, f = 1 + n * 0.25 + speck - wp;
      d[k] = Math.min(255, base.r * 255 * f); d[k + 1] = Math.min(255, base.g * 255 * f); d[k + 2] = Math.min(255, base.b * 255 * f); d[k + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    for (const ln of spec.lines || []) {
      g.fillStyle = ln.color || '#e8e6dc';
      const x0 = ((ln.v - ln.w / 2) / spec.width) * W, ww = Math.max(1, (ln.w / spec.width) * W);
      if (!ln.dash) { g.fillRect(x0, 0, ww, L); continue; }
      const [on, off] = ln.dash, per = on + off, pxm = L / spec.period;
      for (let s = ln.phase || 0; s < spec.period + per; s += per) g.fillRect(x0, s * pxm, ww, on * pxm);
    }
    // worn markings: multiply noise over everything
    const t = finishTex(c, { aniso: 8 });
    return t;
  });
}

/** Vertical-bar railing alpha texture (tileable, bars every `pitch` of the 1 m tile). R = alpha. */
export function railingTexture(pitch = 0.3, bar = 0.035) {
  return cached(`rail:${pitch}:${bar}`, () => {
    const W = 128, H = 64, c = canvas(W, H), g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#fff';
    const n = Math.max(1, Math.round(1 / pitch));
    for (let k = 0; k < n; k++) g.fillRect((k / n) * W, 0, Math.max(1, bar * W), H);
    g.fillRect(0, 0, W, 4); g.fillRect(0, H - 3, W, 3);            // top rail and bottom rail
    return finishTex(c, { srgb: false });
  });
}

/**
 * Warren truss lattice alpha texture: one tile = 2 panels long (x) and the truss height (y).
 * chord/web widths as fraction of the tile height. G channel = coverage (alphaMap).
 */
export function trussTexture({ chord = 0.13, vert = 0.035, diag = 0.03, verticals = true } = {}) {
  return cached(`truss:${chord}:${vert}:${diag}:${verticals}`, () => {
    const W = 256, H = 128, c = canvas(W, H), g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#fff'; g.strokeStyle = '#fff';
    const ch = chord * H;
    g.fillRect(0, 0, W, ch); g.fillRect(0, H - ch, W, ch);
    if (verticals) for (const x of [0, W / 2, W]) g.fillRect(x - vert * W / 2, 0, vert * W, H);
    g.lineWidth = diag * W;
    g.beginPath(); g.moveTo(0, ch / 2); g.lineTo(W / 2, H - ch / 2); g.lineTo(W, ch / 2); g.stroke();
    return finishTex(c, { srgb: false });
  });
}

/**
 * Facade texture: window grid. spec = { floorH, bayW, winW (0..1 of bay), winH (0..1 of floor), frame, glass, wall, floors, bays, seed }
 * returns { map, emissive } covering (bays x floors) cells; emissive = random lit windows (warm).
 */
export function facadeTextures(spec) {
  const key = 'facade:' + JSON.stringify(spec);
  return cached(key, () => {
    const cols = spec.bays || 8, rows = spec.floors || 8, cw = spec.cellPx || 32, ch = spec.cellPxH || 32;
    const W = cols * cw, H = rows * ch;
    const c = canvas(W, H), g = c.getContext('2d');
    const e = canvas(W, H), ge = e.getContext('2d');
    g.fillStyle = spec.wall || '#c9c5bb'; g.fillRect(0, 0, W, H);
    ge.fillStyle = '#000'; ge.fillRect(0, 0, W, H);
    const ww = Math.round(cw * (spec.winW ?? 0.7)), wh = Math.round(ch * (spec.winH ?? 0.6));
    const ox = Math.round((cw - ww) / 2), oy = Math.round((ch - wh) * (spec.winY ?? 0.5));
    let s = spec.seed || 1;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
      const x = q * cw + ox, y = r * ch + oy;
      const glass = new THREE.Color(spec.glass || '#2d3a44'); const j = 0.85 + rnd() * 0.3;
      g.fillStyle = `rgb(${Math.min(255, glass.r * 255 * j)},${Math.min(255, glass.g * 255 * j)},${Math.min(255, glass.b * 255 * j)})`;
      g.fillRect(x, y, ww, wh);
      if (spec.mullion) { g.fillStyle = spec.frame || '#555'; g.fillRect(x + ww / 2 - 1, y, 2, wh); }
      if (rnd() < (spec.lit ?? 0.45)) {
        const warm = rnd() < 0.7; const b = 0.5 + rnd() * 0.5;
        ge.fillStyle = warm ? `rgb(${255 * b},${200 * b},${140 * b})` : `rgb(${200 * b},${220 * b},${255 * b})`;
        ge.fillRect(x, y, ww, wh);
      }
    }
    return { map: finishTex(c), emissive: finishTex(e) };
  });
}

// ------------------------------------------------------------------------------------------------ patches
/**
 * Adds night emissive terms to a MeshStandardMaterial:
 *  flood: { lights: [{ pos: Vector3 (world), dir: Vector3, cos: cutoff, color: Color (HDR, intensity at 1 m) }], att }
 *  emissiveNight: emissive map scaled by `emissiveNightScale` * night (windows) - uses material.emissiveMap
 *  pools: road lamp pools { spacing, offset, radius, color: Color (HDR), across: [v0, v1] }
 *  led: animated LED pattern name ('salesforce' | 'baylights') with intensity
 * shared: { uNight, uTime } uniform objects (engine.sharedUniforms)
 */
export function patchNight(mat, shared, optIn = {}) {
  // repeated calls on one material merge their options into a single shader patch
  const prevOpt = mat.userData.nightOpt || {};
  const opt = { ...prevOpt, ...optIn };
  if (prevOpt.flood && optIn.flood) opt.flood = { ...prevOpt.flood, ...optIn.flood, lights: [...prevOpt.flood.lights, ...optIn.flood.lights] };
  mat.userData.nightOpt = opt;
  if (!('nightBaseCompile' in mat.userData)) {
    mat.userData.nightBaseCompile = mat.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile ? mat.onBeforeCompile : null;
    mat.userData.nightBaseKey = mat.customProgramCacheKey !== THREE.Material.prototype.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : null;
  }
  const u = { uNight: shared.uNight, uTime: shared.uTime };
  const defs = [];
  let key = 'night';
  if (opt.flood) {
    const n = opt.flood.lights.length;
    u.uFloodPos = { value: opt.flood.lights.map((l) => l.pos.clone()) };
    u.uFloodDir = { value: opt.flood.lights.map((l) => new THREE.Vector4(l.dir.x, l.dir.y, l.dir.z, l.cos ?? -1)) };
    u.uFloodCol = { value: opt.flood.lights.map((l) => new THREE.Vector3(l.color.r, l.color.g, l.color.b)) };
    u.uFloodScale = { value: opt.flood.scale ?? 1 };
    defs.push(`#define FLOOD_N ${n}`); key += ':f' + n;
  }
  if (opt.emissiveNight) { u.uEmissiveNight = { value: opt.emissiveNight }; defs.push('#define EMISSIVE_NIGHT'); key += ':e'; }
  if (opt.pools) {
    const p = opt.pools;
    u.uPool = { value: new THREE.Vector4(p.spacing, p.offset || 0, p.radius || 12, p.across?.[0] ?? 0) };
    u.uPoolB = { value: new THREE.Vector2(p.across?.[1] ?? 1, p.falloff ?? 0.25) };
    u.uPoolCol = { value: new THREE.Vector3(p.color.r, p.color.g, p.color.b) };
    defs.push('#define ROAD_POOLS'); key += ':p';
  }
  if (opt.led) { u.uLed = { value: opt.ledIntensity ?? 0.8 }; defs.push(`#define LED_${opt.led.toUpperCase()}`); key += ':l' + opt.led; }
  if (opt.thin) { defs.push('#define THIN_CYL'); if (opt.thinDither) defs.push('#define THIN_DITHER'); u.uThinMinPx = { value: opt.thinMinPx ?? 0.9 }; u.uThinGamma = { value: opt.thinGamma ?? 0.6 }; u.uResolution = shared.uResolution; key += ':t' + (opt.thinDither ? 'd' : ''); }
  const prev = mat.userData.nightBaseCompile;
  mat.userData.nightUniforms = u;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    Object.assign(sh.uniforms, u);
    const head = `${defs.join('\n')}\nuniform float uNight; uniform float uTime;\n`;
    sh.vertexShader = head + VERT_PARS + sh.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT_THIN)
      .replace('#include <project_vertex>', '#include <project_vertex>\n' + VERT_WP);
    sh.fragmentShader = head + FRAG_PARS + sh.fragmentShader
      .replace('#include <alphatest_fragment>', FRAG_ALPHA + '\n#include <alphatest_fragment>')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + FRAG_EMISSIVE);
  };
  const baseKey = mat.userData.nightBaseKey;
  mat.customProgramCacheKey = () => (baseKey ? baseKey() : '') + key;
  if (opt.thin && !opt.thinDither) mat.alphaToCoverage = true;
  mat.needsUpdate = true;
  return u;
}

const VERT_PARS = /* glsl */ `
varying vec3 vNightWP;
varying vec2 vNightUv;
#ifdef THIN_CYL
uniform float uThinMinPx; uniform float uThinGamma; uniform vec2 uResolution;
varying float vThinAlpha;
#endif
`;
const VERT_THIN = /* glsl */ `
vNightUv = uv;
#ifdef THIN_CYL
{
  mat4 mI = modelMatrix;
  #ifdef USE_INSTANCING
  mI = modelMatrix * instanceMatrix;
  #endif
  vec4 axisV = viewMatrix * (mI * vec4(0.0, position.y, 0.0, 1.0));
  float depth = max(-axisV.z, 0.05);
  float mpp = depth * 2.0 / (projectionMatrix[1][1] * max(uResolution.y, 1.0));
  float rW = length((mI * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
  float k = max(1.0, uThinMinPx * mpp / max(rW, 1e-4));
  transformed.xz *= k;
  vThinAlpha = pow(1.0 / k, uThinGamma);   // < 1 exponent: thin lines keep more visual weight than their true area
}
#endif
`;
const VERT_WP = /* glsl */ `
{
  vec4 nwp = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
  nwp = instanceMatrix * nwp;
  #endif
  vNightWP = (modelMatrix * nwp).xyz;
}
`;
const FRAG_PARS = /* glsl */ `
varying vec3 vNightWP;
varying vec2 vNightUv;
#ifdef THIN_CYL
varying float vThinAlpha;
#endif
#ifdef FLOOD_N
uniform vec3 uFloodPos[FLOOD_N]; uniform vec4 uFloodDir[FLOOD_N]; uniform vec3 uFloodCol[FLOOD_N]; uniform float uFloodScale;
#endif
#ifdef EMISSIVE_NIGHT
uniform float uEmissiveNight;
#endif
#ifdef ROAD_POOLS
uniform vec4 uPool; uniform vec2 uPoolB; uniform vec3 uPoolCol;
#endif
#if defined(LED_SALESFORCE) || defined(LED_BAYLIGHTS)
uniform float uLed;
float nHash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float nNoise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 w = f * f * (3.0 - 2.0 * f);
  return mix(mix(nHash(i), nHash(i + vec2(1, 0)), w.x), mix(nHash(i + vec2(0, 1)), nHash(i + vec2(1, 1)), w.x), w.y); }
#endif
`;
const FRAG_ALPHA = /* glsl */ `
#ifdef THIN_CYL
  diffuseColor.a *= vThinAlpha;
  #ifdef THIN_DITHER
  if (diffuseColor.a < fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))) discard;
  diffuseColor.a = 1.0;
  #endif
#endif
`;
const FRAG_EMISSIVE = /* glsl */ `
{
  float nightK = ${NIGHT_GATE};
  #ifdef EMISSIVE_NIGHT
  totalEmissiveRadiance *= uEmissiveNight * nightK;
  #endif
  #ifdef FLOOD_N
  if (nightK > 0.0) {
    vec3 wN = normalize(inverseTransformDirection(normal, viewMatrix));
    vec3 fl = vec3(0.0);
    for (int i = 0; i < FLOOD_N; i++) {
      vec3 L = uFloodPos[i] - vNightWP; float d2 = max(dot(L, L), 1.0); L *= inversesqrt(d2);
      float cone = smoothstep(uFloodDir[i].w, uFloodDir[i].w + 0.08, dot(-L, uFloodDir[i].xyz));
      fl += uFloodCol[i] * (max(dot(wN, L), 0.0) * 0.85 + 0.15) * cone / d2;
    }
    totalEmissiveRadiance += diffuseColor.rgb * fl * uFloodScale * nightK;
  }
  #endif
  #ifdef ROAD_POOLS
  if (nightK > 0.0) {
    float su = mod(vNightUv.y - uPool.y, uPool.x); float du = min(su, uPool.x - su);
    float along = exp(-du * du / (uPool.z * uPool.z));
    float v = vNightUv.x; float across = smoothstep(uPool.w - uPoolB.y, uPool.w, v) * (1.0 - smoothstep(uPoolB.x, uPoolB.x + uPoolB.y, v));
    totalEmissiveRadiance += diffuseColor.rgb * uPoolCol * (0.25 + along) * across * nightK;
  }
  #endif
  #ifdef LED_SALESFORCE
  if (nightK > 0.0) {
    // "Day for Night" (Jim Campbell): low-res moving figures / clouds on an LED lattice.
    vec2 p = vNightUv * vec2(1.0, 1.0);
    float cells = step(0.55, fract(p.x * 1.8)) * step(0.5, fract(p.y * 1.2));
    float fig = smoothstep(0.55, 0.75, nNoise(vec2(p.x * 0.09 + uTime * 0.05, p.y * 0.05 - uTime * 0.02)) + 0.35 * nNoise(p * 0.3 + uTime * 0.2));
    totalEmissiveRadiance += vec3(0.95, 0.97, 1.0) * uLed * (0.15 + 0.85 * fig) * (0.35 + 0.65 * cells) * nightK;
  }
  #endif
  #ifdef LED_BAYLIGHTS
  if (nightK > 0.0) {
    // The Bay Lights (Leo Villareal): white LEDs on the vertical cables, slow waves and sparkles.
    float x = vNightWP.x * 0.6 - vNightWP.z * 0.5; float y = vNightWP.y;
    float w1 = 0.5 + 0.5 * sin(x * 0.01 - uTime * 0.35 + sin(y * 0.02 + uTime * 0.2) * 2.0);
    float w2 = smoothstep(0.6, 1.0, nNoise(vec2(x * 0.004 + uTime * 0.12, y * 0.02 - uTime * 0.05)));
    float sp = step(0.985, nNoise(vec2(floor(x * 0.5), floor(y * 1.5) + floor(uTime * 8.0))));
    totalEmissiveRadiance += vec3(0.92, 0.95, 1.0) * uLed * (0.05 + 0.6 * w1 * w1 + 0.8 * w2 + 1.5 * sp) * nightK;
  }
  #endif
}
`;

// ------------------------------------------------------------------------------------------------ library
/** Shared landmark materials (created once per engine). */
export class MaterialLib {
  constructor(engine) {
    this.engine = engine; this.shared = engine.sharedUniforms; this.cache = new Map();
    this.maxAniso = Math.min(8, engine.renderer.capabilities.getMaxAnisotropy?.() || 1);
    this.thinDither = !(engine.settings?.get('msaa') > 0);
  }
  std(key, params, extra) {
    if (this.cache.has(key)) return this.cache.get(key);
    const m = new THREE.MeshStandardMaterial(params);
    m.name = 'E:' + key;
    if (extra) extra(m);
    this.cache.set(key, m);
    return m;
  }
  /** Painted steel with plate/rivet detail. */
  paint(key, color, { roughness = 0.6, metalness = 0.0, detail = true, repeat = 0.25 } = {}) {
    return this.std('paint:' + key, { color: new THREE.Color(color), roughness, metalness }, (m) => {
      if (detail) {
        m.map = grungeTexture('steel').clone(); m.map.repeat.set(repeat, repeat); m.map.needsUpdate = true; m.map.anisotropy = this.maxAniso;
        m.normalMap = plateNormalTexture().clone(); m.normalMap.repeat.set(repeat, repeat); m.normalMap.needsUpdate = true;
        m.normalScale.set(0.6, 0.6);
      }
    });
  }
  concrete(key = 'concrete', color = '#b9b3a7', { roughness = 0.92, repeat = 0.12 } = {}) {
    return this.std('concrete:' + key, { color: new THREE.Color(color), roughness, metalness: 0 }, (m) => {
      m.map = grungeTexture('concrete').clone(); m.map.repeat.set(repeat, repeat); m.map.needsUpdate = true; m.map.anisotropy = this.maxAniso;
    });
  }
  /** Road with markings: UV x = 0..1 across (as produced by GeoBuilder.sweep with uScale = 1/width), y = metres along. */
  road(key, spec, pools) {
    return this.std('road:' + key, { color: 0xffffff, roughness: 0.88, metalness: 0 }, (m) => {
      m.map = roadTexture(spec).clone(); m.map.repeat.set(1, 1 / spec.period); m.map.needsUpdate = true; m.map.anisotropy = this.maxAniso;
      if (pools) patchNight(m, this.shared, { pools });
    });
  }
  /** Thin cylinders (cables, suspenders): min pixel width + coverage alpha. */
  thin(key, color, { roughness = 0.5, metalness = 0.0, minPx = 0.9, gamma = 0.6 } = {}) {
    return this.std('thin:' + key, { color: new THREE.Color(color), roughness, metalness }, (m) => {
      patchNight(m, this.shared, { thin: true, thinDither: this.thinDither, thinMinPx: minPx, thinGamma: gamma });
    });
  }
  plain(key, color, roughness = 0.8, metalness = 0) { return this.std('plain:' + key, { color: new THREE.Color(color), roughness, metalness }); }
}

/** Shared instanced geometry: unit cylinder along +Y from 0..1, radius 1. */
let _unitCyl = null;
export function unitCylinder(seg = 8) {
  if (_unitCyl && _unitCyl.seg === seg) return _unitCyl.g;
  const g = new THREE.CylinderGeometry(1, 1, 1, seg, 1, true); g.translate(0, 0.5, 0);
  _unitCyl = { g, seg };
  return g;
}

const _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _d = new THREE.Vector3(), _Y = new THREE.Vector3(0, 1, 0);
/** Matrix for a unit cylinder from a to b with radius r. */
export function cylMatrix(a, b, r, out = new THREE.Matrix4()) {
  _d.subVectors(b, a); const len = _d.length();
  _q.setFromUnitVectors(_Y, _d.divideScalar(len || 1));
  _s.set(r, len, r);
  return out.compose(a, _q, _s);
}
