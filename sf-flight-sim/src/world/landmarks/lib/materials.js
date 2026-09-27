// Materials + procedural textures for the landmarks.
//
// All materials are MeshStandardMaterial / MeshPhysicalMaterial so sun light, shadows and IBL
// (scene.environment) apply. `enhance()` chains an onBeforeCompile that adds:
//   * vLmW / vLmN varyings (world position / normal, instancing aware)
//   * macro colour variation (world-space fbm) + height grime, to break up tiling and CG flatness
//   * night floodlighting (emissive gradient driven by sharedUniforms.uNight)
//   * arbitrary extra GLSL (facades, LED art, beacons) supplied by the landmark modules
// Textures are generated once with canvas 2D (no network), UVs are in meters (see geom.js).
import * as THREE from 'three';
import { sharedUniforms } from '../../../core/env.js';
import { GLSL_NOISE } from '../../../core/glsl.js';

// ------------------------------------------------------------------------------------ noise (CPU)
function hash2(x, y, seed) {
  let h = (x * 374761393 + y * 668265263 + seed * 144269504) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x, y, seed, period) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const P = period || 1 << 30;
  const w = (a) => ((a % P) + P) % P;
  const a = hash2(w(xi), w(yi), seed), b = hash2(w(xi + 1), w(yi), seed), c = hash2(w(xi), w(yi + 1), seed), d = hash2(w(xi + 1), w(yi + 1), seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
/** Tileable fbm: x,y in [0, period) cells for octave 0. */
function fbm(x, y, seed, period, oct = 4) {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { s += a * vnoise(x * f, y * f, seed + i * 17, period * f); f *= 2; a *= 0.5; }
  return s / (1 - Math.pow(0.5, oct));
}

function canvas(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}

function toTexture(cnv, { srgb = true, repeat = 1, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(cnv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = aniso;
  if (repeat !== 1) t.repeat.set(repeat, repeat);
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** Normal map (tangent space, NoColorSpace) from a height array. strength: slope scale. */
function normalFromHeight(H, w, h, strength) {
  const cnv = canvas(w, h), ctx = cnv.getContext('2d'), img = ctx.createImageData(w, h), d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const hl = H[y * w + ((x - 1 + w) % w)], hr = H[y * w + ((x + 1) % w)];
    const hu = H[((y - 1 + h) % h) * w + x], hd = H[((y + 1) % h) * w + x];
    let nx = (hl - hr) * strength, ny = (hd - hu) * strength, nz = 1; // canvas y down == uv v down? (flipY handled by three)
    const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const i = (y * w + x) * 4; d[i] = (nx * 0.5 + 0.5) * 255; d[i + 1] = (ny * 0.5 + 0.5) * 255; d[i + 2] = nz * 255; d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return cnv;
}

// --------------------------------------------------------------------------- texture generators
const TEX = {};

/** Painted riveted steel plates. Tile = 4 m. Returns { map, roughnessMap, normalMap }. */
export function paintTextures() {
  if (TEX.paint) return TEX.paint;
  const W = 256, S = W / 4; // 64 px per meter
  const H = new Float32Array(W * W);
  const cA = canvas(W, W), aCtx = cA.getContext('2d'), aImg = aCtx.createImageData(W, W);
  const cR = canvas(W, W), rCtx = cR.getContext('2d'), rImg = rCtx.createImageData(W, W);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const row = Math.floor(y / S);                         // 1 m tall plates
    const off = (row % 2) * (S * 1.0);                     // staggered 2 m wide plates
    const px = (x + off) % (2 * S), py = y % S;
    const seam = Math.min(px, 2 * S - px, py, S - py);     // distance to plate edge (px)
    let h = seam < 1.2 ? -1 : 0;
    // rivet rows 6 px inside the seams, every 7 px
    const rv = (Math.abs(py - 5) < 1.6 || Math.abs(py - (S - 5)) < 1.6) && ((x % 7) < 2) ? 0.7 : 0;
    const rvv = (Math.abs(px - 5) < 1.6 || Math.abs(px - (2 * S - 5)) < 1.6) && ((y % 7) < 2) ? 0.7 : 0;
    h += Math.max(rv, rvv);
    const n1 = fbm(x / 64, y / 64, 3, 4), n2 = fbm(x / 16, y / 16, 7, 16, 3);
    h += (n2 - 0.5) * 0.25;                                 // orange-peel paint
    H[y * W + x] = h;
    const streak = fbm(x / 6, y / 90, 11, W / 6, 3);        // vertical rain streaks
    let alb = 0.94 + (n1 - 0.5) * 0.10 - Math.max(0, streak - 0.55) * 0.18 + (seam < 1.2 ? -0.10 : 0) + (n2 - 0.5) * 0.04;
    alb = Math.max(0.6, Math.min(1, alb));
    const i = (y * W + x) * 4;
    aImg.data[i] = aImg.data[i + 1] = aImg.data[i + 2] = alb * 255; aImg.data[i + 3] = 255;
    const rough = 0.52 + (n1 - 0.5) * 0.25 + Math.max(0, streak - 0.5) * 0.3 + (seam < 1.2 ? 0.15 : 0);
    rImg.data[i] = 255; rImg.data[i + 1] = Math.max(0, Math.min(1, rough)) * 255; rImg.data[i + 2] = 0; rImg.data[i + 3] = 255;
  }
  aCtx.putImageData(aImg, 0, 0); rCtx.putImageData(rImg, 0, 0);
  const rep = 1 / 4;
  TEX.paint = {
    map: toTexture(cA, { repeat: rep }),
    roughnessMap: toTexture(cR, { srgb: false, repeat: rep }),
    normalMap: toTexture(normalFromHeight(H, W, W, 1.6), { srgb: false, repeat: rep }),
  };
  return TEX.paint;
}

/** Board-formed concrete. Tile = 6 m. */
export function concreteTextures() {
  if (TEX.concrete) return TEX.concrete;
  const W = 256, S = W / 6;
  const H = new Float32Array(W * W);
  const cA = canvas(W, W), ctx = cA.getContext('2d'), img = ctx.createImageData(W, W);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const n1 = fbm(x / 64, y / 64, 21, 4), n2 = fbm(x / 8, y / 8, 29, 32, 3), n3 = fbm(x / 20, y / 120, 33, W / 20, 3);
    const board = (y % Math.round(S * 1.2)) < 1 ? 1 : 0;     // formwork lines every 1.2 m
    const joint = (x % Math.round(S * 3)) < 1 ? 1 : 0;       // vertical joints every 3 m
    H[y * W + x] = -(board + joint) * 0.8 + (n2 - 0.5) * 0.35;
    let a = 0.92 + (n1 - 0.5) * 0.14 + (n2 - 0.5) * 0.06 - Math.max(0, n3 - 0.58) * 0.25 - (board + joint) * 0.08;
    a = Math.max(0.55, Math.min(1, a));
    const i = (y * W + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = a * 255; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  TEX.concrete = { map: toTexture(cA, { repeat: 1 / 6 }), normalMap: toTexture(normalFromHeight(H, W, W, 1.0), { srgb: false, repeat: 1 / 6 }) };
  return TEX.concrete;
}

/**
 * Asphalt road with lane markings. u = 0..1 across `width` meters (lanes evenly split),
 * v repeats every `period` meters (US 10 ft dash / 30 ft gap). Returns a texture (sRGB).
 */
export function roadTexture({ lanes = 6, width = 18.9, period = 12.19, median = true, edgeYellow = false, key = 'road' } = {}) {
  if (TEX[key]) return TEX[key];
  const W = 1024, Hh = 512, cnv = canvas(W, Hh), ctx = cnv.getContext('2d');
  const img = ctx.createImageData(W, Hh), d = img.data;
  const pxPerM = W / width, laneW = width / lanes;
  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
    const m = x / pxPerM, lanePos = (m % laneW) / laneW;
    const wear = Math.exp(-Math.pow((lanePos - 0.3) / 0.07, 2)) + Math.exp(-Math.pow((lanePos - 0.7) / 0.07, 2));
    const n = fbm(x / 32, y / 32, 41, W / 32, 3), sp = hash2(x, y, 5);
    let g = 0.24 + (n - 0.5) * 0.05 + (sp > 0.93 ? 0.06 : 0) - wear * 0.035 + Math.max(0, fbm(x / 90, y / 20, 45, W / 90, 2) - 0.6) * 0.1;
    const i = (y * W + x) * 4; d[i] = g * 255; d[i + 1] = g * 255; d[i + 2] = g * 262; d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const lineW = Math.max(2, 0.12 * pxPerM), dashL = (3.05 / period) * Hh;
  ctx.fillStyle = 'rgba(236,236,230,0.92)';
  for (let k = 1; k < lanes; k++) {
    if (median && k === lanes / 2) continue;
    const x = k * laneW * pxPerM;
    ctx.fillRect(x - lineW / 2, 0, lineW, dashL);
  }
  ctx.fillStyle = edgeYellow ? 'rgba(220,180,40,0.9)' : 'rgba(236,236,230,0.9)';
  ctx.fillRect(0.25 * pxPerM, 0, lineW, Hh);
  ctx.fillStyle = 'rgba(236,236,230,0.9)';
  ctx.fillRect(W - 0.25 * pxPerM - lineW, 0, lineW, Hh);
  const t = toTexture(cnv, { aniso: 16 });
  TEX[key] = t;
  return t;
}

/** Pedestrian railing alpha texture (vertical balusters + rails); 1 texture tile = 2 m x 1.3 m. */
export function railingTexture() {
  if (TEX.rail) return TEX.rail;
  const W = 128, Hh = 64, cnv = canvas(W, Hh), ctx = cnv.getContext('2d');
  ctx.clearRect(0, 0, W, Hh);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, W, 5); ctx.fillRect(0, Hh - 4, W, 4); ctx.fillRect(0, 10, W, 2);
  for (let x = 0; x < W; x += 6) ctx.fillRect(x, 0, 2, Hh);   // flat balusters every 9.4 cm
  ctx.fillRect(0, 0, 5, Hh);                                   // posts
  const t = toTexture(cnv, { srgb: false, aniso: 8 });
  t.repeat.set(0.5, 1 / 1.3);
  TEX.rail = t;
  return t;
}

// ------------------------------------------------------------------------------------ enhance()
const NOISE = GLSL_NOISE;

/**
 * Chain landmark shader features onto a built-in material.
 * opts: { key (cache key), macro: amount, macroScale, grime: {y0, y1, amount},
 *         flood: {color: [r,g,b], y0, y1, bottom, top}, emissiveNight: [r,g,b],
 *         uniforms, vertexPars, vertexMain, fragPars, fragDiffuse, fragRough, fragEmissive, fragEnd }
 */
export function enhance(mat, opts = {}) {
  const o = opts;
  const uni = {
    uNight: sharedUniforms.uNight, uTime: sharedUniforms.uTime, uCamPos: sharedUniforms.uCamPos,
    uLmMacro: { value: new THREE.Vector2(o.macro ?? 0.12, o.macroScale ?? 0.02) },
    uLmGrime: { value: new THREE.Vector3(o.grime?.y0 ?? 0, o.grime?.y1 ?? 0, o.grime?.amount ?? 0) },
    uLmFloodC: { value: new THREE.Vector3(...(o.flood?.color || [0, 0, 0])) },
    uLmFlood: { value: new THREE.Vector4(o.flood?.y0 ?? 0, o.flood?.y1 ?? 1, o.flood?.bottom ?? 1, o.flood?.top ?? 1) },
    uLmEmitN: { value: new THREE.Vector3(...(o.emissiveNight || [0, 0, 0])) },
    ...(o.uniforms || {}),
  };
  mat.userData.lmUniforms = uni;
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    if (prev && prev !== THREE.Material.prototype.onBeforeCompile) prev(shader, renderer);
    Object.assign(shader.uniforms, uni);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
varying vec3 vLmW;
varying vec3 vLmN;
${o.vertexPars || ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
{
  vec4 lmw = vec4(transformed, 1.0);
  vec3 lmn = objectNormal;
#ifdef USE_INSTANCING
  lmw = instanceMatrix * lmw; lmn = mat3(instanceMatrix) * lmn;
#endif
  lmw = modelMatrix * lmw; vLmW = lmw.xyz; vLmN = normalize(mat3(modelMatrix) * lmn);
}
${o.vertexMain || ''}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uNight; uniform float uTime; uniform vec3 uCamPos;
uniform vec2 uLmMacro; uniform vec3 uLmGrime; uniform vec3 uLmFloodC; uniform vec4 uLmFlood; uniform vec3 uLmEmitN;
varying vec3 vLmW;
varying vec3 vLmN;
${NOISE}
${o.fragPars || ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  // macro variation (breaks tiling / CG flatness) + grime toward the base
  float lmM = vnoise(vLmW.xz * uLmMacro.y + vLmW.y * uLmMacro.y * 0.6) * 0.65 + vnoise(vLmW.xz * uLmMacro.y * 4.1 + vLmW.y * 0.05) * 0.35;
  diffuseColor.rgb *= 1.0 + uLmMacro.x * (lmM - 0.5) * 2.0;
  if (uLmGrime.z > 0.0) diffuseColor.rgb *= 1.0 - uLmGrime.z * (1.0 - smoothstep(uLmGrime.x, uLmGrime.y, vLmW.y)) * (0.6 + 0.4 * lmM);
}
${o.fragDiffuse || ''}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
${o.fragRough || ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{
  float lmF = mix(uLmFlood.z, uLmFlood.w, smoothstep(uLmFlood.x, uLmFlood.y, vLmW.y));
  totalEmissiveRadiance += (uLmFloodC * lmF * diffuseColor.rgb * (0.75 + 0.25 * max(vLmN.y, 0.0)) + uLmEmitN) * uNight;
}
${o.fragEmissive || ''}`);
    if (o.fragEnd) shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `${o.fragEnd}\n#include <opaque_fragment>`);
  };
  const key = 'lm:' + (o.key || '') + ':' + (o.vertexMain ? 'v' : '') + (o.fragDiffuse ? 'd' : '') + (o.fragEmissive ? 'e' : '') + (o.fragEnd ? 'x' : '');
  mat.customProgramCacheKey = () => key;
  return mat;
}

// --------------------------------------------------------------------------------- material kit
/** Shared material kit (created once per landmarks system). */
export function createMaterialKit() {
  const paint = paintTextures(), conc = concreteTextures();
  const K = {};

  /** Painted steel (tint = sRGB hex). flood = night floodlight options. */
  K.paint = (hex, { rough = 1.0, metal = 0.0, flood = null, key = 'paint', grime = null, macro = 0.1, normalScale = 0.6, side = THREE.FrontSide } = {}) => {
    const m = new THREE.MeshStandardMaterial({
      color: new THREE.Color(hex), map: paint.map, roughnessMap: paint.roughnessMap, roughness: rough, metalness: metal,
      normalMap: paint.normalMap, normalScale: new THREE.Vector2(normalScale, normalScale), side,
    });
    return enhance(m, { key, flood, grime, macro, macroScale: 0.015 });
  };
  K.concrete = (hex = '#b9b5ab', { rough = 0.92, key = 'conc', grime = null, flood = null, macro = 0.14 } = {}) => {
    const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(hex), map: conc.map, normalMap: conc.normalMap, normalScale: new THREE.Vector2(0.5, 0.5), roughness: rough, metalness: 0 });
    return enhance(m, { key, grime, flood, macro, macroScale: 0.03 });
  };
  K.plain = (hex, { rough = 0.7, metal = 0, key = 'plain', emissiveNight = null, flood = null, side = THREE.FrontSide, macro = 0.06 } = {}) => {
    const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(hex), roughness: rough, metalness: metal, side });
    return enhance(m, { key, emissiveNight, flood, macro, macroScale: 0.05 });
  };
  return K;
}

