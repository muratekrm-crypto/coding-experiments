// Terrain: a height grid shared by rendering, physics and object placement; distance-LOD tiles built on demand;
// and a ground shader that colours the land from the land-use map at any altitude and adds tiling-free detail up close.
import * as THREE from 'three';
import { scene, MAX_ANISO } from '../core/engine.js';
import { reg } from '../core/materials.js';
import { bakeArray, bake2D } from '../render/textures.js';
import { VALLEY, WORLD_HALF, terrainHeight } from './layout.js';
import { LAND } from './landuse.js';

/* ---------------- height grid ---------------- */
export const HG = { n: 1024, x0: VALLEY.cx - WORLD_HALF, z0: VALLEY.cz - WORLD_HALF, size: WORLD_HALF * 2, cell: 0, h: null };
HG.cell = HG.size / (HG.n - 1);
export function buildHeightGrid() {
  const n = HG.n, h = new Float32Array(n * n);
  for (let j = 0; j < n; j++) { const z = HG.z0 + j * HG.cell; for (let i = 0; i < n; i++) h[j * n + i] = terrainHeight(HG.x0 + i * HG.cell, z); }
  HG.h = h;
}
/** bilinear height at a world position (the same surface the terrain mesh is built from) */
export function heightAt(x, z) {
  const n = HG.n, fx = (x - HG.x0) / HG.cell, fz = (z - HG.z0) / HG.cell;
  if (fx < 0 || fz < 0 || fx >= n - 1 || fz >= n - 1) return 0;
  const i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j, h = HG.h, k = j * n + i;
  return (h[k] * (1 - tx) + h[k + 1] * tx) * (1 - tz) + (h[k + n] * (1 - tx) + h[k + n + 1] * tx) * tz;
}
export function normalAt(x, z, out = new THREE.Vector3()) {
  const e = HG.cell * 0.5;
  return out.set(heightAt(x - e, z) - heightAt(x + e, z), 2 * e, heightAt(x, z - e) - heightAt(x, z + e)).normalize();
}

