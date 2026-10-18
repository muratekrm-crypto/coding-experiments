// GLSL for the terrain: the height composite (GPU twin of heightfield.js getHeight), the CDLOD
// vertex morph (GPU twin of cdlod.js morphVertex) and the surface shading (satellite imagery +
// land-cover-driven detail). Injected into a MeshStandardMaterial via onBeforeCompile (material.js),
// so three's lighting, shadows, log depth and the env system's fog chunks all apply unchanged.
//
// Texture units: a fragment shader gets only 16 samplers on D3D11 (Windows browsers) and Metal (every
// macOS browser), and three warns as soon as a program's samplers exceed MAX_TEXTURE_IMAGE_UNITS. The
// env fog (4), IBL (envMap), the BRDF LUT (dfgLUT) and the sun's shadow map take 7, so the terrain
// keeps its own to 8 (TERRAIN_SAMPLERS): every DEM grid is a tile of ONE height atlas and ONE shading
// atlas (atlas.js; RGTC2-compressed as a 2-layer array where the GPU has it: rgtc.js), land cover
// hi/base and the tiled detail/canopy/grass/urban maps are 2D array textures.
// material.js counts the units of each compiled variant and drops optional maps if a GPU has fewer.
import { ATLAS_GUTTER } from './atlas.js';
import { URBAN_TILE_M, URBAN_JITTER_TEXELS } from './urban.js';

/** Ground size (m) of one tile of the canopy texture (jobs.js jobCanopyTexture). */
export const CANOPY_TILE_M = 160;
/** Ground size (m) of one tile of the near-ground grass texture at its finest use. */
export const GRASS_TILE_M = 1.37;
/** Canopy relief (m) of one unit of the canopy texture's height channel. */
export const CANOPY_RELIEF_M = 5;
/** Sun-ward distances (m) of the two cast-shadow taps of the canopy shading. */
export const CANOPY_SHADOW_TAPS = Object.freeze([1.7, 3.8]);
/** Layers of the tiled detail array texture (jobs.js jobDetailTextures). */
export const DETAIL_LAYERS = Object.freeze({ detail: 0, canopy: 1, grass: 2, urban: 3 });
/** Layers of the land-cover array texture (index.js; atlas.js composeLayers). */
export const LANDCOVER_LAYERS = Object.freeze({ hi: 0, base: 1 });

/** Width (texels) of the node data texture: node i uses texels 2i and 2i + 1. */
export const NODE_TEX_W = 1024;

/**
 * The terrain program's own samplers per stage (the full variant). Shared names are ONE texture unit.
 * Optional ones can be compiled out (samplerPlan) when a GPU has fewer units than fog + IBL + shadows
 * + these need.
 */
export const TERRAIN_SAMPLERS = Object.freeze({
  vertex: Object.freeze(['tNodes', 'tH', 'tLc']),
  fragment: Object.freeze(['tH', 'tN', 'tLc', 'tImgHi', 'tImgBase', 'tImgFar', 'tDet']),
});
/** Optional samplers, in the order they are dropped: [define, sampler]. */
export const OPTIONAL_SAMPLERS = Object.freeze([
  ['TERRAIN_NO_FAR_MAP', 'tImgFar'], // beyond the base imagery: procedural colour + estimated cover
  ['TERRAIN_NO_DETAIL', 'tDet'], // no tiled detail / canopy / grass layers
]);
/** Units the env fog (4), envMap, dfgLUT and one shadow map add to every lit, fogged material. */
export const TYPICAL_EXTERNAL_SAMPLERS = 7;

/**
 * Shader variant that fits `maxUnits` texture units next to `external` samplers (fog, IBL, BRDF LUT,
 * shadow maps): optional maps are dropped (OPTIONAL_SAMPLERS order) until it fits.
 * @returns {{defines:string[], own:number, units:number, fits:boolean}}
 */
export function samplerPlan(maxUnits = 16, external = TYPICAL_EXTERNAL_SAMPLERS) {
  const own = new Set([...TERRAIN_SAMPLERS.vertex, ...TERRAIN_SAMPLERS.fragment]);
  const defines = [];
  for (const [define, name] of OPTIONAL_SAMPLERS) {
    if (own.size + external <= maxUnits) break;
    defines.push(define);
    own.delete(name);
  }
  return { defines, own: own.size, units: own.size + external, fits: own.size + external <= maxUnits };
}

const range = (n) => [...Array(n).keys()];

/** Uniform declarations for n grids (finest first): one height + one shading atlas, a tile per grid. */
export function gridUniformsGLSL(n) {
  return [
    'uniform highp sampler2D tH;  // R16F height atlas (atlas.js), texelFetch only',
    '// shading atlas, same layout as tH: normal.xz, fine cavity, coarse cavity (RGBA8), or RGTC2 (rgtc.js):',
    '// a 2-layer array, layer 0 = normal.xz, layer 1 = cavities (sampled in the fragment stage only)',
    '#ifdef TERRAIN_SHADING_RG',
    'uniform sampler2DArray tN;',
    '#else',
    'uniform sampler2D tN;',
    '#endif',
    'uniform vec2 uAtlasInv;      // 1 / shading texture size (texels; the RGTC2 array is padded)',
    ...range(n).map(
      (k) => `uniform vec4 uG${k};   // minX, minZ, 1/spacing, blend texels
uniform vec4 uGS${k};  // width, height (texels), atlas offset x, y (texels) of the tile`,
    ),
  ].join('\n');
}

/**
 * Weight / sample functions + composites. `withHeight`: texelFetch heights (both stages),
 * `withShading`: fragment stage (filtered shading maps; the caller passes dFdx / dFdy of p, taken in
 * uniform control flow).
 */
