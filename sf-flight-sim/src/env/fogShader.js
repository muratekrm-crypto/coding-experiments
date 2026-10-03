// Env-owned fog for EVERY material: replaces three.js' fog_* ShaderChunks with
//   altitude haze (Rayleigh + aerosol, analytic exponential-height integral, coloured by the sky LUT)
// + Karl the Fog (marine layer shaped by the real terrain: a few ray-march steps through a 2D
//   "fog top / density" field, with early outs)
// + in-cloud fog around the camera.
//
// Data reaches the shaders through ONE struct uniform `envFog`. Its value is a plain JS object
// shared BY REFERENCE: three's UniformsUtils.clone() copies plain objects by reference, so every
// built-in material (ShaderLib entries are patched) and every ShaderMaterial built from
// `{ ...UniformsUtils.clone(UniformsLib.fog), ...ctx.env.fogUniforms }` sees live values, including
// render-target textures (which cloneUniforms would otherwise drop).
//
// The fog is applied in LINEAR HDR space BEFORE tone mapping (injected into tonemapping_fragment,
// which every built-in material includes right before fog_fragment); fog_fragment then only acts as
// a fallback for custom shaders that skip tonemapping_fragment.
//
// Additive light sprites: add `defines: { ENV_FOG_ADDITIVE: '' }` (fog: true) so the fog only
// attenuates them, or call `envFogTransmittance(worldPos, jitter)` yourself (see FOG_LIB_GLSL /
// ctx.env.glsl.transmittance) in a material with fog: false.

import { atmosphereDefines } from './atmosphere.js';

