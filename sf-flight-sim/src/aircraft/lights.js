// Aircraft exterior lights as ONE additive Points draw call: nav (red left / green right / white
// tail, directional sectors), white strobes (double flash), red beacon, landing-light glare.
// Sizes are world metres with a minimum pixel size so lights stay visible from far away at night.
import * as THREE from 'three';
import { fxMaterial, VERT_HEAD, VERT_TAIL, FRAG_HEAD, FRAG_LOGDEPTH } from './build/shader.js';

const vertexShader = /* glsl */ `
${VERT_HEAD}
attribute vec3 color;
attribute float size;
attribute float intensity;
attribute vec4 aDir; // xyz = direction (model frame), w = cos(half sector) (-2 = omni)
uniform float uViewportHeight;
uniform float uMinPx;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  float vis = 1.0;
  if (aDir.w > -1.5) {
    vec3 d = normalize((modelViewMatrix * vec4(aDir.xyz, 0.0)).xyz);
    vec3 toCam = normalize(-mvPosition.xyz);
    vis = smoothstep(aDir.w - 0.12, aDir.w + 0.06, dot(d, toCam));
  }
  float dist = max(-mvPosition.z, 0.05);
  float px = size * projectionMatrix[1][1] * uViewportHeight * 0.5 / dist;
  float a = intensity * vis;
  // tiny far lights keep a minimum size but fade instead of shrinking to nothing
  float sizePx = max(px, uMinPx * step(0.001, a));
  vAlpha = a * min(1.0, px / max(uMinPx, 0.001) + 0.35);
  gl_PointSize = min(sizePx, 320.0);
  if (a <= 0.001) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  vColor = color;
${VERT_TAIL}
}`;

const fragmentShader = /* glsl */ `
${FRAG_HEAD}
varying vec3 vColor;
varying float vAlpha;
void main() {
${FRAG_LOGDEPTH}
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(p, p);
  if (r2 > 1.0) discard;
  float core = exp(-r2 * 28.0);
  float halo = exp(-r2 * 5.0) * 0.45;
  vec3 c = vColor * (halo + core * 1.6) + vec3(core * 0.9);
  gl_FragColor = vec4(c * vAlpha, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/**
 * @param {Array<{type, color, pos:THREE.Vector3, dir?:THREE.Vector3}>} defs  (body frame)
 * @param {{pos, dir}} landing  landing light (body frame)
 */
export function createLightSprites(defs, landing, env = null) {
  const list = [...defs];
  if (landing) list.push({ type: 'landing', color: 0xfff6e8, pos: landing.pos, dir: landing.dir });
  const n = list.length;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const size = new Float32Array(n);
  const inten = new Float32Array(n);
  const dir = new Float32Array(n * 4);
  const c = new THREE.Color();
  list.forEach((l, i) => {
    pos.set([l.pos.x, l.pos.y, l.pos.z], i * 3);
    c.set(l.color);
    col.set([c.r, c.g, c.b], i * 3);
    let cosHalf = -2;
    if (l.dir && l.type === 'nav') cosHalf = Math.cos((l.color === 0xffffff ? 70 : 110) * (Math.PI / 180));
    if (l.type === 'landing') cosHalf = Math.cos(35 * (Math.PI / 180));
    const d = l.dir ?? new THREE.Vector3(0, 1, 0);
    dir.set([d.x, d.y, d.z, cosHalf], i * 4);
  });
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('size', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('intensity', new THREE.BufferAttribute(inten, 1));
  geo.setAttribute('aDir', new THREE.BufferAttribute(dir, 4));
  const mat = fxMaterial({
    uniforms: { uViewportHeight: { value: 540 }, uMinPx: { value: 2.5 } },
    vertexShader,
    fragmentShader,
    env,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.name = 'aircraftLights';
  points.frustumCulled = false;
  points.renderOrder = 3;

  // flash phases: strobes double-flash every 1.2 s (left/right in sync), beacon 1 Hz
  const phase = list.map((l, i) => (l.type === 'beacon' ? (i * 0.37) % 1 : 0));

  return {
    points,
    list,
    /**
     * @param {number} t seconds
     * @param {{nav:boolean, strobe:boolean, beacon:boolean, landing:boolean}} on
     * @param {number} night 0 day … 1 night
     * @param {number} viewportHeight drawing-buffer height in px
     */
    update(t, on, night, viewportHeight) {
      mat.uniforms.uViewportHeight.value = viewportHeight;
      mat.uniforms.uMinPx.value = 1.6 + 1.8 * night;
      const dayDim = 0.25 + 0.75 * night;
      for (let i = 0; i < n; i++) {
        const l = list[i];
        let k = 0;
        let s = 0.2;
        if (l.type === 'nav') {
          k = on.nav ? 0.9 * dayDim : 0;
          s = 0.28 + 0.5 * night;
        } else if (l.type === 'strobe') {
          const ph = t % 1.2;
          const flash = ph < 0.05 || (ph > 0.14 && ph < 0.19) ? 1 : 0;
          k = on.strobe ? flash * (0.8 + 0.4 * night) : 0;
          s = 0.9 + 1.4 * night;
        } else if (l.type === 'beacon') {
          const ph = (t + phase[i]) % 1.0;
          const flash = Math.max(0, 1 - Math.abs(ph - 0.08) / 0.08);
          k = on.beacon ? flash * (0.55 + 0.45 * night) : 0;
          s = 0.55 + 0.9 * night;
        } else if (l.type === 'landing') {
          k = on.landing ? 0.7 + 0.5 * night : 0;
          s = 0.9 + 1.6 * night;
        }
        inten[i] = k;
        size[i] = s;
      }
      geo.attributes.intensity.needsUpdate = true;
      geo.attributes.size.needsUpdate = true;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}
