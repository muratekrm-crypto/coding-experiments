// Terrain material: MeshStandardMaterial + onBeforeCompile (keeps fog, shadows, log depth, tone mapping).
// Vertex: CDLOD patch -> world position with heights fetched from the float grids + geomorphing.
// Fragment: per-pixel normals from the shade grids, landcover-driven colours, macro/detail noise.
import * as THREE from 'three';

// sRGB palette (converted to linear below). Late-September Bay Area: golden dry grass, dark oak/bay
// woodland in gullies and on north slopes, Marin redwood/Douglas fir, pastel SF city.
const PALETTE = {
  GRASS_GOLD: 0xb99c62,
  GRASS_TAN: 0xa58a5c,
  GRASS_OLIVE: 0x8e8a55,
  OAK: 0x4d5631,
  SCRUB: 0x6b6a42,
  PARK: 0x5f7f3c,
  FOREST: 0x36452a,
  FOREST_DARK: 0x28361f,
  URBAN_A: 0xc4bcae,
  URBAN_B: 0xa9a39a,
  URBAN_C: 0xd8cebd,
  URBAN_WARM: 0xc9b39a,
  URBAN_TREE: 0x5d6b43,
  SAND: 0xd8c8a0,
  SAND_WET: 0x9f9278,
  ROCK: 0x7d7468,
  ROCK_LIGHT: 0x9e9384,
  SEABED_SHALLOW: 0x6f6a50,
  SEABED_DEEP: 0x33382f,
  LAKE: 0x274650,
  POND_RED: 0x8a5446,
  POND_GREEN: 0x62776a,
};

function glslPalette() {
  const c = new THREE.Color();
  return Object.entries(PALETTE)
    .map(([k, hex]) => {
      c.setHex(hex); // -> linear working space
      return `const vec3 C_${k} = vec3(${c.r.toFixed(5)}, ${c.g.toFixed(5)}, ${c.b.toFixed(5)});`;
    })
    .join('\n');
}

const COMMON_PARS = /* glsl */ `
uniform vec4 uHiGeo;   // minX, minZ, dx, dz (node-centred sample grid)
uniform vec4 uBaseGeo;
uniform vec4 uFarGeo;
uniform vec2 uHiSize;  // samples (width, height)
uniform vec2 uBaseSize;
uniform vec2 uFarSize;
varying vec3 vTerrainPos;
`;

const VERTEX_PARS = /* glsl */ `
attribute vec4 terrainA; // patch origin x, z, vertex spacing x, z
attribute vec4 terrainB; // morph start, morph end, skirt depth, lod level
uniform sampler2D tHeightHi;
uniform sampler2D tHeightBase;
uniform sampler2D tHeightFar;
${COMMON_PARS}
float tBilinear(sampler2D t, vec2 g, vec2 size) {
  g = clamp(g, vec2(0.0), size - 1.0);
  vec2 i0 = min(floor(g), size - 2.0);
  vec2 f = g - i0;
  ivec2 c = ivec2(i0);
  float h00 = texelFetch(t, c, 0).r;
  float h10 = texelFetch(t, c + ivec2(1, 0), 0).r;
  float h01 = texelFetch(t, c + ivec2(0, 1), 0).r;
  float h11 = texelFetch(t, c + ivec2(1, 1), 0).r;
  return mix(mix(h00, h10, f.x), mix(h01, h11, f.x), f.y);
}
bool tInside(vec2 g, vec2 size) {
  return g.x >= 0.0 && g.y >= 0.0 && g.x <= size.x - 1.0 && g.y <= size.y - 1.0;
}
float terrainHeight(vec2 p) {
  vec2 g = (p - uHiGeo.xy) / uHiGeo.zw;
  if (tInside(g, uHiSize)) return tBilinear(tHeightHi, g, uHiSize);
  g = (p - uBaseGeo.xy) / uBaseGeo.zw;
  if (tInside(g, uBaseSize)) return tBilinear(tHeightBase, g, uBaseSize);
  g = (p - uFarGeo.xy) / uFarGeo.zw;
  return tBilinear(tHeightFar, g, uFarSize);
}
`;

const VERTEX_MAIN = /* glsl */ `
  vec2 tGrid = position.xz;
  vec2 tWorld = terrainA.xy + tGrid * terrainA.zw;
  float tH = terrainHeight(tWorld);
  float tDist = distance(cameraPosition, vec3(tWorld.x, tH, tWorld.y));
  float tMorph = clamp((tDist - terrainB.x) / (terrainB.y - terrainB.x), 0.0, 1.0);
  vec2 tOdd = fract(tGrid * 0.5) * 2.0;
  if (tMorph > 0.0 && (tOdd.x + tOdd.y) > 0.0) {
    tGrid -= tOdd * tMorph;
    tWorld = terrainA.xy + tGrid * terrainA.zw;
    tH = terrainHeight(tWorld);
  }
  tH -= position.y * terrainB.z; // skirt
  vec3 transformed = vec3(tWorld.x, tH, tWorld.y);
  vTerrainPos = transformed;
`;

