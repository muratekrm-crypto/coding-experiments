// Material registry: every lit material goes through reg(), which wires up cascaded shadows, the shared aerial-
// perspective uniforms, and an optional custom shader hook (with its own program cache key).
import * as THREE from 'three';

/** uniforms shared by every registered material */
export const GU = {
  sunDir: { value: new THREE.Vector3(0, 1, 0) },     // direction towards the sun
  sunScatter: { value: new THREE.Color(1, 0.9, 0.7) }, // haze colour looking towards the sun
  time: { value: 0 },
  night: { value: 0 },
  // cloud shadows (filled in by render/clouds.js)
  cloudW: { value: null }, cloudN: { value: null }, cloudOff: { value: new THREE.Vector2() }, cloudCov: { value: 0 }, cloudBase: { value: 1500 }, cloudTop: { value: 3300 },
};

/* Height-dependent aerial perspective replaces three's distance fog for every material (built-in or custom):
   density falls off exponentially with altitude, so the ground hazes out from high up while the sky stays clear,
   and the haze brightens and warms towards the sun. scene.fog is a THREE.Fog whose `near` carries the sea-level
   extinction (1/m) and `far` the scale height (m). */
THREE.ShaderChunk.fog_pars_vertex = `
#ifdef USE_FOG
  varying vec3 vFogWorld;
#endif`;
THREE.ShaderChunk.fog_vertex = `
#ifdef USE_FOG
  vFogWorld = transpose( mat3( viewMatrix ) ) * ( mvPosition.xyz - viewMatrix[ 3 ].xyz );
#endif`;
THREE.ShaderChunk.fog_pars_fragment = `
#ifdef USE_FOG
  uniform vec3 fogColor;
  varying vec3 vFogWorld;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear;
    uniform float fogFar;
  #endif
  uniform vec3 uFogSun;
  uniform vec3 uFogSunCol;
#endif`;
THREE.ShaderChunk.fog_fragment = `
#ifdef USE_FOG
  {
    vec3 fogRay = vFogWorld - cameraPosition;
    float fogDist = length( fogRay );
    #ifdef FOG_EXP2
      float fogDens = fogDensity, fogH = 1400.0;
    #else
      float fogDens = fogNear, fogH = fogFar;
    #endif
    float fh0 = max( cameraPosition.y, 0.0 ), fh1 = max( vFogWorld.y, 0.0 ), fdh = fh1 - fh0;
    float fe0 = exp( - fh0 / fogH );
    float fAvg = abs( fdh ) > 0.5 ? fogDens * fogH * ( fe0 - exp( - fh1 / fogH ) ) / fdh : fogDens * fe0;
    float fogFactor = 1.0 - exp( - max( fAvg, 0.0 ) * fogDist );
    vec3 fogDir = fogRay / max( fogDist, 1e-3 );
    float fSun = pow( max( dot( fogDir, uFogSun ), 0.0 ), 6.0 );
    gl_FragColor.rgb = mix( gl_FragColor.rgb, mix( fogColor, uFogSunCol, fSun ), fogFactor );
  }
#endif`;

let csm = null;
const registry = new Set();
export function attachCSM(c) { csm = c; for (const m of registry) setupCSM(m); }
function setupCSM(m) {
  if (!csm || m.userData.csmDone) return;
  const own = m.onBeforeCompile;           // our wrapper (set in reg)
  csm.setupMaterial(m);                    // replaces onBeforeCompile with CSM's uniform hook
  const csmHook = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => { csmHook.call(m, sh, r); own.call(m, sh, r); };
  m.userData.csmDone = true;
  m.needsUpdate = true;
}

/**
 * Register a lit material. hook(shader) may edit the shader; key must be unique per hook variant.
 * Returns the material.
 */
export function reg(m, hook = null, key = '') {
  m.onBeforeCompile = (sh, r) => {
    sh.uniforms.uFogSun = GU.sunDir;
    sh.uniforms.uFogSunCol = GU.sunScatter;
    sh.uniforms.uCloudW = GU.cloudW; sh.uniforms.uCloudN = GU.cloudN; sh.uniforms.uCloudOff = GU.cloudOff; sh.uniforms.uCloudCov = GU.cloudCov;
    sh.uniforms.uCloudBase = GU.cloudBase; sh.uniforms.uCloudTop = GU.cloudTop;
    if (hook) hook(sh, r);
  };
  const k = 'reg:' + (key || (hook ? 'hook' + (++hookId) : 'plain'));
  m.customProgramCacheKey = () => k;
  registry.add(m);
  setupCSM(m);
  return m;
}
let hookId = 0;

/** helpers for editing shader source */
export function inject(src, anchor, code, after = true) {
  if (!src.includes(anchor)) throw new Error('shader anchor missing: ' + anchor);
  return src.replace(anchor, after ? anchor + '\n' + code : code + '\n' + anchor);
}
export function replaceChunk(src, anchor, code) {
  if (!src.includes(anchor)) throw new Error('shader anchor missing: ' + anchor);
  return src.replace(anchor, code);
}