/** Shared GLSL library: struct, LUT lookup, haze, marine march. Safe to include twice. */
export const FOG_LIB_GLSL = /* glsl */ `
#ifndef ENV_FOG_LIB
#define ENV_FOG_LIB
${atmosphereDefines()}
struct EnvFog {
  float enabled;
  sampler2D lut;
  sampler2D field;
  sampler2D noise;
  vec4 rect;
  vec4 box;
  float blend;
  float maxTop;
  float sigma;
  float steps;
  vec3 colTop;
  vec3 colBottom;
  vec3 sunDir;
  vec3 sunGlow;
  float hazeMie;
  float time;
  vec2 drift;
  float cloudSigma;
  vec3 cloudColor;
};
uniform EnvFog envFog;

// sky-view LUT: u = azimuth / 2pi (0 = north, clockwise), v = sqrt(elevation / (pi/2)); below the
// horizon clamps to the horizon (the ground hides it; distant haze converges to the horizon colour)
vec3 envSkyLUT(vec3 dir) {
  float u = atan(dir.x, -dir.z) * 0.15915494;
  float v = sqrt(asin(clamp(dir.y, 0.0, 1.0)) * 0.63661977);
  return texture(envFog.lut, vec2(u, v)).rgb;
}

float envExpIntegral(float y0, float y1, float d, float H) {
  float e0 = exp(-max(y0, -60.0) / H);
  float dy = y1 - y0;
  if (abs(dy) < 1.0) return d * e0;
  float e1 = exp(-max(y1, -60.0) / H);
  return d * H * (e0 - e1) / dy;
}

// haze optical depth (per channel) between ro and ro + rd * d
vec3 envHazeTau(vec3 ro, float y1, float d) {
  return ATM_BR * envExpIntegral(ro.y, y1, d, 8000.0) + vec3(envFog.hazeMie * envExpIntegral(ro.y, y1, d, 1200.0));
}

vec2 envFieldAt(vec2 xz) {
  vec4 f = texture(envFog.field, (xz - envFog.rect.xy) * envFog.rect.zw);
  return mix(f.xy, f.zw, envFog.blend);
}

// marine layer between ro and ro + rd * dist. Returns transmittance; adds in-scattered light to L.
float envMarine(vec3 ro, vec3 rd, float dist, float jitter, int steps, inout vec3 L, bool scatter) {
  if (envFog.maxTop <= 0.0 || steps <= 0) return 1.0;
  float t0 = 0.0;
  float t1 = dist;
  float ry = abs(rd.y) > 1e-6 ? rd.y : 1e-6;
  float ta = (-30.0 - ro.y) / ry;
  float tb = (envFog.maxTop - ro.y) / ry;
  t0 = max(t0, min(ta, tb));
  t1 = min(t1, max(ta, tb));
  vec2 rxz = vec2(abs(rd.x) > 1e-6 ? rd.x : 1e-6, abs(rd.z) > 1e-6 ? rd.z : 1e-6);
  vec2 tA = (envFog.box.xy - ro.xz) / rxz;
  vec2 tB = (envFog.box.zw - ro.xz) / rxz;
  vec2 tn = min(tA, tB);
  vec2 tx = max(tA, tB);
  t0 = max(t0, max(tn.x, tn.y));
  t1 = min(t1, min(tx.x, tx.y));
  if (t1 <= t0) return 1.0;
  float seg = t1 - t0;
  // geometric step lengths: fine near the entry (the fog surface / the camera), coarse far away
  const float Q = 1.4;
  float n = float(steps);
  float dt = seg * (Q - 1.0) / (pow(Q, n) - 1.0);
  float t = t0;
  float T = 1.0;
  float glow = pow(max(dot(rd, envFog.sunDir), 0.0), 6.0);
  vec3 cTop = envFog.colTop + envFog.sunGlow * glow;
  vec3 cBot = envFog.colBottom + envFog.sunGlow * (glow * 0.35);
  for (int i = 0; i < 16; i++) {
    if (i >= steps) break;
    vec3 p = ro + rd * (t + dt * jitter);
    vec2 f = envFieldAt(p.xz);
    if (f.y > 0.002) {
      float bil = texture(envFog.noise, (p.xz + envFog.drift) * (1.0 / 2600.0)).r;
      float top = f.x + (bil - 0.45) * 46.0;
      float dens = f.y * (1.0 - smoothstep(top - 22.0, top + 8.0, p.y));
      if (dens > 0.0005) {
        float a = 1.0 - exp(-envFog.sigma * dens * dt);
        if (scatter) {
          float depth = max(top - p.y, 0.0);
          L += T * a * mix(cBot, cTop, exp(-depth / 120.0));
        }
        T *= 1.0 - a;
        if (T < 0.004) break;
      }
    }
    t += dt;
    dt *= Q;
  }
  return T;
}

float envIGN(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

// Fog transmittance from the camera to a world position (for additive light sprites). Cheap:
// 4 march steps. Works in vertex and fragment shaders.
float envFogTransmittance(vec3 worldPos, float jitter) {
  if (envFog.enabled < 0.5) return 1.0;
  vec3 rel = worldPos - cameraPosition;
  float d = length(rel);
  vec3 rd = rel / max(d, 1e-4);
  vec3 L = vec3(0.0);
  float Tm = envMarine(cameraPosition, rd, d, jitter, 4, L, false);
  vec3 tau = envHazeTau(cameraPosition, worldPos.y, d);
  float Th = exp(-dot(tau, vec3(0.2126, 0.7152, 0.0722)));
  float Tc = envFog.cloudSigma > 0.0 ? exp(-envFog.cloudSigma * min(d, 4000.0)) : 1.0;
  return Tm * Th * Tc;
}

// full fog: colour = ((colour * Tm + Lm) * Th + sky * (1 - Th)) then in-cloud fog near the camera
void envFogApply(inout vec3 color, vec3 rel, float jitter) {
  float d = length(rel);
  vec3 rd = rel / max(d, 1e-4);
  vec3 L = vec3(0.0);
  float Tm = envMarine(cameraPosition, rd, d, jitter, int(envFog.steps), L, true);
  vec3 Th = exp(-envHazeTau(cameraPosition, cameraPosition.y + rel.y, d));
  color = (color * Tm + L) * Th + envSkyLUT(rd) * (1.0 - Th);
  if (envFog.cloudSigma > 0.0) {
    float Tc = exp(-envFog.cloudSigma * min(d, 4000.0));
    color = color * Tc + envFog.cloudColor * (1.0 - Tc);
  }
}

void envFogAttenuate(inout vec3 color, vec3 rel, float jitter) {
  vec3 wp = cameraPosition + rel;
  color *= envFogTransmittance(wp, jitter);
}
#endif
`;

