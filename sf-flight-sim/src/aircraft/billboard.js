// Camera-facing instanced sprites built on MeshBasicMaterial (so log-depth, fog and tone mapping
// all work) — used for nav/strobe light glows and for the pooled particle system.
//
// Per-instance attributes: iPos (vec3, in the mesh's local space), iSize (float, metres),
// iColor (vec4 rgba), iRot (float, radians). One draw call per pool.
import * as THREE from 'three';

/**
 * @param {object} o
 * @param {THREE.Texture} o.map
 * @param {'additive'|'normal'} [o.blending]
 * @param {number} [o.minAngle] minimum angular size (radians) so tiny lights stay visible far away
 */
export function createBillboardMaterial({ map, blending = 'additive', minAngle = 0, fog = true, depthTest = true, depthPull = 0 }) {
  const mat = new THREE.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    depthTest,
    blending: blending === 'additive' ? THREE.AdditiveBlending : THREE.NormalBlending,
    fog,
    toneMapped: blending !== 'additive',
  });
  mat.userData.minAngle = { value: minAngle };
  mat.userData.depthPull = { value: depthPull };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uMinAngle = mat.userData.minAngle;
    shader.uniforms.uDepthPull = mat.userData.depthPull;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec3 iPos;
attribute float iSize;
attribute vec4 iColor;
attribute float iRot;
uniform float uMinAngle;
uniform float uDepthPull;
varying vec4 vIColor;`
      )
      .replace(
        '#include <project_vertex>',
        `vec4 mvPosition = modelViewMatrix * vec4( iPos, 1.0 );
float bbSize = max( iSize, -mvPosition.z * uMinAngle );
float bbC = cos( iRot );
float bbS = sin( iRot );
mvPosition.xy += vec2( bbC * position.x - bbS * position.y, bbS * position.x + bbC * position.y ) * bbSize;
// pull big soft sprites towards the camera so they don't get cut by the ground they sit on
mvPosition.z += min( bbSize * uDepthPull, max( 0.0, -mvPosition.z - 0.5 ) );
gl_Position = projectionMatrix * mvPosition;
vIColor = iColor;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vIColor;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor *= vIColor;');
  };
  mat.customProgramCacheKey = () => `bb2-${blending}`;
  return mat;
}

/** Instanced quad geometry with the per-instance attributes allocated for `max` sprites. */
export function createBillboardGeometry(max) {
  const base = new THREE.PlaneGeometry(1, 1);
  const g = new THREE.InstancedBufferGeometry();
  g.index = base.index;
  g.setAttribute('position', base.attributes.position);
  g.setAttribute('uv', base.attributes.uv);
  const mk = (n) => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n);
    a.setUsage(THREE.DynamicDrawUsage);
    return a;
  };
  g.setAttribute('iPos', mk(3));
  g.setAttribute('iSize', mk(1));
  g.setAttribute('iColor', mk(4));
  g.setAttribute('iRot', mk(1));
  g.instanceCount = 0;
  return g;
}

let glowTex = null;
/** Soft round glow with a hot core (for lights + fire). */
export function getGlowTexture() {
  if (glowTex) return glowTex;
  const S = 128;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.12, 'rgba(255,255,255,0.9)');
  grd.addColorStop(0.3, 'rgba(255,255,255,0.35)');
  grd.addColorStop(0.6, 'rgba(255,255,255,0.08)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, S, S);
  glowTex = new THREE.CanvasTexture(c);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}

let smokeTex = null;
/** Puffy smoke sprite (noise-modulated soft disc). */
export function getSmokeTexture() {
  if (smokeTex) return smokeTex;
  const S = 128;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const img = g.createImageData(S, S);
  // cheap value noise
  const rnd = mulberry(7);
  const N = 8;
  const grid = [];
  for (let i = 0; i < (N + 1) * (N + 1); i++) grid.push(rnd());
  const noise = (x, y) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const s = (t) => t * t * (3 - 2 * t);
    const at = (i, j) => grid[(j % N) * (N + 1) + (i % N)];
    const a = at(xi, yi);
    const b = at(xi + 1, yi);
    const cc = at(xi, yi + 1);
    const d = at(xi + 1, yi + 1);
    return a + (b - a) * s(xf) + (cc - a) * s(yf) + (a - b - cc + d) * s(xf) * s(yf);
  };
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const dx = (x - S / 2) / (S / 2);
      const dy = (y - S / 2) / (S / 2);
      const r = Math.sqrt(dx * dx + dy * dy);
      const n = 0.55 * noise((x / S) * 4, (y / S) * 4) + 0.3 * noise((x / S) * 8 + 3, (y / S) * 8 + 5) + 0.15 * noise((x / S) * 16, (y / S) * 16);
      let a = Math.max(0, 1 - r) ** 1.5 * (0.45 + 0.9 * n);
      a = Math.min(1, a * 1.3);
      const i = (y * S + x) * 4;
      const shade = 200 + 55 * n;
      img.data[i] = shade;
      img.data[i + 1] = shade;
      img.data[i + 2] = shade;
      img.data[i + 3] = a * 255;
    }
  }
  g.putImageData(img, 0, 0);
  smokeTex = new THREE.CanvasTexture(c);
  smokeTex.colorSpace = THREE.SRGBColorSpace;
  return smokeTex;
}

export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
