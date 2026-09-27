// Lighting: one key light (sun by day, moon by night) with camera-following cascaded shadow maps.
//
// Built on three r186's native SunLight (cascades live in one shadow atlas and every built-in lit
// material — MeshStandardMaterial & co, including ones using onBeforeCompile — gets them with no
// material changes). We patch THREE.ShaderChunk globally (once, before any program compiles) to:
//   * raise the cascade count to MAX_CASCADES (2x2 atlas),
//   * use a smooth 9-tap / 5x5-texel tent PCF (Castano 2013) instead of noisy Vogel taps,
//   * scale the normal-offset bias per cascade by its texel size (stored in cascadeData.w).
// Ambient comes from image-based lighting (scene.environment = env.envMap, set by the sky).
import * as THREE from 'three';
import { SunLight } from 'three/addons/lights/SunLight.js';
import { SunLightShadow } from 'three/addons/lights/SunLightShadow.js';

export const MAX_CASCADES = 4;

const SUN_SHADOW_GLSL = /* glsl */ `
#if defined( USE_SHADOWMAP ) && NUM_SUN_LIGHT_SHADOWS > 0
#if defined( SHADOWMAP_TYPE_PCF )
float sunTentPCF( sampler2DShadow m, vec2 size, vec3 c ) {
  vec2 uv = c.xy * size;
  vec2 base = floor( uv + 0.5 );
  float s = uv.x + 0.5 - base.x;
  float t = uv.y + 0.5 - base.y;
  vec2 inv = 1.0 / size;
  base = ( base - 0.5 ) * inv;
  float uw0 = 4.0 - 3.0 * s, uw2 = 1.0 + 3.0 * s;
  float u0 = ( 3.0 - 2.0 * s ) / uw0 - 2.0, u1 = ( 3.0 + s ) / 7.0, u2 = s / uw2 + 2.0;
  float vw0 = 4.0 - 3.0 * t, vw2 = 1.0 + 3.0 * t;
  float v0 = ( 3.0 - 2.0 * t ) / vw0 - 2.0, v1 = ( 3.0 + t ) / 7.0, v2 = t / vw2 + 2.0;
  float sum = 0.0;
  sum += uw0 * vw0 * texture( m, vec3( base + vec2( u0, v0 ) * inv, c.z ) );
  sum += 7.0 * vw0 * texture( m, vec3( base + vec2( u1, v0 ) * inv, c.z ) );
  sum += uw2 * vw0 * texture( m, vec3( base + vec2( u2, v0 ) * inv, c.z ) );
  sum += uw0 * 7.0 * texture( m, vec3( base + vec2( u0, v1 ) * inv, c.z ) );
  sum += 49.0 * texture( m, vec3( base + vec2( u1, v1 ) * inv, c.z ) );
  sum += uw2 * 7.0 * texture( m, vec3( base + vec2( u2, v1 ) * inv, c.z ) );
  sum += uw0 * vw2 * texture( m, vec3( base + vec2( u0, v2 ) * inv, c.z ) );
  sum += 7.0 * vw2 * texture( m, vec3( base + vec2( u1, v2 ) * inv, c.z ) );
  sum += uw2 * vw2 * texture( m, vec3( base + vec2( u2, v2 ) * inv, c.z ) );
  return sum / 144.0;
}
#endif
float getSunShadowFS(
  #if defined( SHADOWMAP_TYPE_PCF )
  sampler2DShadow shadowMap,
  #else
  sampler2D shadowMap,
  #endif
  SunLightShadow sls, int shadowIndex ) {
  float viewDepth = vSunShadowWorldPosition.w;
  int off = shadowIndex * SUN_LIGHT_CASCADES;
  float shadow = 1.0;
  for ( int i = SUN_LIGHT_CASCADES - 1; i >= 0; i -- ) {
    vec4 cascade = sunShadowCascade[ off + i ];
    if ( viewDepth >= cascade.x && viewDepth < cascade.y ) {
      vec4 wp = vec4( vSunShadowWorldPosition.xyz + vSunShadowWorldNormal * ( sls.shadowNormalBias * cascade.w ), 1.0 );
      vec4 sc = sunShadowMatrix[ off + i ] * wp;
      sc.xyz /= sc.w;
      vec2 tile = vec2( float( i - ( i / 2 ) * 2 ), float( i / 2 ) ) * 0.5;
      float cs = 1.0;
      if ( sc.z <= 1.0 && all( greaterThan( sc.xy, tile ) ) && all( lessThan( sc.xy, tile + 0.5 ) ) ) {
        #if defined( SHADOWMAP_TYPE_PCF )
        cs = sunTentPCF( shadowMap, sls.shadowMapSize, vec3( sc.xy, sc.z + sls.shadowBias ) );
        #else
        cs = getShadow( shadowMap, sls.shadowMapSize, 1.0, sls.shadowBias, sls.shadowRadius, vec4( sc.xyz, 1.0 ) );
        #endif
      }
      cs = mix( 1.0, cs, sls.shadowIntensity );
      shadow = mix( cs, shadow, smoothstep( cascade.z, cascade.y, viewDepth ) );
    }
  }
  return shadow;
}
#endif
`;

