// Lakes and the river: dark, glossy water that reflects the sky (image-based lighting with real Fresnel) and the sun,
// with two layers of wind waves drifting in different directions; waves calm down with distance so the surface never
// sparkles or aliases from altitude.
import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { reg, GU } from '../core/materials.js';
import { bake2D } from '../render/textures.js';
import { LAKES, RIVER } from './layout.js';
import { heightAt } from './terrain.js';

let waterMat = null;
function material() {
  if (waterMat) return waterMat;
  const waves = bake2D(512, `vec4 bake(vec2 uv){
    float e = 1. / 512.;
    float h0 = fbmP(uv * 8., 8., 5), hx = fbmP((uv + vec2(e, 0.)) * 8., 8., 5), hy = fbmP((uv + vec2(0., e)) * 8., 8., 5);
    vec3 n = normalize(vec3(-(hx - h0) * 60., -(hy - h0) * 60., 1.));
    return vec4(n * .5 + .5, h0); }`);
  waves.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.012, 0.03, 0.036), roughness: 0.05, metalness: 0, envMapIntensity: 1.0 });
  m.name = 'water';
  waterMat = reg(m, sh => {
    Object.assign(sh.uniforms, { uWaves: { value: waves }, uTime: GU.time });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWW = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uWaves; uniform float uTime; varying vec3 vWW;')
      .replace('#include <normal_fragment_maps>', `{
  vec2 p = vWW.xz;
  vec3 n1 = texture2D(uWaves, p / 61. + vec2(.013, .007) * uTime).xyz * 2. - 1.;
  vec3 n2 = texture2D(uWaves, p / 23. * mat2(.8, .6, -.6, .8) + vec2(-.011, .017) * uTime).xyz * 2. - 1.;
  vec3 n3 = texture2D(uWaves, p / 240. + vec2(.004, -.003) * uTime).xyz * 2. - 1.;
  float k = 1. - smoothstep(200., 3000., length(vWW - cameraPosition));
  vec2 slope = (n1.xy * .55 + n2.xy * .45) * .17 * k + n3.xy * .07;
  vec3 wn = normalize(vec3(slope.x, 1., -slope.y));
  normal = normalize((viewMatrix * vec4(wn, 0.)).xyz);
}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.035, .12, smoothstep(2000., 12000., length(vWW - cameraPosition)));');
  }, 'water');
  return waterMat;
}

/** lakes: a polar mesh over each lake's painted outline, a little above the lake bed so the shore line matches the map */
function lakes() {
  for (const L of LAKES) {
    if (!L.shape) continue;
    const n = L.shape.length, rings = 16, pos = [], idx = [];
    pos.push(0, 0, 0);
    for (let j = 1; j <= rings; j++) for (let i = 0; i < n; i++) { const t = j / rings, [x, z] = L.shape[i]; pos.push((x - L.x) * t * 1.02, 0, (z - L.z) * t * 1.02); }
    for (let i = 0; i < n; i++) idx.push(0, 1 + (i + 1) % n, 1 + i);
    for (let j = 1; j < rings; j++) for (let i = 0; i < n; i++) {
      const a = 1 + (j - 1) * n + i, b = 1 + (j - 1) * n + (i + 1) % n, c = a + n, d = b + n; idx.push(a, b, c, b, d, c);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3));
    g.setIndex(idx); g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, material()); mesh.position.set(L.x, L.level + 1.0, L.z); mesh.receiveShadow = true; mesh.name = 'lake';
    scene.add(mesh);
  }
}
/** the river: a ribbon along the smoothed centre line, just above the ground it flows over */
function river() {
  const P = RIVER.path.map(([x, z]) => new THREE.Vector3(x, 0, z)), n = P.length - 1, pos = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(n, i + 1)], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, px = dz / l, pz = -dx / l;
    const y = heightAt(P[i].x, P[i].z) + RIVER.level;
    for (const s of [1, 0.5, 0, -0.5, -1]) { const x = P[i].x + px * RIVER.half * 1.08 * s, z = P[i].z + pz * RIVER.half * 1.08 * s; pos.push(x, Math.max(y, heightAt(x, z) + 0.12), z); }
    if (i > 0) for (let k = 0; k < 4; k++) { const q = (i - 1) * 5 + k, r = i * 5 + k; idx.push(q, q + 1, r, q + 1, r + 1, r); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  g.setIndex(idx); g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, material()); mesh.receiveShadow = true; mesh.name = 'river';
  scene.add(mesh);
}
export function buildWater() { lakes(); river(); }