/* ---------------- detail textures (baked): 0 grass, 1 meadow, 2 wheat rows, 3 green crop rows, 4 plough, 5 forest floor, 6 rock, 7 snow, 8 sand ---------------- */
const DETAIL_GLSL = /* glsl */`
uniform float uMode;
float hL(vec2 p, int L) {
  if (L == 0) return fbmP(p * 64., 64., 5) * .6 + (1. - worleyP(p * 90., 90.)) * .4;
  if (L == 1) return fbmP(p * 48., 48., 5) * .7 + (1. - worleyP(p * 60., 60.)) * .3;
  if (L == 2) { float r = .5 + .5 * sin(p.y * 6.2831 * 34. + fbmP(p * 20., 20., 3) * 2.); return r * .6 + fbmP(p * 128., 128., 3) * .4; }
  if (L == 3) { float r = .5 + .5 * cos(p.y * 6.2831 * 11.); float plant = smoothstep(.35, .9, r) * (.6 + .4 * fbmP(p * vec2(96., 24.), 24., 3)); return plant; }
  if (L == 4) { float r = .5 + .5 * sin(p.y * 6.2831 * 26. + fbmP(p * 8., 8., 3) * 3.); return r * .55 + (1. - worleyP(p * 40., 40.)) * .45; }
  if (L == 5) return fbmP(p * 32., 32., 6) * .6 + (1. - worleyP(p * 24., 24.)) * .4;
  if (L == 6) { vec2 w = worley2P(p * 6., 6.); float crack = smoothstep(.0, .08, w.y - w.x); return fbmP(p * 12., 12., 6) * .7 * crack + .3 * crack; }
  if (L == 7) return fbmP(p * 10., 10., 5) * .8 + fbmP(p * 80., 80., 3) * .2;
  if (L == 9) { vec2 w = worley2P(p * 9., 9.); float crown = 1. - smoothstep(.0, .62, w.x); return crown * .8 + fbmP(p * 64., 64., 3) * .2; }
  return fbmP(p * 40., 40., 4) * .5 + (1. - worleyP(p * 120., 120.)) * .5;
}
vec3 aL(vec2 p, int L) {
  float n = fbmP(p * 16., 16., 5), m = fbmP(p * 128., 128., 3), hh = hL(p, L);
  if (L == 0) return mix(vec3(.045, .075, .018), vec3(.13, .2, .045), hh) * (.85 + .3 * n);
  if (L == 1) { vec3 c = mix(vec3(.07, .09, .025), vec3(.19, .2, .06), hh); c = mix(c, vec3(.3, .26, .1), smoothstep(.55, .75, n) * .6);
    float fl = step(.965, h21(floor(p * 420.))); c = mix(c, mix(vec3(.9, .85, .4), vec3(.6, .45, .75), h21(floor(p * 420.) + 3.)), fl * .8); return c; }
  if (L == 2) return mix(vec3(.2, .14, .05), vec3(.5, .38, .14), hh) * (.85 + .3 * m);
  if (L == 3) return mix(vec3(.08, .055, .03), vec3(.06, .13, .025), hL(p, L)) * (.85 + .3 * m);
  if (L == 4) return mix(vec3(.06, .04, .025), vec3(.16, .11, .07), hh) * (.85 + .3 * n);
  if (L == 5) { vec3 c = mix(vec3(.025, .02, .012), vec3(.09, .07, .035), hh); return mix(c, vec3(.05, .07, .02), smoothstep(.5, .8, n) * .5); }
  if (L == 6) return mix(vec3(.08, .075, .07), vec3(.3, .29, .27), hh) * mix(vec3(1.), vec3(1.05, 1., .85), smoothstep(.6, .8, m));
  if (L == 7) return mix(vec3(.62, .66, .74), vec3(.9, .92, .95), hh);
  if (L == 9) { float t = h21(floor(worley2P(p * 9., 9.).x * 0. + p * 9.)); return mix(vec3(.006, .012, .004), mix(vec3(.035, .06, .018), vec3(.06, .075, .025), t), hh); }
  return mix(vec3(.2, .17, .12), vec3(.42, .37, .28), hh) * (.85 + .3 * m);
}
vec4 bake(vec2 uv) {
  int L = int(uLayer + .5);
  if (uMode < .5) return vec4(aL(uv, L), 1.);
  float e = 1. / 512., s = (L == 6 ? 5. : L == 7 ? 1.4 : 3.);
  float dx = hL(uv + vec2(e, 0.), L) - hL(uv - vec2(e, 0.), L), dy = hL(uv + vec2(0., e), L) - hL(uv - vec2(0., e), L);
  vec3 n = normalize(vec3(-dx * s, -dy * s, 1.));
  float rough = L == 7 ? .55 : L == 6 ? .82 : .93;
  return vec4(n * .5 + .5, rough);
}`;
export const DETAIL_MEANS = [[.09, .14, .032], [.13, .15, .045], [.36, .27, .1], [.07, .1, .03], [.11, .075, .045], [.055, .045, .025], [.19, .18, .17], [.78, .81, .86], [.31, .27, .2], [.03, .05, .015]];

