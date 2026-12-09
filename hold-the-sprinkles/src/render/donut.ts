// The donut itself: one mesh (512 x 128 quads over the frosting, one per tile,
// plus the underside) and the frosting shader.
//
// The shader is what keeps the picture honest at every distance. It reads the
// simulation's own sprinkle bits (the mask texture) and draws, per pixel:
//   - under instanced tiles: only the glaze and the contact shadows of the
//     sprinkles the geometry pass will draw on top;
//   - close but beyond the instanced range: each sprinkle as a painted piece,
//     at the same place, angle and colour as its geometry would have;
//   - farther: the mean colour at the density the cell bits give;
//   - far: the same from the per-tile counts.
// A removed sprinkle disappears from all four at once.

import { BufferAttribute, BufferGeometry, GLSL3, Mesh, RawShaderMaterial, Sphere, Vector3, Vector4, type IUniform } from 'three';
import { TOPPINGS } from '../content/toppings.ts';
import { ZONES } from '../content/zones.ts';
import { TAU } from '../sim/dmath.ts';
import { DENSITY, DV, GU, GV, R_MAJOR, R_TUBE } from '../sim/geom.ts';
import { linearRgb } from './build.ts';
import { HASH, HEADER, LIGHTING, TORUS } from './glsl.ts';
import { paintedShape } from './shapes.ts';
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
in vec2 vCell;
in vec3 vWorld;
out vec4 fragColor;

uniform highp usampler2D uMask;
uniform sampler2D uTileLin;
uniform sampler2D uTileData;
uniform sampler2D uPalette;
uniform vec4 uZoneShape[11];   // painted piece: half-length, radius, height (metres), gloss
uniform vec4 uZoneTint[11];    // colour of the cleaned glaze's sheen, variant count in w
uniform float uDensity;        // sprinkles per square metre on an untouched donut
uniform float uCyWrap;
uniform vec3 uDough;
uniform vec3 uDoughShadow;
uniform vec4 uRing;            // aim ring: cell x, cell y, radius in metres, strength
uniform vec4 uBlob[8];         // soft shadows under props: cell x, cell y, radius in metres, strength
uniform int uBlobCount;
uniform float uDetail;         // 1 = full contact shadows, 0 = cheapest

uint maskAt(int cxi, int cyi) {
  return texelFetch(uMask, ivec2(cxi & 4095, cyi), 0).r;
}

vec3 variantColor(uint zone, uint roll) {
  uint n = uint(uZoneTint[zone].w + 0.5);
  return texelFetch(uPalette, ivec2(int((roll * n) >> 8u), int(zone)), 0).rgb;
}

