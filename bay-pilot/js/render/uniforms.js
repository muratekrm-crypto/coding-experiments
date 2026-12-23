import * as THREE from '../../vendor/three.min.js';
// One object, shared by reference between every custom material: writing a
// value here updates the whole world for the next draw.
export const U = {
  uCam: { value: new THREE.Vector3() },
  uTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.5) },     // key light (sun, or moon at night)
  uSunCol: { value: new THREE.Vector3(10, 9, 8) },          // its irradiance at the ground
  uSunTrue: { value: new THREE.Vector3(0.4, 0.7, 0.5) },
  uMoonDir: { value: new THREE.Vector3(-0.4, 0.5, -0.5) },
  uSH: { value: Array.from({ length: 9 }, () => new THREE.Vector3()) },
  uNight: { value: 0 },                                     // 0 day .. 1 lights on
  uWind: { value: new THREE.Vector2(4, 1) },                // m/s towards +x,+z
  uWave: { value: 0.35 },                                   // sea state 0..1
  uHaze: { value: new THREE.Vector4(1, 0, 0.3, 0) },        // mie scale, marine haze per km, its scale height km
  uWet: { value: 0 },
  uOver: { value: 0 },                                      // how much of the sky a closed cloud ceiling hides
  tSky: { value: null },
  tTrans: { value: null },
  tNoise: { value: null },                                  // tiling RGBA value noise
  tWaves: { value: null },
  // shadows
  tShadow: { value: null },
  uShadowM: { value: Array.from({ length: 4 }, () => new THREE.Matrix4()) },
  uShadowR: { value: new THREE.Vector4(60, 400, 2000, 8000) },
  uShadowTexel: { value: new THREE.Vector4(0.05, 0.3, 1.5, 6) },
  uShadowOn: { value: 1 },
  uShadowRes: { value: 2048 },
  // clouds
  tCloudShadow: { value: null },
  uFogTop: { value: -1 },
  uCloudShadow: { value: new THREE.Vector4(0, 0, 1 / 60000, 0) },  // centre xz, 1/size, strength
  // imagery clipmap
  tClip: { value: null },
  uClip: { value: new THREE.Vector4(860, 1 / 2048, 8, 0) },        // reach of level 0, 1/span of level 0, levels
  tRel: { value: null },                                    // fine relief of the ground, its reach and scale
  uRel: { value: new THREE.Vector4(900, 1 / 2048, 2, 0) },
  tGnd: { value: null }, uGnd: { value: 0 },                // close-up texture of the ground
  tRoad: { value: null }, uRoad: { value: new THREE.Vector4() }, // streets around the camera and how far the two rings reach
  uParked: { value: 1e9 }, tFacA: { value: null }, tFacB: { value: null },           // house fronts, tower fronts, roofs
  tAux: { value: null },
  uExposure: { value: 1 },
  uCurve: { value: 1 / (2 * 6371000) },
  tExp: { value: null },
  tGlow: { value: new THREE.DataTexture(new Uint8Array([0]), 1, 1, THREE.RedFormat) }, // street-lamp density
  tLand: { value: new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1) }, uLand: { value: 0 },   // what the ground is made of
  uSlab: { value: new THREE.Vector4() }, uSlabD: { value: new THREE.Vector2(1, 0) },  // concrete slabs of the nearest airfield
  uThinK: { value: 0.001 },                                 // half a pixel per metre of distance
  // view rays: direction = uRX * ndc.x + uRY * ndc.y + uRZ
  uRX: { value: new THREE.Vector3() }, uRY: { value: new THREE.Vector3() }, uRZ: { value: new THREE.Vector3() },
  uProjZ: { value: new THREE.Vector4() },                   // A, B of the projection's z row, 1 if reversed, cockpit depth split
  uRes: { value: new THREE.Vector4() },                     // render size and its inverse
};
U.tGlow.value.needsUpdate = U.tLand.value.needsUpdate = true;
export const pick = (...names) => { const o = {}; for (const n of names) o[n] = U[n]; return o; };
export const ENV = ['uCam', 'uTime', 'uSunDir', 'uSunCol', 'uSunTrue', 'uMoonDir', 'uSH', 'uNight', 'uHaze', 'uWet', 'uOver', 'tSky', 'tNoise', 'uCurve', 'uWind',
  'tShadow', 'uShadowM', 'uShadowR', 'uShadowTexel', 'uShadowOn', 'uShadowRes', 'tCloudShadow', 'uCloudShadow', 'uFogTop'];
export const env = extra => Object.assign(pick(...ENV), extra);
