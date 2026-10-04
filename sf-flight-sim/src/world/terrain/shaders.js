// GLSL for the terrain: the height composite (GPU twin of heightfield.js getHeight), the CDLOD
// vertex morph (GPU twin of cdlod.js morphVertex) and the surface shading (satellite imagery +
// land-cover-driven detail). Injected into a MeshStandardMaterial via onBeforeCompile (material.js),
// so three's lighting, shadows, log depth and the env system's fog chunks all apply unchanged.

/** Width (texels) of the node data texture: node i uses texels 2i and 2i + 1. */
export const NODE_TEX_W = 1024;

const range = (n) => [...Array(n).keys()];

/** Uniform declarations for n grids (finest first). */
export function gridUniformsGLSL(n) {
  return range(n)
    .map(
      (k) => `uniform highp sampler2D tH${k};  // R32F heights (m), texelFetch only
uniform sampler2D tN${k};          // RGBA8 shading map: normal.xz, fine cavity, coarse cavity
uniform vec4 uG${k};               // minX, minZ, 1/spacing, blend texels
uniform vec4 uGS${k};              // width, height, 1/width, 1/height (texels)`,
    )
    .join('\n');
}

/**
 * Weight / sample functions + composites. `withHeight`: vertex stage (texelFetch heights),
 * `withShading`: fragment stage (filtered shading maps).
 */
export function gridFunctionsGLSL(n, { withHeight = false, withShading = false } = {}) {
  let s = '';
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
  float a = texelFetch(tH${k}, i, 0).r;
  float b = texelFetch(tH${k}, i + ivec2(1, 0), 0).r;
  float c = texelFetch(tH${k}, i + ivec2(0, 1), 0).r;
  float d = texelFetch(tH${k}, i + ivec2(1, 1), 0).r;
  float h0 = a + (b - a) * t.x;
  return h0 + (c + (d - c) * t.x - h0) * t.y;
}`;
    if (withShading)
      s += `