void main() {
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
    vec3 base = mix(uDoughShadow, uDough, 0.35 + 0.65 * grain);
    float under = exp(lip * 0.35);                                // shadow of the glaze lip
    base *= 1.0 - 0.38 * under;
    vec3 col = base * diffuseLight(N);
    col = applyFog(col, dist);
    fragColor = finalize(col);
    return;
  }

  vec2 cc = vec2(cx, onGrid ? cy : (sideA ? GV - 0.001 : 0.0));
  // Zone colour, with a wobble so that the boundaries between whole tiles look organic.
  vec2 wob = (vec2(vnoise(cc * 0.13), vnoise(cc * 0.13 + 40.0)) - 0.5) * 10.0;
  vec4 tl = texture(uTileLin, (cc + wob) / vec2(GU, GV));
  vec3 frost = tl.rgb;
  float tileFill = texture(uTileLin, cc / vec2(GU, GV)).a;

  ivec2 tij = ivec2((int(cc.x) >> 3) & 511, int(cc.y) >> 3);
  vec4 td = texelFetch(uTileData, tij, 0);
  uint zone = uint(td.r * 255.0 + 0.5);
  uint flags = uint(td.g * 255.0 + 0.5);
  bool instanced = (flags & 1u) != 0u;
  vec4 shp = uZoneShape[zone];
  float aLen = shp.x;
  float bRad = shp.y;
  float hgt = shp.z;

  // ---- how much ground one pixel covers ----
  float fx = length(dFdx(vCell) * m);
  float fy = length(dFdy(vCell) * m);
  float pxMin = min(fx, fy);
  float sinE = clamp(dot(V, N), 0.02, 1.0);
  float cotE = min(sqrt(1.0 - sinE * sinE) / sinE, 14.0);
  vec2 toCam2 = vec2(dot(V, Tu), dot(V, Tv));
  toCam2 /= max(length(toCam2), 1e-4);

  // Detail bands: wA = pieces drawn one by one; wC = density from tile counts.
  float wA = onGrid ? 1.0 - smoothstep(0.016, 0.034, pxMin) : 0.0;
  float wC = smoothstep(0.12, 0.3, pxMin);

  float coverA = 0.0;
  vec3 colA = vec3(0.0);
  vec3 nA = N;
  float glossA = shp.w;
  float ao = 0.0;
  float near9 = 0.0;

  if (wA > 0.0) {
    // The nine sub-cells around the point on the ground: contact shadow, and the piece lying here if any.
    vec2 s4 = cc * 4.0;
    ivec2 sbase = ivec2(floor(s4));
    float best = 1e3;
    uint bestH = 0u;
    vec2 bestQ = vec2(0.0);
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        ivec2 sc = sbase + ivec2(i, j);
        int cyi = sc.y >> 2;
        if (cyi < 0 || cyi >= 1024) continue;
        int cxi = sc.x >> 2;
        uint slot = uint((sc.y & 3) * 4 + (sc.x & 3));
        if (((maskAt(cxi, cyi) >> slot) & 1u) == 0u) continue;
        near9 += 1.0;
        uint cell = (uint(cyi) << 12u) | uint(cxi & 4095);
        uint h = slotHash(cell, slot);
        vec2 d = (cc - (vec2(float(cxi), float(cyi)) + slotPos(slot, h))) * m;
        float rot = slotRot(h);
        vec2 ax = vec2(cos(rot), sin(rot));
        vec2 q = d - ax * clamp(dot(d, ax), -aLen, aLen);
        float dd = length(q) - bRad;
        if (dd < best) { best = dd; bestH = h; bestQ = q; }
      }
    }
    ao = near9 > 0.0 ? 1.0 - smoothstep(-0.004, 0.03, best) : 0.0;
    if (!instanced) {
      if (best < pxMin) {
        coverA = clamp(0.5 - best / max(pxMin, 1e-4), 0.0, 1.0);
        colA = variantColor(zone, slotRoll(bestH));
        float k = clamp(-best / bRad, 0.0, 1.0);
        nA = normalize(N * (0.45 + k) + (Tu * bestQ.x + Tv * bestQ.y) / bRad * 0.85);
      }
      // Pieces have height: at a low angle the ones nearer the camera hide the ground behind them.
      float sweep = hgt * cotE;
      int K = int(clamp(ceil(sweep / 0.04), 0.0, 4.0));
      for (int k = K; k >= 1; k--) {
        float f = (float(k) - 0.5) / float(K);
        vec2 pc = cc + toCam2 * (sweep * f) / m;
        ivec2 sc = ivec2(floor(pc * 4.0));
        int cyi = sc.y >> 2;
        if (cyi < 0 || cyi >= 1024) continue;
        int cxi = sc.x >> 2;
        uint slot = uint((sc.y & 3) * 4 + (sc.x & 3));
        if (((maskAt(cxi, cyi) >> slot) & 1u) == 0u) continue;
        uint cell = (uint(cyi) << 12u) | uint(cxi & 4095);
        uint h = slotHash(cell, slot);
        vec2 d = (pc - (vec2(float(cxi), float(cyi)) + slotPos(slot, h))) * m;
        float rot = slotRot(h);
        vec2 ax = vec2(cos(rot), sin(rot));
        vec2 q = d - ax * clamp(dot(d, ax), -aLen, aLen);
        float rz = bRad * (0.55 + 0.75 * sqrt(max(0.0, 1.0 - (2.0 * f - 1.0) * (2.0 * f - 1.0))));
        if (length(q) < rz) {
          coverA = 1.0;
          colA = variantColor(zone, slotRoll(h));
          nA = normalize(N + (Tu * toCam2.x + Tv * toCam2.y) * 0.5 + (Tu * q.x + Tv * q.y) / bRad * 0.4);
          break;
        }
      }
    }
  }

  // ---- mean coverage where pieces are too small to draw one by one ----
  float coverM = 0.0;
  float fillM = tileFill;
  if (wA < 1.0 && onGrid) {
    float nPerM2 = tileFill * uDensity;
    if (wC < 1.0) {
      vec2 cf = cc - 0.5;
      ivec2 c0 = ivec2(floor(cf));
      vec2 w = fract(cf);
      int y0 = clamp(c0.y, 0, 1023);
      int y1 = clamp(c0.y + 1, 0, 1023);
      float f00 = float(popcount16(maskAt(c0.x, y0)));
      float f10 = float(popcount16(maskAt(c0.x + 1, y0)));
      float f01 = float(popcount16(maskAt(c0.x, y1)));
      float f11 = float(popcount16(maskAt(c0.x + 1, y1)));
      float cnt = mix(mix(f00, f10, w.x), mix(f01, f11, w.x), w.y);
      float nCell = cnt / (m.x * m.y);
      nPerM2 = mix(nCell, nPerM2, wC);
    }
    fillM = clamp(nPerM2 / uDensity, 0.0, 1.0);
    float foot = 4.0 * aLen * bRad + PI * bRad * bRad;
    float side = hgt * (1.27 * aLen + 2.0 * bRad) * 0.62;
    coverM = instanced ? 0.0 : 1.0 - exp(-nPerM2 * (foot + side * cotE));
  }
  vec3 colM = texelFetch(uPalette, ivec2(7, int(zone)), 0).rgb;

  float cover = mix(coverM, coverA, wA);
  vec3 sprAlbedo = cover > 1e-4 ? (colM * coverM * (1.0 - wA) + colA * coverA * wA) / cover : colM;
  vec3 sprN = normalize(mix(N, nA, wA));

  // ---- the glaze ----
  float fill = mix(fillM, clamp(near9 / 4.2, 0.0, 1.0), wA);
  float clean = onGrid ? 1.0 - fill : 1.0;
  // A slow swell on the surface so reflections move; busier where sprinkles sit in it.
  vec2 wv = vec2(vnoise(cc * 0.31) - 0.5, vnoise(cc * 0.31 + 19.0) - 0.5) * 0.05
          + vec2(vnoise(cc * 1.7) - 0.5, vnoise(cc * 1.7 + 31.0) - 0.5) * 0.03 * (1.0 - clean) * uDetail;
  float lipRound = onGrid ? 0.0 : exp(-lip * 0.5);                 // the glaze rolls over at its lip
  vec3 Ng = normalize(N + Tu * wv.x + Tv * (wv.y + lipRound * 0.5 * (sideA ? 1.0 : -1.0)));
  vec3 tint = uZoneTint[zone].rgb;
  vec3 base = mix(frost, tint, 0.22 * clean);
  vec3 dl = diffuseLight(Ng);
  float ndl = max(dot(Ng, uKeyDir), 0.0);
  // A hint of translucency: the glaze keeps its colour in the shade instead of going grey.
  vec3 glaze = base * dl + base * base * (1.0 - ndl) * 0.22;
  glaze *= 1.0 - ao * 0.5 * (0.4 + 0.6 * uDetail);

  // Soft shadows under the furniture of the Pass.
  float blob = 0.0;
  for (int i = 0; i < uBlobCount; i++) {
    vec2 bd = (cc - uBlob[i].xy) * m;
    bd.x -= GU * m.x * round(bd.x / (GU * m.x));
    float r = uBlob[i].z;
    blob = max(blob, uBlob[i].w * (1.0 - smoothstep(r * 0.55, r * 1.35, length(bd))));
  }
  glaze *= 1.0 - blob;

  float ndv = max(dot(Ng, V), 0.0);
  float fres = 0.045 + 0.955 * pow(1.0 - ndv, 5.0);
  float gloss = mix(0.22, 1.0, clean) * (1.0 - blob * 0.7);
  vec3 refl = envColor(reflect(-V, Ng));
  glaze += refl * fres * gloss * (1.0 - ao);
  glaze += uKeyCol * specTerm(Ng, V, uKeyDir, mix(24.0, 180.0, clean)) * gloss * 0.35 * (1.0 - ao);

  // ---- sprinkles painted on top ----
  vec3 spr = sprAlbedo * diffuseLight(sprN);
  spr += uKeyCol * specTerm(sprN, V, uKeyDir, 60.0) * glossA * 0.25 * wA;
  spr += envColor(reflect(-V, sprN)) * (0.04 + 0.5 * pow(1.0 - max(dot(sprN, V), 0.0), 5.0)) * glossA * 0.5;
  vec3 col = mix(glaze, spr, cover);

  // Aim ring on the surface.
  if (uRing.w > 0.0) {
    vec2 rd = (cc - uRing.xy) * m;
    rd.x -= GU * m.x * round(rd.x / (GU * m.x));
    float dr = abs(length(rd) - uRing.z);
    float wline = max(pxMin * 1.3, 0.004);
    col = mix(col, vec3(1.0), uRing.w * (1.0 - smoothstep(wline * 0.5, wline, dr)) * 0.75);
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
  for (const z of ZONES) {
    const tp = TOPPINGS[z.topping];
    const p = paintedShape(tp);
    zoneShape.push(new Vector4(p.a, p.b, p.h, tp.gloss));
    const t = linearRgb(z.glazeTint);
    zoneTint.push(new Vector4(t[0], t[1], t[2], tp.variants.length));
  }
  const blobs: Vector4[] = [];
  for (let i = 0; i < 8; i++) blobs.push(new Vector4(0, 0, 1, 0));
  const dough = linearRgb('#D9A05B');
  const doughShadow = linearRgb('#B5793A');
  const uniforms: DonutUniforms = {
    ...shared,
    uMask: { value: tex.mask },
    uTileLin: { value: tex.tileLin },
    uTileData: { value: tex.tileData },
    uPalette: { value: tex.palette },
    uZoneShape: { value: zoneShape },
    uZoneTint: { value: zoneTint },
    uDensity: { value: DENSITY },
    uCyWrap: { value: CY_WRAP },
    uDough: { value: new Vector3(dough[0], dough[1], dough[2]) },
    uDoughShadow: { value: new Vector3(doughShadow[0], doughShadow[1], doughShadow[2]) },
    uRing: { value: new Vector4(0, 0, 0, 0) },
    uBlob: { value: blobs },
    uBlobCount: { value: 0 },
    uDetail: { value: 1 },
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
