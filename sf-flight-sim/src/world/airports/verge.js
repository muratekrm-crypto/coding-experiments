// Grass verges: the draped Sentinel-2 imagery shows every paved edge as a pale, 10 m-blurred band
// (real shoulders + the sensor's point spread), which next to the sharp modelled pavement read as a
// smear of snow. One ground-hugging overlay per airfield MULTIPLIES the frame buffer toward a dry
// grass tone, strongest at the pavement edge and fading out over ~15 m, and only inside the flatten
// zones (where the terrain is exactly flat at the zone height). It is drawn after the terrain and
// before the pavement (renderOrder), never writes depth, and the pavement simply paints over it.
//
// The fade field is a box-blurred mask of the airport's own paved-surface raster (surfaces.js), so it
// follows runways, shoulders, taxiways and aprons exactly. The fields and the overlay's vertex arrays
// are computed in a Web Worker (vergeWorker.js; ≈ 0.1–0.3 s of CPU that would otherwise stall the
// first frames), with a main-thread fallback. Pure-JS part (vergeField.js) is unit-tested.
import * as THREE from 'three';
import { DEPTH_BIAS_GLSL } from '../../core/depth.js';
import { FLATTEN_ZONES } from './flatten.js';
import { boxBlur, computeVergeField, vergeMeshArrays } from './vergeField.js';

export { boxBlur, computeVergeField, vergeMeshArrays };

/**
 * Plain (structured-clone friendly) verge input of one airfield (see vergeField.js).
 * @param {{ id, data, elevation, surface }} field buildAirfield() result
 */
export function vergeInput(field) {
  const zones = FLATTEN_ZONES.filter((z) => z.airport === field.id);
  const g = field.surface.grid;
  return {
    id: field.id,
    bounds: field.data.bounds,
    height: zones[0]?.height ?? field.elevation - 0.1,
    grid: { data: g.data, cols: g.cols, rows: g.rows, minX: g.minX, minZ: g.minZ, cell: g.cell },
    rects: field.surface.rects,
    zones: zones.map((z) => z.polygon.flat()),
  };
}

/** Verge fade field of one airfield (main thread; tests). */
export function buildVergeField(field, opts) {
  return computeVergeField(vergeInput(field), opts);
}

/**
 * Computes the overlay arrays of all airfields in a Web Worker (main-thread fallback when workers
 * are unavailable or fail). The surface rasters are copied to the worker, never transferred.
 * @param {ReturnType<typeof vergeInput>[]} inputs
 * @param {{ worker?: boolean, opts?: object }} [o]
 * @returns {{ promise: Promise<ReturnType<typeof vergeMeshArrays>>, via: string, cancel(): void }}
 */
export function computeVergeArrays(inputs, { worker: useWorker = true, opts = {} } = {}) {
  let worker = null;
  let cancelled = false;
  let via = 'pending';
  const local = () =>
    new Promise((resolve, reject) => {
      // a macrotask later, so the caller's init is not held up by the fallback
      setTimeout(() => {
        if (cancelled) return reject(new Error('cancelled'));
        try {
          const arr = vergeMeshArrays(inputs.map((i) => computeVergeField(i, opts)), opts);
          via = 'main thread';
          resolve(arr);
        } catch (err) {
          reject(err);
        }
      }, 0);
    });
  const promise = new Promise((resolve, reject) => {
    if (useWorker && typeof Worker !== 'undefined') {
      try {
        worker = new Worker(new URL('./vergeWorker.js', import.meta.url), { type: 'module' });
      } catch (err) {
        console.warn('[airports] verge worker unavailable, computing on the main thread', err);
        worker = null;
      }
    }
    if (!worker) {
      local().then(resolve, reject);
      return;
    }
    let done = false;
    // a worker that never answers (blocked script, broken module loader) must not stall the caller
    const timer = setTimeout(() => fallback('timeout'), 30000);
    function fallback(why) {
      if (done || cancelled) return;
      done = true;
      clearTimeout(timer);
      console.warn(`[airports] verge worker failed (${why}), computing on the main thread`);
      worker?.terminate();
      worker = null;
      local().then(resolve, reject);
    }
    worker.onmessage = (e) => {
      if (done) return;
      if (e.data?.error) return fallback(e.data.error);
      done = true;
      clearTimeout(timer);
      worker?.terminate();
      worker = null;
      via = 'worker';
      resolve(e.data.result);
    };
    worker.onerror = (e) => {
      e.preventDefault?.();
      fallback(e.message || 'error');
    };
    worker.postMessage({ id: 1, inputs, opts });
  });
  return {
    promise,
    /** 'pending' | 'worker' | 'main thread' — where the arrays were computed */
    get via() {
      return via;
    },
    cancel() {
      cancelled = true;
      worker?.terminate();
      worker = null;
    },
  };
}

const VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec2 vUv;
varying float vDist;
void main() {
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vDist = length(mv.xyz);
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}
`;

const FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform sampler2D uField;
uniform vec3 uTint;
uniform float uStrength;
uniform float uDepthBias;
varying vec2 vUv;
varying float vDist;
void main() {
  #include <logdepthbuf_fragment>
  ${DEPTH_BIAS_GLSL}
  float f = texture2D(uField, vUv).r * uStrength;
  // far away the band is sub-pixel and fogged: leave the frame untouched
  f *= 1.0 - smoothstep(3000.0, 8000.0, vDist);
  // multiplied into the (sRGB) frame buffer by the blend unit: dst * src
  gl_FragColor = vec4(mix(vec3(1.0), uTint, f), 1.0);
}
`;

/**
 * The overlay mesh (single draw) from vergeMeshArrays() output — or from fade fields, for
 * convenience.
 * @param {ReturnType<typeof vergeMeshArrays> | ReturnType<typeof computeVergeField>[]} src
 * @returns {{ mesh: THREE.Mesh, dispose(): void, stats: {quads:number, texels:number}, uniforms: object }}
 */
export function createVergeMesh(src, opts) {
  const arr = Array.isArray(src) ? vergeMeshArrays(src, opts) : src;
  const tex = new THREE.DataTexture(arr.atlas, arr.AW, arr.AH, THREE.RedFormat, THREE.UnsignedByteType);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.flipY = false;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(arr.pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(arr.uv, 2));
  g.setIndex(new THREE.BufferAttribute(arr.idx, 1));
  g.computeBoundingSphere();
  const uniforms = {
    uField: { value: tex },
    // sRGB-space multiplier at the pavement edge: pale imagery (≈ 200,200,195) → dry grass (≈ 180,172,150)
    uTint: { value: new THREE.Vector3(0.9, 0.86, 0.77) },
    uStrength: { value: 1 },
    uDepthBias: { value: 0.0006 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERT,
    fragmentShader: FRAG,
    depthWrite: false,
    depthTest: true,
    transparent: false,
    toneMapped: false,
    fog: false,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.DstColorFactor,
    blendDst: THREE.ZeroFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'airport-verges';
  // after the terrain (−20/−19) and water (−10), before city roads (−1) and the pavement (0)
  mesh.renderOrder = -2;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return {
    mesh,
    uniforms,
    stats: { quads: arr.quads, texels: arr.AW * arr.AH },
    dispose() {
      g.dispose();
      mat.dispose();
      tex.dispose();
    },
  };
}