let patched = false;
/** Patches three's shader chunks once (must run before any lit program compiles). */
export function patchShadowChunks() {
  if (patched) return true;
  const C = THREE.ShaderChunk;
  const define = '#define SUN_LIGHT_CASCADES 2';
  const call = 'getSunShadow( sunShadowMap[ i ], sunLightShadow, UNROLLED_LOOP_INDEX )';
  if (!C.shadowmap_pars_fragment.includes(define) || !C.lights_fragment_begin.includes(call)) {
    console.warn('[lighting] three.js shadow chunks changed; cascaded sun shadows limited to 2 cascades');
    return false;
  }
  C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.replace(define, `#define SUN_LIGHT_CASCADES ${MAX_CASCADES}`) + SUN_SHADOW_GLSL;
  C.lights_fragment_begin = C.lights_fragment_begin.replace(call, call.replace('getSunShadow', 'getSunShadowFS'));
  C.shadowmask_pars_fragment = C.shadowmask_pars_fragment.replace('getSunShadow( sunShadowMap[ i ], sunLight, UNROLLED_LOOP_INDEX )', 'getSunShadowFS( sunShadowMap[ i ], sunLight, UNROLLED_LOOP_INDEX )');
  patched = true;
  return true;
}

const _L = new THREE.Vector3(), _up = new THREE.Vector3(), _c = new THREE.Vector3(), _o = new THREE.Vector3();
const _rot = new THREE.Matrix4(), _rotT = new THREE.Matrix4(), _v2l = new THREE.Matrix4();
const _nc = [0, 1, 2, 3].map(() => new THREE.Vector3());
const _fc = [0, 1, 2, 3].map(() => new THREE.Vector3());
const _cc = [0, 1, 2, 3, 4, 5, 6, 7].map(() => new THREE.Vector3());

/**
 * Cascaded shadow for SunLight, fitted for a flight sim: practical (log-heavy) splits up to an
 * altitude-aware shadow distance, bounding-sphere cascades (rotation invariant), texel snapped,
 * caster range extended toward the sun far enough for tall buildings at low sun.
 */
export class FlightSunShadow extends SunLightShadow {
  constructor() {
    super();
    while (this._cameras.length < MAX_CASCADES) {
      this._cameras.push(new THREE.OrthographicCamera());
      this._matrices.push(new THREE.Matrix4());
      this._frustums.push(new THREE.Frustum());
      this._cascadeData.push(new THREE.Vector4());
    }
    while (this._viewports.length < MAX_CASCADES) this._viewports.push(new THREE.Vector4());
    this._viewportCount = MAX_CASCADES;
    this._frameExtents.set(2, 2);
    this.cascades = 3;          // active cascades (<= MAX_CASCADES)
    this.distance = 2000;       // meters of view depth covered
    this.lambda = 0.9;          // log/uniform split blend
    this.casterHeight = 700;    // tallest caster above the receivers (m)
    this.splits = new Float32Array(MAX_CASCADES + 1);
  }