export function gridFunctionsGLSL(n, { withHeight = false, withShading = false } = {}) {
  let s = `
#define T_ATLAS_GUTTER ${ATLAS_GUTTER.toFixed(1)}`;
  if (withShading)
    s += `
#ifdef TERRAIN_SHADING_RG
vec4 tShadeFetch(vec2 uv, vec2 gx, vec2 gy) {
  return vec4(textureGrad(tN, vec3(uv, 0.0), gx, gy).rg, textureGrad(tN, vec3(uv, 1.0), gx, gy).rg);
}
#else
vec4 tShadeFetch(vec2 uv, vec2 gx, vec2 gy) { return textureGrad(tN, uv, gx, gy); }
#endif`;
  for (const k of range(n)) {
    s += `
float tgWeight${k}(vec2 p) {
  vec2 f = (p - uG${k}.xy) * uG${k}.z - 0.5;
  float d = min(min(f.x, f.y), min(uGS${k}.x - 1.0 - f.x, uGS${k}.y - 1.0 - f.y));
  if (d <= 0.0) return 0.0;
  if (d >= uG${k}.w) return 1.0;
  float t = d / uG${k}.w;
  return t * t * (3.0 - 2.0 * t);
}`;
    if (withHeight)
      s += `
float tgHeight${k}(vec2 p) {
  vec2 f = clamp((p - uG${k}.xy) * uG${k}.z - 0.5, vec2(0.0), uGS${k}.xy - 1.0);
  ivec2 i = min(ivec2(f), ivec2(uGS${k}.xy) - 2);
  vec2 t = f - vec2(i);
  ivec2 o = ivec2(uGS${k}.zw) + i;
  float a = texelFetch(tH, o, 0).r;
  float b = texelFetch(tH, o + ivec2(1, 0), 0).r;
  float c = texelFetch(tH, o + ivec2(0, 1), 0).r;
  float d = texelFetch(tH, o + ivec2(1, 1), 0).r;
  float h0 = a + (b - a) * t.x;
  return h0 + (c + (d - c) * t.x - h0) * t.y;
}`;
    if (withShading)
      s += `
vec4 tgShade${k}(vec2 p, vec2 dpx, vec2 dpy) {
  // texel coordinates in the tile, edge-clamped (the coarsest grid extends beyond its data)
  vec2 f = clamp((p - uG${k}.xy) * uG${k}.z, vec2(0.5), uGS${k}.xy - 0.5);
  // footprint clamp: a mip / anisotropic lookup reaches <= ~3.5x its gradient; keep it inside this
  // tile + its gutter (no bleeding from the neighbour tiles). Deep inside a tile nothing is clamped.
  float e = min(min(f.x, f.y), min(uGS${k}.x - f.x, uGS${k}.y - f.y));
  float cmax = (e + T_ATLAS_GUTTER) * 0.25;
  vec2 gx = dpx * uG${k}.z;
  vec2 gy = dpy * uG${k}.z;
  gx *= min(1.0, cmax * inversesqrt(max(dot(gx, gx), 1e-12)));
  gy *= min(1.0, cmax * inversesqrt(max(dot(gy, gy), 1e-12)));
  return tShadeFetch((uGS${k}.zw + f) * uAtlasInv, gx * uAtlasInv, gy * uAtlasInv);
}`;
  }
  // composite, finest first: identical to heightfield.js getHeight()
  const composite = (type, name, fn, params, args) => {
    if (n === 1) return `\n${type} ${name}(${params}) { return ${fn}0(${args}); }`;
    let c = `\n${type} ${name}(${params}) {\n  float w0 = tgWeight0(p);\n  if (w0 >= 1.0) return ${fn}0(${args});\n  ${type} v = ${fn}${n - 1}(${args});\n`;
    for (let k = n - 2; k >= 1; k--) {
      c += `  float w${k} = tgWeight${k}(p);\n  if (w${k} >= 1.0) v = ${fn}${k}(${args});\n  else if (w${k} > 0.0) v += (${fn}${k}(${args}) - v) * w${k};\n`;
    }
    c += `  if (w0 > 0.0) v += (${fn}0(${args}) - v) * w0;\n  return v;\n}`;
    return c;
  };
  if (withHeight) s += composite('float', 'terrainHeight', 'tgHeight', 'vec2 p', 'p');
  if (withShading) s += composite('vec4', 'terrainShading', 'tgShade', 'vec2 p, vec2 dpx, vec2 dpy', 'p, dpx, dpy');
  return s;
}

// ------------------------------------------------------------------------------------ vertex
export const VERTEX_PARS = /* glsl */ `
uniform highp sampler2D tNodes;  // RGBA32F, 2 texels per node (see NODE_TEX_W)
uniform int uNodeOffset;         // first node of this mesh in tNodes
uniform vec3 uSelCam;            // camera position the node selection was made for
uniform vec2 uRoot;              // quadtree root corner (x, z)
varying vec3 vTerrainPos;        // world position (the mesh has an identity transform)
varying vec2 vTerrainLod;        // x = LOD level, y = morph 0..1 (debug views)
uniform sampler2DArray tLc;      // land cover (RGBA4): layer 0 = hi (10 m), layer 1 = base (20 m)
uniform vec4 uLcHiB;             // minX, minZ, 1/width, 1/height (m) of each land-cover raster
uniform vec4 uLcBaseB;
uniform vec4 uLcScale;           // share of its layer each raster fills (uv multiplier): xy hi, zw base
uniform vec4 uHave;
uniform float uCoastCut;         // 1: an opaque sea plane exists -> coastlines are cut per pixel

// Coastal band: blurred (~80 m) land-cover water fraction, -1 where no raster covers the point.
float tCoastWater(vec2 p) {
  float w = -1.0;
  if (uHave.w > 0.5) {
    vec2 uv = (p - uLcBaseB.xy) * uLcBaseB.zw;
    if (uv.x > 0.0 && uv.y > 0.0 && uv.x < 1.0 && uv.y < 1.0) w = textureLod(tLc, vec3(uv * uLcScale.zw, 1.0), 2.0).r;
  }
  if (uHave.z > 0.5) {
    vec2 uv = (p - uLcHiB.xy) * uLcHiB.zw;
    if (uv.x > 0.0 && uv.y > 0.0 && uv.x < 1.0 && uv.y < 1.0) w = textureLod(tLc, vec3(uv * uLcScale.xy, 0.0), 3.0).r;
  }
  return w;
}
`;

