// The donut itself: one mesh (512 x 128 quads over the frosting, one per tile,
// plus the underside) and the frosting shader.
//
// The shader is what keeps the picture honest at every distance. It reads the
// simulation's own sprinkle bits (the mask texture) and draws, per pixel:
//   - under instanced tiles: only the glaze and the contact shadows of the
//     sprinkles the geometry pass will draw on top;
//   - close but beyond the instanced range: each sprinkle as a painted piece,
//     at the same place, angle and colour as its geometry would have, with up
//     to four samples along the long side of the pixel's footprint;
//   - farther: the mean colour at the density the cell bits give, read from a
//     mip-mapped density texture so the hardware averages it over each pixel.
// A removed sprinkle disappears from all three at once. A piece of popping
// candy is painted in its own colour (the candy texture says which slot it is).

import { BufferAttribute, BufferGeometry, GLSL3, Mesh, RawShaderMaterial, Sphere, Vector2, Vector3, Vector4, type IUniform } from 'three';
import { TOPPINGS } from '../content/toppings.ts';
import { ZONES } from '../content/zones.ts';
import { TAU } from '../sim/dmath.ts';
import { DENSITY, DV, GU, GV, R_MAJOR, R_TUBE } from '../sim/geom.ts';
import { linearRgb } from './build.ts';
import { GUST, HASH, HEADER, LIGHTING, TORUS } from './glsl.ts';
import { PATTERN_GLSL, PATTERN_STEP } from './pattern.ts';
import { candyFarColour, paintedShape } from './shapes.ts';
import { ZONE_BLEND_GLSL, srgbOf } from './zoneblend.ts';

/** Soft shadows on the glaze: the Pass props first, then the nearest placed things. */
export const BLOB_SLOTS = 14;
import type { WorldTextures } from './worldtex.ts';

/** Mesh resolution over the frosting: one quad per tile. The instance shader needs these to sit exactly on the facets. */
export const MESH_U = 512;
export const MESH_V = 128;
const UNDER_ROWS = 24;
/** Cell-row coordinate where the underside wraps back to row 0. */
export const CY_WRAP = TAU / DV;

export function buildDonutGeometry(): BufferGeometry {
  const rows = MESH_V + UNDER_ROWS;
  const cols = MESH_U;
  const cell = new Float32Array((cols + 1) * (rows + 1) * 2);
  let o = 0;
  for (let j = 0; j <= rows; j++) {
    // Rows 0..MESH_V cover the frosting; the rest go around underneath back to the start.
    const cy = j <= MESH_V ? (j / MESH_V) * GV : GV + ((j - MESH_V) / UNDER_ROWS) * (CY_WRAP - GV);
    for (let i = 0; i <= cols; i++) {
      cell[o++] = (i / cols) * GU;
      cell[o++] = cy;
    }
  }
  const idx = new Uint32Array(cols * rows * 6);
  o = 0;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = j * (cols + 1) + i; // (i, j)
      const b = a + 1; // (i+1, j)
      const c = a + cols + 1; // (i, j+1)
      const d = c + 1; // (i+1, j+1)
      // Two triangles split along the b-c diagonal; the instance shader assumes this split.
      idx[o++] = a;
      idx[o++] = b;
      idx[o++] = c;
      idx[o++] = d;
      idx[o++] = c;
      idx[o++] = b;
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('aCell', new BufferAttribute(cell, 2));
  g.setIndex(new BufferAttribute(idx, 1));
  g.boundingSphere = new Sphere(new Vector3(0, 0, 0), R_MAJOR + R_TUBE + 1);
  return g;
}

const VERT = /* glsl */ `
${HEADER}
${TORUS}
in vec2 aCell;
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
out vec2 vCell;
out vec3 vWorld;
void main() {
  float u = aCell.x * DU;
  float v = -V_MAX + aCell.y * DV;
  vec3 p = torusPos(u, v, 0.0);
  vCell = aCell;
  vWorld = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

const FRAG = /* glsl */ `
${HEADER}
${TORUS}
${HASH}
${LIGHTING}
${GUST}
in vec2 vCell;
in vec3 vWorld;
out vec4 fragColor;

uniform highp usampler2D uMask;
uniform highp usampler2D uCandy;   // 1 + the slot of the cell's piece of popping candy, 0 for none
uniform vec3 uCandyFar;            // the colour a piece of popping candy is painted in
uniform sampler2D uTileLin;
uniform sampler2D uTileMean;
uniform sampler2D uDens;
uniform sampler2D uTileData;
uniform sampler2D uPalette;
uniform sampler2D uZoneField;  // the zones blended across their boundaries (zoneblend.ts)
uniform vec4 uZoneShape[11];   // painted piece: half-length, radius, height (metres), gloss
uniform vec4 uZoneTint[11];    // colour of the cleaned glaze's sheen (sRGB values), variant count in w
uniform vec3 uZoneFrost[11];   // the frosting (sRGB values)
uniform vec2 uZoneCap[11];     // how far an unfinished tile's frosting may blend toward the zone before and after
uniform float uDensity;        // sprinkles per square metre on an untouched donut
uniform float uCyWrap;
uniform vec3 uDough;
uniform vec3 uDoughShadow;
uniform vec4 uRing;            // aim ring: cell x, cell y, radius in metres, strength
uniform vec4 uRing2;           // reach of what is being placed: cell x, cell y, radius in metres, strength
uniform vec3 uRing2Col;
uniform vec4 uStrip;           // scraper blade footprint: centre cell x, cell y, half width, half length (metres)
uniform vec4 uStripDir;        // its heading (cos, sin in metres along u, v), strength, 1 while loaded
uniform vec4 uCone;            // the vac's cone: apex cell x, cell y, reach in metres, strength
uniform vec4 uConeDir;         // its heading (cos, sin in metres along u, v), half-angle in radians, inflow speed (0 when still)
uniform vec4 uGustReach;       // the fan's reach, round the feet: cell x, cell y, radius in metres, strength
uniform vec4 uGuide;           // edge of the previous lane: a point on it (cell x, y) and its heading (cos, sin)
uniform vec4 uGuideS;          // strength, unused, and the player (cell x, cell y) it fades around
uniform vec4 uBlob[${BLOB_SLOTS}];        // soft shadows under props: cell x, cell y, radius in metres, strength
uniform int uBlobCount;
uniform vec4 uSpill[4];        // coffee from a drip, one rectangle per tile it fell for: centre cell x, cell y, half extents in metres (u, v)
uniform vec4 uSpillK;          // how wet it still is (1..0), how dark the ring it dries to (1..0), how many rectangles, a seed for its edge
uniform vec3 uStraggler;       // the straggler glow: on the pieces, in a halo on the glaze about each, as a tint from far off
uniform vec3 uStragglerCol;    // its colour
uniform float uDetail;         // 1 = full contact shadows, 0 = cheapest
uniform float uAniso;          // samples along the long side of a pixel's footprint, 1..4

