// Key light (sun by day, moon by night), cascaded shadows and the ShaderChunk patches that give every
// built-in lit material (Standard/Physical/Lambert/Phong/Toon) cascaded sun shadows, cloud shadows and
// per-fragment atmospheric transmittance of the key light. Owner: R.
//
// three r186 has a native "SunLight" path in WebGLRenderer (NUM_SUN_LIGHTS, sunShadowMap atlas,
// sunShadowMatrix[] / sunShadowCascade[] uniforms, getSunShadow()). We use it with our own light class
// (isSunLight) and our own LightShadow (4 camera-centred, texel-snapped cascades in a 4x1 atlas with
// partial updates), and replace the cascade count + getSunShadow() in the chunks.
import * as THREE from 'three';

export const CASCADES = 4;
const INSET_PX = 4;

// ------------------------------------------------------------------------------------------------
export class CascadedSunShadow extends THREE.LightShadow {
  constructor() {
    super(new THREE.OrthographicCamera(-1, 1, 1, -1, 0.5, 1000));
    this.isSunLightShadow = true;
    this.mapSize.set(2048, 2048);           // per cascade
    this._frameExtents.set(CASCADES, 1);
    this._viewportCount = CASCADES;
    this._cameras = []; this._matrices = []; this._frustums = []; this._cascadeData = [];
    this._viewports.length = 0;
    for (let i = 0; i < CASCADES; i++) {
      this._cameras.push(new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1));
      this._matrices.push(new THREE.Matrix4());
      this._frustums.push(new THREE.Frustum());
      this._cascadeData.push(new THREE.Vector4());
      this._viewports.push(new THREE.Vector4());
    }
    this._emptyFrustum = new THREE.Frustum();
    for (const p of this._emptyFrustum.planes) p.set(new THREE.Vector3(0, 0, 0), -Infinity);
    this._zeroViewport = new THREE.Vector4(0, 0, 0, 0);
    this.radii = [50, 170, 580, 2000];
    this.forwardShift = 0.3;       // fraction of the radius the cascade centre is pushed along the view
    this.casterExtent = 1500;      // m of extra depth toward the light (tall/far casters)
    this.taps = 8;                 // PCF taps (Vogel disk)
    this.maxDistance = 2000;
    this._update = [true, true, true, true];
    this._frame = 0; this.forceFull = true;
    this._basisX = new THREE.Vector3(); this._basisY = new THREE.Vector3(); this._basisZ = new THREE.Vector3();
    this._rot = new THREE.Matrix4(); this._v = new THREE.Vector3(); this._fwd = new THREE.Vector3(); this._q = new THREE.Quaternion();
    this._lastCam = new THREE.Vector3(1e9, 0, 0);
  }

  /** Configure from the shadow distance (m) and quality. */
  configure(distance, mapSize, taps) {
    this.maxDistance = distance;
    const r0 = THREE.MathUtils.clamp(distance / 40, 22, 90);
    const rho = Math.pow(distance / r0, 1 / (CASCADES - 1));
    for (let i = 0; i < CASCADES; i++) this.radii[i] = r0 * Math.pow(rho, i);
    this.taps = taps;
    if (this.mapSize.x !== mapSize) {
      this.mapSize.set(mapSize, mapSize);
      if (this.map) { this.map.dispose(); this.map = null; }
    }
    this.forceFull = true;
  }

  getCamera(i = 0) { return this._cameras[i]; }
  getMatrix(i = 0) { return this._matrices[i]; }
  getFrustum(i = 0) { return this._update[i] ? this._frustums[i] : this._emptyFrustum; }
  getViewport(i) { return this._update[i] ? this._viewports[i] : this._zeroViewport; }

  updateMatrices(light, viewCamera) {
    if (!viewCamera) return;
    const f = this._frame++;
    // update pattern (always a contiguous prefix so one scissor rectangle covers it)
    let n = f % 4 === 0 ? 4 : f % 2 === 0 ? 3 : 2;
    const camPos = viewCamera.position; // camera is a direct child of the scene (world == local)
    this._v.setFromMatrixPosition(viewCamera.matrixWorld);
    if (this._v.distanceTo(this._lastCam) > this.radii[1] * 0.25) this.forceFull = true;
    this._lastCam.copy(this._v);
    if (this.forceFull) { n = 4; this.forceFull = false; }
    for (let i = 0; i < CASCADES; i++) this._update[i] = i < n;

    const inset = Math.min(0.25, INSET_PX / this.mapSize.x);
    const res = this.mapSize.x * (1 - 2 * inset);
    for (let i = 0; i < CASCADES; i++) this._viewports[i].set(i + inset, inset, 1 - 2 * inset, 1 - 2 * inset);
    if (this.map) {
      const w = this.map.width / CASCADES;
      this.map.scissor.set(0, 0, Math.round(w * n), this.map.height);
      this.map.scissorTest = n < CASCADES;
    }

    // light basis: Z toward the light
    const Z = this._basisZ.setFromMatrixPosition(light.matrixWorld).normalize();
    const ref = Math.abs(Z.y) > 0.98 ? this._v.set(0, 0, -1) : this._v.set(0, 1, 0);
    const X = this._basisX.crossVectors(ref, Z).normalize();
    const Y = this._basisY.crossVectors(Z, X);
    this._rot.makeBasis(X, Y, Z);                      // light -> world
    this._q.setFromRotationMatrix(this._rot);
    viewCamera.getWorldDirection(this._fwd);
    this._v.setFromMatrixPosition(viewCamera.matrixWorld);
    const cx0 = this._v.x, cy0 = this._v.y, cz0 = this._v.z;
    void camPos;

    for (let i = 0; i < n; i++) {
      const R = this.radii[i];
      const shift = this.forwardShift * R;
      const wx = cx0 + this._fwd.x * shift, wy = cy0 + this._fwd.y * shift, wz = cz0 + this._fwd.z * shift;
      // world -> light (transpose of basis)
      let lx = X.x * wx + X.y * wy + X.z * wz;
      let ly = Y.x * wx + Y.y * wy + Y.z * wz;
      const lz = Z.x * wx + Z.y * wy + Z.z * wz;
      const texel = (2 * R) / res;
      lx = Math.round(lx / texel) * texel;
      ly = Math.round(ly / texel) * texel;
      const top = lz + R + this.casterExtent;          // near plane position (toward the light)
      const cam = this._cameras[i];
      cam.position.set(X.x * lx + Y.x * ly + Z.x * top, X.y * lx + Y.y * ly + Z.y * top, X.z * lx + Y.z * ly + Z.z * top);
      cam.quaternion.copy(this._q);
      cam.left = -R; cam.right = R; cam.top = R; cam.bottom = -R;
      cam.near = 0; cam.far = 2 * R + this.casterExtent;
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld(true);
      this._updateMatrix(cam, this._matrices[i], this._frustums[i], this._viewports[i]);
      this._cascadeData[i].set(texel, cam.far - cam.near, inset, this.taps);
    }
  }
}

