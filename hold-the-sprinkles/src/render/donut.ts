// The donut itself: one mesh (512 x 128 quads over the frosting, one per tile,
// plus the underside) and the frosting shader.
//
// The shader is what keeps the picture honest at every distance. It reads the
// simulation's own sprinkle bits (the mask texture) and draws, per pixel:
//   - near the camera: only the glaze and the contact shadows of the sprinkles
//     the geometry pass will draw on top; in the band where the near field
//     hands over (FIELD_FADE), the pieces past their turn, as below;
//   - close but beyond the near field: each sprinkle as a painted piece,
//     at the same place, angle and colour as its geometry would have, with up
//     to four samples along the long side of the pixel's footprint;
//   - farther: the pieces' mean colour at the density the cell bits give, read
//     from a mip-mapped texture of each cell's pieces (count and colour sum),
//     so the hardware averages exactly the pieces under each pixel.
// A removed sprinkle disappears from all three at once. A piece of popping
// candy is painted in its own colour (the candy texture says which slot it is).

import { BufferAttribute, BufferGeometry, DataTexture, DataUtils, GLSL3, Group, HalfFloatType, LinearFilter, Mesh, RGBAFormat, RawShaderMaterial, Sphere, Vector2, Vector3, Vector4, type IUniform } from 'three';
import { TOPPINGS } from '../content/toppings.ts';
import { ZONES } from '../content/zones.ts';
import { TAU } from '../sim/dmath.ts';
import { DENSITY, DV, GU, GV, R_MAJOR, R_TUBE, V_MAX } from '../sim/geom.ts';
import { linearRgb } from './build.ts';
import { FEEDBACK_CAPS } from '../content/feedback.ts';
import { FIELD_FADE, GUST, HASH, HEADER, LIGHTING, SHEEN, TORUS } from './glsl.ts';
import { PATTERNS, PATTERN_GLSL, PATTERN_STEP, patternCover } from './pattern.ts';
import { TONE } from './tone.ts';
import { RING_NOISE, RING_NOISE_GLSL } from './ringnoise.ts';
import { FAR_DEPTHS, FAR_ELEVATIONS, candyFarColour, farLookOf, paintedShape } from './shapes.ts';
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

/**
 * The donut is drawn in this many sectors round the ring, each left out while it is out of view, and of each only the rows
 * that face the eye (rowsFacing): whole, its 155,648 triangles were drawn at every glance at the glaze underfoot, most of
 * them turned away or behind the player (job M7-12). The corners and the triangles are the same ones.
 */
export const SECTORS = 16;
export const DONUT_ROWS = MESH_V + UNDER_ROWS;
const SECTOR_COLS = MESH_U / SECTORS;

/**
 * The row (and how far through it) at an angle v round the tube, from -PI to PI. A sector's rows are counted from the middle of
 * the underside, which hardly ever faces an eye, so that those that do are one run of them: UNDER_ROWS / 2 rows of dough,
 * the frosting's, and the rest of the dough's.
 */
function rowAt(v: number): number {
  const dough = Math.PI - V_MAX;
  if (v < -V_MAX) return ((v + Math.PI) / dough) * (UNDER_ROWS / 2);
  if (v > V_MAX) return UNDER_ROWS / 2 + MESH_V + ((v - V_MAX) / dough) * (UNDER_ROWS / 2);
  return UNDER_ROWS / 2 + ((v + V_MAX) / (2 * V_MAX)) * MESH_V;
}

/**
 * The rows of a sector with any triangle that faces an eye at (x, y, z): from out[0] up to out[1], none when they are equal.
 * In the slice of the tube at a column the eye's shadow is `far` from the tube's axis, at angle `v0` round it, and the tube
 * faces it for acos(R_TUBE / far) to either side. With enough to spare for a slice being half a column off, and for the
 * triangles being flat. (Some 250 columns a frame: a square root of a sum, not Math.hypot, whose numbers all go through the
 * heap: 7 KB a frame, D482.)
 */
export function rowsFacing(sector: number, x: number, y: number, z: number, out: [number, number]): void {
  out[0] = DONUT_ROWS;
  out[1] = 0;
  const off = (Math.sqrt(x * x + z * z) * Math.PI) / MESH_U;
  for (let i = sector * SECTOR_COLS; i < (sector + 1) * SECTOR_COLS; i++) {
    const u = ((i + 0.5) / MESH_U) * TAU;
    const r = x * Math.cos(u) + z * Math.sin(u) - R_MAJOR;
    const far = Math.sqrt(r * r + y * y) + off;
    if (far <= R_TUBE) continue;
    const v0 = Math.atan2(r, y);
    const h = Math.acos(R_TUBE / far) + off / R_TUBE + 0.04;
    if (v0 - h < -Math.PI || v0 + h > Math.PI) {
      // over the row where the count starts again: all of them
      out[0] = 0;
      out[1] = DONUT_ROWS;
      return;
    }
    out[0] = Math.min(out[0], Math.floor(rowAt(v0 - h)));
    out[1] = Math.max(out[1], Math.ceil(rowAt(v0 + h)));
  }
  if (out[1] < out[0]) out[1] = out[0];
}