  updateMatrices(light, cam) {
    if (!cam || !cam.isPerspectiveCamera) return;
    const res = this.mapSize.x;
    const insetTex = 5;
    const inset = insetTex / res;
    const resEff = res - 2 * insetTex;
    const K = Math.min(this.cascades, MAX_CASCADES);
    const near = Math.max(cam.near, 0.25);
    const far = Math.min(this.distance, cam.far);
    const S = this.splits;
    S[0] = near;
    for (let i = 1; i <= K; i++) {
      const a = i / K;
      S[i] = this.lambda * Math.max(near, 1) * Math.pow(far / Math.max(near, 1), a) + (1 - this.lambda) * (near + (far - near) * a);
    }
    S[K] = far;

    _L.setFromMatrixPosition(light.matrixWorld).normalize(); // toward the light
    _up.set(0, 1, 0);
    if (Math.abs(_L.y) > 0.99) _up.set(0, 0, 1);
    // rotation whose +Z points toward the light
    _rot.lookAt(_o.set(0, 0, 0), _c.copy(_L).negate(), _up);
    _rotT.copy(_rot).transpose();
    _v2l.copy(_rotT).multiply(cam.matrixWorld);
    const inv = cam.projectionMatrixInverse;
    for (let i = 0; i < 4; i++) {
      const x = i === 0 || i === 1 ? 1 : -1, y = i === 0 || i === 3 ? 1 : -1;
      _nc[i].set(x, y, -1).applyMatrix4(inv);   // view space near-plane corner (z = -near)
    }
    const nearZ = -_nc[0].z;
    const sinEl = Math.max(0.05, _L.y);
    const casterRange = Math.min(this.casterHeight / sinEl, 14000);

    for (let i = 0; i < MAX_CASCADES; i++) {
      const camI = this._cameras[i];
      const vp = this._viewports[i];
      const col = i % 2, row = (i / 2) | 0;
      vp.set(col + inset, row + inset, 1 - 2 * inset, 1 - 2 * inset);
      if (i >= K) {
        // disabled cascade: empty frustum far away, never selected in the shader
        camI.position.set(0, -1e7, 0);
        camI.quaternion.identity();
        camI.left = -1; camI.right = 1; camI.top = 1; camI.bottom = -1; camI.near = 0; camI.far = 1;
        camI.updateProjectionMatrix(); camI.updateMatrixWorld();
        this._cascadeData[i].set(-3, -2, -2.5, 1);
        this._updateMatrix(camI, this._matrices[i], this._frustums[i], vp);
        continue;
      }
      const dNear = i === 0 ? near : this._cascadeData[i - 1].z;
      const dFar = S[i + 1];
      const fadeStart = dFar - 0.12 * (dFar - S[i]);
      _c.set(0, 0, 0);
      for (let j = 0; j < 4; j++) {
        _cc[j * 2].copy(_nc[j]).multiplyScalar(dNear / nearZ).applyMatrix4(_v2l);
        _cc[j * 2 + 1].copy(_nc[j]).multiplyScalar(dFar / nearZ).applyMatrix4(_v2l);
        _c.add(_cc[j * 2]).add(_cc[j * 2 + 1]);
      }
      _c.multiplyScalar(1 / 8);
      let r2 = 0, maxZ = -Infinity, minZ = Infinity;
      for (let j = 0; j < 8; j++) { r2 = Math.max(r2, _cc[j].distanceToSquared(_c)); maxZ = Math.max(maxZ, _cc[j].z); minZ = Math.min(minZ, _cc[j].z); }
      let radius = Math.sqrt(r2);
      // quantise the radius so the texel size does not wobble with float noise
      radius = Math.ceil(radius * (1 + 2 / resEff) / 0.5) * 0.5;
      const texel = (2 * radius) / resEff;
      _c.x = Math.round(_c.x / texel) * texel;
      _c.y = Math.round(_c.y / texel) * texel;
      const top = _c.z + radius + casterRange;
      const bottom = _c.z - radius - 20;
      _o.set(_c.x, _c.y, top).applyMatrix4(_rot);
      camI.position.copy(_o);
      camI.quaternion.setFromRotationMatrix(_rot);
      camI.left = -radius; camI.right = radius; camI.top = radius; camI.bottom = -radius;
      camI.near = 0; camI.far = top - bottom;
      camI.updateProjectionMatrix();
      camI.updateMatrixWorld();
      this._cascadeData[i].set(i === 0 ? -1e10 : dNear, dFar, i === K - 1 ? dFar - 0.2 * (dFar - S[i]) : fadeStart, texel);
      this._updateMatrix(camI, this._matrices[i], this._frustums[i], vp);
    }
  }
}

