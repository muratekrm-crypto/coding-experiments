// Fallback ground when engine.data.tiles is missing (owner: T): a flat, procedurally textured plain at
// y = 0 (matching engine.world's default ground height) over the root square. The water system draws
// the sea outside it.
import * as THREE from 'three';
import { GLSL_NOISE } from '../../core/glsl.js';
import { FALLBACK_LIGHTING } from './shaders.js';

export const FALLBACK_HALF = 65536;

export function createFallbackGround(engine) {
  const lighting = engine.sky?.lighting;
  const su = engine.sharedUniforms;
  const geo = new THREE.PlaneGeometry(2 * FALLBACK_HALF, 2 * FALLBACK_HALF, 1, 1);   // the root square; sea outside
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    name: 'terrain-fallback',
    uniforms: { tSunDir: su.uSunDir, tSunColor: su.uSunColor, tAmbient: su.uAmbient, ...(lighting?.uniforms || {}) },
    vertexShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 vWorld;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec3 vWorld;
      ${GLSL_NOISE}
      ${lighting?.glsl || FALLBACK_LIGHTING}
      void main() {
        vec2 p = vWorld.xz;
        float f = fbm(p / 900.0), g = fbm(p / 130.0 + 7.0);
        vec2 cell = floor(p / 350.0 + vec2(f) * 0.6);
        float h = hash12(cell);
        vec3 a = mix(vec3(0.075, 0.085, 0.045), vec3(0.13, 0.11, 0.07), h);
        a = mix(a, vec3(0.05, 0.07, 0.035), smoothstep(0.55, 0.75, f));
        a *= 0.85 + 0.3 * g;
        vec3 n = vec3(0.0, 1.0, 0.0);
        vec3 E = keyLightIrradiance(vWorld) * max(keyLightDir().y, 0.0) * sunShadow(vWorld, n) + skyIrradiance(n);
        gl_FragColor = vec4(a * E * RECIPROCAL_PI, 1.0);
        #include <logdepthbuf_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'terrain-fallback';
  mesh.renderOrder = -10;
  mesh.layers.enable(1);
  return {
    mesh,
    update() {},
    dispose() { geo.dispose(); mat.dispose(); },
  };
}
