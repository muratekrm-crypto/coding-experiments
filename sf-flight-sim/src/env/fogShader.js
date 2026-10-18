// Env-owned fog for EVERY material: replaces three.js' fog_* ShaderChunks with
//   altitude haze  (Rayleigh + aerosol, analytic exponential-height integral, in-scatter coloured by
//                   the sky-view LUT so distant hills fade into the real sky colour)
// + Karl the Fog   (marine layer shaped by the real terrain: a 2D "fog top / density" field marched in
//                   a few geometric segments; inside each segment the vertical ramp profile is
//                   integrated ANALYTICALLY, so there is no banding and no jitter grain)
// + in-cloud fog   around the camera (set by the cloud layer).
//
// Data reaches the shaders through ONE struct uniform `envFog`. Its value is a plain JS object shared
// BY REFERENCE: three's UniformsUtils.clone() copies plain objects by reference, so every built-in
// material (ShaderLib entries are patched) and every ShaderMaterial built from
// `{ ...UniformsUtils.clone(UniformsLib.fog), ...ctx.env.fogUniforms }` sees live values, including
// render-target textures (which cloneUniforms would otherwise drop).
//
// The fog is applied in LINEAR HDR space BEFORE tone mapping (injected into tonemapping_fragment,
// which every built-in material includes right before fog_fragment); fog_fragment only acts as a
// fallback for custom shaders that skip tonemapping_fragment.
//
// Opt-in defines for custom materials (fog: true):
//   ENV_FOG_ADDITIVE  additive light sprites: the fog only ATTENUATES them (no fog colour added)
//   ENV_FOG_SKY       sky-like objects at "infinity": marine + cloud fog only (the sky already has haze)
//   ENV_FOG_NO_CLOUD_SHADOW  skip the cumulus shadow term (the cloud puffs themselves)
// Or call `envFogTransmittance(worldPos)` yourself (vertex or fragment shader) after including
// <fog_pars_vertex>/<fog_pars_fragment> — see ctx.env.glsl.

import { atmosphereDefines } from './atmosphere.js';

/** Half-height (m) of the linear ramp that softens the fog top (density 1 below top-a, 0 above top+a). */
export const TOP_RAMP = 14;
/** World size (m) of one tile of the billow noise (R channel of the env noise texture). */
export const BILLOW_TILE = 2400;

/**
 * "Warm needs brightness" limiter for pixels dominated by the marine layer (see envFogApply): a warm
 * colour whose on-screen luminance (linear luminance x exposure) is below `lo` fades to the fog's
 * neutral grey `cool` of the same luminance (by up to `cap`), fully warm again above `hi`.
 * (lo / hi = ACES display values ~0.49 / ~0.6 for a neutral grey.)
 */
export const FOG_WARM_LIMIT = Object.freeze({ lo: 0.17, hi: 0.26, cap: 0.9, warmRange: 0.08, cool: Object.freeze([0.975, 0.99, 1.03]) });

/** Altitude-haze coefficients for a Karl level 0..1 (a damp marine day is a little hazier). */
export function hazeForLevel(level) {
  return { mie: 6.5e-6 + 6e-6 * Math.min(1, Math.max(0, Number(level) || 0)), rayleigh: 1 };
}

const glslFloat = (v) => (Number.isInteger(v) ? `${v}.0` : `${v}`);
const WARM = FOG_WARM_LIMIT;
const WARM_COOL_LUM = 0.2126 * WARM.cool[0] + 0.7152 * WARM.cool[1] + 0.0722 * WARM.cool[2];