const FRAGMENT_PARS = /* glsl */ `
uniform sampler2D tShadeHi;
uniform sampler2D tShadeBase;
uniform sampler2D tShadeFar;
uniform sampler2D tLandcover;
uniform sampler2D tNoise;
uniform float uHasLandcover;
uniform vec4 uLcRect; // minX, minZ, 1/width, 1/depth (m)
uniform float uDetail; // 0..1 detail-noise strength
${COMMON_PARS}
${glslPalette()}
vec2 tShadeUV(vec2 p, vec4 geo, vec2 size) { return ((p - geo.xy) / geo.zw + 0.5) / size; }
float tEdge(vec2 p, vec4 geo, vec2 size, float band) {
  vec2 g = (p - geo.xy) / geo.zw;
  vec2 d = min(g, size - 1.0 - g);
  return clamp(min(d.x, d.y) / band, 0.0, 1.0);
}
`;

const FRAGMENT_COLOR = /* glsl */ `
  vec2 tp = vTerrainPos.xz;
  vec4 tS = texture(tShadeFar, tShadeUV(tp, uFarGeo, uFarSize));
  tS = mix(tS, texture(tShadeBase, tShadeUV(tp, uBaseGeo, uBaseSize)), tEdge(tp, uBaseGeo, uBaseSize, 6.0));
  tS = mix(tS, texture(tShadeHi, tShadeUV(tp, uHiGeo, uHiSize)), tEdge(tp, uHiGeo, uHiSize, 12.0));
  vec2 tNxz = tS.xy * 2.0 - 1.0;
  vec3 tN = normalize(vec3(tNxz.x, sqrt(max(1.0 - dot(tNxz, tNxz), 0.02)), tNxz.y));
  float tHs = tS.z * 2.0 - 1.0;
  float th = sign(tHs) * tHs * tHs * 1000.0;  // data height (m)
  float tRelief = tS.w;                        // 0.5 flat, <0.5 valley, >0.5 ridge
  float tSlope = 1.0 - tN.y;

  // noise at several scales
  vec4 nMacro = texture(tNoise, tp * (1.0 / 2711.0));
  vec4 nMid = texture(tNoise, tp * (1.0 / 347.0) + 0.37);
  vec4 nDet = texture(tNoise, tp * (1.0 / 41.0) + 0.71);
  vec4 nMic = texture(tNoise, tp * (1.0 / 6.3) + 0.13);

  // landcover (R water, G vegetation class/intensity, B urban)
  vec2 lcUV = (tp - uLcRect.xy) * uLcRect.zw;
  float inLc = uHasLandcover * step(0.0, lcUV.x) * step(lcUV.x, 1.0) * step(0.0, lcUV.y) * step(lcUV.y, 1.0);
  vec4 lc = texture(tLandcover, clamp(lcUV, 0.0, 1.0));
  float lcWater = mix(step(th, 0.0), lc.r, inLc);
  float veg = mix(0.66, lc.g, inLc);
  float urb = mix(0.0, lc.b, inLc);

  // ---- natural cover: golden grass, oak woodland on north slopes / gullies, scrub, forest
  float north = -tN.z;
  float wood = 0.42 + north * 2.2 * smoothstep(0.02, 0.18, tSlope) + (0.5 - tRelief) * 1.6
             + (nMid.g - 0.5) * 0.9 + (nMacro.r - 0.5) * 0.5;
  // Marin (north of the Gate) is wetter and greener
  wood += (1.0 - smoothstep(-27000.0, -21000.0, tp.y)) * 0.18;
  float woodland = smoothstep(0.45, 0.75, wood);
  vec3 grass = mix(C_GRASS_GOLD, C_GRASS_TAN, nMid.r);
  grass = mix(grass, C_GRASS_OLIVE, smoothstep(0.45, 0.85, nMacro.g) * 0.55);
  vec3 natural = mix(grass, C_OAK, woodland * 0.9);
  vec3 vegC = natural;
  vegC = mix(vegC, mix(C_SCRUB, C_OAK, woodland * 0.6), smoothstep(0.72, 0.77, veg));
  vegC = mix(vegC, mix(C_PARK, C_FOREST, nDet.b * 0.35), smoothstep(0.85, 0.89, veg));
  vegC = mix(vegC, mix(C_FOREST, C_FOREST_DARK, nMid.b), smoothstep(0.93, 0.98, veg));

  // ---- urban: pastel SF blocks with street trees
  vec3 urbC = mix(C_URBAN_A, C_URBAN_B, smoothstep(0.3, 0.7, nDet.r));
  urbC = mix(urbC, C_URBAN_C, smoothstep(0.55, 0.8, nMic.b) * 0.8);
  urbC = mix(urbC, C_URBAN_WARM, smoothstep(0.5, 0.8, nMid.a) * 0.5);
  urbC = mix(urbC, C_URBAN_TREE, smoothstep(0.62, 0.82, nDet.g) * 0.45 * (1.0 - smoothstep(0.7, 1.0, urb)));
  float uW = smoothstep(0.12, 0.55, urb) * (1.0 - 0.85 * smoothstep(0.8, 0.95, veg));
  vec3 land = mix(vegC, urbC, uW);

  // ---- bare ground: beaches near sea level, soil elsewhere
  float bare = (1.0 - smoothstep(0.08, 0.35, veg)) * (1.0 - smoothstep(0.08, 0.35, urb)) * inLc;
  float beach = bare * (1.0 - smoothstep(4.0, 9.0, th)) * (1.0 - smoothstep(0.1, 0.25, tSlope));
  vec3 sand = mix(C_SAND, C_SAND_WET, 1.0 - smoothstep(0.2, 1.4, th));
  land = mix(land, mix(C_GRASS_TAN, C_ROCK_LIGHT, 0.4), bare * (1.0 - beach) * 0.6);
  land = mix(land, sand, beach);

  // ---- rock on steep slopes (cliffs, Marin Headlands, Lands End)
  float rock = smoothstep(0.2, 0.42, tSlope + (nMid.r - 0.5) * 0.18) * (1.0 - uW);
  land = mix(land, mix(C_ROCK, C_ROCK_LIGHT, nDet.b), rock);

  // ---- water: seabed below the sea plane, flat water on lakes / salt ponds above sea level
  float sea = smoothstep(0.35, 0.65, lcWater);
  vec3 seabed = mix(C_SEABED_SHALLOW, C_SEABED_DEEP, smoothstep(1.0, 30.0, -th));
  float lake = sea * smoothstep(0.4, 1.2, th) * (1.0 - smoothstep(0.03, 0.09, tSlope));
  vec3 pond = mix(C_POND_RED, C_POND_GREEN, smoothstep(0.35, 0.65, nMacro.b));
  vec3 lakeC = mix(pond, C_LAKE, smoothstep(4.0, 12.0, th));
  vec3 tCol = mix(land, seabed, sea * (1.0 - smoothstep(0.4, 1.2, th)));
  tCol = mix(tCol, lakeC, lake);
  // outside the landcover raster: below sea level is seabed
  tCol = mix(tCol, seabed, (1.0 - inLc) * step(th, 0.0));

  // ---- relief shading + variation
  float dry = 1.0 - sea;
  tCol *= mix(1.0, mix(0.7, 1.1, tRelief), dry);
  tCol *= mix(1.0, 0.86 + 0.28 * nDet.a, dry * uDetail);
  tCol *= mix(1.0, 0.9 + 0.2 * nMic.r, dry * uDetail * (1.0 - lake));
  tCol *= 0.93 + 0.14 * nMacro.a;

  // micro normal perturbation (grass/scrub/forest canopy texture near the camera)
  vec3 tBump = vec3(nMic.g - 0.5, 0.0, nMic.b - 0.5) * (0.35 + 0.35 * woodland) + vec3(nDet.r - 0.5, 0.0, nDet.g - 0.5) * 0.25;
  tN = normalize(tN + tBump * dry * (1.0 - lake) * uDetail);
  float tRough = mix(0.96, 0.25, lake);
  tRough = mix(tRough, 0.7, beach * (1.0 - smoothstep(0.3, 1.5, th)));

  diffuseColor.rgb = tCol;
`;

/**
 * @param {object} u shared uniforms (see index.js)
 */
export function createTerrainMaterial(u) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 });
  mat.name = 'terrain';
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERTEX_PARS}`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <begin_vertex>', VERTEX_MAIN);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAGMENT_PARS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${FRAGMENT_COLOR}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = tRough;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(tN, 0.0)).xyz);');
  };
  mat.customProgramCacheKey = () => 'sf-terrain-v1';
  return mat;
}

/** Depth material for shadow casting with the same vertex displacement. */
export function createTerrainDepthMaterial(u) {
  const mat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERTEX_PARS}`)
      .replace('#include <begin_vertex>', VERTEX_MAIN);
  };
  mat.customProgramCacheKey = () => 'sf-terrain-depth-v1';
  return mat;
}
