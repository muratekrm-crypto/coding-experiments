// Shared landmark materials: built-in MeshStandardMaterial + onBeforeCompile patches (so env fog,
// lights, tone mapping and the log depth buffer keep working). Every patch chains any previous
// onBeforeCompile and sets customProgramCacheKey.
//
// Vertex attributes written by MeshBuilder: color (linear), uv (metres), glow (night floodlight
// 0..1), lattice (vec4 per-kind parameters) and axis (cable axis point + radius).
//
//   paint     weathered painted steel (International Orange, Bay Bridge grey, crane white…)
//   masonry   concrete / stone / brick / roofing
//   lattice   paint + procedural see-through truss / bracing / railing pattern (alpha-to-coverage)
//             lattice = (panel length, depth, member width, pattern 0 Warren|1 X|2 slats|3 K)
//   cable     paint + minimum on-screen width (cables stay visible as crisp lines far away)
//   glass     curtain-wall facades: lattice = (floor height, bay width, spandrel frac, mullion frac)
//   road      asphalt with lane markings + night lamp pools:
//             lattice = (lane width, lanes per direction, median style, lamp spacing)
import * as THREE from 'three';

/** Uniforms shared (by reference) by every landmark material. Updated by the landmarks system. */
export const LM_UNIFORMS = {
  uLmNight: { value: 0 },
  uLmTime: { value: 0 },
  uLmPixelAngle: { value: 0.0015 }, // radians per pixel (vertical)
  uLmMinPx: { value: 1.25 }, // minimum cable width in pixels
  uLmGlowGain: { value: 1 },
  tLmNoise: { value: null },
};