/** Shared GLSL library: struct, LUT lookup, haze, marine march. Safe to include twice. */
export const FOG_LIB_GLSL = /* glsl */ `
#ifndef ENV_FOG_LIB
#define ENV_FOG_LIB
${atmosphereDefines()}
#define ENV_TOP_RAMP ${TOP_RAMP.toFixed(1)}
#define ENV_BILLOW_TILE ${BILLOW_TILE.toFixed(1)}
struct EnvFog {
  float enabled;
  sampler2D lut;
  sampler2D field;
  sampler2D noise;
  vec4 rect;
  vec4 box;
  float blend;
  float maxTop;
  float topScale;
  float billow;
  float billowGrad;
  float camFog;
  float sigma;
  float steps;
  vec3 colTop;
  vec3 colBottom;
  vec3 colShade;
  float reliefGain;
  float topSky;
  float topSkySat;
  vec3 sunDir;
  vec3 sunGlow;
  float hazeMie;
  float hazeRayleigh;
  vec2 drift;
  float cloudSigma;
  vec3 cloudColor;
  sampler2D cloudMap;
  vec4 cloudRect;
  vec2 cloudWind;
  float cloudCoverage;
  float cloudShadow;
  vec3 shadowDir;
  float exposure;
};
uniform EnvFog envFog;

// sky-view LUT: u = azimuth / 2pi (0 = north, clockwise), v = sqrt(elevation / (pi/2)); below the
// horizon clamps to the horizon (the ground hides it; distant haze converges to the horizon colour)
vec3 envSkyLUT(vec3 dir) {
  float u = atan(dir.x, -dir.z) * 0.15915494;
  float v = sqrt(asin(clamp(dir.y, 0.0, 1.0)) * 0.63661977);
  return texture(envFog.lut, vec2(u, clamp(v, 0.004, 0.996))).rgb;
}

// integral of exp(-y / H) along a straight segment of length d from height y0 to y1
float envExpIntegral(float y0, float y1, float d, float H) {
  float e0 = exp(-max(y0, -60.0) / H);
  float dy = y1 - y0;
  if (abs(dy) < 1.0) return d * e0;
  float e1 = exp(-max(y1, -60.0) / H);
  return d * H * (e0 - e1) / dy;
}

// haze optical depth (per channel) between heights y0 and y1 over a path of length d
vec3 envHazeTau(float y0, float y1, float d) {
  return ATM_BR * (envFog.hazeRayleigh * envExpIntegral(y0, y1, d, ATM_HR)) + vec3(envFog.hazeMie * envExpIntegral(y0, y1, d, ATM_HM));
}

// (top, density) of the marine layer at xz; bl = (billow -0.5..0.5, top slope d/dx, d/dz in m/m)
vec2 envFieldAt(vec2 xz, out vec3 bl) {
  vec4 f = texture(envFog.field, (xz - envFog.rect.xy) * envFog.rect.zw);
  vec2 td = mix(f.xy, f.zw, envFog.blend);
  vec4 n = texture(envFog.noise, (xz + envFog.drift) * (1.0 / ENV_BILLOW_TILE));
  float b = (n.r - 0.5) + 0.3 * (n.a - 0.5);
  // billows only where there is fog (a thin edge must not grow a tall plume)
  float amp = envFog.billow * td.y;
  td.x = td.x * envFog.topScale + b * amp;
  bl = vec3(b, (n.gb - 0.5) * (2.0 * envFog.billowGrad * amp / ENV_BILLOW_TILE));
  return td;
}

// antiderivative of the ramp profile R(u) = clamp((u + a) / 2a, 0, 1), u = top - y
float envRampInt(float u) {
  const float a = ENV_TOP_RAMP;
  return u <= -a ? 0.0 : (u < a ? (u + a) * (u + a) / (4.0 * a) : u);
}

// Marine layer between ro and ro + rd * dist. Returns transmittance; adds in-scattered light to L.
float envMarine(vec3 ro, vec3 rd, float dist, int steps, inout vec3 L, bool scatter) {
  if (envFog.maxTop <= 0.0 || steps <= 0) return 1.0;
  float ry = abs(rd.y) > 1e-5 ? rd.y : 1e-5;
  float ta = (-40.0 - ro.y) / ry;
  float tb = (envFog.maxTop - ro.y) / ry;
  float t0 = max(0.0, min(ta, tb));
  float t1 = min(dist, max(ta, tb));
  vec2 rxz = vec2(abs(rd.x) > 1e-6 ? rd.x : 1e-6, abs(rd.z) > 1e-6 ? rd.z : 1e-6);
  vec2 tA = (envFog.box.xy - ro.xz) / rxz;
  vec2 tB = (envFog.box.zw - ro.xz) / rxz;
  vec2 tn = min(tA, tB);
  vec2 tx = max(tA, tB);
  t0 = max(t0, max(tn.x, tn.y));
  t1 = min(t1, min(tx.x, tx.y));
  if (t1 <= t0) return 1.0;
  float seg = t1 - t0;
  // geometric segment lengths: fine near the entry (fog surface / camera), coarse far away
  const float Q = 1.55;
  float n = float(steps);
  float dt = seg * (Q - 1.0) / (pow(Q, n) - 1.0);
  // camera inside the fog: segment boundaries at FIXED distances from the camera (the first one
  // ~0.7 optical depths), independent of how far the surface behind is. Otherwise a near object and
  // the far sky behind it get differently placed segments -> different in-scatter colours -> ghost
  // outlines of invisible objects. The last segment always reaches the end of the ray.
  if (envFog.camFog > 0.0 && t0 <= 0.0) {
    float l0 = 0.7 / (max(envFog.sigma, 1e-5) * max(envFog.camFog * 0.667, 0.05));
    dt = mix(dt, min(dt, l0), smoothstep(0.0, 0.25, envFog.camFog));
  }
  float t = t0;
  float T = 1.0;
  vec3 cPrev = vec3(0.0);
  bool hasPrev = false;
  float glow = pow(max(dot(rd, envFog.sunDir), 0.0), 8.0);
  vec3 cTop = envFog.colTop + envFog.sunGlow * glow;
  vec3 cShade = envFog.colShade + envFog.sunGlow * (glow * 0.6);
  vec3 cBot = envFog.colBottom + envFog.sunGlow * (glow * 0.3);
  if (scatter && envFog.topSky > 0.0) {
    // low sun: the top, seen at a grazing angle, forward-scatters the low sky BEYOND it toward the
    // viewer, so it takes on the luminous golden-hour / sunset colours of the horizon in that
    // direction (brightest toward the sun). The interior stays neutral grey.
    float graze = 1.0 - smoothstep(0.08, 0.7, -rd.y);
    vec3 skyF = envSkyLUT(normalize(vec3(rd.x, 0.05, rd.z))) * (envFog.topSky * graze);
    // keep the hue on the peach side (>= ~30 deg, like the palette's tops: the red sunset horizon must
    // not paint the fog pink) and only as saturated as the tops are bright (a warm hue at a low value
    // reads as brown; topSkySat fades it toward grey as the light goes)
    if (skyF.r > skyF.b) skyF.g = max(skyF.g, skyF.b + 0.5 * (skyF.r - skyF.b));
    skyF = mix(vec3(dot(skyF, vec3(0.2126, 0.7152, 0.0722))), skyF, envFog.topSkySat);
    cTop += skyF;
    cShade += skyF * 0.8;
  }
  for (int i = 0; i < 12; i++) {
    if (i >= steps) break;
    if (i == steps - 1) dt = t1 - t;
    float tb2 = t + dt;
    vec3 bl;
    vec2 f = envFieldAt((ro + rd * (t + 0.5 * dt)).xz, bl);
    if (f.y > 0.002) {
      float ya = ro.y + rd.y * t;
      float yb = ro.y + rd.y * tb2;
      // first contact through the top: re-sample the field where the ray actually crosses the top
      // (crisp, streak-free fog surface on long grazing segments)
      if (scatter && T > 0.999 && abs(yb - ya) > 2.0) {
        float te = clamp((f.x - ro.y) / ry, t, tb2);
        vec3 bl2;
        vec2 f2 = envFieldAt((ro + rd * te).xz, bl2);
        if (f2.y > 0.002) {
          f = f2;
          bl = bl2;
        }
      }
      float I;
      if (abs(yb - ya) < 0.5) I = clamp((f.x - 0.5 * (ya + yb) + ENV_TOP_RAMP) / (2.0 * ENV_TOP_RAMP), 0.0, 1.0) * dt;
      else I = (envRampInt(f.x - ya) - envRampInt(f.x - yb)) / ry;
      float tau = envFog.sigma * f.y * max(I, 0.0);
      if (tau > 1e-4) {
        float a = 1.0 - exp(-tau);
        if (scatter && T < 0.05 && hasPrev) {
          // (nearly) opaque already: keep the colour of the last visible segment, so whatever lies
          // behind cannot change the in-scatter colour (no ghost outlines through dense fog)
          L += T * a * cPrev;
        } else if (scatter) {
          // light where this segment ENTERS the fog: just below the top -> bright, deep -> grey
          float depth = max(f.x - max(ya, yb), 0.0);
          float k = exp(-depth / 110.0);
          // relief of the billowy top lit by the sun (exaggerated a little so it reads from altitude)
          vec3 nTop = normalize(vec3(-bl.y * 2.2, 1.0, -bl.z * 2.2));
          float relief = clamp(1.0 + (dot(nTop, envFog.sunDir) - envFog.sunDir.y) * envFog.reliefGain + bl.x * 0.4, 0.4, 1.5);
          // faces turned away from the sun take the soft sky-lit shade colour (cool grey-lavender),
          // crests catch extra light; deeper entries fade to the neutral interior grey
          vec3 surf = mix(cShade, cTop, smoothstep(0.4, 1.0, relief)) * (1.0 + max(relief - 1.0, 0.0) * 0.5);
          vec3 c = mix(cBot, surf, clamp(k, 0.0, 1.0));
          // seen from inside, the fog is a neutral luminous grey (the warm tint belongs to the tops)
          c = mix(c, vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), envFog.camFog * 0.8);
          L += T * a * c;
          cPrev = c;
          hasPrev = true;
        }
        T *= 1.0 - a;
        if (T < 0.003) break;
      }
    }
    t = tb2;
    dt *= Q;
  }
  return T;
}

// Fog transmittance (0..1) from the camera to a world position, for additive light sprites. Cheap:
// 4 marine segments + analytic haze + cloud. Works in vertex and fragment shaders.
float envFogTransmittance(vec3 worldPos) {
  if (envFog.enabled < 0.5) return 1.0;
  vec3 rel = worldPos - cameraPosition;
  float d = length(rel);
  vec3 rd = rel / max(d, 1e-4);
  vec3 L = vec3(0.0);
  float Tm = envMarine(cameraPosition, rd, d, 4, L, false);
  vec3 tau = envHazeTau(cameraPosition.y, worldPos.y, d);
  float Th = exp(-dot(tau, vec3(0.2126, 0.7152, 0.0722)));
  float Tc = envFog.cloudSigma > 0.0 ? exp(-envFog.cloudSigma * min(d, 3000.0)) : 1.0;
  return Tm * Th * Tc;
}

// Shadows of the cumulus layer on everything below it (sun up only). Approximation applied to the
// final colour: in a cloud shadow only the sky light is left (~half the light on a sunny day).
// The shadow map is projected from the 1650 m plane: nothing above it is shadowed (aircraft above
// the clouds, cloud tops), with a soft fade through the lower cloud layer.
float envCloudShadow(vec3 p) {
  if (envFog.cloudShadow <= 0.0 || p.y > 1700.0) return 1.0;
  vec3 L = envFog.shadowDir;
  vec2 q = p.xz + L.xz * ((1650.0 - p.y) / L.y) - envFog.cloudWind;
  vec2 uv = (q - envFog.cloudRect.xy) * envFog.cloudRect.zw;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return 1.0;
  vec2 c = texture(envFog.cloudMap, uv).rg;
  float cov = c.r * clamp((envFog.cloudCoverage - c.g) / 0.06, 0.0, 1.0);
  return 1.0 - envFog.cloudShadow * cov * (1.0 - smoothstep(1350.0, 1700.0, p.y));
}

// full fog: colour = ((colour * Tm + Lm) * Th + sky * (1 - Th)), then in-cloud fog near the camera
void envFogApply(inout vec3 color, vec3 rel, bool sky) {
  float d = length(rel);
  vec3 rd = rel / max(d, 1e-4);
  vec3 L = vec3(0.0);
  float Tm = envMarine(cameraPosition, rd, d, int(envFog.steps), L, true);
  if (sky) {
    color = color * Tm + L;
  } else {
    #ifndef ENV_FOG_NO_CLOUD_SHADOW
      color *= envCloudShadow(cameraPosition + rel);
    #endif
    vec3 Th = exp(-envHazeTau(cameraPosition.y, cameraPosition.y + rel.y, d));
    vec3 hz = envSkyLUT(rd) * (1.0 - Th);
    // order of the two media along the ray: haze in front of the fog when the camera is above it,
    // the fog in front of everything when the camera is inside it
    vec3 hazeLast = (color * Tm + L) * Th + hz;
    vec3 fogLast = (color * Th + hz) * Tm + L;
    color = mix(hazeLast, fogLast, envFog.camFog);
  }
  // Warm needs brightness: where the marine layer makes the pixel, a DIM warm colour reads as brown /
  // pink murk (dusk / dawn: the haze in-scatter of the glowing horizon over 10-40 km, and the haze
  // extinction reddening the tops). Below ~0.6 on screen it fades to the fog's luminous neutral grey
  // of the same luminance; bright golden-hour / afterglow fog keeps its peach.
  // (weight: the pixel IS fog — an opaque blanket counts fully, a thin veil over terrain barely)
  float fogW = (1.0 - Tm) * (1.0 - Tm);
  if (fogW > 0.003) {
    float Yf = dot(color, vec3(0.2126, 0.7152, 0.0722));
    float warm = smoothstep(0.0, ${glslFloat(WARM.warmRange)}, (color.r - color.b) / max(Yf, 1e-6));
    float kw = fogW * warm * (1.0 - smoothstep(${glslFloat(WARM.lo)}, ${glslFloat(WARM.hi)}, Yf * envFog.exposure));
    color = mix(color, vec3(${WARM.cool.map(glslFloat).join(', ')}) * (Yf / ${WARM_COOL_LUM.toFixed(6)}), kw * ${glslFloat(WARM.cap)});
  }
  if (envFog.cloudSigma > 0.0) {
    float Tc = exp(-envFog.cloudSigma * min(d, 3000.0));
    color = mix(envFog.cloudColor, color, Tc);
  }
}
#endif
`;

