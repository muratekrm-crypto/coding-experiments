// Baseline render stage: renderer + physically-based sky + image-based lighting + sun with shadows.
// Used by the game (wrapped by the full post pipeline) and by every dev/test page so all modules are judged under the same light.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

export const SUN_PRESETS = {
  // elevation/azimuth in degrees (azimuth: 0 = north, 90 = east, 180 = south, 270 = west), turbidity, rayleigh, mie, exposure
  afternoon: { elev: 36, azim: 235, turbidity: 3.2, rayleigh: 1.25, mie: 0.0035, mieG: 0.82, exposure: 0.62, sunColor: '#fff1dc', sunIntensity: 3.6 },
  noon:      { elev: 62, azim: 200, turbidity: 2.6, rayleigh: 1.10, mie: 0.0030, mieG: 0.80, exposure: 0.55, sunColor: '#fff8ee', sunIntensity: 3.9 },
  golden:    { elev: 11, azim: 255, turbidity: 5.0, rayleigh: 1.90, mie: 0.0060, mieG: 0.90, exposure: 0.70, sunColor: '#ffb870', sunIntensity: 3.2 },
  night:     { elev: -12, azim: 255, turbidity: 6.0, rayleigh: 0.30, mie: 0.0020, mieG: 0.80, exposure: 0.55, sunColor: '#6f86c8', sunIntensity: 0.12 },
};

export function sunDirection(elevDeg, azimDeg, out = new THREE.Vector3()) {
  const el = THREE.MathUtils.degToRad(elevDeg), az = THREE.MathUtils.degToRad(azimDeg);
  // azimuth measured clockwise from north (-z); x east, z south
  return out.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
}

export function createStage({ canvas, width = innerWidth, height = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2), shot = false, preset = 'afternoon', shadowMapSize = 4096, antialias = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias, powerPreference: 'high-performance', preserveDrawingBuffer: shot, stencil: false });
  renderer.setPixelRatio(dpr);
  renderer.setSize(width, height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.62;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#9ec4ee');
  const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 12000);
  camera.position.set(6, 2.2, 8);

  // sky dome -------------------------------------------------------------------------------------------------
  const sky = new Sky();
  sky.scale.setScalar(9000);
  scene.add(sky);

  // sun ------------------------------------------------------------------------------------------------------
  const sun = new THREE.DirectionalLight('#fff1dc', 3.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadowMapSize, shadowMapSize);
  sun.shadow.bias = -0.00012;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 2.5;
  const sc = sun.shadow.camera; sc.left = -45; sc.right = 45; sc.top = 45; sc.bottom = -45; sc.near = 1; sc.far = 400;
  scene.add(sun); scene.add(sun.target);

  const hemi = new THREE.HemisphereLight('#bcd6ff', '#6b6a5c', 0.0); // IBL does the heavy lifting; kept for tweaking
  scene.add(hemi);

  const dir = new THREE.Vector3();
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envRT = null;
  const stage = {
    THREE, renderer, scene, camera, sky, sun, hemi, canvas, preset: null, shot,
    /** Aim the shadow frustum at a world point (call every frame for the player car). */
    followShadow(target, radius = 45) {
      const c = sun.shadow.camera;
      if (c.right !== radius) { c.left = -radius; c.right = radius; c.top = radius; c.bottom = -radius; c.updateProjectionMatrix(); }
      sun.target.position.copy(target);
      sun.position.copy(target).addScaledVector(dir, 200);
      sun.target.updateMatrixWorld();
    },
    setPreset(name) {
      const p = SUN_PRESETS[name] || SUN_PRESETS.afternoon; stage.preset = name; stage.presetData = p;
      sunDirection(p.elev, p.azim, dir);
      const u = sky.material.uniforms;
      u.turbidity.value = p.turbidity; u.rayleigh.value = p.rayleigh; u.mieCoefficient.value = p.mie; u.mieDirectionalG.value = p.mieG;
      u.sunPosition.value.copy(dir);
      sun.color.set(p.sunColor); sun.intensity = p.sunIntensity;
      renderer.toneMappingExposure = p.exposure;
      sun.position.copy(sun.target.position).addScaledVector(dir, 200);
      stage.rebuildEnvironment();
    },
    /** Bake sky + a neutral ground into a PMREM environment (replaced later by the dynamic probe in the full game). */
    rebuildEnvironment(groundColor = '#58564f') {
      const envScene = new THREE.Scene();
      const s2 = new Sky(); s2.scale.setScalar(9000); envScene.add(s2);
      for (const k of Object.keys(sky.material.uniforms)) if (s2.material.uniforms[k] && sky.material.uniforms[k].value !== undefined) { const v = sky.material.uniforms[k].value; if (v && v.copy) s2.material.uniforms[k].value.copy(v); else s2.material.uniforms[k].value = v; }
      const g = new THREE.Mesh(new THREE.CircleGeometry(8000, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: groundColor }));
      g.position.y = -2; envScene.add(g);
      if (envRT) envRT.dispose();
      envRT = pmrem.fromScene(envScene, 0, 0.1, 9000);
      scene.environment = envRT.texture;
      scene.environmentIntensity = 1.0;
      scene.background = null; // sky mesh draws the backdrop
      s2.material.dispose(); s2.geometry.dispose(); g.geometry.dispose(); g.material.dispose();
    },
    resize(w, h, d = dpr) { renderer.setPixelRatio(d); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); },
    render() { renderer.render(scene, camera); },
    get sunDir() { return dir; },
  };
  stage.setPreset(preset);
  return stage;
}