vec4 tgShade${k}(vec2 p) {
  return texture(tN${k}, (p - uG${k}.xy) * uG${k}.z * uGS${k}.zw);
}`;
  }
  // composite, finest first: identical to heightfield.js getHeight()
  const composite = (type, name, fn) => {
    if (n === 1) return `\n${type} ${name}(vec2 p) { return ${fn}0(p); }`;
    let c = `\n${type} ${name}(vec2 p) {\n  float w0 = tgWeight0(p);\n  if (w0 >= 1.0) return ${fn}0(p);\n  ${type} v = ${fn}${n - 1}(p);\n`;
    for (let k = n - 2; k >= 1; k--) {
      c += `  float w${k} = tgWeight${k}(p);\n  if (w${k} >= 1.0) v = ${fn}${k}(p);\n  else if (w${k} > 0.0) v += (${fn}${k}(p) - v) * w${k};\n`;
    }
    c += `  if (w0 > 0.0) v += (${fn}0(p) - v) * w0;\n  return v;\n}`;
    return c;
  };
  if (withHeight) s += composite('float', 'terrainHeight', 'tgHeight');
  if (withShading) s += composite('vec4', 'terrainShading', 'tgShade');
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
uniform sampler2D tLcHi;
uniform sampler2D tLcBase;
uniform vec4 uLcHiB;
uniform vec4 uLcBaseB;
uniform vec4 uHave;
uniform float uCoastCut;         // 1: an opaque sea plane exists -> coastlines are cut per pixel

// Coastal band: blurred (~80 m) land-cover water fraction, -1 where no raster covers the point.
float tCoastWater(vec2 p) {
  float w = -1.0;
  if (uHave.w > 0.5) {
    vec2 uv = (p - uLcBaseB.xy) * uLcBaseB.zw;
    if (uv.x > 0.0 && uv.y > 0.0 && uv.x < 1.0 && uv.y < 1.0) w = textureLod(tLcBase, uv, 2.0).r;
  }
  if (uHave.z > 0.5) {
    vec2 uv = (p - uLcHiB.xy) * uLcHiB.zw;
    if (uv.x > 0.0 && uv.y > 0.0 && uv.x < 1.0 && uv.y < 1.0) w = textureLod(tLcHi, uv, 3.0).r;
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
    if (cw > 0.005) tgh = mix(tgh, max(tgh, 0.3), smoothstep(0.995, 0.95, cw));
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
uniform sampler2D tImgFar;
uniform sampler2D tLcHi;
uniform sampler2D tLcBase;
uniform sampler2D tDetail;
uniform vec4 uImgHiB;    // minX, minZ, 1/width, 1/height (m) of each raster
uniform vec4 uImgBaseB;
uniform vec4 uImgFarB;
uniform vec4 uLcHiB;
uniform vec4 uLcBaseB;
uniform vec4 uHave;      // imagery hi, imagery base, land cover hi, land cover base (0/1)
uniform float uHaveFar;  // far-ring colour map (0/1)
uniform float uCoastCut; // 1: cut the terrain along the land-cover shoreline (opaque sea plane below)
uniform float uNight;    // 0 day .. 1 night
uniform vec3 uSunBaked;  // sun direction of the satellite overpass (baked shading compensation)
uniform float uDetail;   // detail strength (quality)
uniform int uDebug;      // 0 off, 1 LOD levels, 2 normals, 3 land cover, 4 imagery only

vec3 tAlbedo;
vec3 tNormalW;
float tRough;
vec3 tEmissive;

float tLuma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
vec2 tUV(vec4 b, vec2 p) { return (p - b.xy) * b.zw; }
// 1 deep inside the unit square, fading to 0 over 'fade' (uv units) at its edges
float tInside(vec2 uv, vec2 fade) {
  vec2 d = min(uv, 1.0 - uv) / fade;
  return clamp(min(d.x, d.y), 0.0, 1.0);
}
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
  float water = P.y < 0.15 ? 1.0 : 0.0;
  float northness = -n.z;               // north = -z
  float wood = smoothstep(0.35, 0.75, sM.a + 0.35 * northness + 0.15 * smoothstep(150.0, 600.0, P.y) - 0.25 * cav);
  float flat_ = smoothstep(0.08, 0.02, 1.0 - n.y) * smoothstep(120.0, 20.0, P.y);
  float built = flat_ * smoothstep(0.45, 0.6, sM.r) * 0.85;
  float land = 1.0 - water;
  wood *= land * (1.0 - built);
  return vec4(water, wood, built * land, max(land - wood - built * land, 0.0));
}

void terrainSurface() {
  vec3 P = vTerrainPos;
  vec2 p = P.xz;
  float h = P.y;
  float dist = length(cameraPosition - P);

  // ---- relief: normal + cavities from the shading maps (finest grid available)
  vec4 sh = terrainShading(p);
  vec2 nxz = sh.rg * 2.0 - 1.0;
  vec3 n = normalize(vec3(nxz.x, sqrt(max(1.0 - dot(nxz, nxz), 0.0)), nxz.y));
  float cavF = sh.b * 2.0 - 1.0;
  float cavC = sh.a * 2.0 - 1.0;
  float slope = 1.0 - n.y;

  // ---- tiling detail (mip-mapped: each layer fades to its mean with distance on its own)
  //   M macro patches (km) · T canopy crowns (~10 m) + mid noise · S shrubs (~2 m) · G grass grain
  vec2 uvM = p / 3100.0;
  vec2 uvT = p / 230.0 + vec2(0.31, 0.77);
  vec2 uvS = p / 41.0 + vec2(0.11, 0.43);
  vec2 uvG = p / 9.0 + vec2(0.53, 0.12);
  vec4 sM = texture(tDetail, uvM);
  vec4 sT = texture(tDetail, uvT);
  vec4 sS = texture(tDetail, uvS);
  vec4 sG = texture(tDetail, uvG);
  float sG2 = texture(tDetail, p / 2.3 + vec2(0.71, 0.29)).b;
  float nearG = 1.0 - smoothstep(30.0, 350.0, dist);
  float nearS = 1.0 - smoothstep(150.0, 1400.0, dist);

  // ---- land cover fractions (water, tree, built, grass)
  vec4 lc = tEstimateCover(P, n, sM, cavC);
  // beyond the land-cover rasters the far imagery tells woods (dark, green) from grass/fields
  if (uHaveFar > 0.5) {
    vec2 uv = tUV(uImgFarB, p);
    if (uv.x > 0.0 && uv.y > 0.0 && uv.x < 1.0 && uv.y < 1.0) {
      vec3 fc = texture(tImgFar, uv).rgb;
      float L = tLuma(fc);
      float wood = smoothstep(0.075, 0.035, L) * smoothstep(-0.004, 0.012, fc.g - fc.r) * (1.0 - lc.r);
      float urb = smoothstep(0.02, 0.0, abs(fc.r - fc.b) - 0.02) * smoothstep(0.12, 0.2, L) * (1.0 - lc.r);
      lc = vec4(lc.r, wood, urb * (1.0 - wood), max(1.0 - lc.r - wood - urb * (1.0 - wood), 0.0));
    }
  }
  float shoreBlur = lc.r;
  if (uHave.w > 0.5) {
    vec2 uv = tUV(uLcBaseB, p);
    float w = tInside(uv, vec2(0.004));
    if (w > 0.0) {
      lc = mix(lc, texture(tLcBase, uv), w);
      shoreBlur = mix(shoreBlur, textureLod(tLcBase, uv, 2.0).r, w);
    }
  }
  if (uHave.z > 0.5) {
    vec2 uv = tUV(uLcHiB, p);
    float w = tInside(uv, vec2(0.006));
    if (w > 0.0) {
      lc = mix(lc, texture(tLcHi, uv), w);
      shoreBlur = mix(shoreBlur, textureLod(tLcHi, uv, 2.5).r, w);
    }
  }
  float water = lc.r;
  // shoreline cut (see the vertex stage): sea-level water shows the env's sea plane through the hole
  if (uCoastCut > 0.5 && water > 0.5 && h < 1.5 && uDebug == 0 && (uHave.z + uHave.w) > 0.5) discard;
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
  vec3 proc = tProcedural(P, n, lc, sM, sT, cavC);
  vec3 img = proc;
  float imgW = 0.0;
  if (uHaveFar > 0.5) {
    vec2 uv = tUV(uImgFarB, p);
    float w = tInside(uv, vec2(0.01));
    if (w > 0.0) {
      img = mix(img, texture(tImgFar, uv).rgb, w);
      imgW = w;
    }
  }
  if (uHave.y > 0.5) {
    vec2 uv = tUV(uImgBaseB, pw);
    float w = tInside(uv, vec2(0.012));
    if (w > 0.0) {
      img = mix(img, texture(tImgBase, uv).rgb, w);
      imgW = max(imgW, w);
    }
  }
  if (uHave.x > 0.5) {
    vec2 uv = tUV(uImgHiB, pw);
    float w = tInside(uv, vec2(0.012));
    if (w > 0.0) {
      img = mix(img, texture(tImgHi, uv).rgb, w);
      imgW = max(imgW, w);
    }
  }
  vec3 col = img;

  // mild compensation of the shading baked into the imagery (sun of the satellite overpass)
  float baked = max(dot(n, uSunBaked), 0.0) / max(uSunBaked.y, 0.2);
  float comp = clamp(1.0 / max(baked, 0.3), 0.8, 1.4);
  col *= mix(1.0, comp, 0.35 * imgW * land * (1.0 - built * 0.6));

  // ---- relief & macro variation (keeps distant hills sculpted, breaks up 20 m pixels)
  col *= 1.0 + 0.10 * cavF * land + 0.06 * cavC * land;
  col *= 1.0 + uDetail * ((sM.a - 0.5) * 0.10 + (sM.r - 0.5) * 0.05) * land * (1.0 - built * 0.5);

  // ---- trees: crowns with dark gaps (mean-preserving across mip levels) + bumpy normals below
  float crown = sT.g;
  float treeK = tree * land * uDetail;
  col *= mix(1.0, 0.58 + 0.72 * crown, treeK);
  col = mix(col, col * vec3(0.9, 1.0, 0.84), treeK * 0.5); // deeper, cooler green

  // ---- grass / scrub: grain + patchiness + scattered shrubs, so 10 m pixels do not look smeared
  float grain = (sG.b - 0.5) * 0.45 + (sG2 - 0.5) * 0.35 * (1.0 - smoothstep(10.0, 90.0, dist));
  float patchy = (sS.r - 0.5) * 0.40 + (sT.r - 0.5) * 0.25;
  float shrubDensity = smoothstep(0.42, 0.78, sT.b * 0.6 + sM.a * 0.4) * (0.4 + 0.6 * smoothstep(0.0, 0.5, -cavF + 0.2));
  float shrub = smoothstep(0.35, 0.75, sS.g) * shrubDensity;
  float shrubMean = 0.2 * shrubDensity;
  float gk = grassLike * uDetail;
  col *= 1.0 + gk * (grain * nearG + patchy * (0.5 + 0.5 * nearS));
  col *= 1.0 - gk * 0.55 * mix(shrubMean, shrub, nearS);
  // dry grass reads salmon-pink under a warm sun + blue sky: nudge it toward straw / olive
  col *= mix(vec3(1.0), vec3(0.94, 1.0, 0.95), grassLike * 0.85);
  // greener in hollows and under shrubs, straw on the crests, greyish-green / straw patches
  col = mix(col, col * vec3(0.88, 1.04, 0.86), gk * clamp(-cavF * 1.2 + 0.5 * shrub + 0.6 * (sT.b - 0.5), 0.0, 1.0));
  col = mix(col, col * vec3(1.04, 1.03, 0.86), gk * clamp(cavF * 1.2 + 0.8 * (sS.b - 0.5), 0.0, 1.0) * 0.7);

  // ---- built-up: graded imagery is a touch bright as an albedo for roofs/streets; fine speckle close
  col *= 1.0 - 0.1 * built * land;
  col *= 1.0 + uDetail * built * land * ((sG.r - 0.5) * 0.12 * nearG + (sS.r - 0.5) * 0.10 * nearS);

  // ---- steep slopes: rock with strata (triplanar-ish so cliffs are not stretched pixels)
  float rockK = smoothstep(0.22, 0.42, slope) * land * (1.0 - built) * (1.0 - 0.6 * tree);
  vec2 strata = vec2(dot(p, vec2(0.7071)) / 37.0, h / 9.0);
  vec4 sR = texture(tDetail, strata);
  // rock keeps the imagery's brightness (cliffs are often dark with scrub): tint + strata only
  vec3 rockC = tLuma(col) * vec3(1.12, 1.0, 0.84) * (0.7 + 0.6 * sR.r) * (0.9 + 0.2 * sT.r);
  col = mix(col, rockC, 0.6 * rockK);

  // ---- bright beaches: low, dry, sandy-bright ground next to open water
  float bright = smoothstep(0.10, 0.22, tLuma(img));
  float beach = smoothstep(0.02, 0.22, shoreBlur) * land * (1.0 - built) * (1.0 - tree) * smoothstep(7.0, 1.5, h) * bright
              * smoothstep(0.12, 0.04, slope);
  vec3 sand = vec3(0.46, 0.40, 0.29) * (0.92 + 0.16 * sG.r);
  col = mix(col, max(col, sand), beach * 0.75);

  // ---- seabed under the water surface (shallow silt/sand -> dark deep channel)
  float depth = max(-h, 0.0);
  vec3 bedShallow = vec3(0.16, 0.14, 0.10);
  vec3 bedDeep = vec3(0.012, 0.03, 0.035);
  vec3 bed = mix(bedShallow, bedDeep, smoothstep(0.5, 14.0, depth)) * (0.8 + 0.4 * sM.r);
  float under = clamp(water * 1.5 - 0.25, 0.0, 1.0) * smoothstep(0.6, -0.4, h);
  col = mix(col, bed, under);

  // ---- normal perturbation: crowns, shrubs and rock (world-space finite differences)
  vec3 nb = n;
  if (dist < 4000.0 && treeK + rockK + gk > 0.01) {
    vec2 dTx = dFdx(uvT);
    vec2 dTy = dFdy(uvT);
    vec4 tx = textureGrad(tDetail, uvT + vec2(1.0 / 256.0, 0.0), dTx, dTy);
    vec4 tz = textureGrad(tDetail, uvT + vec2(0.0, 1.0 / 256.0), dTx, dTy);
    vec2 dSx = dFdx(uvS);
    vec2 dSy = dFdy(uvS);
    float s0 = sS.g;
    float sx = textureGrad(tDetail, uvS + vec2(1.0 / 256.0, 0.0), dSx, dSy).g;
    float sz = textureGrad(tDetail, uvS + vec2(0.0, 1.0 / 256.0), dSx, dSy).g;
    // slopes per metre: texel = 230/256 m (T) and 41/256 m (S)
    float srx = textureGrad(tDetail, uvS + vec2(1.0 / 256.0, 0.0), dSx, dSy).r;
    float srz = textureGrad(tDetail, uvS + vec2(0.0, 1.0 / 256.0), dSx, dSy).r;
    vec2 g = vec2(tx.g - crown, tz.g - crown) * (256.0 / 230.0) * 3.5 * treeK
           + vec2(tx.r - sT.r, tz.r - sT.r) * (256.0 / 230.0) * 9.0 * rockK
           + vec2(sx - s0, sz - s0) * (256.0 / 41.0) * 0.45 * gk * shrubDensity * nearS
           + vec2(srx - sS.r, srz - sS.r) * (256.0 / 41.0) * 1.6 * gk * nearS
           + vec2(tx.r - sT.r, tz.r - sT.r) * (256.0 / 230.0) * 4.0 * gk;
    nb = normalize(n - vec3(g.x, 0.0, g.y) * (1.0 - smoothstep(1500.0, 4000.0, dist)));
  }

  // ---- night: imagery darkened, faint warm glow over the built-up areas (city lights come from the city)
  col *= mix(1.0, 0.5, uNight);
  col = mix(col, vec3(tLuma(col)) * vec3(0.9, 0.95, 1.1), uNight * 0.55);
  float glow = built * built * land * uNight * (0.4 + 1.2 * sS.r * sT.r) * (0.6 + 0.8 * sM.a);
  tEmissive = vec3(1.0, 0.6, 0.3) * glow * 0.0045;

  tRough = mix(0.96, 0.86, built);
  tRough = mix(tRough, 0.55, under);
  tAlbedo = clamp(col, 0.0, 1.0);
  tNormalW = nb;

  if (uDebug == 1) tAlbedo = tHue(vTerrainLod.x) * (0.55 + 0.45 * (1.0 - vTerrainLod.y));
  else if (uDebug == 2) tAlbedo = n * 0.5 + 0.5;
  else if (uDebug == 3) tAlbedo = vec3(built, tree, water) + vec3(0.6, 0.5, 0.2) * grass;
  else if (uDebug == 4) { tAlbedo = img; tNormalW = n; }
}
`;