export const VERTEX_MAIN = /* glsl */ `
  int tnId = (uNodeOffset + gl_InstanceID) * 2;
  vec4 tn0 = texelFetch(tNodes, ivec2(tnId % ${NODE_TEX_W}, tnId / ${NODE_TEX_W}), 0);
  vec4 tn1 = texelFetch(tNodes, ivec2((tnId + 1) % ${NODE_TEX_W}, (tnId + 1) / ${NODE_TEX_W}), 0);
  // grid vertex snapped onto the node's lattice (x0 + g / M * size, sigma = size / M)
  vec2 tgp = tn0.xy + position.xz * tn0.z;
  float tSigma = tn0.w;
  vec2 tgi = floor((tgp - uRoot) / tSigma + 0.25);
  vec2 tge = uRoot + tgi * tSigma;
  // CDLOD morph: odd vertices slide onto the next coarser lattice as the distance nears the range
  float tgh0 = terrainHeight(tge);
  float tgd = distance(vec3(tge.x, tgh0, tge.y), uSelCam);
  float tgm = clamp((tgd - tn1.x) / max(tn1.y - tn1.x, 1e-3), 0.0, 1.0);
  vec2 tgq = tge - mod(tgi, 2.0) * tSigma * tgm;
  float tgh = terrainHeight(tgq);
  // Coastlines: a coarse mesh crossing the sea plane draws saw-toothed shores (the 0 m contour
  // follows the triangles). Near the coast the surface is lifted just above the sea and the
  // fragment stage cuts it along the land-cover shoreline instead (pixel-exact, LOD independent).
  if (uCoastCut > 0.5) {
    float cw = tCoastWater(tgq);
    if (cw > 0.005) tgh = mix(tgh, max(tgh, 0.3), 1.0 - smoothstep(0.95, 0.995, cw));
  }
  vec3 transformed = vec3(tgq.x, tgh, tgq.y);
  vTerrainPos = transformed;
  vTerrainLod = vec2(tn1.z, tgm);
`;