// the library is available in vertex shaders too (per-sprite transmittance is cheapest there)
const PARS_VERTEX = /* glsl */ `
#ifdef USE_FOG
  varying float vFogDepth;
  varying vec3 vEnvFogRel;
  ${FOG_LIB_GLSL}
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
      // no env data bound (a ShaderMaterial that did not spread the fog uniforms): classic fog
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
    #if defined( ENV_FOG_ADDITIVE )
      color *= envFogTransmittance( cameraPosition + vEnvFogRel );
    #elif defined( ENV_FOG_SKY )
      envFogApply( color, vEnvFogRel, true );
    #else
      envFogApply( color, vEnvFogRel, false );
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
    topScale: 1,
    billow: 30,
    billowGrad: 1,
    camFog: 0,
    sigma: 0.02,
    steps: 6,
    colTop: new THREE.Vector3(1, 1, 1),
    colBottom: new THREE.Vector3(0.6, 0.6, 0.6),
    colShade: new THREE.Vector3(0.7, 0.72, 0.76),
    reliefGain: 2.4,
    topSky: 0,
    topSkySat: 1,
    sunDir: new THREE.Vector3(0, 1, 0),
    sunGlow: new THREE.Vector3(0, 0, 0),
    hazeMie: 7e-6,
    hazeRayleigh: 1,
    drift: new THREE.Vector2(0, 0),
    cloudSigma: 0,
    cloudColor: new THREE.Vector3(0.7, 0.7, 0.7),
    cloudMap: null,
    cloudRect: new THREE.Vector4(0, 0, 0, 0),
    cloudWind: new THREE.Vector2(0, 0),
    cloudCoverage: 0,
    cloudShadow: 0,
    shadowDir: new THREE.Vector3(0, 1, 0),
    /** renderer.toneMappingExposure (the warm limiter judges on-screen brightness) */
    exposure: 1,
  };
}

/** The original chunks (restored by uninstallFogChunks — sandboxes / tests). */
let saved = null;

/**
 * Installs the chunks and wires the shared struct into every fogged ShaderLib entry and into
 * UniformsLib.fog. Must run before any fogged material compiles (env inits first).
 * @returns {{ envFog: {value: object} }} uniforms to spread into custom ShaderMaterials.
 */
export function installFogChunks(THREE, struct) {
  const C = THREE.ShaderChunk;
  if (!saved) {
    saved = {
      fog_pars_vertex: C.fog_pars_vertex,
      fog_vertex: C.fog_vertex,
      fog_pars_fragment: C.fog_pars_fragment,
      fog_fragment: C.fog_fragment,
      tonemapping_fragment: C.tonemapping_fragment,
    };
  }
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

/** GLSL snippets other systems may paste into their own shaders (see CONTRACTS.md). */
export const FOG_GLSL_API = Object.freeze({
  /** Full library (struct + functions). Already included by <fog_pars_vertex|fragment> with env. */
  lib: FOG_LIB_GLSL,
  /** `float envFogTransmittance(vec3 worldPos)` — 0..1 fog/haze/cloud transmittance from the camera. */
  transmittance: 'envFogTransmittance',
});