/* ---------------- ground material ---------------- */
let groundMat = null;
function makeGroundMaterial() {
  const detD = bakeArray(1024, 10, DETAIL_GLSL, { srgb: true, uniforms: { uMode: { value: 0 } } });
  const detN = bakeArray(512, 10, DETAIL_GLSL, { uniforms: { uMode: { value: 1 } } });
  const macro = bake2D(512, `vec4 bake(vec2 uv){ return vec4(fbmP(uv*6., 6., 6), fbmP(uv*23.+7., 23., 4), fbmP(uv*3.+2., 3., 3), 1.); }`, { readback: true });
  MACRO.px = macro.userData.pixels; MACRO.n = macro.userData.size;
  const land = new THREE.CanvasTexture(LAND.colorCanvas); land.colorSpace = THREE.SRGBColorSpace; land.flipY = false; land.anisotropy = MAX_ANISO; land.generateMipmaps = true;
  const cls = new THREE.CanvasTexture(LAND.classCanvas); cls.colorSpace = THREE.NoColorSpace; cls.flipY = false; cls.magFilter = THREE.NearestFilter; cls.minFilter = THREE.NearestFilter; cls.generateMipmaps = false;
  const U = {
    uLand: { value: land }, uClass: { value: cls }, uDetD: { value: detD }, uDetN: { value: detN }, uMacro: { value: macro },
    uLandRect: { value: new THREE.Vector4(LAND.x0, LAND.z0, LAND.size, LAND.px) },
    uMeans: { value: DETAIL_MEANS.map(c => new THREE.Vector3(...c)) },
  };
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0 });
  m.name = 'ground'; m.userData.U = U;
  reg(m, sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGP; varying vec3 vGN;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvGP = (modelMatrix * vec4(transformed, 1.0)).xyz; vGN = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vGP; varying vec3 vGN;
uniform sampler2D uLand, uClass, uMacro; uniform mediump sampler2DArray uDetD, uDetN;
uniform vec4 uLandRect; uniform vec3 uMeans[10];
vec2 rot2(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }`)
      .replace('#include <map_fragment>', `
vec3 gN = normalize(vGN); vec2 wp = vGP.xz;
float camD = length(vGP - cameraPosition);
vec2 luv = (wp - uLandRect.xy) / uLandRect.z;
float inside = step(0., luv.x) * step(luv.x, 1.) * step(0., luv.y) * step(luv.y, 1.);
float edge = inside * smoothstep(0., .035, min(min(luv.x, 1. - luv.x), min(luv.y, 1. - luv.y)));
vec3 landCol = texture2D(uLand, luv).rgb;
vec4 cl = texture2D(uClass, luv);
int surf = int(cl.b * 255. / 28. + .5); float ang = cl.g * PI; float forest = cl.r;
// detail layer for this surface
int L = forest > .5 ? 9 : surf == 1 ? 2 : surf == 2 ? 3 : surf == 3 ? 4 : surf == 4 ? 2 : surf == 6 ? 8 : surf == 8 ? 0 : surf == 5 ? 8 : 1;
bool rows = (L == 2 || L == 3 || L == 4);
vec2 dA = rows ? rot2(wp, -ang) / 7. : L == 9 ? wp / 26. : wp / 7.;
vec2 dB = rot2(wp, 0.61) / 31.;
vec4 ta = texture(uDetD, vec3(dA, float(L))), tb = texture(uDetD, vec3(dB, float(L)));
vec3 det = (rows || L == 9) ? ta.rgb : mix(ta.rgb, tb.rgb, .38);
vec3 dmod = det / uMeans[L];
vec3 mac = texture2D(uMacro, wp / 2400.).rgb;
float fade = 1. - smoothstep(L == 9 ? 4000. : 1500., L == 9 ? 14000. : 6000., camD);
vec3 valley = landCol * mix(vec3(1.), dmod, fade * .85) * (.9 + .2 * mac.r);
if (!rows && L != 9) valley *= .86 + .28 * texture2D(uMacro, wp / 330.).g;          // patchiness within meadows
if (surf == 8) { float sw = max(fwidth(wp.y) * .5, .01), st = (floor((wp.y + sw) / 24.) * 12. + min(mod(wp.y + sw, 24.), 12.) - floor((wp.y - sw) / 24.) * 12. - min(mod(wp.y - sw, 24.), 12.)) / (2. * sw);
  valley *= .95 + .07 * st; }                                                       // mowing stripes along the runway
// mountains: grass / rock / snow by altitude and slope
float hgt = vGP.y, slope = 1. - gN.y;
float snowLine = 2250. + (mac.g - .5) * 700.;
float rockF = max(smoothstep(.2, .38, slope + (mac.b - .5) * .2) * smoothstep(60., 260., hgt), smoothstep(1700., 2300., hgt + (mac.g - .5) * 500.) * .85);
float snowF = smoothstep(snowLine - 120., snowLine + 120., hgt) * (1. - smoothstep(.38, .6, slope));
vec3 grassM = texture(uDetD, vec3(wp / 9., 0.)).rgb * (.8 + .4 * mac.r);
vec3 rockM = mix(texture(uDetD, vec3(wp / 23., 6.)).rgb, texture(uDetD, vec3(rot2(wp, 1.1) / 97., 6.)).rgb, .45);
vec3 snowM = texture(uDetD, vec3(wp / 17., 7.)).rgb;
// conifer forest on the lower mountain slopes, alpine meadow above, rock on steep ground, snow on top
float forestM = smoothstep(.45, .6, mac.r + mac.g * .3) * (1. - smoothstep(1300., 1650., hgt + (mac.b - .5) * 300.)) * smoothstep(90., 220., hgt) * (1. - smoothstep(.5, .7, slope));
vec3 conifer = texture(uDetD, vec3(wp / 19., 5.)).rgb * vec3(.55, 1.05, .6) * 1.25;
vec3 alpine = mix(grassM, grassM * vec3(1.25, 1.05, .7), smoothstep(900., 1600., hgt));
vec3 mount = mix(mix(mix(alpine, conifer, forestM), rockM, rockF), snowM, snowF);
float mountF = max(1. - edge, smoothstep(140., 420., hgt));
diffuseColor.rgb = mix(valley, mount, mountF);
int NL = mountF > .5 ? (snowF > .5 ? 7 : rockF > .5 ? 6 : 0) : L;
vec2 nUV = mountF > .5 ? wp / (NL == 6 ? 23. : NL == 7 ? 17. : 9.) : dA;
vec4 dn = texture(uDetN, vec3(nUV, float(NL)));
float gRough = dn.a;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
      .replace('#include <normal_fragment_maps>', `{
  vec3 T = normalize(vec3(1., 0., 0.) - gN * gN.x), B = normalize(cross(T, gN));
  vec3 tn = dn.xyz * 2. - 1.; if (rows && mountF < .5) tn.xy = rot2(tn.xy, ang);
  tn.xy *= 1.1 * fade;
  vec3 wn = normalize(T * tn.x + B * tn.y + gN * tn.z);
  normal = normalize((viewMatrix * vec4(wn, 0.)).xyz);
}`);
  }, 'ground');
  return m;
}

