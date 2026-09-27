// Key light (sun by day, moon by night) with a stable, texel-snapped ~600 m shadow frustum that
// follows the player aircraft, plus a hemisphere fill light.

import * as THREE from 'three';

const SHADOW_MAP = { low: 0, medium: 1024, high: 2048 };
const SHADOW_HALF = 300; // m: half-extent of the shadow frustum (600 m box)
const LIGHT_DIST = 2000; // m from the frustum centre toward the light

export function createLights(scene) {
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.name = 'env.sun';
  sun.castShadow = false;
  const cam = sun.shadow.camera;
  cam.left = -SHADOW_HALF;
  cam.right = SHADOW_HALF;
  cam.top = SHADOW_HALF;
  cam.bottom = -SHADOW_HALF;
  cam.near = 10;
  cam.far = LIGHT_DIST * 2;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.35;
  sun.shadow.radius = 2;
  sun.shadow.autoUpdate = true;
  scene.add(sun);
  scene.add(sun.target);

  const hemi = new THREE.HemisphereLight(0xbfd8ff, 0x55504a, 0.4);
  hemi.name = 'env.hemi';
  scene.add(hemi);

  // scratch
  const L = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const Y = new THREE.Vector3(0, 1, 0);
  const snapped = new THREE.Vector3();
  let mapSize = 0;

  return {
    sun,
    hemi,
    /** Shadow on/off + resolution for a quality level. Returns true if programs must recompile. */
    setQuality(renderer, quality) {
      const size = SHADOW_MAP[quality] ?? 1024;
      const enable = size > 0;
      const changed = enable !== sun.castShadow;
      renderer.shadowMap.enabled = enable;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      sun.castShadow = enable;
      if (enable && size !== mapSize) {
        sun.shadow.mapSize.set(size, size);
        sun.shadow.map?.dispose();
        sun.shadow.map = null;
        mapSize = size;
      }
      return changed;
    },
    /**
     * Places the light along `dir` (unit, toward the light) around `center`, snapping the frustum
     * to whole shadow-map texels in light space so shadows don't shimmer as the aircraft moves.
     */
    place(dir, center) {
      L.set(dir.x, dir.y, dir.z).normalize();
      // basis of the shadow camera (it looks along −L with world-up Y — same as Object3D.lookAt)
      right.crossVectors(Y, L);
      if (right.lengthSq() < 1e-8) right.set(1, 0, 0);
      right.normalize();
      up.crossVectors(L, right);
      const texel = (2 * SHADOW_HALF) / Math.max(mapSize || 1024, 1);
      const cx = Math.round(center.dot(right) / texel) * texel;
      const cy = Math.round(center.dot(up) / texel) * texel;
      const cz = center.dot(L);
      snapped.copy(right).multiplyScalar(cx).addScaledVector(up, cy).addScaledVector(L, cz);
      sun.target.position.copy(snapped);
      sun.position.copy(snapped).addScaledVector(L, LIGHT_DIST);
      sun.target.updateMatrixWorld();
      sun.updateMatrixWorld();
    },
  };
}
