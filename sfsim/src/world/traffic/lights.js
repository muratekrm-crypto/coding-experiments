// I — traffic lights (headlights, tail lights, nav/strobe/beacon/landing lights, boat lights).
// Two flavours, both HDR, depth-writing round sprites with a minimum pixel size (R's units, §1 of R.md):
//  * LampRig: an InstancedMesh of lamp quads baked in vehicle-local space that SHARES the instanceMatrix of the
//    vehicle mesh → lamps follow the vehicles with zero CPU work (cars, trucks).
//  * DynamicLights: an InstancedMesh of one quad; per-light world position/colour/params written on the CPU
//    (aircraft and boats: a few hundred lights).
import * as THREE from 'three';

const COMMON_VS = /* glsl */ `
uniform float uNight; uniform float uTime; uniform vec2 uResolution; uniform float uGain;
varying vec3 vColor; varying vec2 vUv;
// size (m), minPx, lobe floor, lobe exponent; returns intensity factor and writes gl_Position
float spriteSetup(vec3 wp, vec3 wdir, vec4 prm, vec2 corner) {
  vec4 mv = viewMatrix * vec4(wp, 1.0);
  float depth = max(-mv.z, 0.1);
  float pxPerM = projectionMatrix[1][1] * uResolution.y * 0.5 / depth;
  float px = prm.x * pxPerM;
  float sizePx = max(px, prm.y);
  float lobe = 1.0;
  if (dot(wdir, wdir) > 1e-6) {
    vec3 toCam = normalize(cameraPosition - wp);
    // half-angle lobe: 1 on axis, 0.5^exp side-on, 0 behind (+ floor)
    float c = clamp(dot(normalize(wdir), toCam) * 0.5 + 0.5, 0.0, 1.0);
    lobe = mix(prm.z, 1.0, pow(c, prm.w));
  }
  // pull the sprite 0.35 m toward the camera so the vehicle body never clips it
  mv.xyz *= max(depth - 0.35, 0.05) / depth;
  vec4 clip = projectionMatrix * mv;
  clip.xy += corner * sizePx / uResolution * clip.w;
  gl_Position = clip;
  vUv = corner;
  // lights far smaller than a pixel keep a dimmer floor instead of vanishing
  float fade = clamp(px / max(prm.y, 1e-3), 0.0, 1.0);
  return lobe * mix(0.45, 1.0, sqrt(fade));
}
`;

const FS = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 vColor; varying vec2 vUv;
void main() {
  float r2 = dot(vUv, vUv);
  if (r2 > 1.0) discard;
  float f = exp(-2.6 * r2);
  gl_FragColor = vec4(vColor * f, 1.0);
  #include <logdepthbuf_fragment>
}
`;

const RIG_VS = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec2 aCorner; attribute vec3 aColor; attribute vec4 aParams; attribute vec4 aDir;
${COMMON_VS}
void main() {
  mat4 m = modelMatrix * instanceMatrix;
  vec3 wp = (m * vec4(position, 1.0)).xyz;
  vec3 wd = mat3(m) * aDir.xyz;
  float k = spriteSetup(wp, wd, aParams, aCorner);
  // aDir.w: 0 = night only (headlights), 1 = always
  float gate = aDir.w > 0.5 ? 1.0 : smoothstep(0.08, 0.45, uNight);
  // instance scale ~0 (despawning) -> off
  float sc = length(m[0].xyz);
  vColor = aColor * k * gate * uGain;
  if (gate * uGain < 0.002 || sc < 0.05) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  #include <logdepthbuf_vertex>
}
`;