// ------------------------------------------------------------------------------------------
// Noise texture (tileable value-noise fbm in 4 channels at different frequencies)
// ------------------------------------------------------------------------------------------
function mulberry32(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function valueNoiseLayer(size, cells, rnd) {
  const g = new Float32Array(cells * cells);
  for (let i = 0; i < g.length; i++) g[i] = rnd();
  const out = new Float32Array(size * size);
  const sm = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < size; y++) {
    const fy = (y / size) * cells;
    const y0 = Math.floor(fy);
    const ty = sm(fy - y0);
    const y1 = (y0 + 1) % cells;
    for (let x = 0; x < size; x++) {
      const fx = (x / size) * cells;
      const x0 = Math.floor(fx);
      const tx = sm(fx - x0);
      const x1 = (x0 + 1) % cells;
      const a = g[y0 * cells + x0];
      const b = g[y0 * cells + x1];
      const c = g[y1 * cells + x0];
      const d = g[y1 * cells + x1];
      out[y * size + x] = (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty;
    }
  }
  return out;
}

let _noise = null;
/** 128x128 RGBA tileable noise (R coarse, G medium, B fine-medium, A fine). */
export function getNoiseTexture() {
  if (_noise) return _noise;
  const size = 128;
  const rnd = mulberry32(1937);
  const data = new Uint8Array(size * size * 4);
  const octaves = [
    [4, 8, 16],
    [8, 16, 32],
    [16, 32, 64],
    [32, 64, 128],
  ];
  for (let ch = 0; ch < 4; ch++) {
    const acc = new Float32Array(size * size);
    let wsum = 0;
    octaves[ch].forEach((cells, i) => {
      const w = 1 / (i + 1.5);
      const layer = valueNoiseLayer(size, cells, rnd);
      for (let k = 0; k < acc.length; k++) acc[k] += layer[k] * w;
      wsum += w;
    });
    for (let k = 0; k < acc.length; k++) data[k * 4 + ch] = Math.max(0, Math.min(255, Math.round((acc[k] / wsum) * 255)));
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  _noise = tex;
  LM_UNIFORMS.tLmNoise.value = tex;
  return tex;
}

// ------------------------------------------------------------------------------------------
// GLSL snippets
// ------------------------------------------------------------------------------------------
const VERT_PARS = /* glsl */ `
attribute float glow;
attribute vec4 lattice;
attribute vec4 axis;
uniform float uLmPixelAngle;
uniform float uLmMinPx;
varying float vLmGlow;
varying vec3 vLmWPos;
varying vec3 vLmWNormal;
varying vec2 vLmUv;
varying vec4 vLmLattice;
`;

const VERT_CABLE = /* glsl */ `
#ifdef LM_CABLE
{
  #ifdef USE_INSTANCING
    vec3 lmAxisLocal = vec3( 0.0, transformed.y, 0.0 );
    vec4 lmAxisW = modelMatrix * ( instanceMatrix * vec4( lmAxisLocal, 1.0 ) );
    float lmR = length( ( modelMatrix * vec4( instanceMatrix[0].xyz, 0.0 ) ).xyz );
    float lmRLocal = 1.0;
  #else
    vec3 lmAxisLocal = axis.xyz;
    vec4 lmAxisW = modelMatrix * vec4( lmAxisLocal, 1.0 );
    float lmR = max( axis.w, 1e-4 );
    float lmRLocal = lmR;
  #endif
  float lmDist = distance( cameraPosition, lmAxisW.xyz );
  #ifndef LM_MINPX_MUL
  #define LM_MINPX_MUL 1.0
  #endif
  float lmRmin = lmDist * uLmPixelAngle * uLmMinPx * 0.5 * LM_MINPX_MUL;
  float lmScale = max( 1.0, lmRmin / lmR );
  transformed = lmAxisLocal + ( transformed - lmAxisLocal ) * lmScale;
}
#endif
`;

const VERT_MAIN = /* glsl */ `
{
  vec4 lmW = vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
    lmW = instanceMatrix * lmW;
  #endif
  lmW = modelMatrix * lmW;
  vLmWPos = lmW.xyz;
  vLmWNormal = normalize( ( vec4( transformedNormal, 0.0 ) * viewMatrix ).xyz );
  vLmGlow = glow;
  vLmUv = uv;
  vLmLattice = lattice;
}
`;

const FRAG_PARS = /* glsl */ `
uniform sampler2D tLmNoise;
uniform float uLmNight;
uniform float uLmTime;
uniform float uLmGlowGain;
varying float vLmGlow;
varying vec3 vLmWPos;
varying vec3 vLmWNormal;
varying vec2 vLmUv;
varying vec4 vLmLattice;

float lmHash12( vec2 p ) {
  vec3 p3 = fract( vec3( p.xyx ) * 0.1031 );
  p3 += dot( p3, p3.yzx + 33.33 );
  return fract( ( p3.x + p3.y ) * p3.z );
}

// distance (m) from p to the segment a-b
float lmSegDist( vec2 p, vec2 a, vec2 b ) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp( dot( pa, ba ) / dot( ba, ba ), 0.0, 1.0 );
  return length( pa - ba * h );
}

// Coverage (0..1) of a procedural lattice at uv (metres). L = (panel, depth, member width, pattern)
float lmLatticeCoverage( vec2 uv, vec4 L ) {
  float panel = max( L.x, 0.01 );
  float depth = max( L.y, 0.01 );
  float pat = L.w;
  float i = floor( uv.x / panel );
  vec2 q = vec2( uv.x - i * panel, clamp( uv.y, 0.0, depth ) );
  float d = 1e3;
  if ( pat < 0.5 ) {
    // Warren truss with verticals: alternating diagonals
    bool flip = mod( i, 2.0 ) > 0.5;
    d = flip ? lmSegDist( q, vec2( 0.0, depth ), vec2( panel, 0.0 ) ) : lmSegDist( q, vec2( 0.0, 0.0 ), vec2( panel, depth ) );
    d = min( d, min( q.x, panel - q.x ) );
  } else if ( pat < 1.5 ) {
    // X bracing + verticals
    d = min( lmSegDist( q, vec2( 0.0 ), vec2( panel, depth ) ), lmSegDist( q, vec2( 0.0, depth ), vec2( panel, 0.0 ) ) );
    d = min( d, min( q.x, panel - q.x ) );
  } else if ( pat < 2.5 ) {
    // vertical slats (railings, fences)
    d = min( q.x, panel - q.x );
  } else {
    // K / chevron bracing (V per panel)
    d = min( lmSegDist( q, vec2( 0.0, depth ), vec2( panel * 0.5, 0.0 ) ), lmSegDist( q, vec2( panel * 0.5, 0.0 ), vec2( panel, depth ) ) );
    d = min( d, min( q.x, panel - q.x ) );
  }
  // chords
  d = min( d, min( uv.y, depth - uv.y ) );
  float hw = L.z * 0.5;
  float aa = max( fwidth( uv.x ) + fwidth( uv.y ), 1e-4 ) * 0.7;
  float cov = 1.0 - smoothstep( hw - aa, hw + aa, d );
  // far away the pattern is sub-pixel: converge to its average coverage (avoids moiré)
  float avg = clamp( L.z * ( 2.0 / panel + 2.0 / depth ), 0.0, 1.0 );
  return mix( cov, avg, smoothstep( panel * 0.25, panel * 0.6, aa * 4.0 ) );
}
`;

const FRAG_COLOR = /* glsl */ `
float lmRoughDelta = 0.0;
float lmMetalDelta = 0.0;
vec3 lmEmissive = vec3( 0.0 );
{
  vec3 an = abs( vLmWNormal );
  vec2 pc = an.y > max( an.x, an.z ) ? vLmWPos.xz : ( an.x > an.z ? vLmWPos.zy : vLmWPos.xy );
  vec4 nA = texture2D( tLmNoise, pc * 0.0123 );
  vec4 nB = texture2D( tLmNoise, pc * 0.071 + 0.37 );
  float vert = 1.0 - an.y;
  #ifdef LM_WEATHER
  {
    // broad tonal blotches + panel-scale variation
    float w = ( nA.r - 0.5 ) * 0.30 + ( nB.g - 0.5 ) * 0.16;
    diffuseColor.rgb *= 1.0 + w * LM_WEATHER;
    // vertical grime/rust streaks on walls (stretched noise)
    float streak = texture2D( tLmNoise, vec2( ( vLmWPos.x + vLmWPos.z ) * 0.19, vLmWPos.y * 0.011 ) ).b;
    float s = smoothstep( 0.52, 0.85, streak ) * vert * LM_WEATHER;
    diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 0.70, 0.62, 0.58 ), s * 0.45 );
    // fine grain
    diffuseColor.rgb *= 0.94 + 0.12 * texture2D( tLmNoise, pc * 0.61 ).a;
    lmRoughDelta = ( nB.b - 0.5 ) * 0.28 + s * 0.12;
  }
  #endif
}
#ifdef LM_LATTICE
{
  float cov = lmLatticeCoverage( vLmUv, vLmLattice );
  if ( cov < 0.02 ) discard;
  diffuseColor.a = cov;
}
#endif
#ifdef LM_GLASS
{
  // curtain wall: floors (spandrel bands) and mullions from facade uv (metres)
  vec4 F = vLmLattice;
  vec2 cell = vec2( vLmUv.x / max( F.y, 0.1 ), vLmUv.y / max( F.x, 0.1 ) );
  vec2 fw = fwidth( cell );
  vec2 f = fract( cell );
  float band = 1.0 - smoothstep( F.z - fw.y, F.z + fw.y, f.y );
  band = max( band, smoothstep( 1.0 - fw.y, 1.0, f.y ) );
  float mull = 1.0 - smoothstep( F.w - fw.x, F.w + fw.x, f.x );
  mull = max( mull, smoothstep( 1.0 - fw.x, 1.0, f.x ) );
  band = mix( band, F.z, smoothstep( 0.2, 0.45, fw.y ) );
  mull = mix( mull, F.w, smoothstep( 0.2, 0.45, fw.x ) );
  float frame = max( band, mull );
  vec2 id = floor( cell );
  float h = lmHash12( id + floor( vLmWPos.xz * 0.01 ) * 17.0 );
  vec3 glassCol = LM_GLASS_TINT * ( 0.85 + 0.3 * h );
  diffuseColor.rgb = mix( glassCol, diffuseColor.rgb, frame );
  lmRoughDelta = mix( -0.5, 0.0, frame );
  lmMetalDelta = mix( 0.7, 0.0, frame );
  // night: lit office windows; sub-pixel windows fade to their average (no sparkle/aliasing)
  float lit = step( h, 0.3 ) * ( 0.55 + 0.9 * fract( h * 13.7 ) );
  lit = mix( lit, 0.3, smoothstep( 0.3, 0.85, max( fw.x, fw.y ) ) );
  vec3 warm = mix( vec3( 1.0, 0.8, 0.58 ), vec3( 0.85, 0.9, 1.0 ), step( 0.82, fract( h * 7.3 ) ) );
  lmEmissive += warm * lit * ( 1.0 - frame ) * uLmNight * 1.25;
}
#endif
#ifdef LM_LED
{
  // LED art on a facade (Salesforce "Day for Night"): slow drifting luminous figures + shimmer.
  vec2 q = vLmUv * vec2( 0.045, 0.06 );
  float t = uLmTime;
  float a = sin( q.x * 3.1 + t * 0.35 ) * sin( q.y * 2.3 - t * 0.21 );
  float b = sin( q.x * 7.3 - t * 0.9 + sin( q.y * 1.7 + t * 0.2 ) * 2.0 );
  float fig = smoothstep( 0.35, 0.95, 0.55 * a + 0.45 * b );
  vec2 cell = floor( vLmUv * vec2( 1.0, 1.4 ) );
  float px = 0.55 + 0.45 * step( 0.5, lmHash12( cell + floor( t * 2.0 ) ) );
  lmEmissive += vec3( 0.95, 0.97, 1.0 ) * ( 0.12 + 1.9 * fig ) * px * uLmNight * LM_LED;
}
#endif
#ifdef LM_ROAD
{
  vec4 R = vLmLattice; // lane width, lanes per direction, median style, lamp spacing
  float u = vLmUv.x;
  float av = abs( vLmUv.y );
  float lw = max( R.x, 1.0 );
  float nl = R.y;
  float aa = fwidth( av ) + 0.02;
  float k = floor( av / lw + 0.5 );
  float dv = abs( av - k * lw );
  float dash = step( fract( u / 12.2 ), 0.25 );
  float isDiv = step( 0.5, k ) * step( k, nl - 0.5 );
  float mark = isDiv * dash * ( 1.0 - smoothstep( 0.075, 0.075 + aa, dv ) );
  mark = max( mark, 1.0 - smoothstep( 0.1, 0.1 + aa, abs( av - nl * lw + 0.35 ) ) );
  float yellow = 0.0;
  if ( R.z > 0.5 && R.z < 1.5 ) {
    yellow = 1.0 - smoothstep( 0.08, 0.08 + aa, abs( av - 0.22 ) );
  }
  float fade = 1.0 - smoothstep( 0.4, 1.6, fwidth( u ) );
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.82, 0.82, 0.78 ), mark * fade * 0.9 );
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.78, 0.6, 0.12 ), yellow * fade );
  // tyre-polished lanes: darker, smoother wheel tracks
  float track = smoothstep( 0.35, 0.0, abs( fract( av / lw ) - 0.5 ) - 0.12 );
  diffuseColor.rgb *= 1.0 - 0.1 * track;
  lmRoughDelta -= 0.08 * track;
  if ( R.w > 1.0 ) {
    float du = u - R.w * floor( u / R.w + 0.5 );
    float pool = exp( -du * du / ( 2.0 * 10.0 * 10.0 ) );
    pool *= 0.55 + 0.45 * exp( -pow( av - nl * lw, 2.0 ) / ( 2.0 * 7.0 * 7.0 ) );
    lmEmissive += diffuseColor.rgb * vec3( 1.0, 0.62, 0.26 ) * pool * uLmNight * 5.0;
  }
}
#endif
`;

const FRAG_ROUGH = /* glsl */ `
roughnessFactor = clamp( roughnessFactor + lmRoughDelta, 0.03, 1.0 );
`;
const FRAG_METAL = /* glsl */ `
metalnessFactor = clamp( metalnessFactor + lmMetalDelta, 0.0, 1.0 );
`;
const FRAG_EMISSIVE = /* glsl */ `
totalEmissiveRadiance += lmEmissive + diffuseColor.rgb * LM_GLOW_COLOR * ( vLmGlow * uLmNight * uLmGlowGain );
`;

/**
 * Patches a MeshStandardMaterial with the landmark shader features.
 * @param {THREE.Material} material
 * @param {{kind: string, defines?: Record<string, string|number>}} opts
 */
export function patchMaterial(material, { kind, defines = {} }) {
  getNoiseTexture();
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    prev?.call(material, shader, renderer);
    for (const [k, v] of Object.entries(LM_UNIFORMS)) shader.uniforms[k] = v;
    shader.defines = { ...(shader.defines || {}), ...defines };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_PARS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERT_CABLE}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n${VERT_MAIN}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_PARS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${FRAG_COLOR}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${FRAG_ROUGH}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${FRAG_METAL}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${FRAG_EMISSIVE}`);
  };
  const prevKey = material.customProgramCacheKey?.bind(material);
  const key = `lm-${kind}-${JSON.stringify(defines)}`;
  material.customProgramCacheKey = () => `${prevKey ? prevKey() : ''}|${key}`;
  material.needsUpdate = true;
  return material;
}

const glsl3 = (c) => `vec3( ${c.map((v) => v.toFixed(4)).join(', ')} )`;

/**
 * Creates the shared landmark material set.
 * @returns {Record<string, THREE.MeshStandardMaterial>}
 */
export function createMaterials() {
  getNoiseTexture();
  const glowWarm = glsl3([1.0, 0.72, 0.45]);
  const glowWhite = glsl3([0.95, 0.9, 0.82]);

  const paint = patchMaterial(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.08, name: 'lm-paint' }),
    { kind: 'paint', defines: { LM_WEATHER: '1.0', LM_GLOW_COLOR: glowWarm } },
  );
  const masonry = patchMaterial(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.0, name: 'lm-masonry' }),
    { kind: 'masonry', defines: { LM_WEATHER: '0.8', LM_GLOW_COLOR: glowWhite } },
  );
  const lattice = patchMaterial(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.62,
      metalness: 0.08,
      side: THREE.DoubleSide,
      alphaToCoverage: true,
      name: 'lm-lattice',
    }),
    { kind: 'lattice', defines: { LM_WEATHER: '1.0', LM_LATTICE: '1', LM_GLOW_COLOR: glowWarm } },
  );
  const cable = patchMaterial(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.1, name: 'lm-cable' }),
    { kind: 'cable', defines: { LM_WEATHER: '0.6', LM_CABLE: '1', LM_GLOW_COLOR: glowWarm } },
  );
  // instanced suspenders / thin members: colour comes from the material (no vertex colours)
  const makeRope = (hex, name) =>
    patchMaterial(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.55, metalness: 0.1, name }), {
      kind: `rope-${name}`,
      defines: { LM_CABLE: '1', LM_MINPX_MUL: '0.22', LM_GLOW_COLOR: glowWarm },
    });
  const glass = patchMaterial(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.2, envMapIntensity: 1.2, name: 'lm-glass' }),
    { kind: 'glass', defines: { LM_GLASS: '1', LM_GLASS_TINT: glsl3([0.2, 0.25, 0.3]), LM_GLOW_COLOR: glowWhite } },
  );
  const road = patchMaterial(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.0, name: 'lm-road' }),
    { kind: 'road', defines: { LM_WEATHER: '0.5', LM_ROAD: '1', LM_GLOW_COLOR: glowWarm } },
  );
  const led = patchMaterial(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.2, name: 'lm-led' }),
    { kind: 'led', defines: { LM_WEATHER: '0.3', LM_LED: '1.0', LM_GLOW_COLOR: glowWhite } },
  );
  // unlit emissive details (LED crowns, lit clock faces …): colour * (day + night boost)
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, name: 'lm-emissive', toneMapped: true });
  return {
    paint,
    masonry,
    lattice,
    cable,
    glass,
    road,
    led,
    glow: glowMat,
    ropeOrange: makeRope(0xb5402f, 'rope-orange'),
    ropeGrey: makeRope(0x8e979b, 'rope-grey'),
    ropeWhite: makeRope(0xd9dcd8, 'rope-white'),
  };
}

/** Keeps LM_UNIFORMS in sync with the camera / environment (call once per frame). */
export function updateSharedUniforms(ctx, dt) {
  const cam = ctx.camera;
  const h = ctx.renderer?.domElement?.height || 540;
  LM_UNIFORMS.uLmPixelAngle.value = (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2)) / Math.max(h, 1);
  LM_UNIFORMS.uLmNight.value = ctx.env?.nightFactor ?? 0;
  LM_UNIFORMS.uLmTime.value += dt;
}