uint maskAt(int cxi, int cyi) {
  return texelFetch(uMask, ivec2(cxi & 4095, cyi), 0).r;
}

bool isCandy(int cxi, int cyi, uint slot) {
  return texelFetch(uCandy, ivec2(cxi & 4095, cyi), 0).r == slot + 1u;
}

// The straggler halo: light on the glaze about each piece still in the 3 x 3 cells around cc (cell
// units; m is metres a cell), counting only tiles whose stragglers glow. It is gone 15 cm from a piece,
// less than the narrowest cell, so a piece outside the cells searched would add nothing anyway and the
// halo has no edge.
const float HALO_R = 0.15;
float stragglerHalo(vec2 cc, vec2 m) {
  ivec2 c0 = ivec2(floor(cc));
  ivec2 t0 = ivec2((c0.x & 4095) >> 3, c0.y >> 3);
  float h = 0.0;
  for (int j = -1; j <= 1; j++) {
    int cyi = c0.y + j;
    if (cyi < 0 || cyi >= 1024) continue;
    for (int i = -1; i <= 1; i++) {
      int cxi = c0.x + i;
      ivec2 tc = ivec2((cxi & 4095) >> 3, cyi >> 3);
      if (tc != t0 && (uint(texelFetch(uTileData, tc, 0).g * 255.0 + 0.5) & 4u) == 0u) continue;
      uint bits = maskAt(cxi, cyi);
      uint cell = (uint(cyi) << 12u) | uint(cxi & 4095);
      for (uint slot = 0u; slot < 16u; slot++) {
        if (bits == 0u) break;
        if ((bits & 1u) != 0u) {
          vec2 d = (cc - (vec2(float(cxi), float(cyi)) + slotPos(slot, slotHash(cell, slot)))) * m;
          h += 1.0 - smoothstep(0.0, HALO_R, length(d));
        }
        bits >>= 1u;
      }
    }
  }
  return min(h, 1.0);
}

// Metres from b to a along the surface, the way the rules measure it (ring radius at the middle row).
vec2 surfDelta(vec2 a, vec2 b) {
  float du = a.x - b.x;
  du -= GU * round(du / GU);
  float vm = -V_MAX + 0.5 * (a.y + b.y) * DV;
  return vec2(du * (R_MAJOR + R_TUBE * sin(vm)) * DU, (a.y - b.y) * CELL_H);
}

${PATTERN_GLSL}
${ZONE_BLEND_GLSL}

// A painted piece's colour at d (metres from its middle along u and v) for a piece lying along ax and span
// metres long, seen through a footprint w metres wide: its variant's colour, and in colour-blind mode its
// pattern (the palette's alpha, worldtex.ts), laid out as on the instanced pieces (field.ts).
vec3 variantColor(uint zone, uint roll, vec2 d, vec2 ax, float span, float w) {
  uint n = uint(uZoneTint[zone].w + 0.5);
  vec4 p = texelFetch(uPalette, ivec2(int((roll * n) >> 8u), int(zone)), 0);
  float id = floor(p.a * 255.0 / ${PATTERN_STEP}.0 + 0.5);
  if (id < 0.5) return p.rgb;
  float ww = w / span;
  float mask = patternMask(id, dot(d, ax) / span, dot(d, vec2(-ax.y, ax.x)) / span, ww, ww);
  return mix(p.rgb, patternMark(p.rgb), mask);
}

