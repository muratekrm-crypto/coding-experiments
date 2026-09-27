// Foam wakes: one ribbon per boat, all in a single draw call. The ribbon's cross-sections are the boat's
// own PAST positions (its track sampled at T − k·Δt), so the foam is fixed to the water, bends through
// turns, and needs no history buffers. Width grows like a Kelvin wedge; the shader draws a turbulent
// centre line plus the two diverging arms, with world-space noise.
import * as THREE from 'three';
import { DEPTH_BIAS_GLSL } from '../core/depth.js';
import { markRange } from './fleet.js';

const VERT = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
attribute vec4 aWake; // x: across (−1…1), y: age (0 bow … 1 tail), z: intensity, w: centre-foam fraction
varying vec4 vWake;
varying vec2 vWorld;
void main() {
  vec3 transformed = position;
  vWake = aWake;
  vWorld = (modelMatrix * vec4(position, 1.0)).xz;
  vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
}
`;

const FRAG = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
uniform float uDepthBias;
uniform vec3 uFoam;
uniform float uTime;
varying vec4 vWake;
varying vec2 vWorld;
float h21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y);
}
void main() {
  float across = abs(vWake.x);
  float age = vWake.y;
  float I = vWake.z;
  float fc = max(vWake.w, 0.04);
  // foam texture fixed to the water (world space), slowly churning; low frequencies only (no aliasing)
  vec2 w = vWorld;
  float n = 0.55 * vnoise(w * 0.09 + uTime * 0.03) + 0.3 * vnoise(w * 0.23 - uTime * 0.05) + 0.15 * vnoise(w * 0.55 + uTime * 0.07);
  // turbulent propeller wash along the centre line, breaking up into streaks with age
  float centre = exp(-(across * across) / (fc * fc) * 2.0);
  float breakup = smoothstep(0.25 + 0.45 * age, 0.75 + 0.2 * age, n + 0.25 * (1.0 - age));
  centre *= mix(1.0, breakup, smoothstep(0.02, 0.25, age));
  // Kelvin arms: thin crests at the ribbon edges, dying out faster than the centre
  float arm = smoothstep(0.74, 0.93, across) * (1.0 - smoothstep(0.93, 1.0, across));
  arm *= (1.0 - age) * (0.35 + 0.65 * n);
  // boiling white water right behind the stern
  float boil = exp(-age * 9.0) * exp(-(across * across) / (fc * fc * 2.6)) * (0.75 + 0.25 * n);
  float foam = (max(centre * 0.95, boil) + arm * 0.5) * I;
  foam *= 1.0 - smoothstep(0.8, 1.0, age);
  if (foam < 0.01) discard;
  gl_FragColor = vec4(uFoam, clamp(foam, 0.0, 0.92));
  #include <logdepthbuf_fragment>
  ${DEPTH_BIAS_GLSL}
  #include <fog_fragment>
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** Wake length (m), Kelvin spread (width growth per m), foam strength, max visible distance (m). */
export const WAKE_PARAMS = {
  ferry: { len: 420, spread: 0.3, foam: 1.0, range: 9000 },
  smallferry: { len: 220, spread: 0.3, foam: 0.9, range: 6000 },
  sailboat: { len: 60, spread: 0.22, foam: 0.55, range: 2500 },
  container: { len: 1100, spread: 0.2, foam: 0.9, range: 16000 },
  tug: { len: 240, spread: 0.3, foam: 0.95, range: 6000 },
};

/**
 * @param {{capacity?: number, segments?: number, fogUniforms?: object}} [opts]
 */
export function createWakes({ capacity = 40, segments = 22, fogUniforms = null } = {}) {
  const cols = segments + 1;
  const vertsPer = cols * 2;
  const pos = new Float32Array(capacity * vertsPer * 3);
  const wake = new Float32Array(capacity * vertsPer * 4);
  const index = new Uint32Array(capacity * segments * 6);
  for (let b = 0; b < capacity; b++) {
    for (let k = 0; k < segments; k++) {
      const v = b * vertsPer + k * 2;
      const o = (b * segments + k) * 6;
      index[o] = v;
      index[o + 1] = v + 1;
      index[o + 2] = v + 2;
      index[o + 3] = v + 1;
      index[o + 4] = v + 3;
      index[o + 5] = v + 2;
    }
  }
  const geometry = new THREE.BufferGeometry();
  const aPos = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
  const aWake = new THREE.BufferAttribute(wake, 4).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', aPos);
  geometry.setAttribute('aWake', aWake);
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  geometry.setDrawRange(0, 0);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      ...(fogUniforms ?? {}),
      uDepthBias: { value: 0.0012 },
      uFoam: { value: new THREE.Color(0xf2f6f7) },
      uTime: { value: 0 },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: true,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'ambient-wakes';
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;

  const s = {};
  const cx = new Float64Array(cols);
  const cz = new Float64Array(cols);
  const hw = new Float64Array(cols);
  const inten = new Float64Array(cols);
  // Per-boat history on a fixed time grid (t = g·Δt): past sections never change, so each frame only
  // samples "now" plus at most one new grid point per boat instead of the whole ribbon.
  const hist = [];
  const histFor = (key) => {
    let h = hist[key];
    if (!h) {
      h = { gMax: -Infinity, dt: 0, x: new Float64Array(cols), z: new Float64Array(cols), hx: new Float64Array(cols), hz: new Float64Array(cols), v: new Float64Array(cols) };
      hist[key] = h;
    }
    return h;
  };
  let n = 0;

  const api = {
    mesh,
    material,
    begin() {
      n = 0;
    },
    /**
     * Adds one boat's wake.
     * @param {object} boat pooled boat state (type, length, beam, cruise, fade)
     * @param {(T:number, out:object) => object} sampleAt samples this boat at absolute time T
     * @param {number} T current time
     * @param {number} light foam brightness (day 1 … night ~0.12)
     * @param {number} key stable boat index (history cache)
     */
    add(boat, sampleAt, T, light = 1, key = n) {
      if (n >= capacity) return;
      const P = WAKE_PARAMS[boat.type] ?? WAKE_PARAMS.ferry;
      const cruise = Math.max(boat.cruise, 0.5);
      const dtBack = P.len / (cruise * (segments - 1));
      const halfL = boat.length * 0.5;
      // section 0 = bow (now), 1 = stern (now), k ≥ 2 = stern at grid times gNow − (k − 2)
      sampleAt(T, s);
      let hx = Math.sin((s.heading * Math.PI) / 180);
      let hz = -Math.cos((s.heading * Math.PI) / 180);
      cx[0] = s.x + hx * halfL;
      cz[0] = s.z + hz * halfL;
      inten[0] = Math.min(1, s.speed / cruise);
      cx[1] = s.x - hx * halfL * 0.92;
      cz[1] = s.z - hz * halfL * 0.92;
      inten[1] = inten[0];
      const h = histFor(key);
      const gNow = Math.floor(T / dtBack);
      if (h.dt !== dtBack || gNow < h.gMax || gNow - h.gMax > cols) h.gMax = gNow - cols; // (re)fill all
      for (let g = Math.max(h.gMax + 1, gNow - (cols - 3)); g <= gNow; g++) {
        sampleAt(g * dtBack, s);
        const r = ((g % cols) + cols) % cols;
        h.hx[r] = Math.sin((s.heading * Math.PI) / 180);
        h.hz[r] = -Math.cos((s.heading * Math.PI) / 180);
        h.x[r] = s.x - h.hx[r] * halfL * 0.92;
        h.z[r] = s.z - h.hz[r] * halfL * 0.92;
        h.v[r] = s.speed;
      }
      h.gMax = gNow;
      h.dt = dtBack;
      for (let k = 2; k < cols; k++) {
        const r = (((gNow - (k - 2)) % cols) + cols) % cols;
        cx[k] = h.x[r];
        cz[k] = h.z[r];
        inten[k] = Math.min(1, Math.max(0, h.v[r] / cruise));
      }
      // widths along the ribbon (distance from the bow)
      let dist = 0;
      const half0 = boat.beam * 0.5;
      hw[0] = half0 * 0.55;
      for (let k = 1; k < cols; k++) {
        const ddx = cx[k] - cx[k - 1];
        const ddz = cz[k] - cz[k - 1];
        dist += Math.sqrt(ddx * ddx + ddz * ddz);
        hw[k] = Math.min(half0 * 1.05 + dist * P.spread, half0 * 9 + 20);
      }
      const base = n * vertsPer;
      const fade = boat.fade;
      for (let k = 0; k < cols; k++) {
        // direction along the ribbon for the perpendicular
        const a = Math.max(0, k - 1);
        const b = Math.min(cols - 1, k + 1);
        let dx = cx[a] - cx[b];
        let dz = cz[a] - cz[b];
        const l = Math.sqrt(dx * dx + dz * dz);
        if (l < 1e-4) {
          dx = hx;
          dz = hz;
        } else {
          dx /= l;
          dz /= l;
        }
        const px = -dz;
        const pz = dx;
        const age = k / (cols - 1);
        const ik = inten[k];
        const I = ik * Math.sqrt(ik) * P.foam * fade * light * (k === 0 ? 0.35 : 1);
        const fcFrac = Math.min(1, (half0 * 0.7 + age * P.len * 0.018) / Math.max(hw[k], 1e-3));
        for (let side = 0; side < 2; side++) {
          const sgn = side === 0 ? -1 : 1;
          const v = base + k * 2 + side;
          pos[v * 3] = cx[k] + px * hw[k] * sgn;
          pos[v * 3 + 1] = 0.08;
          pos[v * 3 + 2] = cz[k] + pz * hw[k] * sgn;
          wake[v * 4] = sgn;
          wake[v * 4 + 1] = age;
          wake[v * 4 + 2] = I;
          wake[v * 4 + 3] = fcFrac;
        }
      }
      n++;
    },
    end(time) {
      material.uniforms.uTime.value = time % 1000;
      geometry.setDrawRange(0, n * segments * 6);
      if (n > 0) {
        markRange(aPos, n * vertsPer * 3);
        markRange(aWake, n * vertsPer * 4);
      }
      mesh.visible = n > 0;
    },
  };
  return api;
}