/* CPU copy of the macro-variation texture, so object placement (mountain forests) matches what the ground shader paints */
export const MACRO = { px: null, n: 512 };
function macroAt(x, z, out) {
  const n = MACRO.n, fx = (x / 2400) * n - 0.5, fz = (z / 2400) * n - 0.5, i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j;
  for (let c = 0; c < 3; c++) {
    const P = (a, b) => MACRO.px[((((b % n) + n) % n) * n + (((a % n) + n) % n)) * 4 + c] / 255;
    out[c] = (P(i, j) * (1 - tx) + P(i + 1, j) * tx) * (1 - tz) + (P(i, j + 1) * (1 - tx) + P(i + 1, j + 1) * tx) * tz;
  }
  return out;
}
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const _m = [0, 0, 0], _n = new THREE.Vector3();
/** 0..1: how much conifer forest the ground shader paints on the mountains here (0 in the valley) */
export function mountainForest(x, z) {
  if (!MACRO.px) return 0;
  const h = heightAt(x, z); if (h < 250) return 0;
  const luv = [(x - LAND.x0) / LAND.size, (z - LAND.z0) / LAND.size];
  const edge = (luv[0] < 0 || luv[0] > 1 || luv[1] < 0 || luv[1] > 1) ? 0 : sstep(0, 0.035, Math.min(luv[0], 1 - luv[0], luv[1], 1 - luv[1]));
  if (Math.max(1 - edge, sstep(140, 420, h)) < 0.5) return 0;
  normalAt(x, z, _n); const slope = 1 - _n.y, m = macroAt(x, z, _m);
  return sstep(0.45, 0.6, m[0] + m[1] * 0.3) * (1 - sstep(1300, 1650, h + (m[2] - 0.5) * 300)) * sstep(90, 220, h) * (1 - sstep(0.5, 0.7, slope));
}

