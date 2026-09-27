// Sky rendering: sky-view LUT (re-rendered only when the sun or the camera altitude changes), the
// dome that follows the camera (drawn first, no depth — works with the logarithmic depth buffer),
// and a small PMREM environment map refreshed only when the sky changes noticeably.

import * as THREE from 'three';
import { TRANSMITTANCE_W, TRANSMITTANCE_H, MS_SIZE } from './atmosphere.js';
import { LUT_VERTEX, skyLutFragment, DOME_VERTEX, domeFragment, envFragment, ENV_VERTEX } from './skyShader.js';

function halfFloatTexture(data, w, h) {
  const half = new Uint16Array(data.length);
  for (let i = 0; i < data.length; i++) half[i] = THREE.DataUtils.toHalfFloat(data[i]);
  const tex = new THREE.DataTexture(half, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function fullscreenTriangle(material) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const m = new THREE.Mesh(g, material);
  m.frustumCulled = false;
  return m;
}

/**
 * @param {THREE.WebGLRenderer} renderer
 * @param {object} atm   CPU atmosphere (LUT data)
 * @param {object} fogUniforms shared env fog uniforms (for Karl seen in the sky)
 */
export function createSky(renderer, atm, fogUniforms, { lutWidth = 128, lutHeight = 80, envSize = 64 } = {}) {
  const transTex = halfFloatTexture(atm.transmittanceData, TRANSMITTANCE_W, TRANSMITTANCE_H);
  const msTex = halfFloatTexture(atm.msData, MS_SIZE, MS_SIZE);

  // --- sky-view LUT
  const lutRT = new THREE.WebGLRenderTarget(lutWidth, lutHeight, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    wrapS: THREE.ClampToEdgeWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
    depthBuffer: false,
    generateMipmaps: false,
  });
  lutRT.texture.name = 'env.skyViewLUT';
  const lutMat = new THREE.ShaderMaterial({
    name: 'env.skyLutPass',
    vertexShader: LUT_VERTEX,
    fragmentShader: skyLutFragment(30),
    uniforms: {
      uTransLUT: { value: transTex },
      uMsLUT: { value: msTex },
      uCamH: { value: 10 },
      uSunY: { value: 0.5 },
      uSize: { value: new THREE.Vector2(lutWidth, lutHeight) },
    },
    depthTest: false,
    depthWrite: false,
  });
  const lutScene = new THREE.Scene();
  lutScene.add(fullscreenTriangle(lutMat));
  const lutCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  // uniforms shared by the dome and the env-map source
  const shared = {
    uSkyLUT: { value: lutRT.texture },
    uLut: { value: new THREE.Vector4(10, lutWidth, lutHeight, 0) },
    uSunDirection: { value: new THREE.Vector3(0, 1, 0) },
    uMoonDirection: { value: new THREE.Vector3(0, -1, 0) },
    uSkyScale: { value: new THREE.Vector4(3, 20000, 1, 2.4) },
    uSunDisc: { value: new THREE.Vector3(1, 1, 1) },
    uNightZenith: { value: new THREE.Vector3() },
    uNightHorizon: { value: new THREE.Vector3() },
    uGround: { value: new THREE.Vector3(0.02, 0.03, 0.04) },
    uMoonShade: { value: new THREE.Vector4(0.015, 0.35, 0, 0) },
  };

  // --- dome
  const domeMat = new THREE.ShaderMaterial({
    name: 'env.skyDome',
    vertexShader: DOME_VERTEX,
    fragmentShader: domeFragment(),
    uniforms: { ...fogUniforms, ...shared },
    side: THREE.BackSide,
    depthTest: false,
    depthWrite: false,
    fog: false,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), domeMat);
  dome.name = 'env.skyDome';
  dome.frustumCulled = false;
  dome.renderOrder = -1e6;
  dome.matrixAutoUpdate = false;

  // --- environment map (PMREM): sky source scene rendered by a cube camera, then prefiltered
  const envMat = new THREE.ShaderMaterial({
    name: 'env.envSource',
    vertexShader: ENV_VERTEX,
    fragmentShader: envFragment(),
    uniforms: shared,
    side: THREE.BackSide,
    depthTest: false,
    depthWrite: false,
  });
  const envScene = new THREE.Scene();
  const envMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), envMat);
  envMesh.frustumCulled = false;
  envScene.add(envMesh);
  let cubeRT = null;
  let cubeCam = null;
  let pmrem = null;
  let pmremRT = null;
  let cubeSize = 0;

  function ensureEnvTargets(size) {
    if (cubeRT && cubeSize === size) return;
    cubeRT?.dispose();
    pmremRT?.dispose();
    pmremRT = null;
    cubeSize = size;
    cubeRT = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false });
    cubeCam = new THREE.CubeCamera(0.1, 10, cubeRT);
    envScene.add(cubeCam);
  }

  const state = { lutH: NaN, lutSunY: NaN, lutRenders: 0, envRenders: 0 };

  return {
    dome,
    shared,
    transTex,
    msTex,
    lutTexture: lutRT.texture,
    state,

    /** Re-renders the sky-view LUT when the sun or the viewer altitude changed enough. */
    updateLut(camH, sunY, force = false) {
      const h = Math.max(camH, 1);
      const dh = Math.abs(h - state.lutH);
      if (!force && dh < Math.max(25, h * 0.03) && Math.abs(sunY - state.lutSunY) < 2e-4) return false;
      lutMat.uniforms.uCamH.value = h;
      lutMat.uniforms.uSunY.value = sunY;
      const prev = renderer.getRenderTarget();
      const prevXr = renderer.xr.enabled;
      renderer.xr.enabled = false;
      renderer.setRenderTarget(lutRT);
      renderer.render(lutScene, lutCam);
      renderer.setRenderTarget(prev);
      renderer.xr.enabled = prevXr;
      state.lutH = h;
      state.lutSunY = sunY;
      state.lutRenders++;
      shared.uLut.value.x = h;
      return true;
    },

    /** Renders the env-map source into a cube and prefilters it (PMREM). Returns the texture. */
    renderEnvironment(size = envSize) {
      ensureEnvTargets(size);
      pmrem ??= new THREE.PMREMGenerator(renderer);
      cubeCam.update(renderer, envScene);
      pmremRT = pmrem.fromCubemap(cubeRT.texture, pmremRT);
      state.envRenders++;
      return pmremRT.texture;
    },

    dispose() {
      lutRT.dispose();
      transTex.dispose();
      msTex.dispose();
      lutMat.dispose();
      domeMat.dispose();
      envMat.dispose();
      dome.geometry.dispose();
      envMesh.geometry.dispose();
      cubeRT?.dispose();
      pmremRT?.dispose();
      pmrem?.dispose();
    },
  };
}
