// Street-light sprites (night): one shared additive Points material. Sprites are size-attenuated
// with a pixel clamp so they glitter far away and never become blobs up close. Fog: env's chunks
// with ENV_FOG_ADDITIVE only attenuate the light (no fog colour added to additive sprites); without
// env (sandbox) the lights are simply unfogged.
import * as THREE from 'three';

/** Linear colours per light kind: 0 sodium, 1 warm LED, 2 cool LED, 3 freeway high-mast. */
export const LIGHT_COLORS = [
  [1.0, 0.42, 0.1],
  [1.0, 0.72, 0.42],
  [0.82, 0.88, 1.0],
  [1.0, 0.66, 0.34],
];

export function createStreetLightMaterial(ctx) {
  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    ...(ctx.env?.fogUniforms ?? {}),
    uNight: { value: 0 },
    uScale: { value: 500 },
    uMaxPx: { value: 6 },
    uFar: { value: 25000 },
    uColors: { value: LIGHT_COLORS.map((c) => new THREE.Vector3(...c)) },
  };
  const mat = new THREE.ShaderMaterial({
    name: 'city-street-lights',
    uniforms,
    fog: true,
    defines: { ENV_FOG_ADDITIVE: '' },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      #include <logdepthbuf_pars_vertex>
      attribute float aKind;
      uniform float uNight;
      uniform float uScale;
      uniform float uMaxPx;
      uniform float uFar;
      uniform vec3 uColors[4];
      varying vec3 vCol;
      varying float vCore;
      varying float vPx;
      void main() {
        vec3 transformed = position;
        vec4 worldPosition = modelMatrix * vec4(transformed, 1.0);
        vec4 mvPosition = viewMatrix * worldPosition;
        gl_Position = projectionMatrix * mvPosition;
        float d = max(-mvPosition.z, 1.0);
        int k = int(aKind + 0.5);
        vec3 c = uColors[0];
        if (k == 1) c = uColors[1];
        else if (k == 2) c = uColors[2];
        else if (k == 3) c = uColors[3];
        float size = k == 3 ? 7.0 : 5.0;                 // apparent glow diameter (m)
        float px = size * uScale / d;
        // far lights: keep a minimum sprite but dim it (energy ~ area) so the grid glitters, not glows
        float minPx = 1.6;
        float dim = clamp(px / minPx, 0.0, 1.0);
        dim = mix(0.3, 0.8, dim) * (k == 3 ? 1.35 : 1.0);
        float fade = 1.0 - smoothstep(uFar * 0.8, uFar, d);
        gl_PointSize = clamp(px, minPx, uMaxPx);
        // the bright core shrinks relative to the sprite when the sprite is clamped (no blobs)
        vCore = clamp(px / gl_PointSize, 0.0, 1.0);
        vCol = c * dim * fade * uNight;
        if (uNight < 0.01 || fade <= 0.0) gl_PointSize = 0.0;
        vPx = gl_PointSize;
        #include <logdepthbuf_vertex>
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <fog_pars_fragment>
      #include <logdepthbuf_pars_fragment>
      varying vec3 vCol;
      varying float vCore;
      varying float vPx;
      void main() {
        #include <logdepthbuf_fragment>
        // falloff in PIXELS (a 2 px sprite samples r = 0.5 px, so the core must stay ≥ ~0.7 px wide)
        float rpx = length(gl_PointCoord - 0.5) * vPx;
        if (rpx > 0.5 * vPx) discard;
        float sc = max(0.7, 0.2 * vPx * vCore);
        float sh = max(1.1, 0.42 * vPx);
        float core = exp(-rpx * rpx / (sc * sc));
        float halo = exp(-rpx * rpx / (sh * sh)) * 0.22;
        vec3 light = vCol * (core * 1.05 + halo);
        gl_FragColor = vec4(light, 1.0);
        // env fog (ENV_FOG_ADDITIVE): applied inside tonemapping_fragment as pure attenuation
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #ifdef ENV_FOG_PARS
        #include <fog_fragment>
        #endif
      }`,
  });
  return mat;
}

/** Builds a Points object for a light chunk (Float32Array x,y,z,kind per light; world coords). */
export function createLightPoints(arr, material) {
  const n = arr.length / 4;
  // positions relative to the chunk centre (float precision), Points placed at the centre
  let cx = 0;
  let cz = 0;
  for (let i = 0; i < n; i++) {
    cx += arr[4 * i];
    cz += arr[4 * i + 2];
  }
  cx /= Math.max(1, n);
  cz /= Math.max(1, n);
  const pos = new Float32Array(n * 3);
  const kind = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    pos[3 * i] = arr[4 * i] - cx;
    pos[3 * i + 1] = arr[4 * i + 1];
    pos[3 * i + 2] = arr[4 * i + 2] - cz;
    kind[i] = arr[4 * i + 3];
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aKind', new THREE.BufferAttribute(kind, 1));
  g.computeBoundingSphere();
  const p = new THREE.Points(g, material);
  p.position.set(cx, 0, cz);
  p.matrixAutoUpdate = false;
  p.updateMatrix();
  p.renderOrder = 4;
  return p;
}