export function buildDonutGeometry(): BufferGeometry[] {
  const rows = DONUT_ROWS;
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
  const corners = new BufferAttribute(cell, 2);
  const wide = SECTOR_COLS;
  // from the middle of a sector (on the tube's axis) its farthest corners are the ends of its arc round the outside
  const out = R_MAJOR + R_TUBE;
  const reach = Math.hypot(out * Math.cos(Math.PI / SECTORS) - R_MAJOR, out * Math.sin(Math.PI / SECTORS)) + 1;
  return Array.from({ length: SECTORS }, (_, k) => {
    const idx = new Uint32Array(wide * rows * 6);
    let n = 0;
    for (let row = 0; row < rows; row++) {
      const j = (row + MESH_V + UNDER_ROWS / 2) % rows;
      for (let i = k * wide; i < (k + 1) * wide; i++) {
        const a = j * (cols + 1) + i; // (i, j)
        const b = a + 1; // (i+1, j)
        const c = a + cols + 1; // (i, j+1)
        const d = c + 1; // (i+1, j+1)
        // Two triangles split along the b-c diagonal; the instance shader assumes this split.
        idx[n++] = a;
        idx[n++] = b;
        idx[n++] = c;
        idx[n++] = d;
        idx[n++] = c;
        idx[n++] = b;
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('aCell', corners);
    g.setIndex(new BufferAttribute(idx, 1));
    const u = ((k + 0.5) / SECTORS) * TAU;
    g.boundingSphere = new Sphere(new Vector3(R_MAJOR * Math.cos(u), 0, R_MAJOR * Math.sin(u)), reach);
    return g;
  });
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
${SHEEN}
${FIELD_FADE}
in vec2 vCell;
in vec3 vWorld;
out vec4 fragColor;

uniform highp usampler2D uMask;
uniform highp usampler2D uCandy;   // 1 + the slot of the cell's piece of popping candy, 0 for none
uniform vec3 uCandyFar;            // the colour a piece of popping candy is painted in
uniform sampler2D uTileLin;
uniform sampler2D uPieces;     // per cell: the colour sum of its pieces over 16 (sRGB-coded), and their count over 16 (worldtex.ts)
uniform sampler2D uTileData;
uniform sampler2D uPalette;
uniform sampler2D uZoneField;  // the zones blended across their boundaries (zoneblend.ts)
uniform vec4 uZoneShape[11];   // painted piece: half-length, radius, height (metres), gloss
uniform vec4 uZoneFar[11];     // far pieces: outline from above (m^2)
uniform sampler2D uSeen;       // far pieces seen at FAR_ELEVATIONS past FAR_DEPTHS of pieces (shapes.ts seenTable): a block of rows
                               // a zone, a row an elevation, a texel a depth, in three parts: share of tops, the tops' normal (toward
                               // the eye, up), the sides' (toward the eye; across, up), contact shading (tops, sides); the spread of
                               // the tops' and the sides' normals, and the ground a piece hides (m^2, the same at every depth)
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
uniform vec4 uTrail[${FEEDBACK_CAPS.trailPoints}];   // the glossy trail (trail.ts): per point its centre (cell x, y), radius (metres) and when it was laid
uniform vec4 uTrailK;          // the trail's clock now, how long a point stays wet, how many points, how strong
uniform vec4 uTrailB;          // a circle round all of them: centre (cell x, y), radius (metres)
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

${RING_NOISE_GLSL}
${PATTERN_GLSL}
${ZONE_BLEND_GLSL}
const float PATTERN_COVER[${PATTERNS.length}] = float[${PATTERNS.length}](${PATTERNS.map((_, i) => patternCover(i).toFixed(4)).join(', ')});

// How near a piece lying at c (metres from a pixel's ground point), along ax with half-length a, comes to the
// strip toward the eye from that point, t (unit) times [0, L]: x the distance, y how far along the strip it
// comes closest (0..1), zw the point of the strip there, from the piece's middle (for its pattern and its side).
vec4 stripHit(vec2 c, vec2 ax, float a, vec2 t, float L) {
  vec2 n = vec2(-t.y, t.x);
  vec2 e1 = c - ax * a;
  vec2 e2 = c + ax * a;
  float a1 = dot(e1, n);
  float a2 = dot(e2, n);
  float l1 = dot(e1, t);
  float l2 = dot(e2, t);
  float best = 1e3;
  float f = 0.0;
  vec2 p = vec2(0.0);
  if (a1 * a2 <= 0.0 && a1 != a2) {
    // the piece's axis crosses the line of the strip
    float s = a1 / (a1 - a2);
    float l = mix(l1, l2, s);
    // (on the axis itself: the side of the piece seen is the one the strip runs past its middle on)
    if (l >= 0.0 && l <= L) return vec4(0.0, l / L, t * l - c - n * (sign(dot(c, n)) * 1e-4));
  }
  // the piece's ends to the strip
  float c1 = clamp(l1, 0.0, L);
  float d1 = length(e1 - t * c1);
  if (d1 < best) { best = d1; f = c1; p = t * c1 - c; }
  float c2 = clamp(l2, 0.0, L);
  float d2 = length(e2 - t * c2);
  if (d2 < best) { best = d2; f = c2; p = t * c2 - c; }
  // the strip's ends to the piece
  vec2 q0 = -c;
  float d3 = length(q0 - ax * clamp(dot(q0, ax), -a, a));
  if (d3 < best) { best = d3; f = 0.0; p = q0; }
  vec2 q1 = t * L - c;
  float d4 = length(q1 - ax * clamp(dot(q1, ax), -a, a));
  if (d4 < best) { best = d4; f = L; p = q1; }
  return vec4(best, f / L, p);
}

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

// How worked the glaze looks with this share of an untouched donut's sprinkles left on it (VER-067).
const float WORKED_K = 46.0;
float worked(float share) { return 1.0 - exp(-WORKED_K * share); }

// Pieces laid over the glaze. Drawn straight to the screen (Low; no post pass), the near field's pieces are
// smoothed into the glaze by the multisampling, which averages what goes on the screen and not light: a
// pixel half covered by a dark piece, or by a piece lit on top and shaded at its side, is darker than half
// its light, and a highlight on a piece is held at white before it is shared out. There the frosting's
// pieces, painted or averaged, are laid over the glaze the same way, each part of them (top, sides) by
// itself, or the far field would be a shade lighter than the near field it goes on from. Into the post
// pass's target the samples are averaged in light, and so is this.
bool screenMix() {
#ifdef HDR_TARGET
  return false;
#else
  return uPost < 0.5;
#endif
}
vec3 encodeS(vec3 c) { return displayColour(c, uExposure, uBrightness); }
// what displayColour turns into e (the shoulder's slight desaturation of highlights left out)
vec3 decodeS(vec3 e) {
  vec3 c = mix(e / 12.92, power((e + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), e)) / max(uBrightness, 1e-3);
  float p = max(c.r, max(c.g, c.b));
  const float start = ${TONE.start.toFixed(4)};
  if (p > start) {
    float d = 1.0 - start;
    c *= (start - d + d * d / max(1.0 - p, 1e-3)) / p;
  }
  // the toe, TOE (0.5 t + t^2 - 0.5 t^3) for t = x / TOE: undone by a few steps of Newton's
  for (int i = 0; i < 3; i++) {
    float y = c[i];
    if (y >= TOE) continue;
    float t = y / TOE;
    for (int k = 0; k < 4; k++) t -= (TOE * (0.5 * t + t * t - 0.5 * t * t * t) - y) / (TOE * (0.5 + 2.0 * t - 1.5 * t * t));
    c[i] = max(t, 0.0) * TOE;
  }
  return c / max(uExposure, 1e-3);
}
// Pieces of albedo c as they go on the screen, part by part (shares s: top, side A, side B), averaged.
vec3 litEnc(vec3 c, vec3 s, vec3 kdT, vec3 kbT, vec3 ksT, vec3 kdA, vec3 kbA, vec3 ksA, vec3 kdB, vec3 kbB, vec3 ksB) {
  return encodeS(c * kdT + c * c * kbT + ksT) * s.x + encodeS(c * kdA + c * c * kbA + ksA) * s.y + encodeS(c * kdB + c * c * kbB + ksB) * s.z;
}
// (sprEnc: the pieces as they go on the screen, encodeS'd part by part and averaged, when screenMix)
// (single: the share of the cover made of pieces smaller than the pixel, each of the four samples a pixel
// falling on its own piece or on glaze; what the screen then shows, averaged in light over many pixels, lies
// a quarter of the way from the samples' screen mean back toward their mean in light. A painted piece wider
// than the pixel covers its samples together: only its edge is mixed on the screen.)
vec3 overGlaze(vec3 glaze, vec3 spr, vec3 sprEnc, float cover, float single) {
  vec3 lin = mix(glaze, spr, cover);
  if (screenMix()) return mix(decodeS(mix(encodeS(glaze), sprEnc, cover)), lin, 0.25 * single);
  return lin;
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
  // (this and every other noise here that runs round the ring closes where the ring does: ringnoise.ts)
  float dripA = ringNoise(cx, RN_DRIP, 3.7) * 0.6 + ringNoise(cx, RN_RIPPLE, 9.1) * 0.4;
  float tongueA = max(0.0, ringNoise(cx, RN_TONGUE, 17.0) - 0.52) / 0.48;
  float dripB = ringNoise(cx, RN_DRIP, 43.7) * 0.6 + ringNoise(cx, RN_RIPPLE, 59.1) * 0.4;
  float tongueB = max(0.0, ringNoise(cx, RN_TONGUE, 77.0) - 0.52) / 0.48;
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
    float grain = ringNoise(cx, RN_GRAIN, cy * 1.5) * 0.6 + ringNoise(cx, RN_CRUMB, cy * 5.1) * 0.4;
    // the crumb: open pores, darker inside, and a faint sheen of fried crust between them
    float pore = smoothstep(0.62, 0.8, ringNoise(cx, RN_PORE, cy * 11.0)) * uDetail;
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
  // The pieces under this pixel, where they are too far off to draw one by one: the hardware averages the
  // cells over exactly this pixel's footprint, so this is how many there are per cell and their mean colour.
  vec4 pcs = textureGrad(uPieces, cc * inv, gx * inv, gy * inv);
  float dens = pcs.a * 16.0;
  vec3 colM = pcs.rgb / max(pcs.a, 1e-4);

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
  float cotE = sqrt(1.0 - sinE * sinE) / sinE;
  vec2 toCam2 = vec2(dot(V, Tu), dot(V, Tv));
  toCam2 /= max(length(toCam2), 1e-4);
  vec3 eyeH = Tu * toCam2.x + Tv * toCam2.y;   // along the glaze toward the eye, and across that
  vec3 acrossH = cross(N, eyeH);

  // Pieces are drawn one by one only while the footprint, cut into up to uAniso
  // samples along its long side, stays under about a piece's width. Past that the
  // filtered density takes over; both read the same bits, so nothing pops.
  float nS = clamp(ceil(pxMaj / pxMin - 0.25), 1.0, uAniso);
  float pxEff = max(pxMaj / nS, pxMin);
  float pr = min(bRad, 0.01);
  float wA = onGrid ? 1.0 - smoothstep(1.6 * pr, 3.4 * pr, pxEff) : 0.0;

  float coverA = 0.0;
  vec3 colA = vec3(0.0);
  vec3 seenA = vec3(0.0);   // of what the painted pieces show here: their tops, and their sides to either hand
  float glossA = shp.w;
  float ao = 0.0;
  float near9 = 0.0;

  // The hand-over (FIELD_FADE): well inside the band every piece about this pixel is the near field's, well
  // past it every one is ours, and between each piece is checked by its turn. (The margins cover the
  // sub-cells searched and the look toward the camera for pieces standing up in front.)
  float dPix = fieldDist(cc);
  bool allNear = dPix < uFieldAt.z - 0.3;
  bool handing = !allNear && dPix < uFieldAt.w + 0.5;
  // the share of the pieces round this pixel that the frosting draws, for the mean
  float tPix = fieldFade(cc);

  if (wA > 0.0) {
    int ns = int(nS);
    vec3 colSum = vec3(0.0);
    for (int k = 0; k < 4; k++) {
      if (k >= ns) break;
      vec2 pc = cc + major * (pxMaj * ((float(k) + 0.5) / nS - 0.5)) / m;
      // The nine sub-cells around the sample: contact shadow, and the piece lying here if any.
      ivec2 sbase = ivec2(floor(pc * 4.0));
      float best = 1e3;
      float shadow = 1e3;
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
          vec2 at = vec2(float(cxi), float(cyi)) + slotPos(slot, h);
          vec2 d = (pc - at) * m;
          float rot = slotRot(h);
          vec2 ax = vec2(cos(rot), sin(rot));
          vec2 q = d - ax * clamp(dot(d, ax), -aLen, aLen);
          float dd = length(q) - bRad;
          shadow = min(shadow, dd);
          if (handing && fadeTurn(hash32(h ^ 0x68bc21ebu)) >= fieldFade(at) + 0.002) continue;   // the near field draws it
          if (dd < best) { best = dd; bestH = h; bestQ = q; bestD = d; bestAx = ax; bestCS = ivec3(cxi, cyi, int(slot)); }
        }
      }
      near9 += 9.0 * wOcc / max(wAll, 1e-4);
      // (the contact shadow is the nearest piece's, whoever draws it: the near field's pieces cast none on the glaze)
      ao += found > 0.0 ? 1.0 - smoothstep(-0.004, 0.03, shadow) : 0.0;
      if (allNear) continue;
      float cov = 0.0;
      vec3 col = vec3(0.0);
      vec3 part = vec3(1.0, 0.0, 0.0);
      if (best < pxEff) {
        cov = clamp(0.5 - best / pxEff, 0.0, 1.0);
        col = isCandy(bestCS.x, bestCS.y, uint(bestCS.z)) ? uCandyFar : variantColor(zone, slotRoll(bestH), bestD, bestAx, span, pxEff);
      }
      // Pieces have height: at a low angle the ones nearer the camera hide the ground behind them, over
      // sweep = h cot E toward the eye. Each piece of the sub-cells that strip crosses, a sub-cell a step, and
      // of the sub-cell beside each on the side the strip runs nearer, is tested against the whole strip
      // (stripHit), the nearest the eye first: tested only at points, or only in the sub-cell under each,
      // the painted pieces hid a third less of the ground at a low angle than the models do.
      float sweep = hgt * cotE;
      if (sweep > 1e-4) {
        float stepM = 0.25 * min(m.x, m.y);
        int K = int(clamp(ceil(sweep / stepM), 1.0, 6.0));
        // beside the strip: across whichever axis of the grid it runs less along
        bool acrossU = abs(toCam2.x) < abs(toCam2.y);
        ivec2 lastA = ivec2(-99999);
        ivec2 lastB = ivec2(-99999);
        bool hit = false;
        for (int kk = 6; kk >= 0; kk--) {
          if (kk > K || hit) continue;
          vec2 qc = pc + toCam2 * (sweep * float(kk) / float(K)) / m;
          vec2 q4 = qc * 4.0;
          ivec2 sa = ivec2(floor(q4));
          vec2 fr = fract(q4);
          ivec2 sb = sa + (acrossU ? ivec2(fr.x < 0.5 ? -1 : 1, 0) : ivec2(0, fr.y < 0.5 ? -1 : 1));
          for (int t = 0; t < 2; t++) {
            ivec2 sc = t == 0 ? sa : sb;
            if (sc == lastA || sc == lastB) continue;
            int cyi = sc.y >> 2;
            if (cyi < 0 || cyi >= 1024) continue;
            int cxi = sc.x >> 2;
            uint slot = uint((sc.y & 3) * 4 + (sc.x & 3));
            if (((maskAt(cxi, cyi) >> slot) & 1u) == 0u) continue;
            if (cov > 0.0 && ivec3(cxi, cyi, int(slot)) == bestCS) continue;   // the piece lying here shows its top
            uint cell = (uint(cyi) << 12u) | uint(cxi & 4095);
            uint h = slotHash(cell, slot);
            vec2 at = vec2(float(cxi), float(cyi)) + slotPos(slot, h);
            if (handing && fadeTurn(hash32(h ^ 0x68bc21ebu)) >= fieldFade(at) + 0.002) continue;
            float rot = slotRot(h);
            vec2 ax = vec2(cos(rot), sin(rot));
            vec4 sh = stripHit((at - pc) * m, ax, aLen, toCam2, sweep);
            float rz = bRad * (0.55 + 0.75 * sqrt(max(0.0, 1.0 - (2.0 * sh.y - 1.0) * (2.0 * sh.y - 1.0))));
            if (sh.x < rz) {
              cov = 1.0;
              col = isCandy(cxi, cyi, slot) ? uCandyFar : variantColor(zone, slotRoll(h), sh.zw, ax, span, pxEff);
              vec2 q = sh.zw - ax * clamp(dot(sh.zw, ax), -aLen, aLen);
              part = dot(Tu * q.x + Tv * q.y, acrossH) > 0.0 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0);
              hit = true;
              break;
            }
          }
          lastA = sa;
          lastB = sb;
        }
      }
      coverA += cov;
      colSum += col * cov;
      seenA += part * cov;
    }
    colA = coverA > 1e-4 ? colSum / coverA : vec3(0.0);
    seenA /= max(coverA, 1e-4);
    coverA /= nS;
    near9 /= nS;
    ao /= nS;
  }

  // ---- the pieces too small to draw one by one: how much of the pixel they cover, and how they look ----
  float nPerM2 = dens / (m.x * m.y);
  float fillM = clamp(nPerM2 / uDensity, 0.0, 1.0);
  float coverM = 0.0;
  vec3 litM = vec3(0.0);
  vec3 colG = colM;
  // Pieces too small to light face by face are lit as the faces the eye sees of them (shapes.ts seenTable):
  // their tops and their sides, turned toward the eye and to either side, each with its mean normal, share
  // and contact shading, as seen at this angle past the pieces in front, all of them, whoever draws them
  // (what is low on a piece is hidden behind them: the more of them, the more of what is seen is tops, in the
  // light). Three normals, as the light on a piece's faces is not the light on their mean normal.
  vec4 fl = uZoneFar[zone];
  float elev = degrees(asin(sinE));
  float ek = ${FAR_ELEVATIONS.slice(1).map((e, i) => `clamp((elev - ${FAR_ELEVATIONS[i]}.0) / ${e - FAR_ELEVATIONS[i]}.0, 0.0, 1.0)`).join(' + ')};
  float sy = (float(zone * ${FAR_ELEVATIONS.length}u) + ek + 0.5) / ${(ZONES.length + 1) * FAR_ELEVATIONS.length}.0;
  float hides = texture(uSeen, vec2(${FAR_DEPTHS.length * 2}.5 / ${FAR_DEPTHS.length * 3}.0, sy)).z;   // the ground a piece hides at this angle
  float ak = clamp(log2(1.0 + nPerM2 * max(hides - fl.x, 0.0)), 0.0, ${FAR_DEPTHS.length - 1}.0);
  vec4 sn = texture(uSeen, vec2((ak + 0.5) / ${FAR_DEPTHS.length * 3}.0, sy));
  vec4 sn2 = texture(uSeen, vec2((ak + ${FAR_DEPTHS.length}.5) / ${FAR_DEPTHS.length * 3}.0, sy));
  vec2 rho = texture(uSeen, vec2((ak + ${FAR_DEPTHS.length * 2}.5) / ${FAR_DEPTHS.length * 3}.0, sy)).xy;
  vec3 nTop = normalize(eyeH * sn.y + N * sn.z);
  vec3 nSideA = normalize(eyeH * sn.w + acrossH * sn2.x + N * sn2.y);
  vec3 nSideB = normalize(eyeH * sn.w - acrossH * sn2.x + N * sn2.y);
  float wTop = sn.x;
  float cTop = sn2.z;
  float cSide = sn2.w;
  // the light on each, in parts (glsl.ts candyParts), for every colour lit here
  vec3 kdT = vec3(0.0), kbT = vec3(0.0), ksT = vec3(0.0), kdA = vec3(0.0), kbA = vec3(0.0), ksA = vec3(0.0), kdB = vec3(0.0), kbB = vec3(0.0), ksB = vec3(0.0);
  if (onGrid && (wA > 0.0 || tPix > 0.0)) {
    candyParts(nTop, V, glossA, cTop, rho.x, kdT, kbT, ksT);
    candyParts(nSideA, V, glossA, cSide, rho.y, kdA, kbA, ksA);
    candyParts(nSideB, V, glossA, cSide, rho.y, kdB, kbB, ksB);
  }
  vec3 sM = vec3(1.0, 0.0, 0.0);
  if (wA < 1.0 && onGrid && tPix > 0.0) {
    // Each piece hides the ground its closest model casts along the line of sight (shapes.ts silhouette: from
    // above its outline, at a low angle that and what stands up of it, laid along the ground toward the eye);
    // they lie about at random, so 1 - exp(-n a) of the ground is hidden. In the hand-over band, only the share
    // of the pieces that the near field no longer draws.
    coverM = 1.0 - exp(-nPerM2 * tPix * hides);
    // The grain of single pieces: the piece nearest this pixel's middle among its cell's (one read of the
    // grid), its colour standing out from the mean as much as one piece among those under the pixel does.
    // Which piece it is is a fact of the grid; the mean over many pixels stays the pieces' mean.
    uint bits = maskAt(int(floor(cc.x)), int(floor(cc.y)));
    if (bits != 0u) {
      vec2 f4 = fract(cc) * 4.0;
      uint slot = 0u;
      float bd = 1e9;
      for (uint b = bits; b != 0u; b &= b - 1u) {
        uint sl = uint(log2(float(b & (~b + 1u))) + 0.5);   // the lowest bit's slot (no findLSB in GLSL ES 3.0)
        vec2 dd = vec2(float(sl & 3u), float(sl >> 2u)) + 0.5 - f4;
        float d2 = dot(dd, dd);
        if (d2 < bd) { bd = d2; slot = sl; }
      }
      ivec2 ci = ivec2(floor(cc));
      uint cell = (uint(ci.y) << 12u) | uint(ci.x & 4095);
      uint h = slotHash(cell, slot);
      uint nv = uint(uZoneTint[zone].w + 0.5);
      vec3 pc = isCandy(ci.x, ci.y, slot) ? uCandyFar : texelFetch(uPalette, ivec2(int((slotRoll(h) * nv) >> 8u), int(zone)), 0).rgb;
      vec3 mean = texelFetch(uPalette, ivec2(7, int(zone)), 0).rgb;
      float nFp = nPerM2 * tPix * pxMaj * pxMin;   // pieces whose foot lies under this pixel
      colG = max(colM + (pc - mean) * inversesqrt(1.0 + nFp), vec3(0.0));
    }
    sM = vec3(wTop, 0.5 - 0.5 * wTop, 0.5 - 0.5 * wTop);
    litM = colG * (kdT * sM.x + kdA * sM.y + kdB * sM.z) + colG * colG * (kbT * sM.x + kbA * sM.y + kbB * sM.z) + ksT * sM.x + ksA * sM.y + ksB * sM.z;
  }

  float cover = mix(coverM, coverA, wA);
  vec3 sprAlbedo = cover > 1e-4 ? (colG * coverM * (1.0 - wA) + colA * coverA * wA) / cover : colM;
  // (painted pieces are lit the same way, by what they show here: tops, or sides to either hand)
  vec3 litA = colA * (kdT * seenA.x + kdA * seenA.y + kdB * seenA.z) + colA * colA * (kbT * seenA.x + kbA * seenA.y + kbB * seenA.z) + ksT * seenA.x + ksA * seenA.y + ksB * seenA.z;
  vec3 sprLit = cover > 1e-4 ? (litM * coverM * (1.0 - wA) + litA * coverA * wA) / cover : vec3(0.0);
  vec3 sprEnc = vec3(0.0);
  if (cover > 1e-4 && screenMix()) {
    vec3 eM = vec3(0.0);
    if (coverM > 0.0 && wA < 1.0) {
      // under a far pixel the samples fall on pieces of every colour the zone has: on the screen their mean
      // is the mean of each colour as it goes on the screen, a shade darker than the mean colour's (and in
      // colour-blind mode the marks on them, each on its share of its piece). That much is taken off the
      // grain's colour, part by part.
      eM = litEnc(colG, sM, kdT, kbT, ksT, kdA, kbA, ksA, kdB, kbB, ksB);
      int nv = int(uZoneTint[zone].w + 0.5);
      vec3 eV = vec3(0.0);
      vec3 mV = vec3(0.0);
      for (int v = 0; v < 7; v++) {
        if (v >= nv) break;
        vec4 p = texelFetch(uPalette, ivec2(v, int(zone)), 0);
        float k = PATTERN_COVER[int(p.a * 255.0 / ${PATTERN_STEP}.0 + 0.5)];
        vec3 mk = patternMark(p.rgb);
        eV += litEnc(p.rgb, sM, kdT, kbT, ksT, kdA, kbA, ksA, kdB, kbB, ksB) * (1.0 - k);
        if (k > 0.0) eV += litEnc(mk, sM, kdT, kbT, ksT, kdA, kbA, ksA, kdB, kbB, ksB) * k;
        mV += mix(p.rgb, mk, k);
      }
      if (nv > 0) eM = max(eM + eV / float(nv) - litEnc(mV / float(nv), sM, kdT, kbT, ksT, kdA, kbA, ksA, kdB, kbB, ksB), vec3(0.0));
    }
    vec3 eA = wA > 0.0 ? litEnc(colA, seenA, kdT, kbT, ksT, kdA, kbA, ksA, kdB, kbB, ksB) : vec3(0.0);
    sprEnc = (eM * coverM * (1.0 - wA) + eA * coverA * wA) / cover;
  }

  // ---- the glaze ----
  float fill = mix(fillM, clamp(near9 / 4.2, 0.0, 1.0), wA);
  // Sparse ground (VER-067): a few stragglers cover too little of the glaze to show from afar, and the glaze
  // between them would read as cleaned. So the glaze takes its cleaned look (lighter, smooth, the room in it)
  // only where nothing is left: it is worked glaze, dull and scuffed, as long as any sprinkles are left round
  // it, more of it the more are (worked(): a tile at the Clean Sweep's 3% looks three-quarters worked). It is
  // read from the grid over two cells (half a metre) or the pixel, whichever is more, so it looks the same
  // from any distance, and close up the glaze clears a little way off the last pieces.
  float kf = 16.0 / (m.x * m.y * uDensity);   // density texel -> share of an untouched donut's sprinkles
  // (one plain mip-mapped read: the look is soft, and a filtered read along the footprint costs a fifth of
  // the frosting in software)
  float workedW = onGrid ? worked(textureLod(uPieces, cc * inv, log2(max(2.0, max(length(gx), length(gy))))).a * kf) : 0.0;
  float clean = onGrid ? 1.0 - max(fill, workedW) : 1.0;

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
    vec2 gu = gx * inv;
    vec2 gvv = gy * inv;
    // (in worked glaze, so the line between a few stragglers and cleaned glaze raises it as covered glaze does)
    float fu = worked(textureGrad(uPieces, (cc + vec2(o.x, 0.0)) * inv, gu, gvv).a * kf) - worked(textureGrad(uPieces, (cc - vec2(o.x, 0.0)) * inv, gu, gvv).a * kf);
    float fv = worked(textureGrad(uPieces, (cc + vec2(0.0, o.y)) * inv, gu, gvv).a * kf) - worked(textureGrad(uPieces, (cc - vec2(0.0, o.y)) * inv, gu, gvv).a * kf);
    vec2 dlt = vec2(fu, fv);
    float jump = length(dlt);
    bead = smoothstep(0.3, 0.7, jump) * (1.0 - smoothstep(0.2, 0.55, worked(fillM)));
    beadDir = jump > 1e-4 ? dlt / jump : vec2(0.0);
  }

  // A slow swell on the surface so reflections move; covered glaze is scuffed and dimpled where the pieces
  // sit in it, cleaned glaze is left smooth.
  // Seen from far off a pixel covers many swells: they average out to a flat surface a little rougher,
  // instead of breaking the reflection into blotches (fpc: cells under one pixel).
  float fpc = max(length(gx), length(gy));
  float calm = 1.0 - smoothstep(0.1, 0.8, fpc);
  vec2 wv = (ringNoiseD(cc.x, RN_SWELL, cc.y * ${RING_NOISE.swell}, vec2(0.0)).yz * 0.022 + ringNoiseD(cc.x, RN_DIMPLE, cc.y * 1.7, vec2(31.0)).yz * 0.05 * (1.0 - clean) * uDetail) * calm;
  float lipRound = onGrid ? 0.0 : exp(-lip * 0.5);                 // the glaze rolls over at its lip
  // the bead's side faces away from the covered ground
  vec2 tilt = wv - beadDir * bead * 0.55;
  vec3 Ng = normalize(N + Tu * tilt.x + Tv * (tilt.y + lipRound * 0.5 * (sideA ? 1.0 : -1.0)));
  // cleaned glaze is a shade lighter and clearer; near its lip the glaze thins and the dough shows through
  vec3 base = mix(frost, tint, 0.12 * clean);
  // worked glaze with only a few pieces left on it is smeared, a shade darker (sugar dust): read from afar
  // as not yet clean, where the pieces themselves are too small to see
  base *= 1.0 - 0.18 * workedW * (1.0 - fill);
  base *= mix(vec3(1.0), uDough * 1.6, lipRound * 0.35);
  vec3 dl = diffuseLight(Ng);
  float ndv = max(dot(Ng, V), 0.0);
  // reflectance of sugar glaze head-on is a few percent (a wet coat over it when clean); at a grazing look it is held to 0.4 so far
  // glaze keeps its zone's colour
  float fr = min(fresnel(mix(0.045, 0.1, clean), ndv), 0.4);
  // ... and covered glaze has little of the room in it, scuffed as it is and with pieces lying all over it. On a pale
  // frosting that hardly shows; over a deep one the full few percent of a bright room would lie as a grey light.
  fr *= mix(mix(0.3, 1.0, smoothstep(0.1, 0.45, dot(frost, vec3(0.2126, 0.7152, 0.0722)))), 1.0, clean);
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

  // Gloss: cleaned glaze is thick wet sugar with the room in it (the lamps soft discs, the window its shape),
  // covered glaze a dull scuffed sheen. That contrast is the reward. (What the glaze shows is softer than its
  // swell bends it, so a lamp is one glow in it and never a row of streaks; where the swells are too far off to be seen
  // one by one, they blur what the glaze shows instead.)
  float rough = mix(0.55, mix(0.34, 0.2, calm), clean * clean);
  float spec = (1.0 - occl) * (1.0 - blob * 0.7);
  // covered glaze is rough and mostly hidden: the room's outline is all it shows; the whole room comes in
  // as the glaze is cleaned
  vec3 rdir = reflect(-V, Ng);
  reflW = turning(rdir);   // (the dough beside the lip has returned by now)
  vec3 envR = envLite(rdir, rough);
  float roomIn = smoothstep(0.35, 0.65, clean);
  if (roomIn > 0.0) envR = mix(envR, envColorFrom(vWorld, rdir, rough), roomIn);
  glaze += envR * fr * spec;
  // the lamp overhead in what does not show the room (in cleaned glaze it is there, in the room's own picture)
  glaze += uKeyCol * specTerm(Ng, V, uKeyDir, mix(16.0, 60.0, clean)) * (0.06 * (1.0 - roomIn)) * spec;
  glaze += uKeyCol * specTerm(Ng, V, uKeyDir, 40.0) * 0.06 * clean * spec;
  // the bead's crest: a thin bright line of light along the edge
  glaze += (uKeyCol * 0.35 + envR * 0.3) * bead * spec * (0.5 + 0.5 * fr);
  // The glossy trail an area tool leaves (trail.ts): the glaze it just cleaned is wet, its reflections
  // sharper and brighter, drying from each patch's edge inward. Only as far as the glaze about this pixel is
  // clean: close by, the pieces within a sub-cell of it (fill, read from the masks), so the disc a brush just
  // emptied shines while the ground round it, and the glaze by any piece left, does not; further off, where
  // the pieces are no longer told apart, its cell's own pieces (pcs). Not the half-metre read of the worked
  // look: that would keep a cleaned strip dry for its uncleaned neighbours. It never makes ground with
  // pieces on it read as clean (D368).
  float wetClean = onGrid ? 1.0 - mix(max(fill, worked(pcs.a * kf)), fill, wA) : 0.0;
  if (uTrailK.z > 0.5 && wetClean > 0.05 && length(surfDelta(cc, uTrailB.xy)) < uTrailB.z) {
    float wet = 0.0;
    for (int i = 0; i < ${FEEDBACK_CAPS.trailPoints}; i++) {
      if (float(i) >= uTrailK.z) break;
      float age = (uTrailK.x - uTrail[i].w) / uTrailK.y;
      if (age < 0.0 || age >= 1.0) continue;
      float r = uTrail[i].z * (1.0 - 0.45 * age);
      float d = length(surfDelta(cc, uTrail[i].xy));
      wet = max(wet, (1.0 - smoothstep(0.55 * r, r, d)) * (1.0 - age) * (1.0 - age));
    }
    // wet glaze is a sharp mirror whatever the glaze round it reads as: the room's outline in it, the key's glint
    vec3 wetLight = envLite(rdir, 0.04) * 0.45 + uKeyCol * specTerm(Ng, V, uKeyDir, 900.0) * 0.5 + vec3(0.018, 0.016, 0.013);
    glaze += wetLight * (wet * wetClean * wetClean * uTrailK.w * spec);
  }

  // ---- sprinkles painted on top ----
  vec3 col = glaze;
  if (cover > 1e-3) col = overGlaze(glaze, sprLit, sprEnc, cover, coverM * (1.0 - wA) / cover);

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
    float fc = pow5(1.0 - max(dot(N, V), 0.0));
    vec3 wetCol = coffee * diffuseLight(N) * 0.9 + envColorFrom(vWorld, reflect(-V, N), 0.0) * vec3(1.0, 0.82, 0.66) * (0.04 + 0.3 * fc)
                + uKeyCol * specTerm(N, V, uKeyDir, 240.0) * 0.6;
    col = mix(col, wetCol, inside * uSpillK.x * 0.94);
    // the ring a drying drop leaves, wide enough to see from a few metres off at a glancing look
    float off = (d + 0.3) / 0.3;
    float ring = exp(-off * off) * inside;
    col = mix(col, coffee * diffuseLight(N) * 0.8, ring * uSpillK.y * 0.75);
  }
  col *= shadeAt(vWorld);

  // Light passing over the glaze for the feedback table (glsl.ts SHEEN): a gloss wipe over finished tiles or
  // a finished zone, a colour wave over a new zone (over the pieces painted here too, as over the near field's)
  if (uSheenN > 0 && onGrid) col += sheenAt(cc, zone, (flags & 2u) != 0u, false);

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

