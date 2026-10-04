// Key light (sun by day, moon by night), hemisphere fill, the texel-snapped shadow frustum and the
// tone-mapping exposure.
import * as THREE from 'three';

/** Shadow map size by quality (low: no shadows). */
export const SHADOW_SIZE = Object.freeze({ low: 0, medium: 1024, high: 2048 });
/** Half-size (m) of the orthographic shadow frustum (~600 m across). */
export const SHADOW_HALF = 300;
const LIGHT_DISTANCE = 3000;

export function createLights(ctx) {
  const { scene, renderer } = ctx;
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.name = 'env-sun';
  const target = new THREE.Object3D();
  target.name = 'env-sun-target';
  sun.target = target;
  const sc = sun.shadow.camera;
  sc.left = -SHADOW_HALF;
  sc.right = SHADOW_HALF;
  sc.top = SHADOW_HALF;
  sc.bottom = -SHADOW_HALF;
  sc.near = 10;
  sc.far = LIGHT_DISTANCE * 2;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.35;
  scene.add(sun, target);

  const hemi = new THREE.HemisphereLight(0xbcd4ee, 0x4a4436, 1);
  hemi.name = 'env-hemi';
  scene.add(hemi);

  const dir = new THREE.Vector3(0, 1, 0);
  const centre = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const lightRot = new THREE.Matrix4();
  const lightRotInv = new THREE.Matrix4();
  const up = new THREE.Vector3(0, 1, 0);
  const origin = new THREE.Vector3(0, 0, 0);

  function applyQuality(quality) {
    const size = SHADOW_SIZE[quality] ?? 1024;
    const want = size > 0;
    if (want && !renderer.shadowMap.enabled) renderer.shadowMap.enabled = true;
    sun.castShadow = want;
    if (want && sun.shadow.mapSize.x !== size) {
      sun.shadow.mapSize.set(size, size);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    }
  }
  applyQuality(ctx.settings.quality);

  /** Where the shadow frustum is centred: aircraft model -> aircraft state -> camera. */
  function shadowCentre(out) {
    const holder = ctx.aircraftVisual?.holder;
    if (holder?.isObject3D) return holder.getWorldPosition(out);
    const p = ctx.aircraft?.state?.position;
    if (p && Number.isFinite(p.x)) return out.set(p.x, p.y, p.z);
    return ctx.camera.getWorldPosition(out);
  }

  return {
    sun,
    hemi,
    applyQuality,
    /**
     * Sets colours/intensities from a palette (palette.js). Only colours, intensities and the
     * direction change: the light count, visibility and castShadow stay constant (no recompiles).
     */
    setPalette(p) {
      const k = p.key;
      dir.set(k.dir.x, k.dir.y, k.dir.z).normalize();
      // keep the key light above the horizon so terrain is never lit from below
      if (dir.y < 0.02) {
        dir.y = 0.02;
        dir.normalize();
      }
      sun.color.setRGB(k.color[0], k.color[1], k.color[2], THREE.LinearSRGBColorSpace);
      // NEVER toggle sun.visible / castShadow with the time of day: an invisible light is dropped from
      // the renderer's light list, which changes the light/shadow counts and forces EVERY lit material
      // to switch shader program (multi-second hitch at twilight). Intensity 0 is free.
      sun.intensity = k.intensity;
      hemi.color.setRGB(...p.hemi.sky, THREE.LinearSRGBColorSpace);
      hemi.groundColor.setRGB(...p.hemi.ground, THREE.LinearSRGBColorSpace);
      hemi.intensity = 1;
    },
    update() {
      shadowCentre(centre);
      // texel snapping: move the frustum in whole shadow-map texels (in light space) so the shadow
      // edges do not crawl while the aircraft moves
      const size = sun.shadow.mapSize.x || 1024;
      const texel = (2 * SHADOW_HALF) / size;
      // light-space basis exactly as DirectionalLightShadow builds it (camera at +dir looking at 0)
      lightRot.lookAt(dir, origin, up.set(0, 1, 0));
      lightRotInv.copy(lightRot).invert();
      tmp.copy(centre).applyMatrix4(lightRotInv);
      tmp.x = Math.round(tmp.x / texel) * texel;
      tmp.y = Math.round(tmp.y / texel) * texel;
      tmp.applyMatrix4(lightRot);
      target.position.copy(tmp);
      sun.position.copy(tmp).addScaledVector(dir, LIGHT_DISTANCE);
      target.updateMatrixWorld();
      sun.updateMatrixWorld();
    },
    dispose() {
      scene.remove(sun, target, hemi);
      sun.shadow.map?.dispose();
      sun.dispose();
      hemi.dispose();
    },
  };
}