void main() {
  // Screen-space derivatives first, while all four pixels of the quad still run:
  // everything below that filters uses them through textureGrad.
  vec2 dcx = dFdx(vCell);
  vec2 dcy = dFdy(vCell);

  float cx = vCell.x;
  float cy = vCell.y;
  float u = cx * DU;
  float v = -V_MAX + cy * DV;
  float su = sin(u), cu = cos(u), sv = sin(v), cv = cos(v);
  vec3 N = vec3(sv * cu, cv, sv * su);
  vec3 Tu = vec3(-su, 0.0, cu);
  vec3 Tv = vec3(cv * cu, -sv, cv * su);
  vec3 toCam = uCamPos - vWorld;
  float dist = length(toCam);
  vec3 V = toCam / dist;
  float ringR = R_MAJOR + R_TUBE * sv;
  vec2 m = vec2(ringR * DU, CELL_H);   // metres per cell along u and v

  // ---- where the glaze ends: a wavy drip line under the last row of sprinkles ----
  float dripA = vnoise(vec2(cx * 0.085, 3.7)) * 0.6 + vnoise(vec2(cx * 0.29, 9.1)) * 0.4;
  float tongueA = max(0.0, vnoise(vec2(cx * 0.047, 17.0)) - 0.52) / 0.48;
  float dripB = vnoise(vec2(cx * 0.085, 43.7)) * 0.6 + vnoise(vec2(cx * 0.29, 59.1)) * 0.4;
  float tongueB = max(0.0, vnoise(vec2(cx * 0.047, 77.0)) - 0.52) / 0.48;
  float edgeA = 7.0 + dripA * 12.0 + tongueA * tongueA * 46.0;   // in cell heights past the +v edge
  float edgeB = 7.0 + dripB * 12.0 + tongueB * tongueB * 46.0;   // past the -v edge
  float pastA = cy - GV;
  float pastB = uCyWrap - cy;
  bool onGrid = cy < GV;
  bool sideA = pastA < pastB;                                     // which edge of the frosting is nearer
  // > 0: still glaze, measured in cell heights from its lip
  float lip = onGrid ? 1e3 : max(edgeA - pastA, edgeB - pastB);

  if (lip < 0.0) {
    // ---- bare dough: warm matte sponge, darker right under the glaze ----
    float grain = vnoise(vec2(cx * 1.9, cy * 1.5)) * 0.6 + vnoise(vec2(cx * 6.3, cy * 5.1)) * 0.4;
    // the crumb: open pores, darker inside, and a faint sheen of fried crust between them
    float pore = smoothstep(0.62, 0.8, vnoise(vec2(cx * 14.0, cy * 11.0))) * uDetail;
    vec3 base = mix(uDoughShadow, uDough, 0.35 + 0.65 * grain) * (1.0 - 0.35 * pore);
    float under = exp(lip * 0.35);                                // shadow of the glaze lip
    base *= 1.0 - 0.42 * under;
    vec3 dl = diffuseLight(N);
    // light scattered in the sponge comes out warm, so its shade is a deeper orange, not grey
    vec3 col = base * dl + base * base * uKeyCol * 0.08;
    col += envLite(reflect(-V, N), 0.9) * fresnel(0.02, max(dot(N, V), 0.0)) * 0.3 * (1.0 - pore);
    col = applyFog(col, dist);
    fragColor = finalize(col);
    return;
  }

  vec2 cc = vec2(cx, onGrid ? cy : (sideA ? GV - 0.001 : 0.0));
  vec2 gx = dcx;
  vec2 gy = dcy;
  if (!onGrid) { gx.y = 0.0; gy.y = 0.0; }
  vec2 inv = 1.0 / vec2(GU, GV);
  // The mean colour of the toppings, where they are too far off to draw one by one: each tile's own, filtered.
  vec3 colM = textureGrad(uTileMean, cc * inv, gx * inv, gy * inv).rgb;
  // Sprinkles per cell, averaged by the hardware over exactly this pixel's footprint.
  float dens = textureGrad(uDens, cc * inv, gx * inv, gy * inv).r * 16.0;

  ivec2 tij = ivec2((int(cc.x) >> 3) & 511, int(cc.y) >> 3);
  vec4 td = texelFetch(uTileData, tij, 0);
  uint zone = uint(td.r * 255.0 + 0.5);
  uint flags = uint(td.g * 255.0 + 0.5);

  // The frosting: the zones blended across their boundaries, read through a noise warp, so that the colour
  // changes along a line free of the tiles' staircase (zoneblend.ts). Under an unfinished tile, which may hold
  // pieces, the blend reaches toward a neighbour only as far as the zone's pieces still stand out from it.
  float zb = zoneZeta(cc, m, gx, gy) - float(zone);
  if ((flags & 2u) == 0u) zb = clamp(zb, -uZoneCap[zone].x, uZoneCap[zone].y);
  zb = clamp(float(zone) + zb, 1.0, ${ZONES.length}.0);
  vec3 frost;
  vec3 tint;
  zoneBlend(zb, frost, tint);
  bool instanced = (flags & 1u) != 0u;
  bool glows = (flags & 4u) != 0u && onGrid;
  vec4 shp = uZoneShape[zone];
  float aLen = shp.x;
  float bRad = shp.y;
  float hgt = shp.z;
  float span = 2.0 * (aLen + bRad);   // a painted piece's length, end to end (the patterns are laid out on it)

  // ---- the pixel's footprint on the surface, metres along (u, v) ----
  vec2 ex = gx * m;
  vec2 ey = gy * m;
  float lx = length(ex);
  float ly = length(ey);
  float pxMaj = max(max(lx, ly), 1e-6);
  float pxMin = clamp(abs(ex.x * ey.y - ex.y * ey.x) / pxMaj, 1e-6, pxMaj);
  vec2 major = (lx > ly ? ex : ey) / pxMaj;
  float sinE = clamp(dot(V, N), 0.02, 1.0);
  float cotE = min(sqrt(1.0 - sinE * sinE) / sinE, 14.0);
  vec2 toCam2 = vec2(dot(V, Tu), dot(V, Tv));
  toCam2 /= max(length(toCam2), 1e-4);

  // Pieces are drawn one by one only while the footprint, cut into up to uAniso
  // samples along its long side, stays under about a piece's width. Past that the
  // filtered density takes over; both read the same bits, so nothing pops.
  float nS = clamp(ceil(pxMaj / pxMin - 0.25), 1.0, uAniso);
  float pxEff = max(pxMaj / nS, pxMin);
  float pr = min(bRad, 0.01);
  float wA = onGrid ? 1.0 - smoothstep(1.6 * pr, 3.4 * pr, pxEff) : 0.0;

  float coverA = 0.0;
  vec3 colA = vec3(0.0);
  vec3 nA = N;
  float glossA = shp.w;
  float ao = 0.0;
  float near9 = 0.0;

  if (wA > 0.0) {
    int ns = int(nS);
    vec3 colSum = vec3(0.0);
    vec3 nSum = vec3(0.0);
    for (int k = 0; k < 4; k++) {
      if (k >= ns) break;
      vec2 pc = cc + major * (pxMaj * ((float(k) + 0.5) / nS - 0.5)) / m;
      // The nine sub-cells around the sample: contact shadow, and the piece lying here if any.
      ivec2 sbase = ivec2(floor(pc * 4.0));
      float best = 1e3;
      uint bestH = 0u;
      vec2 bestQ = vec2(0.0);
      vec2 bestD = vec2(0.0);     // the nearest piece: from its middle, and its heading
      vec2 bestAx = vec2(1.0, 0.0);
      ivec3 bestCS = ivec3(0);   // the nearest piece's cell and slot
      float found = 0.0;
      // Tent weights over the nine sub-cells: the local share of occupied slots, without steps.
      float wAll = 0.0;
      float wOcc = 0.0;
      vec2 s4 = pc * 4.0;
      for (int j = -1; j <= 1; j++) {
        for (int i = -1; i <= 1; i++) {
          ivec2 sc = sbase + ivec2(i, j);
          int cyi = sc.y >> 2;
          if (cyi < 0 || cyi >= 1024) continue;
          vec2 off = abs(s4 - (vec2(sc) + 0.5)) / 1.5;
          float tw = max(0.0, 1.0 - off.x) * max(0.0, 1.0 - off.y);
          wAll += tw;
          int cxi = sc.x >> 2;
          uint slot = uint((sc.y & 3) * 4 + (sc.x & 3));
          if (((maskAt(cxi, cyi) >> slot) & 1u) == 0u) continue;
          found += 1.0;
          wOcc += tw;
          uint cell = (uint(cyi) << 12u) | uint(cxi & 4095);
          uint h = slotHash(cell, slot);
          vec2 d = (pc - (vec2(float(cxi), float(cyi)) + slotPos(slot, h))) * m;
          float rot = slotRot(h);
          vec2 ax = vec2(cos(rot), sin(rot));
          vec2 q = d - ax * clamp(dot(d, ax), -aLen, aLen);
          float dd = length(q) - bRad;
          if (dd < best) { best = dd; bestH = h; bestQ = q; bestD = d; bestAx = ax; bestCS = ivec3(cxi, cyi, int(slot)); }
        }
      }
      near9 += 9.0 * wOcc / max(wAll, 1e-4);
      ao += found > 0.0 ? 1.0 - smoothstep(-0.004, 0.03, best) : 0.0;
      if (instanced) continue;
      float cov = 0.0;
      vec3 col = vec3(0.0);
      vec3 nrm = N;
      if (best < pxEff) {
        cov = clamp(0.5 - best / pxEff, 0.0, 1.0);
        col = isCandy(bestCS.x, bestCS.y, uint(bestCS.z)) ? uCandyFar : variantColor(zone, slotRoll(bestH), bestD, bestAx, span, pxEff);
        float kk = clamp(-best / bRad, 0.0, 1.0);
        nrm = normalize(N * (0.45 + kk) + (Tu * bestQ.x + Tv * bestQ.y) / bRad * 0.85);
      }
      // Pieces have height: at a low angle the ones nearer the camera hide the ground behind them.
      float sweep = hgt * cotE;
      int K = int(clamp(ceil(sweep / 0.04), 0.0, 4.0));
      for (int kk = K; kk >= 1; kk--) {
        float f = (float(kk) - 0.5) / float(K);
        vec2 qc = pc + toCam2 * (sweep * f) / m;
        ivec2 sc = ivec2(floor(qc * 4.0));
        int cyi = sc.y >> 2;
        if (cyi < 0 || cyi >= 1024) continue;
        int cxi = sc.x >> 2;
        uint slot = uint((sc.y & 3) * 4 + (sc.x & 3));
        if (((maskAt(cxi, cyi) >> slot) & 1u) == 0u) continue;
        uint cell = (uint(cyi) << 12u) | uint(cxi & 4095);
        uint h = slotHash(cell, slot);
        vec2 d = (qc - (vec2(float(cxi), float(cyi)) + slotPos(slot, h))) * m;
        float rot = slotRot(h);
        vec2 ax = vec2(cos(rot), sin(rot));
        vec2 q = d - ax * clamp(dot(d, ax), -aLen, aLen);
        float rz = bRad * (0.55 + 0.75 * sqrt(max(0.0, 1.0 - (2.0 * f - 1.0) * (2.0 * f - 1.0))));
        if (length(q) < rz) {
          cov = 1.0;
          col = isCandy(cxi, cyi, slot) ? uCandyFar : variantColor(zone, slotRoll(h), d, ax, span, pxEff);
          nrm = normalize(N + (Tu * toCam2.x + Tv * toCam2.y) * 0.5 + (Tu * q.x + Tv * q.y) / bRad * 0.4);
          break;
        }
      }
      coverA += cov;
      colSum += col * cov;
      nSum += nrm * cov;
    }
    colA = coverA > 1e-4 ? colSum / coverA : vec3(0.0);
    nA = coverA > 1e-4 ? normalize(nSum) : N;
    coverA /= nS;
    near9 /= nS;
    ao /= nS;
  }

  // ---- mean coverage where pieces are too small to draw one by one ----
  float nPerM2 = dens / (m.x * m.y);
  float fillM = clamp(nPerM2 / uDensity, 0.0, 1.0);
  float coverM = 0.0;
  if (wA < 1.0 && onGrid && !instanced) {
    float foot = 4.0 * aLen * bRad + PI * bRad * bRad;
    float side = hgt * (1.27 * aLen + 2.0 * bRad) * 0.62;
    coverM = 1.0 - exp(-nPerM2 * (foot + side * cotE));
  }

  float cover = mix(coverM, coverA, wA);
  vec3 sprAlbedo = cover > 1e-4 ? (colM * coverM * (1.0 - wA) + colA * coverA * wA) / cover : colM;
  vec3 sprN = normalize(mix(N, nA, wA));

  // ---- the glaze ----
  float fill = mix(fillM, clamp(near9 / 4.2, 0.0, 1.0), wA);
  float clean = onGrid ? 1.0 - fill : 1.0;

  // The edge where work stopped: a bead of glaze along the line between cleaned and covered ground, as a
  // scraper or a brush leaves it, catching the light on the clean side. It is read from the density on
  // either side of the pixel, a cell apart close up and a pixel or two apart far off, so the line stays
  // a line at every distance (the brief: the edge of the last pass is visible from a distance).
  float bead = 0.0;
  vec2 beadDir = vec2(0.0);
  // (only where this pixel is mostly clean: the bead lies on the cleaned side, and under the sprinkles the
  // four extra taps would buy nothing; and only where something is left within the taps' reach. One tap of
  // the tiles' share still there, at the mip level whose texels cover that reach, tells it: on cleaned
  // ground, most of the donut by the end, the four filtered taps are skipped. Far off, a remnant too small
  // to survive the averaging of that level is too small to raise a bead the pixel could show.)
  vec2 fpv = vec2(length(vec2(gx.x, gy.x)), length(vec2(gx.y, gy.y)));   // this pixel's footprint, cells
  vec2 o = max(vec2(0.5), 1.25 * fpv);
  bool beadNear = onGrid && fillM < 0.55;
  if (beadNear) {
    // the taps' centres, their footprints and a cell of filtering to spare, in tiles of eight cells; a
    // bilinear tap at level L reaches at least half a texel, 2^(L-1) tiles, every way
    vec2 reach = (o + fpv + 1.0) * 0.125;
    float lod = max(0.0, ceil(log2(2.0 * max(reach.x, reach.y))));
    beadNear = textureLod(uTileLin, cc * inv, lod).a > 0.0;
  }
  if (beadNear) {
    float kf = 16.0 / (m.x * m.y * uDensity);   // density texel -> share of an untouched donut's sprinkles
    vec2 gu = gx * inv;
    vec2 gvv = gy * inv;
    float fu = textureGrad(uDens, (cc + vec2(o.x, 0.0)) * inv, gu, gvv).r - textureGrad(uDens, (cc - vec2(o.x, 0.0)) * inv, gu, gvv).r;
    float fv = textureGrad(uDens, (cc + vec2(0.0, o.y)) * inv, gu, gvv).r - textureGrad(uDens, (cc - vec2(0.0, o.y)) * inv, gu, gvv).r;
    vec2 dlt = vec2(fu, fv) * kf;
    float jump = length(dlt);
    bead = smoothstep(0.3, 0.7, jump) * (1.0 - smoothstep(0.2, 0.55, fillM));
    beadDir = jump > 1e-4 ? dlt / jump : vec2(0.0);
  }

  // A slow swell on the surface so reflections move; covered glaze is scuffed and dimpled where the pieces
  // sit in it, cleaned glaze is left smooth.
  // Seen from far off a pixel covers many swells: they average out to a flat surface a little rougher,
  // instead of breaking the reflection into blotches (fpc: cells under one pixel).
  float fpc = max(length(gx), length(gy));
  float calm = 1.0 - smoothstep(0.35, 1.6, fpc);
  vec2 wv = (vnoiseD(cc * 0.31).yz * 0.03 + vnoiseD(cc * 1.7 + 31.0).yz * 0.05 * (1.0 - clean) * uDetail) * calm;
  float lipRound = onGrid ? 0.0 : exp(-lip * 0.5);                 // the glaze rolls over at its lip
  // the bead's side faces away from the covered ground
  vec2 tilt = wv - beadDir * bead * 0.55;
  vec3 Ng = normalize(N + Tu * tilt.x + Tv * (tilt.y + lipRound * 0.5 * (sideA ? 1.0 : -1.0)));
  // cleaned glaze is a shade lighter and clearer; near its lip the glaze thins and the dough shows through
  vec3 base = mix(frost, tint, 0.2 * clean);
  base *= mix(vec3(1.0), uDough * 1.6, lipRound * 0.35);
  vec3 dl = diffuseLight(Ng);
  float ndv = max(dot(Ng, V), 0.0);
  // reflectance of sugar glaze head-on is a few percent; at a grazing look it is held under 0.3 so far
  // glaze keeps its zone's colour
  float fr = min(fresnel(0.035, ndv), 0.3);
  // A hint of translucency: light that went into the glaze comes back out coloured, so the glaze keeps
  // its colour in the shade instead of going grey.
  float kw = clamp(dot(Ng, uKeyDir) * 0.5 + 0.5, 0.0, 1.0);
  vec3 sss = base * mix(vec3(1.0), base, 0.6) * (uKeyCol * kw + uFillCol * 0.5) * 0.16;
  vec3 glaze = (base * dl + sss) * (1.0 - fr);
  float occl = ao * 0.55 * (0.4 + 0.6 * uDetail);
  glaze *= 1.0 - occl;

  // Soft shadows under the furniture of the Pass.
  float blob = 0.0;
  for (int i = 0; i < uBlobCount; i++) {
    vec2 bd = (cc - uBlob[i].xy) * m;
    bd.x -= GU * m.x * round(bd.x / (GU * m.x));
    float r = uBlob[i].z;
    blob = max(blob, uBlob[i].w * (1.0 - smoothstep(r * 0.55, r * 1.35, length(bd))));
  }
  glaze *= 1.0 - blob;

  // Gloss: cleaned glaze is a wet mirror of the room (the lamps and the window sharp in it), covered glaze
  // a dull scuffed sheen. That contrast is the reward.
  float rough = mix(0.55, mix(0.18, 0.03, calm), clean * clean);
  float spec = (1.0 - occl) * (1.0 - blob * 0.7);
  // covered glaze is rough and mostly hidden: the room's outline is all it shows; the whole room comes in
  // as the glaze is cleaned (and the many lamps are not paid for under the sprinkles)
  vec3 rdir = reflect(-V, Ng);
  sevenPx = length(fwidth(rdir));
  vec3 envR = envLite(rdir, rough);
  float roomIn = smoothstep(0.35, 0.65, clean);
  if (roomIn > 0.0 && uFullRoom > 0.5) envR = mix(envR, envColorFrom(vWorld, rdir, rough), roomIn);
  glaze += envR * fr * spec;
  glaze += uKeyCol * specTerm(Ng, V, uKeyDir, mix(16.0, 420.0, clean)) * mix(0.06, 0.4, clean) * spec;
  glaze += uKeyCol * specTerm(Ng, V, uKeyDir, 40.0) * 0.06 * clean * spec;
  // the bead's crest: a thin bright line of light along the edge
  glaze += (uKeyCol * 0.35 + envR * 0.3) * bead * spec * (0.5 + 0.5 * fr);

  // ---- sprinkles painted on top ----
  vec3 col = glaze;
  if (cover > 1e-3) col = mix(glaze, candyLight(sprAlbedo, sprN, V, glossA, mix(0.85, 1.0, wA)), cover);

  // Coffee from the mug's drip: one splashed puddle over the tiles it took, wet and glossy, drying to
  // the darker ring a drop leaves at its edge, which fades after it.
  if (uSpillK.z > 0.5) {
    float d = 1e5;
    for (int i = 0; i < 4; i++) {
      if (float(i) >= uSpillK.z) break;
      vec2 q = abs(surfDelta(cc, uSpill[i].xy)) - uSpill[i].zw + 0.85;
      float di = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.85;
      // a smooth union, so neighbouring tiles make one puddle
      float k = 1.2;
      float hh = clamp(0.5 + 0.5 * (di - d) / k, 0.0, 1.0);
      d = mix(di, d, hh) - k * hh * (1.0 - hh);
    }
    vec2 sp = surfDelta(cc, uSpill[0].xy);
    d += (vnoise(sp * 0.9 + uSpillK.w) - 0.5) * 1.1 + (vnoise(sp * 3.1 + uSpillK.w * 1.9) - 0.5) * 0.35;
    float fw = max(length(ex) + length(ey), 0.002);
    float inside = 1.0 - smoothstep(-fw, fw, d);
    // Black diner coffee, read as coffee from across the glaze: its sky reflection is kept low and warm,
    // or at a glancing look the puddle turns the colour of the backdrop.
    vec3 coffee = vec3(0.16, 0.075, 0.03);
    float fc = pow(1.0 - max(dot(N, V), 0.0), 5.0);
    vec3 wetCol = coffee * diffuseLight(N) * 0.9 + envColorFrom(vWorld, reflect(-V, N), 0.0) * vec3(1.0, 0.82, 0.66) * (0.04 + 0.3 * fc)
                + uKeyCol * specTerm(N, V, uKeyDir, 240.0) * 0.6;
    col = mix(col, wetCol, inside * uSpillK.x * 0.94);
    // the ring a drying drop leaves, wide enough to see from a few metres off at a glancing look
    float ring = exp(-pow((d + 0.3) / 0.3, 2.0)) * inside;
    col = mix(col, coffee * diffuseLight(N) * 0.8, ring * uSpillK.y * 0.75);
  }
  col *= shadeAt(vWorld);

  // Stragglers glow (a perk; every tile at Last Call): a golden halo on the glaze about each piece, and
  // the pieces lit from within; from far off, where a pixel is wider than a halo and it would only
  // shimmer, the tile goes golden by how many it has left. Gold reads on every glaze, light or dark.
  if (glows) {
    // (sampled once a pixel, so it is the whole footprint that counts, not the share of it a sample takes)
    float wH = 1.0 - smoothstep(0.25 * HALO_R, 0.75 * HALO_R, pxMaj);
    float halo = wH > 0.0 ? stragglerHalo(cc, m) : 0.0;
    vec3 gold = uStragglerCol * 1.25;
    col = mix(col, gold, halo * wH * (1.0 - cover) * uStraggler.y);
    col = mix(col, gold, sqrt(clamp(fill * 10.0, 0.0, 1.0)) * (1.0 - wH) * uStraggler.z);
    col = mix(col, sprAlbedo * 1.1 + uStragglerCol * 0.3, cover * uStraggler.x);
  }

  // Aim ring on the surface.
  if (uRing.w > 0.0) {
    vec2 rd = (cc - uRing.xy) * m;
    rd.x -= GU * m.x * round(rd.x / (GU * m.x));
    float rl = max(length(rd), 1e-5);
    float dr = abs(rl - uRing.z);
    // How far one pixel step moves across the ring: a line about two pixels wide at any angle.
    vec2 rn = rd / rl;
    float fw = max(abs(dot(rn, ex)) + abs(dot(rn, ey)), 0.002);
    col = mix(col, vec3(1.0), uRing.w * (1.0 - smoothstep(fw * 0.7, fw * 1.4, dr)) * 0.75);
  }

  // Placing: how far the thing being placed reaches, a coloured ring with a faint wash inside.
  if (uRing2.w > 0.0) {
    vec2 rd = surfDelta(cc, uRing2.xy);
    float rl = max(length(rd), 1e-5);
    vec2 rn = rd / rl;
    float fw = max(abs(dot(rn, ex)) + abs(dot(rn, ey)), 0.002);
    float line = 1.0 - smoothstep(fw * 1.2, fw * 2.4, abs(rl - uRing2.z));
    float inside = (1.0 - smoothstep(uRing2.z - fw, uRing2.z, rl)) * 0.16;
    col = mix(col, uRing2Col, uRing2.w * max(line * 0.85, inside));
  }

  // The scraper's blade on the glaze: where it clears, before and while it acts.
  if (uStripDir.z > 0.0) {
    vec2 d = surfDelta(cc, uStrip.xy);
    vec2 f = uStripDir.xy;
    vec2 q = abs(vec2(dot(d, f), f.x * d.y - f.y * d.x)) - uStrip.wz;
    float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
    float fw = max(length(ex) + length(ey), 0.002) * 0.6;
    float edge = 1.0 - smoothstep(fw * 0.7, fw * 1.6, abs(sd));
    float fill = (1.0 - smoothstep(-fw, 0.0, sd)) * (0.12 + 0.16 * uStripDir.w);
    col = mix(col, vec3(1.0), uStripDir.z * max(edge * 0.8, fill));
  }

  // The vac's cone on the glaze: its outline, a faint wash, and while it pulls, arcs drawn in toward the nozzle.
  if (uCone.w > 0.0) {
    vec2 d = surfDelta(cc, uCone.xy);
    vec2 f = uConeDir.xy;
    vec2 q = vec2(dot(d, f), abs(f.x * d.y - f.y * d.x));
    float h = uConeDir.z;
    vec2 e = vec2(cos(h), sin(h));
    float R = uCone.z;
    float r = length(q);
    // distance to the two straight sides, and to the far arc where it is inside the angle
    float t = clamp(dot(q, e), 0.0, R);
    float dSide = length(q - e * t);
    bool within = e.x * q.y - e.y * q.x <= 0.0;
    float dArc = within ? abs(r - R) : 1e3;
    bool inside = within && r <= R && q.x > 0.0;
    float sd = min(dSide, dArc) * (inside ? -1.0 : 1.0);
    float fw = max(length(ex) + length(ey), 0.002) * 0.6;
    float edge = 1.0 - smoothstep(fw * 0.7, fw * 1.6, abs(sd));
    float wash = inside ? 0.09 : 0.0;
    float flow = 0.0;
    if (inside && uConeDir.w > 0.0) {
      // arcs travelling in toward the apex
      float k = fract(r * 2.2 + uTime * uConeDir.w);
      flow = smoothstep(0.0, 0.08, k) * (1.0 - smoothstep(0.1, 0.22, k)) * 0.22 * smoothstep(0.0, 0.6, r);
    }
    col = mix(col, vec3(1.0), uCone.w * max(edge * 0.7, wash + flow));
  }

  // The Fan Remote's swath on the glaze. Before a gust: where it would land, outlined, washed in from
  // where it touches down as far as the fan has come round, with chevrons the way it will run. While
  // one blows: where it is landing, its front, and the ground still ahead of the front.
  if (uGustDir.z > 0.0) {
    vec2 ab = gustFrame(cc);
    float a = ab.x;
    float b = ab.y;
    float L = uGust.w;
    vec2 q = vec2(abs(a - 0.5 * L) - 0.5 * L, abs(b) - uGust.z);
    float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
    float fw = max(length(ex) + length(ey), 0.002) * 0.6;
    float edge = 1.0 - smoothstep(fw * 0.7, fw * 1.6, abs(sd));
    float inside = 1.0 - smoothstep(-fw, 0.0, sd);
    float front = uGustK.x;
    float ahead = front < 0.0 ? 1.0 : smoothstep(front - fw, front + fw, a);
    float washTo = uGustDir.w * L;
    float wash = inside * ahead * 0.16 * (1.0 - smoothstep(washTo - fw, washTo + fw, a));
    // chevrons every 3 m pointing on, drawn only where a pixel is narrow enough to show them
    float cd = abs(fract((a + 0.6 * abs(b)) / 3.0) - 0.5) * 3.0 * 0.857;
    float chev = inside * ahead * (1.0 - smoothstep(0.12, 0.12 + fw * 1.5, cd)) * 0.22 * (1.0 - smoothstep(0.25, 0.6, fw));
    float band = front < 0.0 ? 0.0 : inside * (1.0 - smoothstep(0.4, 1.4, abs(a - front))) * 0.55;
    col = mix(col, vec3(1.0), uGustDir.z * max(max(edge * 0.8, wash + chev), band));
  }

  // The fan's reach round the feet, dashed, when the remote points beyond it (or at no glaze at all).
  if (uGustReach.w > 0.0) {
    vec2 rd = surfDelta(cc, uGustReach.xy);
    float rl = max(length(rd), 1e-5);
    vec2 rn = rd / rl;
    float fw = max(abs(dot(rn, ex)) + abs(dot(rn, ey)), 0.002);
    float line = 1.0 - smoothstep(fw * 1.2, fw * 2.4, abs(rl - uGustReach.z));
    float k = fract(atan(rd.y, rd.x) * uGustReach.z / 1.6);
    float dash = smoothstep(0.0, 0.08, k) * (1.0 - smoothstep(0.55, 0.63, k));
    col = mix(col, vec3(1.0), uGustReach.w * line * dash);
  }

  // A faint dashed guide along the edge of the previous lane, fading away from the player.
  if (uGuideS.x > 0.0) {
    vec2 d = surfDelta(cc, uGuide.xy);
    vec2 f = uGuide.zw;
    float across = f.x * d.y - f.y * d.x;
    float along = dot(d, f);
    vec2 nrm = vec2(-f.y, f.x);
    float fw = max(abs(dot(nrm, ex)) + abs(dot(nrm, ey)), 0.002);
    float line = 1.0 - smoothstep(fw * 0.6, fw * 1.5, abs(across));
    float dash = smoothstep(0.1, 0.16, fract(along / 0.7)) * (1.0 - smoothstep(0.6, 0.66, fract(along / 0.7)));
    float near = 1.0 - smoothstep(8.0, 30.0, length(surfDelta(cc, uGuideS.zw)));
    col = mix(col, vec3(1.0), uGuideS.x * line * dash * near);
  }

  col = applyFog(col, dist);
  fragColor = finalize(col);
}
`;

export interface DonutUniforms {
  [name: string]: IUniform;
}

export function makeDonut(shared: Record<string, IUniform>, tex: WorldTextures, hdr: boolean): { mesh: Mesh; uniforms: DonutUniforms } {
  const zoneShape: Vector4[] = [new Vector4(0.03, 0.01, 0.02, 0.5)];
  const zoneTint: Vector4[] = [new Vector4(1, 1, 1, 1)];
  const zoneFrost: Vector3[] = [new Vector3(1, 1, 1)];
  const zoneCap: Vector2[] = [new Vector2(0, 0)];
  for (const z of ZONES) {
    const tp = TOPPINGS[z.topping];
    const p = paintedShape(tp);
    zoneShape.push(new Vector4(p.a, p.b, p.h, tp.gloss));
    // the frosting and the tint go to the shader as sRGB values: it mixes them so, then decodes (zoneblend.ts)
    const t = srgbOf(z.glazeTint);
    zoneTint.push(new Vector4(t[0], t[1], t[2], tp.variants.length));
    zoneFrost.push(new Vector3(...srgbOf(z.frosting)));
    zoneCap.push(new Vector2(z.blendCap[0], z.blendCap[1]));
  }
  const blobs: Vector4[] = [];
  for (let i = 0; i < BLOB_SLOTS; i++) blobs.push(new Vector4(0, 0, 1, 0));
  const dough = linearRgb('#D9A05B');
  const doughShadow = linearRgb('#B5793A');
  const uniforms: DonutUniforms = {
    ...shared,
    uMask: { value: tex.mask },
    uCandy: { value: tex.candy },
    uCandyFar: { value: new Vector3(...candyFarColour()) },
    uTileLin: { value: tex.tileLin },
    uTileMean: { value: tex.tileMean },
    uDens: { value: tex.density },
    uTileData: { value: tex.tileData },
    uPalette: { value: tex.palette },
    uZoneShape: { value: zoneShape },
    uZoneTint: { value: zoneTint },
    uZoneFrost: { value: zoneFrost },
    uZoneCap: { value: zoneCap },
    uZoneField: { value: tex.zoneField },
    uDensity: { value: DENSITY },
    uCyWrap: { value: CY_WRAP },
    uDough: { value: new Vector3(dough[0], dough[1], dough[2]) },
    uDoughShadow: { value: new Vector3(doughShadow[0], doughShadow[1], doughShadow[2]) },
    uRing: { value: new Vector4(0, 0, 0, 0) },
    uRing2: { value: new Vector4(0, 0, 0, 0) },
    uRing2Col: { value: new Vector3(1, 1, 1) },
    uStrip: { value: new Vector4(0, 0, 0.5, 0.06) },
    uStripDir: { value: new Vector4(1, 0, 0, 0) },
    uGuide: { value: new Vector4(0, 0, 1, 0) },
    uGuideS: { value: new Vector4(0, 0, 0, 0) },
    uCone: { value: new Vector4(0, 0, 1, 0) },
    uConeDir: { value: new Vector4(1, 0, 0.3, 0) },
    uGustReach: { value: new Vector4(0, 0, 20, 0) },
    uBlob: { value: blobs },
    uBlobCount: { value: 0 },
    uSpill: { value: [0, 1, 2, 3].map(() => new Vector4(0, 0, 1, 1)) },
    uSpillK: { value: new Vector4(0, 0, 0, 0) },
    uDetail: { value: 1 },
    uAniso: { value: 3 },
  };
  const material = new RawShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms,
    defines: hdr ? { HDR_TARGET: 1 } : {},
  });
  const mesh = new Mesh(buildDonutGeometry(), material);
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = 1;
  return { mesh, uniforms };
}
