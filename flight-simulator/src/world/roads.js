// Road network (highways, city ring and radials, airport access, country roads to the villages), road meshes that
// follow the terrain, and GPU-animated traffic: each car follows a road centre line stored in a data texture.
import * as THREE from 'three';
import { scene, MAX_ANISO } from '../core/engine.js';
import { reg, GU } from '../core/materials.js';
import { canvasTex } from '../render/textures.js';
import { CITY, cityLimit, VALLEY } from './layout.js';
import { heightAt } from './terrain.js';
import { Rng, TAU } from '../core/util.js';

export const ROADS = [];   // { pts: [[x,z],...] (dense), width, kind: 'hw'|'road'|'street', traffic }
function spline(way, spacing = 30) {
  const c = new THREE.CatmullRomCurve3(way.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  const n = Math.max(4, Math.round(c.getLength() / spacing));
  return c.getSpacedPoints(n).map(p => [p.x, p.z]);
}
function addRoad(way, width, kind, traffic = 0, smooth = true) { const r = { pts: smooth ? spline(way) : way, width, kind, traffic }; ROADS.push(r); return r; }

/** network geometry only (no meshes): needed early by the land-use map and the city layout */
export function planRoads(villages) {
  const cx = CITY.cx, cz = CITY.cz, ringR = CITY.r + 250;
  // east–west trunk highway through the valley, passing north of the airport into the city ring
  addRoad([[-27000, -1200], [-17000, -2200], [-9000, -2700], [-3200, -2650], [-150, -2600], [4200, -3000], [cx - ringR, cz]], 24, 'hw', 70);
  // north–south highway west of the airport
  addRoad([[-4200, -29000], [-3600, -16000], [-3200, -2650], [-2700, 7000], [-800, 16000], [-1500, 28000]], 24, 'hw', 60);
  // airport access road: terminal forecourt north to the trunk highway
  addRoad([[-150, -960], [-150, -1500], [-120, -2100], [-150, -2600]], 16, 'road', 14);
  // city ring road
  const ring = []; for (let i = 0; i <= 72; i++) { const a = i / 72 * TAU; ring.push([cx + Math.cos(a) * ringR, cz + Math.sin(a) * ringR]); }
  addRoad(ring, 24, 'hw', 110);
  // radial highways from the ring out to the valley rim
  for (const a of [-1.1, 0.35, 1.25, 2.15, -2.2]) {
    const way = []; for (let k = 0; k <= 5; k++) { const d = ringR + k * 3600; way.push([cx + Math.cos(a) * d + Math.sin(k * 1.7) * 350, cz + Math.sin(a) * d + Math.cos(k * 1.3) * 350]); }
    addRoad(way, 24, 'hw', 55);
  }
  // village streets: a main street along the village axis and a side street across it
  for (const v of villages) {
    v.len = v.r * 1.7; v.side = v.r * 0.9;
    const ca = Math.cos(v.ang), sa = Math.sin(v.ang);
    addRoad([[v.x - ca * v.len / 2, v.z - sa * v.len / 2], [v.x + ca * v.len / 2, v.z + sa * v.len / 2]], 7, 'road', 2);
    addRoad([[v.x + sa * v.side, v.z - ca * v.side], [v.x - sa * v.side, v.z + ca * v.side]], 6, 'road', 1);
  }
  // country roads: each village to the nearest point of the trunk network, meandering a little
  const rng = new Rng(99);
  const trunk = ROADS.filter(r => r.kind === 'hw');
  for (const v of villages) {
    let best = null, bd = 1e12;
    for (const r of trunk) for (let i = 0; i < r.pts.length; i += 4) { const [x, z] = r.pts[i], d = Math.hypot(x - v.x, z - v.z); if (d < bd) { bd = d; best = [x, z]; } }
    if (!best) continue;
    const way = [[v.x, v.z]]; const n = Math.max(2, Math.round(bd / 1800));
    for (let k = 1; k < n; k++) { const t = k / n; way.push([v.x + (best[0] - v.x) * t + rng.range(-300, 300), v.z + (best[1] - v.z) * t + rng.range(-300, 300)]); }
    way.push(best); addRoad(way, 7, 'road', 3);
    v.road = way;
  }
  return ROADS;
}

/* ---------------- meshes ---------------- */
function roadTexture(kind) {
  return canvasTex(256, 1024, (g, w, h) => {
    g.fillStyle = '#34373b'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const v = Math.random() * 60 | 0; g.fillStyle = `rgba(${v},${v},${v},0.12)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    const line = (x, lw, dash) => { g.fillStyle = 'rgba(232,232,224,0.9)'; if (!dash) g.fillRect(x - lw / 2, 0, lw, h); else for (let y = 0; y < h; y += dash[0] + dash[1]) g.fillRect(x - lw / 2, y, lw, dash[0]); };
    if (kind === 'hw') {             // 24 m: 2 × (2 lanes + shoulder), concrete median
      const m = w / 24; g.fillStyle = '#8c8c86'; g.fillRect(w / 2 - 1.5 * m, 0, 3 * m, h);
      for (const s of [-1, 1]) { line(w / 2 + s * 1.9 * m, 3, null); line(w / 2 + s * 10.8 * m, 3, null); line(w / 2 + s * 6.35 * m, 3, [3 / 30 * h, 9 / 30 * h]); }
      g.fillStyle = 'rgba(0,0,0,0.18)'; for (const s of [-1, 1]) for (const o of [4.1, 8.6]) g.fillRect(w / 2 + s * o * m - 6, 0, 12, h);   // wheel tracks
    } else {                         // 7 m two-lane road, 16 m access road
      line(w * 0.06, 3, null); line(w * 0.94, 3, null); line(w / 2, 3, [3 / 30 * h, 6 / 30 * h]);
    }
  }, { srgb: true });
}
function ribbon(r, mat, lift = 0.3, tile = 30) {
  const P = r.pts, pos = [], uv = [], idx = [], nrm = []; let s = 0;
  for (let i = 0; i < P.length; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, px = dz / l, pz = -dx / l;
    if (i > 0) s += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    for (const side of [1, -1]) { const x = P[i][0] + px * r.width / 2 * side, z = P[i][1] + pz * r.width / 2 * side; pos.push(x, Math.max(heightAt(x, z), heightAt(P[i][0], P[i][1])) + lift, z); nrm.push(0, 1, 0); uv.push(side > 0 ? 0 : 1, s / tile); }
    if (i > 0) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.name = 'road-' + r.kind; scene.add(m); r.length = s; return m;
}
export function buildRoadMeshes() {
  const mats = {};
  for (const k of ['hw', 'road']) { const t = roadTexture(k); t.anisotropy = MAX_ANISO; mats[k] = reg(new THREE.MeshStandardMaterial({ map: t, roughness: .88, metalness: 0 }), null, 'road'); }
  for (const r of ROADS) if (r.kind !== 'street') ribbon(r, mats[r.kind === 'hw' ? 'hw' : 'road'], r.kind === 'hw' ? 0.35 : 0.3);
}

/* ---------------- GPU traffic ---------------- */
const SAMPLE = 10;   // metres between centre-line samples in the path texture
export function buildTraffic(extraStreets = []) {
  const paths = ROADS.filter(r => r.traffic > 0).concat(extraStreets);
  const rows = paths.map(r => { const out = []; let s = 0, i = 0; const P = r.pts;
    const segLen = []; for (let k = 0; k < P.length - 1; k++) segLen.push(Math.hypot(P[k + 1][0] - P[k][0], P[k + 1][1] - P[k][1]));
    const total = segLen.reduce((a, b) => a + b, 0);
    for (let d = 0; d <= total; d += SAMPLE) { while (i < segLen.length - 1 && s + segLen[i] < d) { s += segLen[i]; i++; }
      const t = segLen[i] ? (d - s) / segLen[i] : 0, x = P[i][0] + (P[i + 1][0] - P[i][0]) * t, z = P[i][1] + (P[i + 1][1] - P[i][1]) * t;
      out.push([x, (r.y !== undefined ? r.y : heightAt(x, z) + (r.kind === 'hw' ? 0.35 : 0.3)), z]); }
    return { r, pts: out, len: (out.length - 1) * SAMPLE }; });
  const W = Math.max(...rows.map(o => o.pts.length)), H = rows.length;
  const data = new Float32Array(W * H * 4);
  rows.forEach((o, j) => o.pts.forEach((p, i) => { const k = (j * W + i) * 4; data[k] = p[0]; data[k + 1] = p[1]; data[k + 2] = p[2]; data[k + 3] = 1; }));
  const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true;
  // cars: body, cabin, lamps (vertex colour alpha marks lamps: 1 = headlight, 2 = tail light)
  const parts = [[new THREE.BoxGeometry(1.8, .7, 4.4).translate(0, .6, 0), [1, 1, 1], 0], [new THREE.BoxGeometry(1.62, .5, 2.3).translate(0, 1.18, .25), [.12, .14, .16], 0],
    [new THREE.BoxGeometry(1.5, .16, .05).translate(0, .75, -2.22), [1, 1, .9], 1], [new THREE.BoxGeometry(1.5, .14, .05).translate(0, .78, 2.22), [.8, .05, .04], 2]];
  const P = [], N = [], C = [], Lm = [];
  for (const [geo, col, lamp] of parts) { const g = geo.toNonIndexed(); for (let i = 0; i < g.attributes.position.count; i++) { P.push(g.attributes.position.getX(i), g.attributes.position.getY(i), g.attributes.position.getZ(i)); N.push(g.attributes.normal.getX(i), g.attributes.normal.getY(i), g.attributes.normal.getZ(i)); C.push(...col); Lm.push(lamp); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); geo.setAttribute('aLamp', new THREE.Float32BufferAttribute(Lm, 1));
  const cars = []; const rng = new Rng(2024);
  const CARC = [0xe8eaec, 0xb9bdc1, 0x1c1f23, 0x8a1d18, 0x243e73, 0xc4b27a, 0xf2f2f4, 0x4c555c, 0x2f4d3a].map(c => new THREE.Color(c));
  rows.forEach((o, j) => { const r = o.r, n = Math.round(o.len / 1000 * r.traffic);
    for (let k = 0; k < n; k++) { const dir = rng.chance(0.5) ? 1 : -1, lanes = r.kind === 'hw' ? [3.9, 7.8] : r.kind === 'street' ? [3.2] : [1.9];
      cars.push({ row: j, s0: rng.range(0, o.len), v: (r.kind === 'hw' ? rng.range(24, 36) : r.kind === 'street' ? rng.range(8, 14) : rng.range(14, 22)) * dir, lane: rng.pick(lanes), len: o.len, col: rng.pick(CARC) }); } });
  const mat = reg(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35, metalness: .5 }), sh => {
    Object.assign(sh.uniforms, { uPaths: { value: tex }, uTime: GU.time, uNight: GU.night });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
uniform sampler2D uPaths; uniform float uTime; attribute vec4 aCar; attribute float aLen; attribute float aLamp; varying float vLamp;
vec3 pathAt(float row, float s){ float f = s / ${SAMPLE.toFixed(1)}; int i = int(floor(f)); vec3 a = texelFetch(uPaths, ivec2(i, int(row)), 0).xyz, b = texelFetch(uPaths, ivec2(i + 1, int(row)), 0).xyz; return mix(a, b, fract(f)); }`)
      .replace('#include <beginnormal_vertex>', `
float cs = mod(aCar.y + uTime * aCar.z, aLen - ${SAMPLE.toFixed(1)});
vec3 cp = pathAt(aCar.x, cs), cq = pathAt(aCar.x, cs + 4.);
vec3 cf = normalize(cq - cp) * sign(aCar.z); vec3 cr = normalize(vec3(-cf.z, 0., cf.x)), cu = vec3(0., 1., 0.);
vec3 objectNormal = cr * normal.x + cu * normal.y - cf * normal.z;`)
      .replace('#include <begin_vertex>', `vec3 transformed = cp + cr * (position.x + aCar.w) + cu * position.y - cf * position.z; vLamp = aLamp;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uNight; varying float vLamp;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += (vLamp > .5 && vLamp < 1.5 ? vec3(1., .95, .8) * 3. : vLamp > 1.5 ? vec3(1., .08, .05) * 1.6 : vec3(0.)) * (0.05 + uNight);`);
  }, 'traffic');
  const mesh = new THREE.InstancedMesh(geo, mat, cars.length);
  const aCar = new Float32Array(cars.length * 4), aLen = new Float32Array(cars.length), I = new THREE.Matrix4(), col = new THREE.Color();
  cars.forEach((c, i) => { aCar.set([c.row + 0.5, c.s0, c.v, c.lane * Math.sign(c.v) * Math.sign(c.v)], i * 4); aLen[i] = c.len; mesh.setMatrixAt(i, I); mesh.setColorAt(i, c.col); });
  geo.setAttribute('aCar', new THREE.InstancedBufferAttribute(aCar, 4)); geo.setAttribute('aLen', new THREE.InstancedBufferAttribute(aLen, 1));
  mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = true; mesh.name = 'traffic';
  scene.add(mesh);
  return { mesh, count: cars.length };
}
export const _u = [cityLimit, VALLEY, col => col];