/** The key light: a SunLight for three's renderer (direction = position; no target). */
export class KeyLight extends THREE.Light {
  constructor() {
    super(0xffffff, 1);
    this.isSunLight = true;
    this.type = 'SunLight';
    this.position.set(0, 1, 0);
    this.shadow = new CascadedSunShadow();
  }
  dispose() { super.dispose?.(); this.shadow.dispose(); }
}

// ------------------------------------------------------------------------------------------------
// GLSL
// ------------------------------------------------------------------------------------------------
// Uniforms used by the key-light attenuation (declared once, guarded; injected into every material).
export const GLSL_KEYLIGHT_COMMON = /* glsl */ `
#ifndef SF_KEYLIGHT_UNIFORMS
#define SF_KEYLIGHT_UNIFORMS
uniform sampler2D sfCloudShadowTex;
uniform vec4 sfCloudShadowParams;   // centerX, centerZ, 1/size, strength (0 = off)
uniform sampler2D sfTransLUT;       // atmosphere transmittance LUT
uniform vec4 sfKey;                 // xyz: world direction toward the key light, w: 1 when these uniforms are bound
uniform vec3 sfKeyTOA;              // key-light illuminance above the atmosphere (scene units)
uniform vec4 sfAtmCam;              // camera world x, z (m), Rg, Rt (km)
float sf_unitToSub(float u, float res) { return 0.5 / res + u * (res - 1.0) / res; }
vec3 sfTransmittanceToward(vec3 wp, vec3 dir) {
  float rg = sfAtmCam.z, rt = sfAtmCam.w;
  vec3 p = vec3((wp.x - sfAtmCam.x) * 0.001, rg + max(wp.y, 0.5) * 0.001, (wp.z - sfAtmCam.y) * 0.001);
  float r = length(p);
  float mu = dot(p, dir) / r;
  float H = sqrt(max(0.0, (rt - rg) * (rt + rg)));
  float rho = sqrt(max(0.0, (r - rg) * (r + rg)));
  float disc = (rt - r) * (rt + r) + r * r * mu * mu;
  float d = max(0.0, -r * mu + sqrt(max(disc, 0.0)));
  float dMin = rt - r, dMax = rho + H;
  vec2 uv = vec2(sf_unitToSub(clamp((d - dMin) / max(dMax - dMin, 1e-6), 0.0, 1.0), 256.0), sf_unitToSub(clamp(rho / H, 0.0, 1.0), 64.0));
  float sinH = rg / r;
  float muH = -sqrt(max(0.0, 1.0 - sinH * sinH));
  return texture(sfTransLUT, uv).rgb * smoothstep(-0.0047, 0.0047, mu - muH);
}
float sfCloudShadow(vec3 wp) {
  if (sfCloudShadowParams.w <= 0.0) return 1.0;
  vec2 uv = (wp.xz - sfCloudShadowParams.xy) * sfCloudShadowParams.z + 0.5;
  vec4 cs = texture(sfCloudShadowTex, uv);
  // G = top of the shadowing cloud layer (m, written by render/clouds): no cloud shadow above the deck.
  float sh = cs.g > 1.0 ? mix(cs.r, 1.0, smoothstep(cs.g - 50.0, cs.g + 50.0, wp.y)) : cs.r;
  return mix(1.0, sh, clamp(sfCloudShadowParams.w, 0.0, 1.0));
}
// Key-light colour at a world position: TOA illuminance x transmittance x cloud shadow.
vec3 sfKeyLightColor(vec3 wp, vec3 fallbackColor) {
  if (sfKey.w < 0.5) return fallbackColor;
  return sfKeyTOA * sfTransmittanceToward(wp, sfKey.xyz) * sfCloudShadow(wp);
}
#endif
`;

