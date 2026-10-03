// Quality presets + shared procedural textures + material registry (every lit material we create gets the
// static-venue-shadow patch so far-away shadows of the grandstands etc. exist without a huge dynamic map).
import * as THREE from 'three';
import { asphaltTextures, concreteTextures, grassTextures, dirtTextures, noiseTexture, fenceTexture } from './textures.js';
import { patchSunShadow } from './atmosphere.js';

export const QUALITY = {
  low:    { name: 'low',    tex: 512,  shadowMap: 1024, shadowHalf: 70,  shadowRadius: 1.5, staticShadowMap: 2048, crowdRange: 0,   crowdDensity: 0.0,  detail: 0.35, aniso: 4,  rubberRes: 1 },
  medium: { name: 'medium', tex: 1024, shadowMap: 2048, shadowHalf: 85,  shadowRadius: 2.0, staticShadowMap: 4096, crowdRange: 110, crowdDensity: 0.7,  detail: 0.65, aniso: 8,  rubberRes: 1 },
  high:   { name: 'high',   tex: 2048, shadowMap: 4096, shadowHalf: 100, shadowRadius: 2.5, staticShadowMap: 4096, crowdRange: 170, crowdDensity: 0.9,  detail: 1.0,  aniso: 16, rubberRes: 2 },
  ultra:  { name: 'ultra',  tex: 2048, shadowMap: 4096, shadowHalf: 130, shadowRadius: 2.5, staticShadowMap: 8192, crowdRange: 260, crowdDensity: 1.0,  detail: 1.3,  aniso: 16, rubberRes: 2 },
};

export function createMaterials({ renderer, quality: Q, sky, track }) {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const aniso = Math.min(Q.aniso, maxAniso);
  const T = {};
  T.asphalt = asphaltTextures(Q.tex, aniso);
  T.concrete = concreteTextures(Math.min(Q.tex, 1024), aniso);
  T.grass = grassTextures(Math.min(Q.tex, 1024), aniso);
  T.dirt = dirtTextures(Math.min(Q.tex, 1024), aniso);
  T.noise = noiseTexture(512);
  T.fence = fenceTexture(256);

  const registry = [];
  let staticShadow = null;

  const api = {
    T, aniso,
    // register a lit material: gets the static shadow patch (+ optional extra onBeforeCompile)
    lit(material, extra, cacheKey) {
      if (cacheKey) material.userData.cacheKey = cacheKey;
      registry.push({ material, extra });
      if (staticShadow) patchSunShadow(material, staticShadow, extra);
      else if (extra) { material.onBeforeCompile = extra; material.customProgramCacheKey = () => cacheKey || material.uuid; }
      return material;
    },
    setStaticShadow(ss) {
      staticShadow = ss;
      for (const r of registry) patchSunShadow(r.material, ss, r.extra);
    },
    dispose() {
      for (const k of Object.keys(T)) {
        const v = T[k];
        if (v && v.isTexture) v.dispose(); else if (v) for (const t of Object.values(v)) t?.isTexture && t.dispose();
      }
      for (const r of registry) r.material.dispose();
    },
  };

  // ---------------------------------------------------------------- generic family (vertex coloured, world-uv detail)
  // concrete: vertex colour x neutral concrete detail (uv in metres / 4)
  api.concrete = api.lit(new THREE.MeshStandardMaterial({
    name: 'concrete', vertexColors: true, map: T.concrete.map, normalMap: T.concrete.normal, normalScale: new THREE.Vector2(0.6, 0.6),
    roughnessMap: T.concrete.rough, roughness: 1, metalness: 0,
  }), null, 'concrete');
  // painted steel / plastic / signage base (smoother)
  api.painted = api.lit(new THREE.MeshStandardMaterial({ name: 'painted', vertexColors: true, roughness: 0.55, metalness: 0.0 }), null, 'painted');
  api.metal = api.lit(new THREE.MeshStandardMaterial({ name: 'metal', vertexColors: true, roughness: 0.38, metalness: 0.85 }), null, 'metal');
  api.glass = api.lit(new THREE.MeshStandardMaterial({ name: 'glass', color: 0x1a2630, roughness: 0.06, metalness: 0.0, envMapIntensity: 1.3 }), null, 'glass');
  api.rubber = api.lit(new THREE.MeshStandardMaterial({ name: 'tyre', color: 0x111111, roughness: 0.82, metalness: 0 }), null, 'tyre');
  return api;
}