// ------------------------------------------------------------------------------------ fragment
export const FRAGMENT_PARS = /* glsl */ `
varying vec3 vTerrainPos;
varying vec2 vTerrainLod;
uniform sampler2D tImgHi;
uniform sampler2D tImgBase;
#ifndef TERRAIN_NO_FAR_MAP
uniform sampler2D tImgFar;
#endif
uniform sampler2DArray tLc;  // land cover (RGBA4): layer 0 = hi (10 m), layer 1 = base (20 m)
uniform vec4 uLcScale;       // share of its layer each raster fills (uv multiplier): xy hi, zw base
#ifndef TERRAIN_NO_DETAIL
// tiled layers (jobs.js jobDetailTextures): 0 detail fBm (RGBA: general, crown domes, grain, macro),
// 1 canopy (R crown height, G per-crown tone, BA crown slope), 2 grass (R grain, G clumps, BA grain slope),
// 3 urban cells (RG cell offset, B per-cell brightness: urban.js)
uniform sampler2DArray tDet;
#endif
uniform float uCanopyShadowMean; // mean cast-shadow fraction of the canopy at the current sun elevation
uniform vec3 uSunXZ;        // horizontal unit direction toward the sun (x, z) + tan(sun elevation)
uniform float uSunShare;    // share of direct sunlight in the light on flat ground (0 at night)
uniform vec3 uWB;           // partial white balance of the env light (imagery already has daylight in it)
uniform float uStraw;       // strength of the dry-grass hue floor (0 at night)
uniform float uStrawHue;    // its hue as green share of (red - blue): 0.6 = 36 deg by day, lower with the sun low
uniform float uInvTone;     // 1: the renderer tone-maps with ACES -> invert it on the imagery (photo calibration)
uniform float uImgGain;     // 1 / (exposure x flat-ground light / PI) of the reference (noon) light
uniform vec4 uImgHiB;    // minX, minZ, 1/width, 1/height (m) of each raster
uniform vec4 uImgBaseB;
uniform vec4 uImgFarB;
uniform vec4 uImgS;     // share of its texture each raster fills (BC1 textures are padded): xy hi, zw base
uniform vec2 uImgFarS;
uniform vec4 uLcHiB;
uniform vec4 uLcBaseB;
uniform vec4 uHave;      // imagery hi, imagery base, land cover hi, land cover base (0/1)
uniform float uHaveFar;  // far-ring colour map (0/1)
uniform float uCoastCut; // 1: cut the terrain along the land-cover shoreline (opaque sea plane below)
uniform float uNight;    // 0 day .. 1 night
uniform vec3 uSunBaked;  // sun direction of the satellite overpass (baked shading compensation)
uniform float uDetail;   // detail strength (quality)
uniform float uUrban;    // strength of the built-up micro-structure (1; 0 = off, sandbox A/B)
uniform int uDebug;      // 0 off, 1 LOD levels, 2 normals, 3 land cover, 4 imagery only

vec3 tAlbedo;
vec3 tNormalW;
float tRough;
float tSpec;
vec3 tEmissive;
float tStrawK; // weight of the straw hue floor for the lit colour (dry grass)

// tile sizes (m) of the canopy / grass textures (jobs.js CANOPY_TILE_M, GRASS_TILE_M)
#define T_CANOPY_TILE ${CANOPY_TILE_M.toFixed(3)}
#define T_GRASS_TILE ${GRASS_TILE_M.toFixed(3)}
// canopy relief (m) per unit of tCanopy.r and the sun-ward cast-shadow taps (jobs.js)
#define T_CROWN_H ${CANOPY_RELIEF_M.toFixed(3)}
#define T_SHADOW_TAP1 ${CANOPY_SHADOW_TAPS[0].toFixed(3)}
#define T_SHADOW_TAP2 ${CANOPY_SHADOW_TAPS[1].toFixed(3)}
// urban cell tile (m) and the cell offset (imagery texels) of a full-range texel value (urban.js)
#define T_URBAN_TILE ${URBAN_TILE_M.toFixed(3)}
#define T_URBAN_JIT ${URBAN_JITTER_TEXELS.toFixed(3)}
// texture slope encoding: slope per texel = (enc - 0.5) * 2 * 0.35
#define T_SLOPE_ENC 0.7
// fixed rotations (column-major mat2(cos, sin, -sin, cos)) that de-align the tiled layers
const mat2 T_ROT_A = mat2(0.6754, 0.7374, -0.7374, 0.6754);   // 47.5 deg
const mat2 T_ROT_B = mat2(0.8776, 0.4794, -0.4794, 0.8776);   // 28.6 deg
const mat2 T_ROT_C = mat2(-0.3233, 0.9463, -0.9463, -0.3233); // 108.9 deg
const mat2 T_ROT_D = mat2(0.9781, -0.2079, 0.2079, 0.9781);   // -12 deg

float tLuma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

// Photo calibration. The satellite imagery is a graded, display-referred photo; used directly as an
// albedo it would be tone-mapped a second time (ACES darkens woods by ~25 % and lifts streets and
// roofs by ~20 %). This is the exact inverse of three's ACESFilmicToneMapping curve (exposure 1;
// the reference exposure and light go into uImgGain), so the noon light reproduces the imagery.
vec3 tInvACES(vec3 c) {
  // inverses of ACESOutputMat / ACESInputMat (column-major)
  const mat3 OUT_INV = mat3(0.643038, 0.059269, 0.005962, 0.311187, 0.931436, 0.063929, 0.045775, 0.009295, 0.930118);
  const mat3 IN_INV = mat3(1.764741, -0.147028, -0.036337, -0.675778, 1.160252, -0.162436, -0.088963, -0.013224, 1.198773);
  vec3 y = clamp(OUT_INV * c, 0.0, 0.985);
  // RRTAndODTFit(v) = y  <=>  v^2 (1 - 0.983729 y) + v (0.0245786 - 0.432951 y) - (0.000090537 + 0.238081 y) = 0
  vec3 A = 1.0 - 0.983729 * y;
  vec3 B = 0.0245786 - 0.432951 * y;
  vec3 C = -(0.000090537 + 0.238081 * y);
  vec3 v = (-B + sqrt(max(B * B - 4.0 * A * C, 0.0))) / (2.0 * A);
  return max(IN_INV * v, 0.0) * 0.6;
}
vec3 tPhotoAlbedo(vec3 c) { return uInvTone > 0.5 ? tInvACES(c) * uImgGain : c; }

// Straw hue floor for the LIT colour of dry grass: the imagery's reddish-tan grass (hue ~28-30 deg in
// places) x the warm afternoon sun x the tone curve's hue skew turned sunlit slopes salmon-pink.
// Raises green until the hue reaches uStrawHue x 60 deg (~36 deg by day, ~26 deg with the sun low, so
// golden-hour light still warms the hills; no change for greener or bluer colours), keeps luminance.
vec3 tStrawLit(vec3 c, float k) {
  if (k <= 0.001 || c.r <= c.b) return c;
  vec3 s = vec3(c.r, max(c.g, c.b + uStrawHue * (c.r - c.b)), c.b);
  s *= tLuma(c) / max(tLuma(s), 1e-6);
  return mix(c, s, k);
}
vec2 tUV(vec4 b, vec2 p) { return (p - b.xy) * b.zw; }
// 1 deep inside the unit square, fading to 0 over 'fade' (uv units) at its edges
float tInside(vec2 uv, vec2 fade) {
  vec2 d = min(uv, 1.0 - uv) / fade;
  return clamp(min(d.x, d.y), 0.0, 1.0);
}
// 1 below lo, 0 above hi (smoothstep with ordered edges: GLSL leaves edge0 >= edge1 undefined)
float tBelow(float lo, float hi, float x) { return 1.0 - smoothstep(lo, hi, x); }
vec3 tHue(float i) { return 0.5 + 0.5 * cos(6.2831 * (vec3(0.0, 0.33, 0.67) + i * 0.13)); }

// Procedural ground colour where no imagery exists (beyond the map, or before it loads). Linear RGB,
// calibrated on the imagery's class means (trees, golden late-summer grass, built-up, rock).
vec3 tProcedural(vec3 P, vec3 n, vec4 lc, vec4 sM, vec4 sT, float cav) {
  vec3 grass = vec3(0.255, 0.180, 0.098);
  vec3 dryGrass = vec3(0.330, 0.250, 0.130);
  vec3 tree = vec3(0.068, 0.092, 0.048);
  vec3 built = vec3(0.37, 0.33, 0.27);
  vec3 rock = vec3(0.22, 0.19, 0.15);
  vec3 g = mix(grass, dryGrass, sM.r);
  vec3 c = g * lc.a + tree * lc.g + built * lc.b;
  float other = max(1.0 - lc.a - lc.g - lc.b - lc.r, 0.0);
  c += mix(g, rock, 0.5) * other;
  c /= max(lc.a + lc.g + lc.b + other, 1e-3);
  float slope = 1.0 - n.y;
  c = mix(c, rock, smoothstep(0.25, 0.45, slope) * 0.6);
  return c * (0.85 + 0.3 * sT.r);
}

// Land cover estimate where no raster exists: woods on north-facing / wetter slopes, built-up on the
// low flats, golden grass elsewhere.
vec4 tEstimateCover(vec3 P, vec3 n, vec4 sM, float cav) {
  float water = P.y < 0.5 ? 1.0 : 0.0;   // = heightfield.js WATER_LEVEL (isWater's fallback)
  float northness = -n.z;               // north = -z
  float wood = smoothstep(0.35, 0.75, sM.a + 0.35 * northness + 0.15 * smoothstep(150.0, 600.0, P.y) - 0.25 * cav);
  float flat_ = tBelow(0.02, 0.08, 1.0 - n.y) * tBelow(20.0, 120.0, P.y);
  float built = flat_ * smoothstep(0.45, 0.6, sM.r) * 0.85;
  float land = 1.0 - water;
  wood *= land * (1.0 - built);
  return vec4(water, wood, built * land, max(land - wood - built * land, 0.0));
}

// Tiled detail layers (one array texture); neutral 0.5 when compiled out (TERRAIN_NO_DETAIL).
#ifdef TERRAIN_NO_DETAIL
vec4 tDetail(vec2 uv) { return vec4(0.5); }
#else
vec4 tDetail(vec2 uv) { return texture(tDet, vec3(uv, 0.0)); }
vec4 tDetailGrad(vec2 uv, vec2 dx, vec2 dy) { return textureGrad(tDet, vec3(uv, 0.0), dx, dy); }
float tCanopyH(vec2 uv) { return texture(tDet, vec3(uv, 1.0), -0.6).r; }

// One canopy sample: x = crown height, y = tone, zw = height slope per metre in WORLD x/z.
vec4 tCanopySample(vec2 q, mat2 rot, float scale) {
  vec4 c = texture(tDet, vec3(rot * q / scale, 1.0), -0.6); // slightly sharper than isotropic mip selection
  vec2 sl = (c.ba - 0.5) * T_SLOPE_ENC * (float(textureSize(tDet, 0).x) / scale);
  return vec4(c.r, c.g, sl * rot); // (row vector) * rot = transpose(rot) * sl: back to world axes
}
#endif

void terrainSurface() {
  vec3 P = vTerrainPos;
  vec2 p = P.xz;
  float h = P.y;
  float dist = length(cameraPosition - P);
  // screen-space derivatives of the ground position, taken in uniform control flow (atlas lookups)
  vec2 tDpx = dFdx(p);
  vec2 tDpy = dFdy(p);

  // ---- relief: normal + cavities from the shading atlas (finest grid available)
  vec4 sh = terrainShading(p, tDpx, tDpy);
  vec2 nxz = sh.rg * 2.0 - 1.0;
  vec3 n = normalize(vec3(nxz.x, sqrt(max(1.0 - dot(nxz, nxz), 0.0)), nxz.y));
  float cavF = sh.b * 2.0 - 1.0;
  float cavC = sh.a * 2.0 - 1.0;
  float slope = 1.0 - n.y;

  // ---- tiling detail (mip-mapped: each layer fades to its mean with distance on its own)
  //   M macro patches (km) · T mid noise (~60 m) · S shrubs (~2 m) · G grass grain
  vec2 uvM = p / 3100.0;
  vec2 uvT = p / 230.0 + vec2(0.31, 0.77);
  vec2 uvS = p / 41.0 + vec2(0.11, 0.43);
  vec2 uvG = p / 9.0 + vec2(0.53, 0.12);
  vec4 sM = tDetail(uvM);
  vec4 sT = tDetail(uvT);
  vec4 sS = tDetail(uvS);
  vec4 sG = tDetail(uvG);
  float sG2 = tDetail(p / 2.3 + vec2(0.71, 0.29)).b;
  float nearG = 1.0 - smoothstep(30.0, 350.0, dist);
  float nearS = 1.0 - smoothstep(150.0, 1400.0, dist);

  // ---- land cover fractions (water, tree, built, grass)
  vec4 lc = tEstimateCover(P, n, sM, cavC);
  vec2 lcBaseUV = tUV(uLcBaseB, p);
  float lcBaseW = uHave.w > 0.5 ? tInside(lcBaseUV, vec2(0.004)) : 0.0;
#ifndef TERRAIN_NO_FAR_MAP
  // beyond the land-cover rasters the far imagery tells woods (dark, green) from grass/fields
  if (uHaveFar > 0.5 && lcBaseW < 1.0) {
    vec2 uv = tUV(uImgFarB, p);
    if (uv.x > 0.0 && uv.y > 0.0 && uv.x < 1.0 && uv.y < 1.0) {
      vec3 fc = texture(tImgFar, uv * uImgFarS).rgb;
      float L = tLuma(fc);
      float wood = tBelow(0.035, 0.075, L) * smoothstep(-0.004, 0.012, fc.g - fc.r) * (1.0 - lc.r);
      float urb = tBelow(0.0, 0.02, abs(fc.r - fc.b) - 0.02) * smoothstep(0.12, 0.2, L) * (1.0 - lc.r);
      lc = vec4(lc.r, wood, urb * (1.0 - wood), max(1.0 - lc.r - wood - urb * (1.0 - wood), 0.0));
    }
  }
#endif
  // blurred (~60-80 m) land cover: shoreline proximity (beaches) and built-up nearby (the urban cells)
  vec4 lcBlur = lc;
  if (lcBaseW > 0.0) {
    vec3 luv = vec3(lcBaseUV * uLcScale.zw, 1.0);
    lc = mix(lc, texture(tLc, luv), lcBaseW);
    lcBlur = mix(lcBlur, textureLod(tLc, luv, 2.0), lcBaseW);
  }
  if (uHave.z > 0.5) {
    vec2 uv = tUV(uLcHiB, p);
    float w = tInside(uv, vec2(0.006));
    if (w > 0.0) {
      vec3 luv = vec3(uv * uLcScale.xy, 0.0);
      lc = mix(lc, texture(tLc, luv), w);
      lcBlur = mix(lcBlur, textureLod(tLc, luv, 2.5), w);
    }
  }
  float shoreBlur = lcBlur.r;
  float water = lc.r;
  // Shoreline cut (see the vertex stage): sea-level water shows the env's sea plane through the hole.
  // Exactly World.groundAt()'s rule: water where the land cover says so AND the height is < 0.5 m.
  // Near the camera the fine mesh carries the real heights; further out the coarse LOD interpolates
  // between sparse vertices, so coastal fragments there test the true (bilinear, = getHeight) height.
  if (uCoastCut > 0.5 && water > 0.5 && uDebug == 0 && (uHave.z + uHave.w) > 0.5) {
    float cutH = (dist > 500.0 && h > -1.0 && h < 2.0) ? terrainHeight(p) : h;
    if (cutH < 0.5) discard;
  }
  float tree = lc.g;
  float built = lc.b;
  float grass = lc.a;
  float land = 1.0 - water;
  float other = max(1.0 - tree - built - water - grass, 0.0);
  float grassLike = clamp(grass + 0.5 * other, 0.0, 1.0) * land;

  // ---- base colour: far map < base imagery < hi imagery, procedural underneath. The lookup is
  // domain-warped by a few metres on natural ground so the 10-20 m pixel grid never shows.
  vec2 warp = (vec2(sT.r, sS.b) - 0.5) * 7.0 * (1.0 - built) * land * (1.0 - smoothstep(800.0, 3000.0, dist));
  vec2 pw = p + warp;
  // Built-up ground seen with the imagery magnified (one 10-20 m pixel over many screen pixels): read
  // the imagery through small cells (urban.js: 1.5-24 m rectangles, two orientations by region), each
  // shifted by up to a third of a texel. Colours and structure stay the imagery's own; the soft
  // bilinear ramps between pixel centres become crisp, irregular cell edges (roofs, lots, parked rows).
  // Gated per raster by its magnification (texel size / ground size of a screen pixel).
  float fpM = sqrt(length(tDpx) * length(tDpy)) + 1e-3; // ground metres per screen pixel
  vec2 tJit = vec2(0.0); // cell offset (imagery texels, before the magnification gate)
  float tTone = 0.0;     // cell brightness -1..1
  // built-up ground, and tree cover inside / at the edge of built-up areas (houses and yards under
  // street trees: the bright roofs there magnify into soft white blobs as well)
  float urbK = max(built, tree * smoothstep(0.1, 0.35, lcBlur.b)) * land * uDetail * uUrban;
#ifndef TERRAIN_NO_DETAIL
  if (urbK > 0.01 && fpM < 10.0) {
    float wsel = smoothstep(0.45, 0.55, sM.a); // ~1 km regions of one orientation
    vec4 u1 = texture(tDet, vec3(T_ROT_D * p / T_URBAN_TILE + vec2(0.13, 0.71), 3.0));
    vec4 u2 = texture(tDet, vec3(T_ROT_A * p / (T_URBAN_TILE * 0.87) + vec2(0.57, 0.29), 3.0));
    vec4 u = wsel < 0.5 ? u1 : u2; // regions of one orientation (no blend: blended offsets shrink)
    u = mix(u, mix(u1, u2, wsel), 1.0 - abs(2.0 * wsel - 1.0)); // ... except across the region seam
    tJit = (u.rg - 0.5) * T_URBAN_JIT * urbK;
    tTone = (u.b - 0.5) * 2.0 * urbK;
  }
#endif
  vec3 proc = tProcedural(P, n, lc, sM, sT, cavC);
  vec3 img = proc;
  vec3 imgBlur = proc; // ~4x coarser version (local contrast of built-up areas)
  float imgW = 0.0;
  vec2 imgBaseUV = tUV(uImgBaseB, pw);
  float imgBaseW = uHave.y > 0.5 ? tInside(imgBaseUV, vec2(0.012)) : 0.0;
#ifndef TERRAIN_NO_FAR_MAP
  if (uHaveFar > 0.5 && imgBaseW < 1.0) { // (inside the base imagery the far map is fully covered)
    vec2 uv = tUV(uImgFarB, p);
    float w = tInside(uv, vec2(0.01));
    if (w > 0.0) {
      vec3 c = texture(tImgFar, uv * uImgFarS).rgb;
      img = mix(img, c, w);
      imgBlur = mix(imgBlur, c, w);
      imgW = w;
    }
  }
#endif
  float urbG = 0.0; // magnification gate of the finest imagery in use (cell brightness below)
  if (imgBaseW > 0.0) {
    vec2 ts = 1.0 / vec2(textureSize(tImgBase, 0)); // one texel (uv of the padded texture)
    float g = smoothstep(1.5, 4.0, ts.x / (uImgBaseB.z * uImgS.z * fpM)); // texel m / pixel m
    vec2 uvj = imgBaseUV * uImgS.zw + tJit * g * ts;
    vec2 gs = uImgBaseB.zw * uImgS.zw;
    img = mix(img, textureGrad(tImgBase, uvj, tDpx * gs, tDpy * gs).rgb, imgBaseW);
    imgBlur = mix(imgBlur, texture(tImgBase, imgBaseUV * uImgS.zw, 1.5).rgb, imgBaseW);
    imgW = max(imgW, imgBaseW);
    urbG = g * imgBaseW;
  }
  if (uHave.x > 0.5) {
    vec2 uv = tUV(uImgHiB, pw);
    float w = tInside(uv, vec2(0.012));
    if (w > 0.0) {
      vec2 ts = 1.0 / vec2(textureSize(tImgHi, 0));
      float g = smoothstep(1.5, 4.0, ts.x / (uImgHiB.z * uImgS.x * fpM));
      vec2 uvj = uv * uImgS.xy + tJit * g * ts;
      vec2 gs = uImgHiB.zw * uImgS.xy;
      img = mix(img, textureGrad(tImgHi, uvj, tDpx * gs, tDpy * gs).rgb, w);
      imgBlur = mix(imgBlur, texture(tImgHi, uv * uImgS.xy, 2.0).rgb, w);
      imgW = max(imgW, w);
      urbG = mix(urbG, g, w);
    }
  }
  // the gates below (tree / beach / local contrast) judge the imagery as seen (display-referred);
  // the colour itself becomes a photo-calibrated albedo by day (the calibration targets daylight: at
  // night it would lift white roofs into moonlit "snow", so it fades out with the night factor)
  float imgL = tLuma(img);
  vec3 col = mix(tPhotoAlbedo(img), img, uNight);
  col *= 1.0 + 0.07 * tTone * urbG; // per-cell brightness (mean-preserving)

  // mild compensation of the shading baked into the imagery (sun of the satellite overpass); capped
  // lower on steep ground so cliffs facing away from that sun do not bleach
  float baked = max(dot(n, uSunBaked), 0.0) / max(uSunBaked.y, 0.2);
  float comp = clamp(1.0 / max(baked, 0.3), 0.85, mix(1.25, 1.1, smoothstep(0.2, 0.45, slope)));
  col *= mix(1.0, comp, 0.4 * imgW * land * (1.0 - built * 0.6));

  // ---- relief & macro variation (keeps distant hills sculpted, breaks up 20 m pixels)
  col *= 1.0 + 0.10 * cavF * land + 0.06 * cavC * land;
  col *= 1.0 + uDetail * ((sM.a - 0.5) * 0.10 + (sM.r - 0.5) * 0.05) * land * (1.0 - built * 0.5);

  // ---- trees: an irregular crown canopy (two rotated, domain-warped scales of a lumpy crown texture
  // with per-crown tone), only on DARK imagery pixels (roads, clearings and lawns inside tree-cover
  // pixels stay as they are), fading out with distance. Lit like the real thing: crown relief through
  // the normal (sunny / shaded sides) and shadows cast toward the anti-sun side, which gives aerial
  // forest its directional texture. No all-round gap darkening (that outlines every crown: a cell
  // network). Mean-preserving: the pattern's mean shadow at this sun elevation is divided out, as the
  // imagery already holds the forest's average shading.
  float treeGate = tBelow(0.075, 0.17, imgL);
  float treeK = tree * land * uDetail;
  float crownK = treeK * treeGate * (1.0 - smoothstep(900.0, 3200.0, dist));
  vec2 crownSlope = vec2(0.0);
#ifndef TERRAIN_NO_DETAIL
  if (crownK > 0.002) {
    vec2 cw = (vec2(sT.r, sT.a) - 0.5) * 9.0;                  // gentle 60-120 m warp
    vec2 q1 = p + cw;
    vec2 q2 = p - cw.yx + vec2(37.0, 11.0);
    vec4 c1 = tCanopySample(q1, T_ROT_A, T_CANOPY_TILE);
    vec4 c2 = tCanopySample(q2, T_ROT_C, T_CANOPY_TILE * 0.71);
    // regions (~1 km) of one or the other pattern; both (max) in between: no blur, no seam
    float wsel = smoothstep(0.35, 0.65, sM.b);
    float k1 = min(1.0, 2.0 - 2.0 * wsel);
    float k2 = min(1.0, 2.0 * wsel);
    bool first = c1.x * k1 >= c2.x * k2;
    float kc = first ? k1 : k2;
    vec4 c = (first ? c1 : c2) * kc; // height + slopes of the chosen layer, faded by its region weight
    c.y = first ? c1.y : c2.y;
    // Seen obliquely, gaps and shadows behind the crowns are hidden by the crowns themselves (a
    // texture cannot occlude): ease shadows and relief off toward grazing views.
    float viewUp = clamp((cameraPosition.y - h) / max(dist, 1.0), 0.0, 1.0);
    float oblique = mix(0.5, 1.0, smoothstep(0.2, 0.75, viewUp));
    // cast shadows: is a crown between this point and the sun taller than the sun ray? (2 taps)
    float csh = 0.0;
    if (uSunShare > 0.01) {
      vec2 sq = first ? q1 : q2;
      mat2 sr = first ? T_ROT_A : T_ROT_C;
      float ss = first ? T_CANOPY_TILE : T_CANOPY_TILE * 0.71;
      float h0 = c.x;
      float e1 = tCanopyH(sr * (sq + uSunXZ.xy * T_SHADOW_TAP1) / ss) * kc - T_SHADOW_TAP1 * uSunXZ.z / T_CROWN_H;
      float e2 = tCanopyH(sr * (sq + uSunXZ.xy * T_SHADOW_TAP2) / ss) * kc - T_SHADOW_TAP2 * uSunXZ.z / T_CROWN_H;
      csh = smoothstep(0.0, 0.8, (max(e1, e2) - h0) * T_CROWN_H);
    }
    float sunDark = 0.85 * uSunShare * oblique;
    float shadowF = (1.0 - csh * sunDark) / max(1.0 - uCanopyShadowMean * kc * sunDark, 0.3);
    // per-crown tone + hue (cool blue-green .. yellow-green), both mean-centred
    float inCrown = smoothstep(0.08, 0.3, c.x);
    float tone = 1.0 + 0.28 * (c.y - 0.5) * inCrown;
    col *= mix(1.0, shadowF * tone, crownK);
    col *= mix(vec3(1.0), mix(vec3(0.95, 1.0, 1.04), vec3(1.05, 1.0, 0.91), c.y), crownK * 0.7 * inCrown);
    crownSlope = c.zw * (T_CROWN_H * 0.55) * oblique * crownK; // crown relief: sunny / shaded sides
  }
#endif
  // woods: local contrast of the 10-20 m imagery (tree clumps vs shaded gaps) so magnified pixels do
  // not read as a smooth smear between the crowns' range and the distance
  // (bright outliers inside woods — roofs, bare patches — are lifted only a little: no glaring white blobs)
  float lconT = (imgL - tLuma(imgBlur)) / max(tLuma(imgBlur), 0.02);
  col *= 1.0 + treeK * 0.5 * clamp(lconT, -0.5, 0.25) * (1.0 - smoothstep(2000.0, 6000.0, dist));

  // ---- grass / scrub: grain + patchiness + scattered shrubs, so 10 m pixels do not look smeared
  float grain = (sG.b - 0.5) * 0.45 + (sG2 - 0.5) * 0.35 * (1.0 - smoothstep(10.0, 90.0, dist));
  float patchy = (sS.r - 0.5) * 0.40 + (sT.r - 0.5) * 0.25;
  float shrubDensity = smoothstep(0.42, 0.78, sT.b * 0.6 + sM.a * 0.4) * (0.4 + 0.6 * smoothstep(0.0, 0.5, -cavF + 0.2));
  float shrub = smoothstep(0.35, 0.75, sS.g) * shrubDensity;
  float shrubMean = 0.2 * shrubDensity;
  float gk = grassLike * uDetail;
  col *= 1.0 + gk * (grain * nearG + patchy * (0.5 + 0.5 * nearS));
  col *= 1.0 - gk * 0.45 * mix(shrubMean, shrub, nearS);

  // ---- near-ground grass (taxiing, take-off, low passes): a fine tuft/clump layer at two rotated,
  // non-commensurate scales (0.3 m .. 2 m features: no visible repetition), with straw <-> olive hue
  // variation. Mean-preserving: it only adds structure to the imagery colour.
  float nearK = gk * (1.0 - smoothstep(60.0, 360.0, dist));
  vec2 grassSlope = vec2(0.0);
#ifndef TERRAIN_NO_DETAIL
  if (nearK > 0.003) {
    vec4 g1 = texture(tDet, vec3(T_ROT_B * p / T_GRASS_TILE + vec2(0.37, 0.11), 2.0));
    vec4 g2 = texture(tDet, vec3(T_ROT_C * p / (T_GRASS_TILE * 3.17) + vec2(0.71, 0.53), 2.0));
    float tuft = (g1.r - 0.5) * 0.6 + (g2.r - 0.5) * 0.5;
    float clump = (g1.g - 0.5) * 0.55 + (g2.g - 0.5) * 0.8 + (sG.b - 0.5) * 0.6;
    col *= 1.0 + nearK * (tuft * 0.75 + clump * 0.35);
    // hue: darker clumps greener / olive (red and blue down), brighter ones straw (blue down)
    float cl = clamp(clump, -0.6, 0.6);
    col *= 1.0 + nearK * cl * (cl < 0.0 ? vec3(0.22, 0.04, 0.2) : vec3(0.12, 0.06, -0.12));
    float gpm = float(textureSize(tDet, 0).x) / T_GRASS_TILE;
    grassSlope = ((g1.ba - 0.5) * T_SLOPE_ENC * gpm * T_ROT_B * 0.012
                + (g2.ba - 0.5) * T_SLOPE_ENC * (gpm / 3.17) * T_ROT_C * 0.03) * nearK;
  }
#endif
  // dry grass keeps a straw hue once lit (tStrawLit, applied to the lit colour in material.js): all
  // natural ground (grass, scrub, bare slopes, dry woodland; green canopy is above the floor anyway),
  // not built-up (terracotta roofs stay red)
  tStrawK = land * (1.0 - built) * uStraw;
  // greener in hollows and under shrubs, straw on the crests, greyish-green / straw patches
  col = mix(col, col * vec3(0.9, 1.04, 0.88), gk * clamp(-cavF * 1.2 + 0.5 * shrub + 0.6 * (sT.b - 0.5), 0.0, 1.0));
  col = mix(col, col * vec3(1.03, 1.03, 0.88), gk * clamp(cavF * 1.2 + 0.8 * (sS.b - 0.5), 0.0, 1.0) * 0.7);

  // ---- built-up: the photo calibration (tPhotoAlbedo) keeps streets and roofs at the imagery's own
  // brightness and warmth; add local contrast (streets vs roofs) so dense blocks do not read as a
  // smear when the 10-20 m pixels are magnified.
  float bK = built * land;
  float lcon = (imgL - tLuma(imgBlur)) / max(tLuma(imgBlur), 0.03);
  col *= 1.0 + bK * 0.45 * clamp(lcon, -0.6, 0.6) * (1.0 - smoothstep(1500.0, 6000.0, dist));
  // mottling / stains of pavement and roofs (mean-preserving) so large paved areas (port terminals,
  // parking, rail yards) magnified from 20 m pixels are not featureless slabs
  col *= 1.0 + uDetail * bK * ((sG.r - 0.5) * 0.14 * nearG + (sS.r - 0.5) * 0.18 * (1.0 - smoothstep(300.0, 2500.0, dist))
                              + (sT.r - 0.5) * 0.12 * (1.0 - smoothstep(1500.0, 5000.0, dist)));

  // ---- steep slopes: rock with strata (triplanar-ish so cliffs are not stretched pixels)
  float rockK = smoothstep(0.22, 0.42, slope) * land * (1.0 - built) * (1.0 - 0.6 * tree);
  vec2 strata = vec2(dot(p, vec2(0.7071)) / 37.0, h / 9.0);
  vec4 sR = tDetail(strata);
  // rock keeps the imagery's brightness (cliffs are often dark with scrub): tint + strata only
  vec3 rockC = tLuma(col) * vec3(1.1, 1.0, 0.86) * (0.8 + 0.4 * sR.r) * (0.92 + 0.16 * sT.r);
  col = mix(col, rockC, 0.5 * rockK);

  // ---- bright beaches: low, dry, sandy-bright ground next to open water
  float bright = smoothstep(0.10, 0.22, imgL);
  float beach = smoothstep(0.02, 0.22, shoreBlur) * land * (1.0 - built) * (1.0 - tree) * tBelow(1.5, 7.0, h) * bright
              * tBelow(0.04, 0.12, slope);
  vec3 sand = vec3(0.46, 0.40, 0.29) * (0.92 + 0.16 * sG.r);
  col = mix(col, max(col, sand), beach * 0.75);

  // ---- seabed under the water surface (shallow silt/sand -> dark deep channel)
  float depth = max(-h, 0.0);
  vec3 bedShallow = vec3(0.16, 0.14, 0.10);
  vec3 bedDeep = vec3(0.012, 0.03, 0.035);
  vec3 bed = mix(bedShallow, bedDeep, smoothstep(0.5, 14.0, depth)) * (0.8 + 0.4 * sM.r);
  float under = clamp(water * 1.5 - 0.25, 0.0, 1.0) * tBelow(-0.4, 0.6, h);
  col = mix(col, bed, under);

  // partial white balance of the env's light (the imagery already holds the real daylight colour)
  col *= mix(vec3(1.0), uWB, imgW * (1.0 - under));

  // ---- normal perturbation: crowns, shrubs, grass tufts and rock (world-space slopes)
  vec3 nb = n;
  vec2 gsum = crownSlope + grassSlope;
#ifndef TERRAIN_NO_DETAIL
  if (dist < 4000.0 && rockK + gk > 0.01) {
    // finite differences over 1/256 of a tile (the steps the bump strengths were tuned on)
    vec2 dSx = tDpx / 41.0;
    vec2 dSy = tDpy / 41.0;
    vec4 sxv = tDetailGrad(uvS + vec2(1.0 / 256.0, 0.0), dSx, dSy);
    vec4 szv = tDetailGrad(uvS + vec2(0.0, 1.0 / 256.0), dSx, dSy);
    float s0 = sS.g;
    float sx = sxv.g;
    float sz = szv.g;
    // slopes per metre: step = 230/256 m (T) and 41/256 m (S)
    float srx = sxv.r;
    float srz = szv.r;
    vec2 dTx = tDpx / 230.0;
    vec2 dTy = tDpy / 230.0;
    vec4 tx = tDetailGrad(uvT + vec2(1.0 / 256.0, 0.0), dTx, dTy);
    vec4 tz = tDetailGrad(uvT + vec2(0.0, 1.0 / 256.0), dTx, dTy);
    gsum += (vec2(tx.r - sT.r, tz.r - sT.r) * (256.0 / 230.0) * 9.0 * rockK
           + vec2(sx - s0, sz - s0) * (256.0 / 41.0) * 0.4 * gk * shrubDensity * nearS
           + vec2(srx - sS.r, srz - sS.r) * (256.0 / 41.0) * 1.6 * gk * nearS
           + vec2(tx.r - sT.r, tz.r - sT.r) * (256.0 / 230.0) * 4.0 * gk) * (1.0 - smoothstep(1500.0, 4000.0, dist));
  }
#endif
  // masking: seen obliquely, micro-slopes facing AWAY from the viewer (rising toward the camera) lie
  // behind crown tops / tufts and are hidden — without this each bump gets a dark far-side outline
  vec2 toCam = cameraPosition.xz - p;
  vec2 vh = toCam / max(length(toCam), 1e-3);
  float viewUp2 = clamp((cameraPosition.y - h) / max(dist, 1.0), 0.0, 1.0);
  gsum -= vh * max(dot(gsum, vh), 0.0) * (1.0 - smoothstep(0.25, 0.85, viewUp2));
  nb = normalize(n - vec3(gsum.x, 0.0, gsum.y));

  // ---- night: imagery darkened, faint warm glow over the built-up areas (city lights come from the city)
  col *= mix(1.0, 0.5, uNight);
  col = mix(col, vec3(tLuma(col)) * vec3(0.9, 0.95, 1.1), uNight * 0.55);
  float glow = built * built * land * uNight * (0.4 + 1.2 * sS.r * sT.r) * (0.6 + 0.8 * sM.a);
  tEmissive = vec3(1.0, 0.6, 0.3) * glow * 0.0045;

  tRough = mix(0.96, 0.86, built);
  tRough = mix(tRough, 0.55, under);
  tSpec = mix(0.25, 1.0, under);
  tAlbedo = clamp(col, 0.0, 1.0);
  tNormalW = nb;

  if (uDebug == 1) tAlbedo = tHue(vTerrainLod.x) * (0.55 + 0.45 * (1.0 - vTerrainLod.y));
  else if (uDebug == 2) tAlbedo = n * 0.5 + 0.5;
  else if (uDebug == 3) tAlbedo = vec3(built, tree, water) + vec3(0.6, 0.5, 0.2) * grass;
  else if (uDebug == 4) { tAlbedo = img; tNormalW = n; }
}
`;