// Cascade sampling shared by the built-in patch and the public API.
const GLSL_CASCADE_SAMPLE = /* glsl */ `
float sfIGN(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
// Sample the cascaded atlas. wp/wn world position & normal, L world light dir.
// cascade[i] = (texel size m, depth range m, inset fraction, taps); bias/normalBias in texels, radius in texels.
float sfSampleCascades(sampler2DShadow map, vec2 mapSize, mat4 m0, mat4 m1, mat4 m2, mat4 m3, vec4 c0, vec4 c1, vec4 c2, vec4 c3,
                       vec3 wp, vec3 wn, vec3 L, float bias, float normalBias, float radius) {
  float nl = length(wn) > 0.5 ? dot(normalize(wn), L) : 1.0;
  float cosT = clamp(nl, 0.08, 1.0);
  float tanT = min(sqrt(1.0 - cosT * cosT) / cosT, 8.0);
  float offScale = length(wn) > 0.5 ? normalBias * (1.0 - 0.5 * clamp(nl, 0.0, 1.0)) : 0.0;
  vec3 nrm = length(wn) > 0.5 ? normalize(wn) : vec3(0.0);
  float phi = sfIGN(gl_FragCoord.xy) * 6.28318530718;
  float acc = 0.0, sh = 0.0;
  for (int i = 0; i < 4; i++) {
    vec4 cd = i == 0 ? c0 : i == 1 ? c1 : i == 2 ? c2 : c3;
    mat4 M = i == 0 ? m0 : i == 1 ? m1 : i == 2 ? m2 : m3;
    if (cd.x <= 0.0) continue;
    vec3 p = wp + nrm * (offScale * cd.x);
    vec4 sc = M * vec4(p, 1.0);
    sc.xyz /= sc.w;
    float inset = cd.z;
    vec2 local = vec2((sc.x * 4.0 - float(i) - inset) / (1.0 - 2.0 * inset), (sc.y - inset) / (1.0 - 2.0 * inset));
    float edge = min(min(local.x, 1.0 - local.x), min(local.y, 1.0 - local.y));
    if (edge <= 0.0 || sc.z > 1.0) continue;
    float w = smoothstep(0.0, 0.1, edge);
    float z = sc.z - (bias + 1.5 * tanT) * cd.x / cd.y;
    vec2 texel = 1.0 / mapSize;
    float r = radius * texel.x;
    int taps = int(cd.w);
    float s = 0.0;
    for (int k = 0; k < 16; k++) {
      if (k >= taps) break;
      float rr = sqrt((float(k) + 0.5) / float(taps));
      float th = float(k) * 2.399963 + phi;
      vec2 o = vec2(cos(th), sin(th)) * rr * r;
      s += textureLod(map, vec3(sc.xy + o, z), 0.0);
    }
    s /= float(taps);
    sh += (1.0 - acc) * w * s;
    acc += (1.0 - acc) * w;
    if (acc > 0.999) break;
  }
  return sh + (1.0 - acc);
}
`;