const DYN_VS = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec2 aCorner;
attribute vec3 iPos; attribute vec3 iColor; attribute vec4 iParams; attribute vec4 iDir;
${COMMON_VS}
void main() {
  float k = spriteSetup(iPos, iDir.xyz, iParams, aCorner);
  // iDir.w: blink period (s) > 0 -> double/single flash pattern encoded in the sign of iParams... keep simple:
  float blink = 1.0;
  if (iDir.w > 0.0) {
    float ph = fract(uTime / iDir.w);
    blink = step(ph, 0.06);
  } else if (iDir.w < 0.0) {       // double flash (strobes)
    float ph = fract(uTime / -iDir.w);
    blink = step(ph, 0.04) + step(0.12, ph) * step(ph, 0.16);
  }
  vColor = iColor * k * blink * uGain;
  if (dot(vColor, vColor) < 1e-6) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  #include <logdepthbuf_vertex>
}
`;

function makeMaterial(engine, vs, name) {
  const su = engine.sharedUniforms;
  return new THREE.ShaderMaterial({
    name, vertexShader: vs, fragmentShader: FS,
    uniforms: { uNight: su.uNight, uTime: su.uTime, uResolution: su.uResolution, uGain: { value: 1 } },
    transparent: false, depthWrite: true, depthTest: true,
  });
}

/**
 * Lamps baked in vehicle-local space. lamps = [{ p:[x,y,z], color:[r,g,b] (HDR), size, minPx, floor, exp, dir:[x,y,z], always }]
 * Returns an InstancedMesh sharing `vehicleMesh.instanceMatrix` (call sync() after setting vehicleMesh.count).
 */
export function createLampRig(engine, vehicleMesh, lamps, name) {
  const n = lamps.length, P = new Float32Array(n * 12), C = new Float32Array(n * 8), COL = new Float32Array(n * 12), PR = new Float32Array(n * 16), D = new Float32Array(n * 16);
  const idx = [];
  const corners = [-1, -1, 1, -1, 1, 1, -1, 1];
  lamps.forEach((l, i) => {
    for (let k = 0; k < 4; k++) {
      const v = i * 4 + k;
      P.set(l.p, v * 3); C[v * 2] = corners[k * 2]; C[v * 2 + 1] = corners[k * 2 + 1];
      COL.set(l.color, v * 3);
      PR.set([l.size ?? 0.4, l.minPx ?? 1.3, l.floor ?? 0.2, l.exp ?? 2], v * 4);
      D.set([...(l.dir || [0, 0, 0]), l.always ? 1 : 0], v * 4);
    }
    const b = i * 4; idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('aCorner', new THREE.BufferAttribute(C, 2));
  g.setAttribute('aColor', new THREE.BufferAttribute(COL, 3));
  g.setAttribute('aParams', new THREE.BufferAttribute(PR, 4));
  g.setAttribute('aDir', new THREE.BufferAttribute(D, 4));
  g.setIndex(idx);
  const mat = makeMaterial(engine, RIG_VS, `I:${name}`);
  const mesh = new THREE.InstancedMesh(g, mat, 1);
  mesh.instanceMatrix = vehicleMesh.instanceMatrix;   // shared GPU buffer
  mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = false;
  mesh.name = `I:${name}`; mesh.renderOrder = 2;
  mesh.sync = () => { mesh.count = vehicleMesh.count; mesh.visible = vehicleMesh.visible && mesh.count > 0; };
  return mesh;
}

/** CPU-driven light sprites (world space). */
export class DynamicLights {
  constructor(engine, capacity, name = 'dynlights') {
    this.capacity = capacity; this.n = 0;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
    g.setAttribute('aCorner', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const mk = (k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(capacity * k), k); a.setUsage(THREE.DynamicDrawUsage); return a; };
    this.pos = mk(3); this.col = mk(3); this.prm = mk(4); this.dir = mk(4);
    g.setAttribute('iPos', this.pos); g.setAttribute('iColor', this.col); g.setAttribute('iParams', this.prm); g.setAttribute('iDir', this.dir);
    g.instanceCount = 0; this._attrs = [this.pos, this.col, this.prm, this.dir];
    this.geometry = g;
    this.material = makeMaterial(engine, DYN_VS, `I:${name}`);
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.frustumCulled = false; this.mesh.name = `I:${name}`; this.mesh.renderOrder = 2;
  }
  begin() { this.n = 0; }
  /** add(x,y,z, r,g,b (HDR), size m, minPx, dx,dy,dz (lobe dir or 0), floor, exp, blink (0 steady, >0 flash period, <0 double flash period)) */
  add(x, y, z, r, g, b, size, minPx, dx, dy, dz, floor, exp, blink) {
    if (this.n >= this.capacity) return;
    const i = this.n++;
    const P = this.pos.array, C = this.col.array, R = this.prm.array, D = this.dir.array;
    P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z;
    C[i * 3] = r; C[i * 3 + 1] = g; C[i * 3 + 2] = b;
    R[i * 4] = size; R[i * 4 + 1] = minPx; R[i * 4 + 2] = floor; R[i * 4 + 3] = exp;
    D[i * 4] = dx; D[i * 4 + 1] = dy; D[i * 4 + 2] = dz; D[i * 4 + 3] = blink;
  }
  end() {
    const n = this.n;
    this.geometry.instanceCount = n;
    this.mesh.visible = n > 0;
    for (let k = 0; k < 4; k++) { const a = this._attrs[k]; a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(1, n) * a.itemSize); a.needsUpdate = true; }
  }
}