const QUALITY = {
  off: null,
  low: { cascades: 2, size: 1024 },
  high: { cascades: 3, size: 2048 },
  ultra: { cascades: 4, size: 2048 },
};

/**
 * Creates engine.lighting. The sky system calls update() every frame after writing engine.env.
 */
export function createLighting(engine) {
  const ok = patchShadowChunks();
  const renderer = engine.renderer;
  const settings = engine.settings;
  const sun = new SunLight(0xffffff, Math.PI);
  sun.name = 'key-light';
  sun.shadow = new FlightSunShadow();
  sun.shadow.bias = -0.000004;
  sun.shadow.normalBias = 1.6;   // in texels of the cascade (scaled in the shader)
  sun.shadow.intensity = 1;
  engine.scene.add(sun);
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;   // the pipeline flags one update per frame

  const dirQ = new THREE.Vector3(0, 1, 0);
  const tmp = new THREE.Vector3();
  const lighting = {
    sun,
    quality: 'off',
    keyIsMoon: false,
    shadowActive: false,
    /** Apply settings.shadows / settings.shadowDistance. */
    applySettings() {
      const q = QUALITY[settings.get('shadows')] ? settings.get('shadows') : 'off';
      const cfg = QUALITY[q];
      lighting.quality = q;
      const en = !!cfg && ok !== undefined;
      if (renderer.shadowMap.enabled !== en) {
        renderer.shadowMap.enabled = en;
        engine.scene.traverse((o) => { const m = o.material; if (m) (Array.isArray(m) ? m : [m]).forEach((x) => { x.needsUpdate = true; }); });
      }
      sun.castShadow = en;
      if (cfg) {
        sun.shadow.cascades = ok ? cfg.cascades : 2;
        if (sun.shadow.mapSize.x !== cfg.size) {
          sun.shadow.mapSize.set(cfg.size, cfg.size);
          if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
        }
        sun.shadow.baseDistance = settings.get('shadowDistance') || 2000;
      }
    },
    /**
     * Per frame: key light from env (sun or moon), shadow distance adapted to height above ground.
     * @param {THREE.Color} sunE  sun irradiance at the camera (linear RGB, already weather-dimmed)
     * @param {THREE.Color} moonE moon irradiance
     */
    update(sunE, moonE, sunDir, moonDir, camAgl) {
      const sl = Math.max(sunE.r, sunE.g, sunE.b), ml = Math.max(moonE.r, moonE.g, moonE.b);
      const useMoon = ml > sl && moonDir.y > 0;
      lighting.keyIsMoon = useMoon;
      const E = useMoon ? moonE : sunE;
      const dir = useMoon ? moonDir : sunDir;
      const I = Math.max(E.r, E.g, E.b);
      sun.intensity = I;
      if (I > 0) sun.color.setRGB(E.r / I, E.g / I, E.b / I);
      // quantise the direction (limits shadow crawl while time flows)
      if (dirQ.angleTo(dir) > 0.0006 || lighting._lastMoon !== useMoon) { dirQ.copy(dir); lighting._lastMoon = useMoon; }
      tmp.copy(dirQ);
      if (tmp.y < 0.02) tmp.y = 0.02; // keep shadows sane when the light grazes the horizon
      sun.position.copy(tmp.normalize());
      // castShadow stays constant per quality (toggling it would recompile every lit material);
      // shadow maps are simply not refreshed while the key light is off.
      const cast = lighting.quality !== 'off' && I > 1e-3 && dir.y > -0.01;
      lighting.shadowActive = cast;
      if (cast) {
        const base = sun.shadow.baseDistance || 2000;
        sun.shadow.distance = Math.max(base, Math.min((camAgl || 0) * 1.6, base * 2.5));
      }
    },
    /** Called by the pipeline right before the main scene render. */
    beforeRender() { if (renderer.shadowMap.enabled && sun.castShadow && lighting.shadowActive) renderer.shadowMap.needsUpdate = true; },
    dispose() { engine.scene.remove(sun); sun.dispose?.(); },
  };
  lighting.applySettings();
  engine.events.on('settings', ({ key }) => { if (key === 'shadows' || key === 'shadowDistance' || key === 'quality') lighting.applySettings(); });
  return lighting;
}