// Replacement for three's getSunShadow (signature kept).
const GLSL_GET_SUN_SHADOW = /* glsl */ `
	#if defined( SHADOWMAP_TYPE_PCF )
		${GLSL_CASCADE_SAMPLE}
		float getSunShadow( sampler2DShadow shadowMap, SunLightShadow sunLightShadow, int shadowIndex ) {
			vec3 L = normalize( ( vec4( sunLights[ 0 ].direction, 0.0 ) * viewMatrix ).xyz );
			float s = sfSampleCascades( shadowMap, sunLightShadow.shadowMapSize,
				sunShadowMatrix[ 0 ], sunShadowMatrix[ 1 ], sunShadowMatrix[ 2 ], sunShadowMatrix[ 3 ],
				sunShadowCascade[ 0 ], sunShadowCascade[ 1 ], sunShadowCascade[ 2 ], sunShadowCascade[ 3 ],
				vSunShadowWorldPosition.xyz, vSunShadowWorldNormal, L,
				sunLightShadow.shadowBias, sunLightShadow.shadowNormalBias, sunLightShadow.shadowRadius );
			return mix( 1.0, s, sunLightShadow.shadowIntensity );
		}
	#else
		float getSunShadow( sampler2D shadowMap, SunLightShadow sunLightShadow, int shadowIndex ) { return 1.0; }
	#endif
`;

/** Public lighting GLSL for custom shaders (engine.sky.lighting.glsl). */
export const GLSL_LIGHTING_API = /* glsl */ `
// ---- engine.sky.lighting (R) ----
#ifndef SF_LIGHTING_API
#define SF_LIGHTING_API
${GLSL_KEYLIGHT_COMMON}
uniform sampler2DShadow sfShadowMap;
uniform mat4 sfShadowMatrix[4];
uniform vec4 sfShadowCascade[4];
uniform vec4 sfShadowParams;     // x: enabled, y: bias (texels), z: normal bias (texels), w: filter radius (texels)
uniform vec2 sfShadowMapSize;
uniform vec3 sfSH[9];            // sky irradiance (L2 SH of the sky radiance, three's basis)
${GLSL_CASCADE_SAMPLE.replace(/sfIGN/g, 'sfIGN2').replace(/sfSampleCascades/g, 'sfSampleCascades2')}
// Cascaded sun shadow x cloud shadow (1 = lit). Normal may be zero (no normal offset).
float sunShadow(vec3 worldPos, vec3 worldNormal) {
  float s = 1.0;
  if (sfShadowParams.x > 0.5) {
    s = sfSampleCascades2(sfShadowMap, sfShadowMapSize, sfShadowMatrix[0], sfShadowMatrix[1], sfShadowMatrix[2], sfShadowMatrix[3],
      sfShadowCascade[0], sfShadowCascade[1], sfShadowCascade[2], sfShadowCascade[3], worldPos, worldNormal, sfKey.xyz,
      sfShadowParams.y, sfShadowParams.z, sfShadowParams.w);
  }
  return s * sfCloudShadow(worldPos);
}
// Diffuse irradiance from the sky (no sun), world normal. Same units as the key light.
vec3 skyIrradiance(vec3 n) {
  float x = n.x, y = n.y, z = n.z;
  vec3 r = sfSH[0] * 0.886227;
  r += sfSH[1] * 2.0 * 0.511664 * y; r += sfSH[2] * 2.0 * 0.511664 * z; r += sfSH[3] * 2.0 * 0.511664 * x;
  r += sfSH[4] * 2.0 * 0.429043 * x * y; r += sfSH[5] * 2.0 * 0.429043 * y * z;
  r += sfSH[6] * (0.743125 * z * z - 0.247708); r += sfSH[7] * 2.0 * 0.429043 * x * z;
  r += sfSH[8] * 0.429043 * (x * x - y * y);
  return max(r, vec3(0.0));
}
// Key light (sun or moon) illuminance arriving at worldPos (after atmosphere + clouds, before shadow maps).
vec3 keyLightIrradiance(vec3 worldPos) { return sfKeyTOA * sfTransmittanceToward(worldPos, sfKey.xyz) * step(0.5, sfKey.w); }
vec3 keyLightDir() { return sfKey.xyz; }
// Lambert helper: multiply by albedo to get outgoing radiance.
vec3 sfDiffuseLighting(vec3 worldPos, vec3 n) {
  float nl = max(dot(n, sfKey.xyz), 0.0);
  vec3 direct = nl > 0.0 ? keyLightIrradiance(worldPos) * nl * sunShadow(worldPos, n) : vec3(0.0);
  return (direct + skyIrradiance(n)) * 0.318309886;
}
#endif
// ---- end engine.sky.lighting ----
`;