/** Linear RGB triple from an sRGB hex (for emissive colours). */
export function lin(hex, scale = 1) {
  const c = new THREE.Color(hex);
  return [c.r * scale, c.g * scale, c.b * scale];
}

// ------------------------------------------------------------------------------ facade shader
/**
 * Window-grid facade on any flat-ish walls: facade coordinates come from the world position and
 * the (horizontal) world normal, so no UVs are needed. Windows fade to their average at distance,
 * a random fraction is lit at night.
 * o: { base (sRGB hex), rough, metal, center: [x, baseY, z], pitch: [colW, floorH],
 *      win: [marginX (0..0.5), v0, v1], lit: fraction, litColor: [r,g,b] (linear, x intensity),
 *      glass: sRGB hex, glassRough, glassMetal, yRange: [y0, y1], key, flood, extraDiffuse, extraEmissive }
 */
export function facadeMaterial(o) {
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(o.base || '#dcd8cf'), roughness: o.rough ?? 0.8, metalness: o.metal ?? 0, side: o.side || THREE.FrontSide });
  if (o.map) m.map = o.map;
  if (o.normalMap) { m.normalMap = o.normalMap; m.normalScale = new THREE.Vector2(0.5, 0.5); }
  const g = new THREE.Color(o.glass || '#1b2127');
  const uniforms = {
    uFacC: { value: new THREE.Vector3(...(o.center || [0, 0, 0])) },
    uFacP: { value: new THREE.Vector2(...(o.pitch || [1.8, 3.9])) },
    uFacW: { value: new THREE.Vector4(...(o.win || [0.2, 0.25, 0.85]), o.lit ?? 0.35) },
    uFacGlass: { value: new THREE.Vector3(g.r, g.g, g.b) },
    uFacLit: { value: new THREE.Vector3(...(o.litColor || [1.0, 0.78, 0.5])) },
    uFacR: { value: new THREE.Vector2(...(o.yRange || [-1e5, 1e5])) },
    uFacRough: { value: new THREE.Vector2(o.glassRough ?? 0.12, o.glassMetal ?? 0.0) },
    ...(o.uniforms || {}),
  };
  return enhance(m, {
    key: 'fac:' + (o.key || ''), macro: o.macro ?? 0.06, flood: o.flood, uniforms,
    fragPars: `uniform vec3 uFacC; uniform vec2 uFacP; uniform vec4 uFacW; uniform vec3 uFacGlass; uniform vec3 uFacLit; uniform vec2 uFacR; uniform vec2 uFacRough;
${o.fragPars || ''}`,
    fragDiffuse: `
vec2 fth = vec2(-vLmN.z, vLmN.x); float ftl = length(fth); fth = ftl > 1e-3 ? fth / ftl : vec2(1.0, 0.0);
float fu = dot(vLmW.xz - uFacC.xz, fth) / uFacP.x;
float fv = (vLmW.y - uFacC.y) / uFacP.y;
float fcol = floor(fu + 0.5), frow = floor(fv);
float cu = fu + 0.5 - fcol, cv = fv - frow;
float fwu = max(fwidth(fu), 1e-4), fwv = max(fwidth(fv), 1e-4);
float wx = smoothstep(uFacW.x - fwu, uFacW.x + fwu, cu) * smoothstep(uFacW.x - fwu, uFacW.x + fwu, 1.0 - cu);
float wy = smoothstep(uFacW.y - fwv, uFacW.y + fwv, cv) * (1.0 - smoothstep(uFacW.z - fwv, uFacW.z + fwv, cv));
float fwin = wx * wy;
float ffar = smoothstep(0.35, 0.9, max(fwu, fwv));
fwin = mix(fwin, (1.0 - 2.0 * uFacW.x) * (uFacW.z - uFacW.y), ffar);
fwin *= step(uFacR.x, vLmW.y) * step(vLmW.y, uFacR.y) * (1.0 - smoothstep(0.55, 0.7, abs(vLmN.y)));
float fh = hash12(vec2(fcol, frow) + uFacC.xz * 0.013);
diffuseColor.rgb = mix(diffuseColor.rgb, uFacGlass * (0.75 + 0.5 * fh), fwin);
${o.extraDiffuse || ''}`,
    fragRough: `roughnessFactor = mix(roughnessFactor, uFacRough.x, fwin); metalnessFactor = mix(metalnessFactor, uFacRough.y, fwin);`,
    fragEmissive: `{
  float flit = mix(step(1.0 - uFacW.w, fract(fh * 7.137 + 0.31)), uFacW.w, ffar);
  totalEmissiveRadiance += uFacLit * mix(0.55, 1.35, fract(fh * 13.71)) * fwin * flit * uNight;
}
${o.extraEmissive || ''}`,
    fragEnd: o.fragEnd,
  });
}