const PARS_VERTEX = /* glsl */ `
#ifdef USE_FOG
  varying float vFogDepth;
  varying vec3 vEnvFogRel;
#endif
`;

const VERTEX = /* glsl */ `
#ifdef USE_FOG
  vFogDepth = - mvPosition.z;
  // camera -> vertex in WORLD orientation (rigid view matrix: inverse rotation = transpose)
  vEnvFogRel = ( vec4( mvPosition.xyz, 0.0 ) * viewMatrix ).xyz;
#endif
`;

const PARS_FRAGMENT = /* glsl */ `
#ifdef USE_FOG
  uniform vec3 fogColor;
  varying float vFogDepth;
  varying vec3 vEnvFogRel;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear;
    uniform float fogFar;
  #endif
  ${FOG_LIB_GLSL}
  #define ENV_FOG_PARS
  void envFogMain( inout vec3 color ) {
    if ( envFog.enabled < 0.5 ) {
      // no env data bound (sandbox without env, or a ShaderMaterial that did not spread fogUniforms)
      #ifdef FOG_EXP2
        float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
      #else
        float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
      #endif
      #ifdef ENV_FOG_ADDITIVE
        color *= 1.0 - fogFactor;
      #else
        color = mix( color, fogColor, fogFactor );
      #endif
      return;
    }
    float jitter = envIGN( gl_FragCoord.xy );
    #ifdef ENV_FOG_ADDITIVE
      envFogAttenuate( color, vEnvFogRel, jitter );
    #else
      envFogApply( color, vEnvFogRel, jitter );
    #endif
  }
#endif
`;

// applied in linear space right before tone mapping (all built-in materials include this chunk)
const TONEMAPPING_FRAGMENT = /* glsl */ `
#if defined( USE_FOG ) && defined( ENV_FOG_PARS ) && ! defined( ENV_FOG_DONE )
  envFogMain( gl_FragColor.rgb );
  #define ENV_FOG_DONE
#endif
#if defined( TONE_MAPPING )
  gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif
`;

const FRAGMENT = /* glsl */ `
#if defined( USE_FOG ) && defined( ENV_FOG_PARS ) && ! defined( ENV_FOG_DONE )
  envFogMain( gl_FragColor.rgb );
  #define ENV_FOG_DONE
#endif
`;

/**
 * Creates the shared struct value (all fields present so uploads never read undefined).
 * Textures default to null (three binds an empty texture).
 */
export function createFogStruct(THREE) {
  return {
    enabled: 0,
    lut: null,
    field: null,
    noise: null,
    rect: new THREE.Vector4(0, 0, 1, 1),
    box: new THREE.Vector4(0, 0, 0, 0),
    blend: 0,
    maxTop: 0,
    sigma: 0.02,
    steps: 6,
    colTop: new THREE.Vector3(1, 1, 1),
    colBottom: new THREE.Vector3(0.6, 0.6, 0.6),
    sunDir: new THREE.Vector3(0, 1, 0),
    sunGlow: new THREE.Vector3(0, 0, 0),
    hazeMie: 1e-5,
    time: 0,
    drift: new THREE.Vector2(0, 0),
    cloudSigma: 0,
    cloudColor: new THREE.Vector3(0.7, 0.7, 0.7),
  };
}

/**
 * Installs the chunks and wires the shared struct into every fogged ShaderLib entry and into
 * UniformsLib.fog. Must run before any fogged material compiles (env inits first).
 * @returns {{ envFog: {value: object} }} uniforms to spread into custom ShaderMaterials.
 */
export function installFogChunks(THREE, struct) {
  const C = THREE.ShaderChunk;
  C.fog_pars_vertex = PARS_VERTEX;
  C.fog_vertex = VERTEX;
  C.fog_pars_fragment = PARS_FRAGMENT;
  C.fog_fragment = FRAGMENT;
  C.tonemapping_fragment = TONEMAPPING_FRAGMENT;
  const uniform = { value: struct };
  THREE.UniformsLib.fog.envFog = uniform;
  for (const lib of Object.values(THREE.ShaderLib)) {
    if (lib?.uniforms && 'fogColor' in lib.uniforms) lib.uniforms.envFog = uniform;
  }
  return { envFog: uniform };
}
