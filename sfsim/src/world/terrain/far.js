// Far land ring (owner: T) — stand-in for A1's far-ring data (tiles.json `far`, not delivered yet):
// a coarse ring from the root edge (heights of the root border) sloping to sea level at ±131 km and
// flat to ±524 km, coloured by smearing the root-edge imagery outward; drawn only on the land side of
// the ocean/bay line (the water far ring covers the Pacific side).
import * as THREE from 'three';
import { GLSL_NOISE } from '../../core/glsl.js';
import { lonLatToLocal } from '../../core/geo.js';
import { WATER_COMMON, POLY_LONLAT, makeRing } from '../water/shaders.js';
import { FALLBACK_LIGHTING } from './shaders.js';

export function createFarLand(engine, tiles, root, groundTexture) {
  const cx = root.x0 + root.size / 2, cz = root.z0 + root.size / 2, sc = root.size / 131072;
  const geo = makeRing(64, (x, z, ring) => {
    if (ring >= 2) return -2;
    const wx = cx + x * sc, wz = cz + z * sc;
    const ex = Math.min(Math.max(wx, root.x0 + 1), root.x0 + root.size - 1), ez = Math.min(Math.max(wz, root.z0 + 1), root.z0 + root.size - 1);
    const h = Math.max(0, tiles.getHeight(ex, ez));
    return ring === 0 ? h - 3 : h * 0.35 - 2;       // slightly below the root edge (its skirts close the seam)
  });
  const poly = POLY_LONLAT.map(([lon, lat]) => lonLatToLocal(lon, lat));
  const polyU = [];
  for (let k = 0; k < 5; k++) polyU.push(new THREE.Vector4(poly[2 * k].x, poly[2 * k].z, poly[2 * k + 1].x, poly[2 * k + 1].z));
  const lighting = engine.sky?.lighting, su = engine.sharedUniforms;
  const mat = new THREE.ShaderMaterial({
    name: 'terrain-far',
    uniforms: { ...groundTexture.uniforms, uPoly: { value: polyU }, uEdge: { value: new THREE.Vector4(root.x0, root.z0, root.x0 + root.size, root.z0 + root.size) },
      tSunDir: su.uSunDir, tSunColor: su.uSunColor, tAmbient: su.uAmbient, ...(lighting?.uniforms || {}) },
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
      uniform vec4 uEdge;
      varying vec3 vWorld;
      ${GLSL_NOISE}
      ${WATER_COMMON}
      ${groundTexture.glslLod}
      ${lighting?.glsl || FALLBACK_LIGHTING}
      void main() {
        if (oceanExposure(vWorld.xz) >= 0.5) discard;
        vec2 e = clamp(vWorld.xz, uEdge.xy + 200.0, uEdge.zw - 200.0);
        vec3 a = groundAlbedoLod(e + (vWorld.xz - e) * 0.02, 7.0);
        a *= 0.8 + 0.4 * fbm(vWorld.xz / 9000.0);
        vec3 n = vec3(0.0, 1.0, 0.0);
        vec3 E = keyLightIrradiance(vWorld) * max(keyLightDir().y, 0.0) * sunShadow(vWorld, n) + skyIrradiance(n);
        gl_FragColor = vec4(a * E * RECIPROCAL_PI, 1.0);
        #include <logdepthbuf_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'terrain-far-land';
  mesh.position.set(cx, 0, cz); mesh.scale.set(sc, 1, sc); mesh.updateMatrix(); mesh.matrixAutoUpdate = false;
  mesh.frustumCulled = false; mesh.renderOrder = -9;
  return { mesh, dispose() { geo.dispose(); mat.dispose(); } };
}