// ------------------------------------------------------------------------------------------------
// ShaderChunk patching + material uniform injection
// ------------------------------------------------------------------------------------------------
let patched = false;
/** Patch three's shader chunks (idempotent). Call before any lit material compiles. */
export function patchShaderChunks() {
  if (patched) return true;
  const C = THREE.ShaderChunk;
  let ok = true;
  // 1) 4 cascades + our cascade sampler
  let s = C.shadowmap_pars_fragment;
  if (s.includes('#define SUN_LIGHT_CASCADES 2')) s = s.replace('#define SUN_LIGHT_CASCADES 2', `#define SUN_LIGHT_CASCADES ${CASCADES}`);
  else ok = false;
  const start = s.indexOf('float getSunShadow(');
  const blockStart = start >= 0 ? s.lastIndexOf('#if NUM_SUN_LIGHT_SHADOWS > 0', start) : -1;
  const blockEnd = start >= 0 ? s.indexOf('#endif', s.indexOf('return shadow;', start)) : -1;
  if (blockStart >= 0 && blockEnd > blockStart) {
    s = s.slice(0, blockStart) + '#if NUM_SUN_LIGHT_SHADOWS > 0\n' + GLSL_GET_SUN_SHADOW + '\n\t' + s.slice(blockEnd);
  } else ok = false;
  C.shadowmap_pars_fragment = s;
  // 2) key-light uniforms/functions available to all lit materials
  C.lights_pars_begin = GLSL_KEYLIGHT_COMMON + '\n' + C.lights_pars_begin;
  // 3) apply transmittance + cloud shadow to the sun light(s)
  const lf = C.lights_fragment_begin;
  const anchor = 'getSunLightInfo( sunLight, directLight );';
  if (lf.includes(anchor)) {
    C.lights_fragment_begin = lf.replace(anchor, anchor + `
		directLight.color = sfKeyLightColor( ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz, directLight.color );`);
  } else ok = false;
  patched = true;
  if (!ok) console.warn('[sky] shader chunk patch: some anchors not found (three version?) — sun shadows/cloud shadows may be missing');
  return ok;
}

let hooked = false;
/**
 * Inject `uniforms` (by reference) into every material at compile time. Implemented as an accessor on
 * Material.prototype.onBeforeCompile so user-assigned onBeforeCompile functions still run (and keep
 * their program-cache semantics).
 */
export function installMaterialUniformHook(uniforms) {
  if (hooked) return;
  hooked = true;
  const proto = THREE.Material.prototype;
  const base = proto.onBeforeCompile;
  const inject = (shader, material) => {
    const u = shader.uniforms;
    if (!u) return;
    if (material.isShaderMaterial && !material.lights && !/sfKey|lights_pars_begin/.test(shader.fragmentShader)) return;
    for (const k in uniforms) if (!(k in u)) u[k] = uniforms[k];
  };
  Object.defineProperty(proto, 'onBeforeCompile', {
    configurable: true,
    get() {
      const own = (k) => Object.prototype.hasOwnProperty.call(this, k);
      if (this === proto) return base;
      const user = own('_sfUserOBC') ? this._sfUserOBC : base;
      if (own('_sfWrap') && this._sfWrapFor === user) return this._sfWrap;
      const mat = this;
      const wrap = function (shader, renderer) { inject(shader, mat); return user.call(mat, shader, renderer); };
      wrap.toString = () => user.toString();
      Object.defineProperty(this, '_sfWrap', { value: wrap, writable: true, configurable: true, enumerable: false });
      Object.defineProperty(this, '_sfWrapFor', { value: user, writable: true, configurable: true, enumerable: false });
      return wrap;
    },
    set(fn) {
      Object.defineProperty(this, '_sfUserOBC', { value: typeof fn === 'function' ? fn : base, writable: true, configurable: true, enumerable: false });
    },
  });
}
