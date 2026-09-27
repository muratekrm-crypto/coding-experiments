// Terrain material: MeshStandardMaterial + onBeforeCompile (keeps fog, shadows, log depth, tone mapping).
// Vertex: CDLOD patch -> world position with heights fetched from the float grids + geomorphing.
// Fragment: per-pixel normals from the shade grids, landcover-driven colours, macro/detail noise.
import * as THREE from 'three';

// sRGB palette (converted to linear below). Late-September Bay Area: golden dry grass, dark oak/bay
// woodland in gullies and on north slopes, Marin redwood/Douglas fir, pastel SF city.
const PALETTE = {
  GRASS_GOLD: 0xa38a58,
  GRASS_TAN: 0x8f7853,
  GRASS_OLIVE: 0x78744b,
  OAK: 0x3c4429,
  SCRUB: 0x5f5e40,
  PARK: 0x4b6532,
  FOREST: 0x2f3d25,
  FOREST_DARK: 0x232e1c,
  URBAN_A: 0xa19b92,
  URBAN_B: 0x7f7b76,
  URBAN_C: 0xbdb4a5,
  URBAN_WARM: 0xa38e78,
  URBAN_TREE: 0x46523a,
  ASPHALT: 0x55585a,
  SAND: 0xc9bb97,
  SAND_WET: 0x8a7f66,
  ROCK: 0x6e675e,
  ROCK_LIGHT: 0x8b8378,
  SEABED_SHALLOW: 0x6a6650,
  SEABED_DEEP: 0x30352d,
  LAKE: 0x22404a,
  POND_RED: 0x7d4c40,
  POND_GREEN: 0x587062,
  AIRFIELD_GRASS: 0x8c8157,
  CONCRETE: 0x9a9892,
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
varying vec2 vTerrainLod; // lod level, morph factor (debug view)
uniform float uDebugLod;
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
  // keep near-sea-level ground 0.3 m clear of the y = 0 water plane (no z-fighting on flats/marsh)
  if (abs(tH) < 0.3) tH = tH >= 0.0 ? 0.3 : -0.3;
  tH -= position.y * terrainB.z; // skirt
  vec3 transformed = vec3(tWorld.x, tH, tWorld.y);
  vTerrainPos = transformed;
  vTerrainLod = vec2(terrainB.w, tMorph);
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
uniform float uNight;  // 0 day .. 1 night (street-light glow on urban ground)
${COMMON_PARS}
${glslPalette()}
float tHash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
vec2 tShadeUV(vec2 p, vec4 geo, vec2 size) { return ((p - geo.xy) / geo.zw + 0.5) / size; }
float tEdge(vec2 p, vec4 geo, vec2 size, float band) {
  vec2 g = (p - geo.xy) / geo.zw;
  vec2 d = min(g, size - 1.0 - g);
  return clamp(min(d.x, d.y) / band, 0.0, 1.0);
}
`;

const FRAGMENT_COLOR = /* glsl */ `
  vec2 tp = vTerrainPos.xz;
  float pxM = length(fwidth(tp)); // meters per pixel (fades detail that would alias)
  vec4 tS = texture(tShadeFar, tShadeUV(tp, uFarGeo, uFarSize));
  tS = mix(tS, texture(tShadeBase, tShadeUV(tp, uBaseGeo, uBaseSize)), tEdge(tp, uBaseGeo, uBaseSize, 6.0));
  tS = mix(tS, texture(tShadeHi, tShadeUV(tp, uHiGeo, uHiSize)), tEdge(tp, uHiGeo, uHiSize, 12.0));
  vec2 tNxz = tS.xy * 2.0 - 1.0;
  vec3 tN = normalize(vec3(tNxz.x, sqrt(max(1.0 - dot(tNxz, tNxz), 0.02)), tNxz.y));
  float tHs = tS.z * 2.0 - 1.0;
  float th = sign(tHs) * tHs * tHs * 1000.0;  // data height (m)
  float tRelief = tS.w;                        // 0.5 flat, <0.5 valley, >0.5 ridge
  float tSlope = 1.0 - tN.y;

  // noise at several scales (irrational ratios so the tiling never lines up)
  vec4 nMacro = texture(tNoise, tp * (1.0 / 2711.0));
  vec4 nMid = texture(tNoise, tp * (1.0 / 347.0) + 0.37);
  vec4 nDet = texture(tNoise, tp * (1.0 / 53.0) + 0.71);
  vec4 nMic = texture(tNoise, tp * (1.0 / 7.3) + 0.13);
  vec4 nFine = texture(tNoise, tp * (1.0 / 0.93) + 0.51);
  float fDet = uDetail * (1.0 - smoothstep(6.0, 40.0, pxM));
  float fMic = uDetail * (1.0 - smoothstep(0.6, 4.0, pxM));
  float fFine = uDetail * (1.0 - smoothstep(0.05, 0.5, pxM));

  // landcover (R water, G vegetation class/intensity, B urban)
  vec2 lcUV = (tp - uLcRect.xy) * uLcRect.zw;
  float inLc = uHasLandcover * step(0.0, lcUV.x) * step(lcUV.x, 1.0) * step(0.0, lcUV.y) * step(lcUV.y, 1.0);
  vec4 lc = texture(tLandcover, clamp(lcUV, 0.0, 1.0));
  float lcWater = mix(step(th, 0.0), lc.r, inLc);
  float veg = mix(0.66, lc.g, inLc);
  float urb = mix(0.0, lc.b, inLc);

  // ---- natural cover: golden grass, oak woodland on north slopes / gullies, scrub, forest
  float north = -tN.z;
  float wood = 0.4 + north * 2.4 * smoothstep(0.02, 0.18, tSlope) + (0.5 - tRelief) * 1.8
             + (nMid.g - 0.5) * 0.8 + (nDet.g - 0.5) * 0.35 * fDet + (nMacro.r - 0.5) * 0.5;
  wood += (1.0 - smoothstep(-27000.0, -21000.0, tp.y)) * 0.15; // Marin is wetter / greener
  float woodland = smoothstep(0.5, 0.72, wood);
  vec3 grass = mix(C_GRASS_GOLD, C_GRASS_TAN, clamp(nMid.r * 0.8 + (nDet.r - 0.5) * 0.6 * fDet, 0.0, 1.0));
  grass = mix(grass, C_GRASS_OLIVE, smoothstep(0.45, 0.85, nMacro.g) * 0.5);
  vec3 natural = mix(grass, mix(C_OAK, C_SCRUB, nDet.b * fDet), woodland * 0.92);
  vec3 vegC = natural;
  // scrub (~0.78): grey-olive coastal scrub mixed into the grass
  vegC = mix(vegC, mix(C_SCRUB, C_OAK, woodland * 0.5 + nDet.a * 0.3), smoothstep(0.72, 0.77, veg) * (1.0 - smoothstep(0.84, 0.88, veg)));
  // park / protected land (~0.9): mostly natural hills (Headlands, San Bruno, Tam); flat low parks
  // (Golden Gate Park, Presidio, golf courses) are irrigated lawn + cypress / eucalyptus
  float flatLow = (1.0 - smoothstep(0.02, 0.07, tSlope)) * (1.0 - smoothstep(40.0, 120.0, th));
  vec3 parkC = mix(mix(natural, C_OAK, 0.25), mix(C_PARK, C_FOREST, 0.25 + 0.5 * nDet.b), flatLow);
  vegC = mix(vegC, parkC, smoothstep(0.84, 0.88, veg));
  vegC = mix(vegC, mix(C_FOREST, C_FOREST_DARK, nMid.b), smoothstep(0.94, 0.99, veg));

  // ---- urban: pastel SF blocks (parcels + street grid, faded with distance) with street trees
  vec3 urbC = mix(C_URBAN_A, C_URBAN_B, nMid.a);
  urbC = mix(urbC, C_URBAN_WARM, smoothstep(0.45, 0.75, nMacro.b) * 0.45);
  vec2 bq = tp + vec2(13.0, 7.0);
  vec2 pI = floor(bq / vec2(26.0, 21.0));
  float r1 = tHash(pI);
  float r2 = tHash(pI + 71.3);
  vec3 roof = mix(C_URBAN_B, C_URBAN_C, r1);
  roof = mix(roof, C_URBAN_WARM, step(0.72, r2) * 0.8);
  roof *= 0.9 + 0.16 * r2;
  urbC = mix(urbC, roof, 0.4 * (1.0 - smoothstep(2.5, 8.0, pxM)));
  vec2 bm = mod(bq, vec2(104.0, 105.0));
  vec2 bd = min(bm, vec2(104.0, 105.0) - bm);
  float dStreet = min(bd.x, bd.y);
  float streetVis = 1.0 - smoothstep(3.0, 11.0, pxM);
  float streetLine = 1.0 - smoothstep(3.5 - 0.5 * pxM, 4.5 + 0.5 * pxM, dStreet);
  float street = streetLine * streetVis;
  urbC = mix(urbC, C_ASPHALT, street * 0.32 * smoothstep(0.45, 0.8, urb));
  urbC = mix(urbC, C_URBAN_TREE, smoothstep(0.6, 0.8, nDet.g * 0.7 + nMic.a * 0.3 * fMic) * 0.5 * (1.0 - smoothstep(0.6, 1.0, urb)));
  float uW = smoothstep(0.12, 0.55, urb) * (1.0 - 0.85 * smoothstep(0.8, 0.95, veg));
  vec3 land = mix(vegC, urbC, uW);
  // airfields (flatten zones, landcover alpha): dry mowed grass and concrete, no city blocks
  float airfield = (1.0 - lc.a) * inLc;
  vec3 airC = mix(C_AIRFIELD_GRASS, C_GRASS_TAN, nMid.r * 0.6);
  airC = mix(airC, C_CONCRETE, smoothstep(0.55, 0.9, urb) * 0.5);
  land = mix(land, airC, airfield);
  // night: sodium / LED street lighting on the urban grid (averaged when the grid is sub-pixel)
  vec3 tGlow = vec3(0.0);
  if (uNight > 0.0) {
    float dense = smoothstep(0.3, 0.85, urb);
    float lit = mix(0.22 * dense * (0.6 + 0.8 * nDet.r), streetLine * 0.9 + step(0.93, r1) * 0.5, streetVis);
    vec3 lampC = mix(vec3(1.0, 0.5, 0.16), vec3(1.0, 0.82, 0.6), smoothstep(0.5, 0.8, nMid.b));
    tGlow = lampC * lit * uW * (1.0 - airfield) * uNight * 0.35;
  }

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
  float lake = smoothstep(0.75, 0.95, lcWater) * smoothstep(0.4, 1.2, th) * (1.0 - smoothstep(0.03, 0.09, tSlope)) * (1.0 - smoothstep(0.08, 0.3, urb));
  vec3 pond = mix(C_POND_RED, C_POND_GREEN, smoothstep(0.35, 0.65, nMacro.b));
  float saltPond = smoothstep(2000.0, 8000.0, tp.y) * (1.0 - smoothstep(3.0, 6.0, th)); // South Bay salt ponds
  vec3 lakeC = mix(C_LAKE, pond, saltPond);
  vec3 tCol = mix(land, seabed, sea * (1.0 - smoothstep(0.4, 1.2, th)));
  tCol = mix(tCol, lakeC, lake);
  tCol = mix(tCol, seabed, (1.0 - inLc) * step(th, 0.0)); // outside the landcover raster

  // ---- relief shading + variation
  float dry = 1.0 - sea;
  tCol *= mix(1.0, mix(0.72, 1.08, tRelief), dry);
  tCol *= mix(1.0, 0.9 + 0.2 * nDet.a, dry * fDet);
  tCol *= mix(1.0, 0.88 + 0.24 * nMic.r, dry * fMic * (1.0 - lake));
  tCol *= 0.94 + 0.12 * nMacro.a;
  tCol *= mix(1.0, 0.82 + 0.36 * nFine.a, dry * fFine * (1.0 - lake));

  // micro normal perturbation (grass / scrub / canopy texture near the camera)
  vec3 tBump = vec3(nMic.g - 0.5, 0.0, nMic.b - 0.5) * (0.3 + 0.4 * woodland) * fMic
             + vec3(nDet.r - 0.5, 0.0, nDet.g - 0.5) * 0.22 * fDet
             + vec3(nFine.g - 0.5, 0.0, nFine.b - 0.5) * 0.5 * fFine;
  tN = normalize(tN + tBump * dry * (1.0 - lake) * (1.0 - uW * 0.7));
  float tRough = mix(0.96, 0.25, lake);
  tRough = mix(tRough, 0.7, beach * (1.0 - smoothstep(0.3, 1.5, th)));
  tGlow *= dry;

  if (uDebugLod > 0.5) {
    float lv = vTerrainLod.x;
    vec3 lodC = 0.5 + 0.5 * cos(6.2831 * (lv / 9.0 + vec3(0.0, 0.33, 0.67)));
    // grid lines of the patch vertices
    tCol = mix(lodC, vec3(1.0), vTerrainLod.y * 0.6);
  }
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
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(tN, 0.0)).xyz);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += tGlow;');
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