export function makeDonut(shared: Record<string, IUniform>, tex: WorldTextures, hdr: boolean): { group: Group; uniforms: DonutUniforms } {
  const zoneShape: Vector4[] = [new Vector4(0.03, 0.01, 0.02, 0.5)];
  const zoneFar: Vector4[] = [new Vector4(0.002, 0, 0, 0)];
  // the far pieces' look (shapes.ts seenTable): a block of rows a zone, a row an elevation, a texel a depth,
  // in three parts (ten numbers); zone 0 is no zone
  const D = FAR_DEPTHS.length;
  const E = FAR_ELEVATIONS.length;
  const seen = new Uint16Array(3 * D * (ZONES.length + 1) * E * 4);
  const put = (zone: number, e: number, d: number, v: number[]): void => {
    const row = (zone * E + e) * 3 * D;
    for (let k = 0; k < 12; k++) seen[(row + Math.floor(k / 4) * D + d) * 4 + (k % 4)] = DataUtils.toHalfFloat(v[k] ?? 0);
  };
  for (let e = 0; e < E; e++) for (let d = 0; d < D; d++) put(0, e, d, [1, 0, 1, 1, 0, 0, 1, 1, 1, 1, 0.002]);
  const zoneTint: Vector4[] = [new Vector4(1, 1, 1, 1)];
  const zoneFrost: Vector3[] = [new Vector3(1, 1, 1)];
  const zoneCap: Vector2[] = [new Vector2(0, 0)];
  for (const z of ZONES) {
    const tp = TOPPINGS[z.topping];
    const p = paintedShape(tp);
    zoneShape.push(new Vector4(p.a, p.b, p.h, tp.gloss));
    const far = farLookOf(tp);
    zoneFar.push(new Vector4(far.top, 0, 0, 0));
    far.seen.forEach((row, e) =>
      row.forEach((l, d) =>
        put(zoneFar.length - 1, e, d, [l.top, l.topOut, l.topUp, l.sideOut, l.sideAcross, l.sideUp, l.topContact, l.sideContact, l.topRho, l.sideRho, far.hides[e]]),
      ),
    );
    // the frosting and the tint go to the shader as sRGB values: it mixes them so, then decodes (zoneblend.ts)
    const t = srgbOf(z.glazeTint);
    zoneTint.push(new Vector4(t[0], t[1], t[2], tp.variants.length));
    zoneFrost.push(new Vector3(...srgbOf(z.frosting)));
    zoneCap.push(new Vector2(z.blendCap[0], z.blendCap[1]));
  }
  const seenTex = new DataTexture(seen, 3 * D, (ZONES.length + 1) * E, RGBAFormat, HalfFloatType);
  seenTex.minFilter = LinearFilter;
  seenTex.magFilter = LinearFilter;
  seenTex.needsUpdate = true;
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
    uPieces: { value: tex.pieces },
    uTileData: { value: tex.tileData },
    uPalette: { value: tex.palette },
    uZoneShape: { value: zoneShape },
    uZoneFar: { value: zoneFar },
    uSeen: { value: seenTex },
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
  const group = new Group();
  group.matrixAutoUpdate = false;
  const rows: [number, number] = [0, 0];
  buildDonutGeometry().forEach((sector, k) => {
    const mesh = new Mesh(sector, material);
    mesh.onBeforeRender = (_gl, _scene, camera) => {
      const at = camera.matrixWorld.elements;
      rowsFacing(k, at[12], at[13], at[14], rows);
      sector.setDrawRange(rows[0] * SECTOR_COLS * 6, (rows[1] - rows[0]) * SECTOR_COLS * 6);
    };
    mesh.matrixAutoUpdate = false;
    mesh.renderOrder = 3;
    group.add(mesh);
  });
  return { group, uniforms };
}