/* ---------------- LOD tiles ---------------- */
const TILES = 24, TILE = HG.size / TILES, RES = [128, 64, 32, 16, 8], RANGE = [3200, 8500, 18000, 34000, Infinity];
const tiles = [];
function buildTileGeometry(tx, tz, lod) {
  const q = RES[lod], n = q + 1, step = TILE / q, cx = HG.x0 + (tx + 0.5) * TILE, cz = HG.z0 + (tz + 0.5) * TILE;
  const skirt = 4 * n, verts = n * n + skirt;
  const pos = new Float32Array(verts * 3), nrm = new Float32Array(verts * 3), idx = [];
  const nv = new THREE.Vector3();
  const put = (k, x, z, dy) => { const y = heightAt(x, z); normalAt(x, z, nv); pos[k * 3] = x - cx; pos[k * 3 + 1] = y - dy; pos[k * 3 + 2] = z - cz; nrm[k * 3] = nv.x; nrm[k * 3 + 1] = nv.y; nrm[k * 3 + 2] = nv.z; };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) put(j * n + i, cx - TILE / 2 + i * step, cz - TILE / 2 + j * step, 0);
  for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; idx.push(a, c, b, b, c, d); }
  // skirts hide cracks between neighbouring tiles of different detail
  const depth = step * 0.6 + 20; let k = n * n;
  const edges = [[0, 0, 1, 0], [n - 1, 0, 0, 1], [n - 1, n - 1, -1, 0], [0, n - 1, 0, -1]];
  for (const [si, sj, di, dj] of edges) {
    const base = k;
    for (let s = 0; s < n; s++) { const i = si + di * s, j = sj + dj * s; put(k++, cx - TILE / 2 + i * step, cz - TILE / 2 + j * step, depth); }
    for (let s = 0; s < n - 1; s++) { const i = si + di * s, j = sj + dj * s, a = j * n + i, b = (sj + dj * (s + 1)) * n + (si + di * (s + 1)), sa = base + s, sb = base + s + 1; idx.push(a, b, sa, b, sb, sa); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setIndex(idx); g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}
export function buildTerrain() {
  groundMat = makeGroundMaterial();
  for (let tz = 0; tz < TILES; tz++) for (let tx = 0; tx < TILES; tx++) {
    const t = { tx, tz, cx: HG.x0 + (tx + 0.5) * TILE, cz: HG.z0 + (tz + 0.5) * TILE, geos: [], mesh: null, lod: -1 };
    t.mesh = new THREE.Mesh(buildTileGeometry(tx, tz, 4), groundMat); t.geos[4] = t.mesh.geometry; t.lod = 4;
    t.mesh.position.set(t.cx, 0, t.cz); t.mesh.receiveShadow = true; t.mesh.castShadow = false; t.mesh.matrixAutoUpdate = false; t.mesh.updateMatrix();
    t.mesh.name = 'terrain'; scene.add(t.mesh); tiles.push(t);
  }
  return groundMat;
}
/** choose each tile's detail level from the camera distance; build missing levels a few per frame */
export function updateTerrain(pos, budget = 2) {
  let built = 0;
  for (const t of tiles) {
    const dx = Math.max(0, Math.abs(pos.x - t.cx) - TILE / 2), dz = Math.max(0, Math.abs(pos.z - t.cz) - TILE / 2);
    const d = Math.hypot(dx, dz, Math.max(0, pos.y - 2000) * 0.5);
    let want = RANGE.findIndex(r => d < r);
    if (!t.geos[want]) { if (built < budget || budget < 0) { t.geos[want] = buildTileGeometry(t.tx, t.tz, want); built++; } else { let alt = want + 1; while (alt < 5 && !t.geos[alt]) alt++; want = alt; } }
    if (want !== t.lod) { t.mesh.geometry = t.geos[want]; t.lod = want; }
    // free geometry for detail levels far from use
    for (let l = 0; l < 3; l++) if (t.geos[l] && l < want - 1) { t.geos[l].dispose(); t.geos[l] = null; }
  }
  return built;
}
