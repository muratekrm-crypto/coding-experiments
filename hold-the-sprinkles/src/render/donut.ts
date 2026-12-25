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

import { BufferAttribute, BufferGeometry, Data3DTexture, DataUtils, GLSL3, Group, HalfFloatType, LinearFilter, Mesh, RGBAFormat, RawShaderMaterial, Sphere, Vector2, Vector3, Vector4, type IUniform } from 'three';
import { PLATES, PLATE_DONUT, type PlateDef } from '../content/plates.ts';
import { ZONES } from '../content/zones.ts';
import { TAU } from '../sim/dmath.ts';
import { DENSITY, DV, GU, GV, R_MAJOR, R_TUBE, TV, V_MAX } from '../sim/geom.ts';
import { AFAR_GLSL, STREWN_GLSL, afarUniform } from './afar.ts';
import { CRUST_CELLS, CRUST_LOOK, LARGER, SPREAD_CELLS, STEEPEST, crustTexture, lobeTexture, spreadTexture } from './bagelcrust.ts';
import { linearRgb } from './build.ts';
import { CAST } from './castmap.ts';
import { CRUMB_CELLS, DOUGH_LOOK, crumbTexture, dripTexture } from './crust.ts';
import { KEY_DIR, LAMP } from './diner.ts';
import { FEEDBACK_CAPS } from '../content/feedback.ts';
import { FIELD_FADE, GUST, HASH, HEADER, LIGHTING, SHEEN, TORUS } from './glsl.ts';
import { MARKS } from './marks.ts';
import { PATTERN_GLSL } from './pattern.ts';
import { TONE } from './tone.ts';
import { RING_NOISE, RING_NOISE_GLSL } from './ringnoise.ts';
import { EVENLY, FAR_DEPTHS, FAR_ELEVATIONS, PIECE_SHADOW, PIECE_TOUCH, candyFarColour, farLookOf, holeOf, paintedShape, paintedFaces, shadeOf, touchMost, touchOf } from './shapes.ts';
import { ZONE_BLEND_GLSL, srgbOf } from './zoneblend.ts';

import { PALETTE_ALL, PALETTE_MARK, PALETTE_OWN, PALETTE_TWO, type WorldTextures } from './worldtex.ts';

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

/** The lamp over the donut (diner.ts), metres from the donut's middle, and the square of its distance to the Pass. */
const LAMP_AT = KEY_DIR.map((x) => (x * LAMP.y) / KEY_DIR[1]);
const LAMP_NEAR2 = (LAMP_AT[0] - R_MAJOR) ** 2 + (LAMP_AT[1] - R_TUBE) ** 2 + LAMP_AT[2] ** 2;

const FRAG = /* glsl */ `
${HEADER}
${TORUS}
${HASH}
${LIGHTING}
${GUST}
${SHEEN}
${FIELD_FADE}
${CAST}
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
uniform vec3 uZoneFaces[11];   // how bright a painted piece's dull and its bright faces are, and how many of 256 are bright (shapes.ts paintedFaces)
uniform vec4 uZoneShape[11];   // painted piece: half-length, radius, height (metres); the glaze its touch darkens (square metres)
uniform vec4 uZoneFar[11];     // far pieces: outline from above (m^2); how high it is for its shadow (m), and the glaze that shades: per metre the
                               // shadow is long, and besides (shapes.ts shadeOf)
uniform vec4 uZoneMade[11];    // what a piece is made of (toppings.ts FinishDef; glsl.ts candyParts): glint, how narrow, sheen, room
uniform vec4 uZoneMade2[11];   // ... light passing through, metal, pearl; how dark its touch is on the glaze (shapes.ts touchMost)
uniform highp sampler3D uSeen; // far pieces seen at FAR_ELEVATIONS past FAR_DEPTHS of pieces (shapes.ts seenTable): a layer a zone (so
                               // that from afar one can go over into the next), a row an elevation, a texel a depth, in three parts: share of tops, the tops' normal (toward
                               // the eye, up), the sides' (toward the eye; across, up), contact shading (tops, sides); the spread of
                               // the tops' and the sides' normals, and how large a piece looks (m^2 across the line of sight, the same at every depth)
uniform vec4 uZoneTint[11];    // colour of the cleaned glaze's sheen (sRGB values), variant count in w
uniform vec3 uZoneFrost[11];   // the frosting (sRGB values)
uniform vec2 uZoneCap[11];     // how far an unfinished tile's frosting may blend toward the zone before and after
uniform float uDensity;        // sprinkles per square metre on an untouched donut
uniform float uCyWrap;
uniform vec3 uDough;
uniform vec3 uDoughShadow;
${MARKS}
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
uniform sampler2D uDrip;       // the drip line (crust.ts): cell rows of glaze past the last on the rim's side and on the hole's, and how these change
uniform sampler2D uCrumb;      // the sponge (crust.ts): its slope both ways, how pale, how open
#ifdef BAGEL
uniform sampler2D uSpread;     // the cream cheese (bagelcrust.ts): its slope both ways, how high, how thin
uniform sampler2D uCrust;      // the crust under it: its slope both ways, how light it is baked, where a blister stands
uniform float uZoneHole[11];   // the hole in a painted piece (a ring of chilli), metres across half of it
#endif
uniform vec4 uTrail[${FEEDBACK_CAPS.trailPoints}];   // the glossy trail (trail.ts): per point its centre (cell x, y), radius (metres) and when it was laid
uniform vec4 uTrailWay[${FEEDBACK_CAPS.trailPoints}];   // ... the way it was drawn (cos, sin in metres along u, v), what laid it (trail.ts WET_*), a seed
uniform vec4 uTrailK;          // the trail's clock now, how long a point stays wet, how many points, how strong
uniform vec4 uTrailB;          // a circle round all of them: centre (cell x, y), radius (metres)
uniform vec4 uSpill[4];        // coffee from a drip, one rectangle per tile it fell for: centre cell x, cell y, half extents in metres (u, v)
uniform float uSpillT;         // seconds since it landed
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
${AFAR_GLSL}

// How far along t (unit) from d (metres from the middle of a piece that lies along ax, half-length a, radius b) the piece ends.
float leaves(vec2 d, vec2 ax, float a, float b, vec2 t) {
  vec2 p = vec2(dot(d, ax), ax.x * d.y - ax.y * d.x);   // along the piece and across it
  vec2 w = vec2(dot(t, ax), ax.x * t.y - ax.y * t.x);
  // over its long side, or round the end it is nearer then
  float side = abs(w.y) > 1e-5 ? ((w.y > 0.0 ? b : -b) - p.y) / w.y : 1e3;
  float x = p.x + w.x * side;
  if (abs(x) <= a) return side;
  p.x -= x > 0.0 ? a : -a;
  float k = dot(p, w);
  return sqrt(max(k * k - dot(p, p) + b * b, 0.0)) - k;
}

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
  float id = patternOf(p.a);
  if (id < 0.5) return p.rgb;
  float ww = w / span;
  float mask = patternMask(id, dot(d, ax) / span, dot(d, vec2(-ax.y, ax.x)) / span, ww, ww);
#ifdef BAGEL
  // (what is cream-coloured of a piece, a chilli's rim and its seeds, has no mark on it: the mark's colour is that of all its faces together)
  return mix(p.rgb, texelFetch(uPalette, ivec2(${PALETTE_MARK} + int((roll * n) >> 8u), int(zone)), 0).rgb, mask);
#else
  return mix(p.rgb, patternMark(p.rgb), mask);
#endif
}

// A face of a painted piece (its top 0, its side to either hand 1 and 2) is lighter or darker than the piece, as those of what is cut, broken or grown
// in faces are (shapes.ts, tones): which, its hash says.
float faceTone(uint zone, uint h, uint face) {
  vec3 f = uZoneFaces[zone];
  return float(((h * 0x9E3779B1u) >> (8u + 8u * face)) & 255u) < f.z ? f.y : f.x;
}

// The edge of work (edgeOfWork): where its line runs, a cell's breadth off ground full to its edge, in what is left smoothed over the cells
// and over blocks of two (the cube root of six times that) and of four of them (as it is); how softly the two lines it is made of join
// (metres); how wide its bank is; how wide the glaze's rounded end over the dough (metres); how much of the lamp's light a piece's
// shadow keeps from the glaze.
const vec3 WORK_AT = vec3(0.468, 0.986, 0.312);
const float WORK_JOIN = 0.1;
// ... and with how much of an untouched donut's pieces left some way about there is no edge of work to look for.
const float WORK_NONE = 0.92;
#ifdef BAGEL
// (cream cheese lies thick on the crust: its edge is broad, turns over faster and faster, and stops at CHEESE_FOOT lips' widths past the line)
const float LIP_W = 0.21;
const float LIP_MOST = 0.42;
const float CHEESE_FOOT = 0.35;
float lipLean(float x) {
  float t = clamp((x + 1.15) / (CHEESE_FOOT + 1.15), 0.0, 1.0);
  return x > CHEESE_FOOT ? 0.0 : t * t * (0.25 + 1.5 * t * t);
}
const float DRIP_ROUND = 1.1;
const float SPREAD_CELLS = ${SPREAD_CELLS}.0;
const float CRUST_CELLS = ${CRUST_CELLS}.0;
const float LARGER = ${LARGER}.0;
const float SPREAD_STEEP = ${((STEEPEST.spread * 255) / 127).toFixed(4)};
const float CRUST_STEEP = ${((STEEPEST.crust * 255) / 127).toFixed(4)};
const float CRUST_LEAST = ${CRUST_LOOK.least.toFixed(3)};
const float CRUST_TONE = ${CRUST_LOOK.tone.toFixed(3)};
const float CRUST_PATCH = ${CRUST_LOOK.patch.toFixed(3)};
const float CRUST_BLISTER = ${CRUST_LOOK.blister.toFixed(3)};
#else
const float LIP_W = 0.11;
const float LIP_MOST = 0.3;
// How the lip leans toward the cleaned side, x lips' widths past the line: a rounded bank, and a slight swell at its foot.
float lipLean(float x) {
  float b = clamp(1.0 - abs(x + 0.1) / 0.75, 0.0, 1.0);
  float s = clamp(1.0 - abs(x + 1.25) / 0.8, 0.0, 1.0);
  return b * b * (3.0 - 2.0 * b) * 1.15 - s * s * 0.3;
}
const float DRIP_ROUND = 0.42;
#endif
const float SHADE_K = 0.8;
// ... and how much of the light from all round a crowd of them keeps from the glaze between, standing about it on every side.
const float CROWD = 0.12;
// Where the lamp hangs over the donut (diner.ts), and how far it is from the Pass, squared.
const vec3 LAMP_AT = vec3(${LAMP_AT.map((x) => x.toFixed(1)).join(', ')});
const float LAMP_NEAR2 = ${LAMP_NEAR2.toFixed(1)};
const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
// How far the glaze climbs up to a piece set in it (metres), and how steeply at the piece.
const float BANK_W = 0.016;
const float BANK_K = 0.55;
// How pale the dough is at the least, by its tone, and how dark a pore in it (crust.ts DOUGH_LOOK).
const float DOUGH_LEAST = ${DOUGH_LOOK.least.toFixed(3)};
const float DOUGH_TONE = ${DOUGH_LOOK.tone.toFixed(3)};
const float DOUGH_PORE = ${DOUGH_LOOK.pore.toFixed(3)};
// What clean glaze mirrors. From how bright on a part of the room begins to count as a light and no longer as a wall, and from where on it is
// one altogether; how bright a light on the glaze is at the most. How much lighter a wall makes the glaze at the most, times the glaze's own
// light, and how fast that lessens for a pale one, which has less room up to white; and what is darker than this counts for ever less.
const vec2 IS_LIGHT = vec2(0.7, 4.0);
const float LIGHT_MOST = 0.5;
const float WALL_MOST = 1.2;
const float WALL_LESS = 5.0;
const float WALL_DIM = 0.7;
// How unevenly the glaze is poured.
const float CUSHION = 0.09;
// The bed a piece leaves in the glaze: how far from the piece's middle line its rim lies (so many of its radii, and metres more), and how
// steep it is at the most. It has nearly closed again: a hint for who looks down, that bends the edge of a reflection by less than that is soft.
const vec2 BED_W = vec2(2.0, 0.012);
const float BED_K = 0.0125;

// How worked the glaze looks with this share of an untouched donut's sprinkles left on it (VER-067).
const float WORKED_K = 46.0;
float worked(float share) { return 1.0 - exp(-WORKED_K * share); }

// How far candy in full light is from white (times the lamp's light): where the screen averages, more than that of a glint is lost.
const float GLINT_ROOM = 0.4;
// How much darker metal's faces, each with its own light or dark part of the room, come out together than one face turned their mean way.
const float METAL_DARK = 0.16;
// How much what a modelled piece shows on the screen, some metres off, is spread round its mean (its square, against the mean's).
const float PAINTED_SPREAD = 0.034;

// A colour with k times its colourfulness.
const float FAR_VIVID = 0.9;
const float ZONE_SOFT = 4.0;   // metres
vec3 vivid(vec3 c, float k) { return max(mix(vec3(dot(c, LUMA)), c, k), vec3(0.0)); }
${STREWN_GLSL}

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
// Pieces of albedo c as they go on the screen, part by part (shares s: top, side A, side B), averaged; and their mean square.
vec3 litEnc(vec3 c, vec3 s, vec3 kdT, vec3 kbT, vec3 ksT, vec3 kdA, vec3 kbA, vec3 ksA, vec3 kdB, vec3 kbB, vec3 ksB, out vec3 sq) {
  vec3 a = encodeS(c * kdT + c * c * kbT + ksT);
  vec3 b = encodeS(c * kdA + c * c * kbA + ksA);
  vec3 d = encodeS(c * kdB + c * c * kbB + ksB);
  sq = a * a * s.x + b * b * s.y + d * d * s.z;
  return a * s.x + b * s.y + d * s.z;
}
// What is seen of a painted piece (its top, its sides to either hand), some of its sides taken for top, or of its top for sides.
vec3 topAndSides(vec3 s, float toTop, float toSide) {
  return vec3(s.x * (1.0 - toSide) + (s.y + s.z) * toTop, s.yz * (1.0 - toTop) + 0.5 * s.x * toSide);
}
// (sprEnc, sprSq: the pieces as they go on the screen, averaged, and their mean square, when screenMix; more: how much of the spread
// round that mean shows up again in light, less what the pixels show of it already)
// What the screen shows is averaged over many pixels, by the eye or a lens, as light, and light spread unevenly over them is more than
// their mean shows: for a spread v of what goes on the screen round its mean e, about 0.6 v / e more.
vec3 overGlaze(vec3 glaze, vec3 spr, vec3 sprEnc, vec3 sprSq, float cover, vec4 more) {
  if (screenMix()) {
    vec3 g = encodeS(glaze);
    vec3 e = mix(g, sprEnc, cover);
    vec3 v = max(mix(g * g, sprSq, cover) - e * e, vec3(0.0)) * more.w - more.xyz;
    // (and no colour is lifted to white by it: decodeS would take that for a light many times as bright, and what was pink would come out white)
    return decodeS(clamp(e + 0.6 * v / max(e, vec3(0.05)), vec3(0.0), max(min(e, vec3(1.0)), vec3(0.98))));
  }
  return mix(glaze, spr, cover);
}

// The pieces left about cc (cells), as a share of an untouched donut's times 16, smoothed by a cubic B-spline over the cells or
// over blocks of 2^l of them (x), and how that changes along the glaze, per cell (yz). The sixteen counts are weighed here and
// not by the texture unit, which keeps no more than a 256th of a texel of where it is read: close by that is more than a pixel, and
// a slope taken from one pixel to the next came out in steps.
vec3 leftAbout(vec2 cc, int l) {
  float size = float(1 << l);
  ivec2 n = ivec2(${GU}, ${GV}) >> l;
  vec2 p = cc / size - 0.5;
  vec2 i = floor(p);
  vec2 f = p - i;
  vec2 o = 1.0 - f;
  vec2 w1 = 2.0 / 3.0 - 0.5 * f * f * (2.0 - f), w2 = 2.0 / 3.0 - 0.5 * o * o * (2.0 - o);
  vec2 d1 = f * (1.5 * f - 2.0), d2 = o * (2.0 - 1.5 * o);
  vec2 w0 = o * o * o / 6.0, w3 = f * f * f / 6.0;
  vec2 d0 = -0.5 * o * o, d3 = 0.5 * f * f;
  vec4 wx = vec4(w0.x, w1.x, w2.x, w3.x), dx = vec4(d0.x, d1.x, d2.x, d3.x);
  vec4 wy = vec4(w0.y, w1.y, w2.y, w3.y), dy = vec4(d0.y, d1.y, d2.y, d3.y);
  ivec4 xs = (ivec4(int(i.x)) + ivec4(-1, 0, 1, 2)) & (n.x - 1);
  vec3 sum = vec3(0.0);
  for (int j = 0; j < 4; j++) {
    int y = clamp(int(i.y) + j - 1, 0, n.y - 1);
    vec4 row = vec4(texelFetch(uPieces, ivec2(xs.x, y), l).a, texelFetch(uPieces, ivec2(xs.y, y), l).a,
                    texelFetch(uPieces, ivec2(xs.z, y), l).a, texelFetch(uPieces, ivec2(xs.w, y), l).a);
    sum += vec3(dot(row, wx) * wy[j], dot(row, dx) * wy[j], dot(row, wx) * dy[j]);
  }
  return vec3(sum.x, sum.yz / size);
}
// How far cc lies past the line where cleaned glaze begins (x, metres) by the pieces left over blocks of 2^l cells, the way to
// the covered side (yz), and nothing where too few are left for a lip (w). kf: from leftAbout to a share; m: metres per cell.
// Off a straight edge the smoothed count goes out as the cube of how far off its last trace is: the cube root of it is that
// distance, in blocks. Toward its end, past which there is no slope to go by, one that is as good for any edge takes over, and its
// way counts for less and less.
vec4 edgeOfWork(vec2 cc, int l, float kf, vec2 m) {
  vec3 left = leftAbout(cc, l) * kf;
  left.yz /= m;
  float at = WORK_AT[l];
  if (l == 2) {
    float steep = length(left.yz);
    return vec4(clamp((at - left.x) / clamp(steep, 0.35, 1.6), -2.0, 1.0), left.yz / max(steep, 1e-4), smoothstep(0.02, 0.12, left.x));
  }
  float q = power(6.0 * left.x, 1.0 / 3.0);
  left.yz *= 2.0 / max(q * q, 1e-6);
  float steep = length(left.yz);
  float even = inversesqrt(m.x * m.y) / float(1 << l);
  float trust = smoothstep(0.0, at, q);
  float by = mix(even, clamp(steep, 0.5 * even, 1.6 * even), trust);
  return vec4(clamp((at - q) / by, -2.0, 1.0), left.yz * (trust / max(steep, 1e-4)), smoothstep(0.0, 0.46 * at, q));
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
  // the lamp over this place: how far along the glaze (u, v) the way to it goes for each metre up
  vec2 toLamp = vec2(dot(uKeyDir, Tu), dot(uKeyDir, Tv)) / max(dot(uKeyDir, N), 0.25);
  toLamp *= min(1.0, 1.4 / max(length(toLamp), 1e-3));

  // ---- where the glaze ends: the drip line under the last row of sprinkles (crust.ts) ----
  bool onGrid = cy < GV;
  float pastA = cy - GV;
  float pastB = uCyWrap - cy;
  bool sideA = pastA < pastB;                                     // which edge of the frosting is nearer
  float steep = 0.0;
  float lip = 1e3;      // metres to where it ends: more than nothing on the glaze, less on the bare dough
  float iced = 1.0;
  float fpLip = 0.0;
  if (!onGrid) {
    // (a curve through the table's steps: straight from one to the next, a round corner is seen to have corners of its own)
    int step0 = int(floor(cx - 0.5));
    float f = cx - 0.5 - float(step0);
    float o = 1.0 - f;
    vec4 drip0 = texelFetch(uDrip, ivec2(step0 & 4095, 0), 0);
    vec4 drip1 = texelFetch(uDrip, ivec2((step0 + 1) & 4095, 0), 0);
    vec2 a = sideA ? drip0.xz : drip0.yw;
    vec2 b = sideA ? drip1.xz : drip1.yw;
    vec2 line = vec2(a.x + f * f * (3.0 - 2.0 * f) * (b.x - a.x) + f * o * (o * a.y - f * b.y), 6.0 * f * o * (b.x - a.x) + o * (1.0 - 3.0 * f) * a.y - f * (2.0 - 3.0 * f) * b.y);
    steep = line.y * CELL_H / m.x;
    lip = (line.x - min(pastA, pastB)) * CELL_H * inversesqrt(1.0 + steep * steep);
    fpLip = 0.5 * (length(dcx * m) + length(dcy * m));
    iced = smoothstep(-0.6 * fpLip, 0.6 * fpLip, lip);
  }

  vec2 cc = vec2(cx, onGrid ? cy : (sideA ? GV - 0.001 : 0.0));
  vec2 gx = dcx;
  vec2 gy = dcy;
  if (!onGrid) { gx.y = 0.0; gy.y = 0.0; }
  vec2 inv = 1.0 / vec2(GU, GV);

  // ---- the pixel's footprint on the surface, metres along (u, v) ----
  vec2 ex = gx * m;
  vec2 ey = gy * m;
  float lx = length(ex);
  float ly = length(ey);
  float pxMaj = max(max(lx, ly), 1e-6);
  float det = ex.x * ey.y - ex.y * ey.x;
  float over = abs(det) > 1e-9 ? 1.0 / det : 0.0;      // from metres to pixels
  float pxMin = clamp(abs(det) / pxMaj, 1e-6, pxMaj);

  // From afar the picture is no longer of pieces but of sugar, and single pieces and whole tiles look like static and stairs
  // from there. How much there is under each pixel is still counted from the grid, over nine pieces' ground at least (calm:
  // from so far off that they are no longer told apart, whatever way the glaze is turned). Its colour comes to be that of its
  // zone's candy all together where many lie under a pixel, and the zones run into each other as their frostings do, along
  // the warped line of zoneZeta. And from farther still it is the donut that is seen (whole): the lamp hanging over the
  // Pass's side of the ring, the hole in its own shade.
  float under9 = uDensity * pxMaj * pxMin;      // pieces under this pixel on untouched ground
  float calm = smoothstep(24.0, 44.0, dist);
  float far = max(calm, smoothstep(2.0, 9.0, under9));
  float whole = smoothstep(55.0, 190.0, dist);
  float wide = mix(1.0, clamp(3.0 * inversesqrt(max(under9, 1e-3)), 1.0, 2.5), calm);

  // The pieces under this pixel, where they are too far off to draw one by one: the hardware averages the
  // cells over this pixel's footprint, so this is how many there are per cell and their mean colour.
  // (From afar they are read through the warp the zones run together by, zoneblend.ts: the edge of work is no staircase of tiles
  // there either.)
  vec2 warp = zoneWarp(cc) / m;
  vec2 cw = cc + warp * calm;
  vec4 pcs = textureGrad(uPieces, cw * inv, gx * inv * wide, gy * inv * wide);
  float dens = pcs.a * 16.0;
  vec3 colM = pcs.rgb / max(pcs.a, 1e-4);

  ivec2 tij = ivec2((int(cc.x) >> 3) & 511, int(cc.y) >> 3);
  vec4 td = texelFetch(uTileData, tij, 0);
  uint zone = uint(td.r * 255.0 + 0.5);
  uint flags = uint(td.g * 255.0 + 0.5);

  bool glows = (flags & 4u) != 0u && onGrid;
  vec4 shp = uZoneShape[zone];
  float aLen = shp.x;
  float bRad = shp.y;
  float hgt = shp.z;
  float span = 2.0 * (aLen + bRad);   // a painted piece's length, end to end (the patterns are laid out on it)

  vec2 major = (lx > ly ? ex : ey) / pxMaj;
  float sinE = clamp(dot(V, N), 0.02, 1.0);
  float cotE = sqrt(1.0 - sinE * sinE) / sinE;
  vec2 toCam2 = vec2(dot(V, Tu), dot(V, Tv));
  toCam2 /= max(length(toCam2), 1e-4);
  vec3 eyeH = Tu * toCam2.x + Tv * toCam2.y;   // along the glaze toward the eye, and across that
  vec3 acrossH = cross(N, eyeH);

  // Candy far larger than life, behind the title and in the cold open's flight (afar.ts): the true pieces shrink away under the first of
  // it, and where it can be made out the far field's mean gives way to bare glaze with that candy on it.
  float strewnK = 0.0;
  float real = 1.0;
  if (uAfar.x > 0.0) {
    strewnK = mix(afarSeen(uAfar.y - 1.0, pxMin, sinE), afarSeen(uAfar.y, pxMin, sinE), uAfar.z);
    real = uAfar.y < 0.5 ? max(afarTrue(cc, uAfar.z), 1e-3) : 1e-3;
    aLen *= real;
    bRad *= real;
    hgt *= real;
  }

  float fpc = max(length(gx), length(gy));     // cells under this pixel, the long way

  // The frosting: the zones blended across their boundaries, read through a noise warp, so that the colour
  // changes along a line free of the tiles' staircase (zoneblend.ts). Under an unfinished tile, which may hold
  // pieces, the blend reaches toward a neighbour only as far as the zone's pieces still stand out from it.
  // (Close by the change takes a metre or two; from afar, where that would be a cut, several.)
  vec2 zx = gx * (1.0 + 2.0 * far);
  vec2 zy = gy * (1.0 + 2.0 * far);
  vec2 soft = ZONE_SOFT * whole / m;
  zx.x += zx.x < 0.0 ? -soft.x : soft.x;
  zy.y += zy.y < 0.0 ? -soft.y : soft.y;
  float zFree = zoneZeta(cc + warp, zx, zy) - float(zone);
  float zb = zFree;
  if ((flags & 2u) == 0u) zb = mix(clamp(zb, -uZoneCap[zone].x, uZoneCap[zone].y), zb, far);
  zb = clamp(float(zone) + zb, 1.0, ${ZONES.length}.0);
  vec3 frost;
  vec3 tint;
  zoneBlend(zb, frost, tint);
  frost = vivid(frost, 1.0 + 0.25 * whole);
  // whose candy lies here, as far as its look goes: its tile's own zone, and from afar somewhere between two
  float zoneC = clamp(float(zone) + zFree * far, 1.0, ${ZONES.length}.0);
  int zone0 = int(min(zoneC, ${ZONES.length - 1}.0));
  float zoneK = zoneC - float(zone0);

  // ---- the edge of work: how far this point lies past the line where cleaned glaze begins, metres ----
  // The pieces left are smoothed over the cells round about (leftAbout); that goes out a cell and a half off the last of them, and
  // the line is where it is WORK_AT, about a hand's breadth on the cleaned side of every piece. How far off it a point lies is the
  // difference over the slope (edgeOfWork), and where nothing is left there is no lip (atLip).
  // Whole tiles are finished at once (Clean Sweep), and that line would go round every one of their corners. Smoothed over
  // blocks of four cells it cuts across them in a curve, and along a straight edge runs where the other does: the one farther
  // out is taken, so nothing stands on its wrong side.
  // (Where all the pieces are left about here, or none, there is no such line: four reads of blocks of four cells tell, one toward each
  // corner, as the line may turn one anywhere.)
  float kf = 16.0 / (m.x * m.y * uDensity);   // density texel -> share of an untouched donut's sprinkles
  vec4 about = vec4(textureLod(uPieces, (cw + 2.0) * inv, 2.0).a, textureLod(uPieces, (cw - 2.0) * inv, 2.0).a,
                    textureLod(uPieces, (cw + vec2(2.0, -2.0)) * inv, 2.0).a, textureLod(uPieces, (cw + vec2(-2.0, 2.0)) * inv, 2.0).a);
  float aboutMost = max(max(about.x, about.y), max(about.z, about.w));
  float aboutLeast = min(min(about.x, about.y), min(about.z, about.w));
#ifdef BAGEL
  bool some = aboutMost > 0.0;      // (the cheese below the last row is there as long as what lies in it, and is wiped off with that)
#else
  bool some = onGrid && aboutMost > 0.0;
#endif
  float past = some ? -2.0 : 1.0;
  float atLip = 0.0;
  vec2 clearDir = vec2(0.0);   // the way to the cleaned side
  if (some && aboutLeast * kf < WORK_NONE) {
    float lodW = clamp(log2(fpc * 1.4), 0.0, 2.0);
    vec4 wideE = edgeOfWork(cw, 2, kf, m);
    vec4 nearE = wideE;
    if (lodW < 1.0) nearE = edgeOfWork(cw, 0, kf, m);
    if (lodW > 0.0 && lodW < 2.0) {
      vec4 midE = edgeOfWork(cw, 1, kf, m);
      nearE = lodW < 1.0 ? mix(nearE, midE, lodW) : mix(midE, wideE, lodW - 1.0);
    }
    float joinW = clamp(0.5 + 0.5 * (nearE.x - wideE.x) / WORK_JOIN, 0.0, 1.0);
    past = mix(nearE.x, wideE.x, joinW) - WORK_JOIN * joinW * (1.0 - joinW);
    atLip = mix(nearE.w, wideE.w, joinW);
    clearDir = -mix(nearE.yz, wideE.yz, joinW);
    clearDir /= max(length(clearDir), 1e-4);
  }
  // how wide a pixel is across the line, and so how wide the lip has to be to be seen: no less than a pixel or so, up to a point
  float acrossW = max(abs(dot(clearDir, ex)) + abs(dot(clearDir, ey)), 1e-4);
#ifdef BAGEL
  if (!onGrid) acrossW = max(acrossW, fpLip);
#endif
  float lipW = clamp(1.1 * acrossW, LIP_W, LIP_MOST);
  float bare = smoothstep(-0.7 * lipW, 0.3 * lipW, past);
  // (where a pixel is wider than the lip, by how many pieces lie under it)
  bare = mix(bare, 1.0 - smoothstep(0.0, 0.4, dens / (m.x * m.y * uDensity)), calm * smoothstep(0.3, 0.8, acrossW));

  // Pieces are drawn one by one only while the footprint, cut into up to uAniso
  // samples along its long side, stays under about a piece's width. Past that the
  // filtered density takes over; both read the same bits, so nothing pops.
  float nS = clamp(ceil(pxMaj / pxMin - 0.25), 1.0, uAniso);
  float pxEff = max(pxMaj / nS, pxMin);
  float pr = min(bRad, 0.01);
  // (at a low angle a piece shows its side: what stands up of it is laid out along the ground, and the footprint's long side lies along that)
  float stands = 0.5 * hgt * cotE;
  float wA = onGrid ? 1.0 - max(smoothstep(1.6 * pr, 3.4 * pr, pxMin), smoothstep(1.6, 3.4, pxEff / (pr + stands))) : 0.0;

  float coverA = 0.0;
  vec3 colA = vec3(0.0);
  vec3 seenA = vec3(0.0);   // of what the painted pieces show here: their tops, and their sides to either hand
  vec3 colS[4];             // the same sample by sample, for the screen's own way of averaging: the colour there ...
  vec4 seenS[4];            // ... what is seen of the piece, and how much of the sample it fills
  float shadeA = 0.0;       // how much of the lamp's light the pieces round about keep from the glaze here
  float touchA = 1.0;       // how much of the light from all round they leave it (shapes.ts PIECE_TOUCH)
  float openA = 1.0;        // nothing within a finger's breadth of a piece

  // The hand-over (FIELD_FADE): well inside the band every piece about this pixel is the near field's, well
  // past it every one is ours, and between each piece is checked by its turn. (The margins cover the
  // sub-cells searched and the look toward the camera for pieces standing up in front.)
  vec2 fromMid = fieldDelta(cc);
  float dPix = length(fromMid);
  bool allNear = dPix < uFieldAt.z - 0.3;
  bool handing = !allNear && dPix < uFieldAt.w + 0.5;
  // the share of the pieces round this pixel that the frosting draws, for the mean
  float tPix = fadeAt(dPix);
  // what stands on the glaze about here holds light off (castmap.ts)
  vec2 held = castAt(fromMid, dPix);

  // A piece's shadow (shapes.ts PIECE_SHADOW): the piece laid along the glaze away from the lamp, softer the farther it falls.
  float slant = ${PIECE_SHADOW.least.toFixed(3)} + ${PIECE_SHADOW.slope.toFixed(3)} * length(toLamp);
  vec2 lean = toLamp * (uZoneFar[zone].y * slant / max(length(toLamp), 1e-3));
  float lean2 = max(dot(lean, lean), 1e-8);
  float softS = ${PIECE_SHADOW.soft.toFixed(4)} + 0.4 * pxEff;
  float touchW = ${PIECE_TOUCH.least.toFixed(4)} + ${PIECE_TOUCH.reach.toFixed(3)} * hgt;
  float touchK = uZoneMade2[zone].w;
  // how far from a piece's side any of that can be: past it, it does nothing to the glaze here
  float reachS = max(max(BANK_W, touchW), sqrt(lean2) + softS + ${PIECE_SHADOW.softer.toFixed(3)} * hgt + ${Math.max(PIECE_SHADOW.foot - 1, 0).toFixed(3)} * bRad);
  vec2 bankA = vec2(0.0);   // the glaze climbs a little up every piece set in it: which way it is turned there
  vec2 dentA = vec2(0.0);   // ... and falls toward where one was

  if (wA > 0.0) {
    int ns = int(nS);
    vec3 colSum = vec3(0.0);
    openA = 0.0;
    touchA = 0.0;
    for (int k = 0; k < 4; k++) {
      if (k >= ns) break;
      vec2 pc = cc + major * (pxMaj * ((float(k) + 0.5) / nS - 0.5)) / m;
      // The nine sub-cells around the sample: the shadows on it, and the piece lying here if any.
      // (What a piece does to the glaze about it fades toward the edge of what is searched, or it would end there in a straight cut.)
      ivec2 sbase = ivec2(floor(pc * 4.0));
      vec2 inS = fract(pc * 4.0);
      vec3 seenU = vec3(smoothstep(0.0, 0.5, 1.0 - inS.x), 1.0, smoothstep(0.0, 0.5, inS.x));
      vec3 seenV = vec3(smoothstep(0.0, 0.5, 1.0 - inS.y), 1.0, smoothstep(0.0, 0.5, inS.y));
      float best = 1e3;
      float bestKey = 1e3;
      float shadow = 0.0;
      float touch = 1.0;
      float nearest = 1e3;
      uint bestH = 0u;
      vec2 bestD = vec2(0.0);     // the piece on top here: from its middle, and its heading
      vec2 bestAx = vec2(1.0, 0.0);
      ivec3 bestCS = ivec3(0);   // its cell and slot
      for (int j = -1; j <= 1; j++) {
        for (int i = -1; i <= 1; i++) {
          ivec2 sc = sbase + ivec2(i, j);
          int cyi = sc.y >> 2;
          if (cyi < 0 || cyi >= 1024) continue;
          int cxi = sc.x >> 2;
          uint slot = uint((sc.y & 3) * 4 + (sc.x & 3));
          uint cell = (uint(cyi) << 12u) | uint(cxi & 4095);
          uint h = slotHash(cell, slot);
          // A piece that is gone may have left its bed: one place in eight shows one (which of them had a piece at first the picture does
          // not know).
          bool gone = ((maskAt(cxi, cyi) >> slot) & 1u) == 0u;
          if (gone && (h & 0x00010101u) != 0u) continue;
          vec2 at = vec2(float(cxi), float(cyi)) + slotPos(slot, h);
          vec2 d = (pc - at) * m;
          float rot = slotRot(h);
          vec2 ax = vec2(cos(rot), sin(rot));
          vec2 q = d - ax * clamp(dot(d, ax), -aLen, aLen);
          float dd = length(q) - bRad;
          float seen2 = seenU[i + 1] * seenV[j + 1];
          if (gone) {
            // (it falls smoothly from its rim to its middle line; every bed about here counts, as far as it is searched for, so the glaze
            // runs from one into the next without a crease)
            vec2 b = q / (BED_W.x * bRad + BED_W.y);
            float rim = max(1.0 - dot(b, b), 0.0);
            dentA -= b * (rim * rim * seen2);
            continue;
          }
          nearest = min(nearest, dd);
          if (dd < reachS) {
            // (between two pieces close together the glaze that climbs up both is a valley with a round floor)
            float climb = 1.0 - clamp(dd / BANK_W, 0.0, 1.0);
            bankA += q * (climb * climb * seen2 / max(dd + bRad, 1e-4));
            float near = 1.0 - clamp(dd / touchW, 0.0, 1.0);
            touch *= 1.0 - touchK * near * near * seen2;
            // the part of it the way to the lamp comes nearest to: from its foot (0) to its top (1)
            float up = clamp(-dot(q, lean) / lean2, 0.0, 1.0);
            vec2 e = d + lean * up;
            float soft = softS + ${PIECE_SHADOW.softer.toFixed(3)} * hgt * up;
            float off = length(e - ax * clamp(dot(e, ax), -aLen, aLen)) - bRad * (${PIECE_SHADOW.foot.toFixed(3)} - ${PIECE_SHADOW.top.toFixed(3)} * up);
            shadow = max(shadow, (1.0 - smoothstep(-0.6 * soft, soft, off)) * seen2);
          }
          if (handing && fadeTurn(slot, hash32(h ^ 0x68bc21ebu)) >= fieldFade(at) + 0.002) continue;   // the near field draws it
          // Where pieces overlap, the one of the higher layer lies on top, as in the near field (field.ts). Along an outline, a
          // pixel wide, it is the one that fills more of the pixel: else the glaze under both would show in a line between them.
          float key = dd < -0.5 * pxEff ? -1.0 - layerOf(slot) : dd;
          if (key < bestKey) { bestKey = key; best = dd; bestH = h; bestD = d; bestAx = ax; bestCS = ivec3(cxi, cyi, int(slot)); }
        }
      }
      // (the shadow is cast by every piece, whoever draws it: the near field's cast none on the glaze)
      shadeA += shadow;
      touchA += touch;
      openA += smoothstep(0.01, 0.05, nearest);
      if (allNear) continue;
      float cov = 0.0;
      vec3 col = vec3(0.0);
      vec3 part = vec3(1.0, 0.0, 0.0);
      if (best < pxEff) {
        cov = clamp(0.5 - best / pxEff, 0.0, 1.0);
#ifdef BAGEL
        if (uZoneHole[zone] > 0.0) cov *= clamp(0.5 + (length(bestD) - uZoneHole[zone]) / pxEff, 0.0, 1.0);
#endif
        col = isCandy(bestCS.x, bestCS.y, uint(bestCS.z)) ? uCandyFar : variantColor(zone, slotRoll(bestH), bestD, bestAx, span, pxEff) * faceTone(zone, bestH, 0u);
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
        // how far toward the eye the piece on top here reaches, its layer counted (glsl.ts, layerOf)
        float perLayer = LAYER * sinE * cotE;
        float topAt = best < 0.0 ? min(leaves(bestD, bestAx, aLen, bRad, toCam2), sweep) + perLayer * layerOf(uint(bestCS.z)) : 0.0;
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
            // (the piece whose foot is here shows its top there, and past its foot, away from the eye, what stands up of it)
            bool foot = cov > 0.0 && ivec3(cxi, cyi, int(slot)) == bestCS;
            uint cell = (uint(cyi) << 12u) | uint(cxi & 4095);
            uint h = slotHash(cell, slot);
            vec2 at = vec2(float(cxi), float(cyi)) + slotPos(slot, h);
            if (handing && fadeTurn(slot, hash32(h ^ 0x68bc21ebu)) >= fieldFade(at) + 0.002) continue;
            float rot = slotRot(h);
            vec2 ax = vec2(cos(rot), sin(rot));
            vec4 sh = stripHit((at - pc) * m, ax, aLen, toCam2, sweep);
            if (sh.x < bRad && (!foot || sh.y > 0.0)) {
              // (one that reaches less far toward the eye than the piece on top here lies under that, and does not stand in front of it)
              if (!foot && topAt > 0.0 && min(leaves((pc - at) * m, ax, aLen, bRad, toCam2), sweep) + perLayer * layerOf(slot) < topAt) continue;
              float top = foot ? cov : 0.0;
              cov = 1.0;
              vec2 q = sh.zw - ax * clamp(dot(sh.zw, ax), -aLen, aLen);
              bool right = dot(Tu * q.x + Tv * q.y, acrossH) > 0.0;
              col = isCandy(cxi, cyi, slot) ? uCandyFar : variantColor(zone, slotRoll(h), sh.zw, ax, span, pxEff) * faceTone(zone, h, right ? 1u : 2u);
              part = right ? vec3(top, 1.0 - top, 0.0) : vec3(top, 0.0, 1.0 - top);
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
      colS[k] = col;
      seenS[k] = vec4(part, cov);
    }
    colA = coverA > 1e-4 ? colSum / coverA : vec3(0.0);
    seenA /= max(coverA, 1e-4);
    coverA /= nS;
    shadeA /= nS;
    openA /= nS;
    touchA /= nS;
    bankA /= nS;
    dentA /= nS;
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
  // (Where no piece shows, on cleaned glaze and on what is seen of the glaze between painted ones, none of this is worked out.)
  bool small = onGrid && wA < 1.0 && tPix > 0.0 && dens > 0.0 && strewnK < 1.0;    // some are too small to draw one by one
  vec4 fl = mix(uZoneFar[zone0], uZoneFar[zone0 + 1], zoneK);
  float evenly = 1.0 + ${EVENLY.toFixed(3)} * pcs.a;       // (pcs.a: the share of the grid's places that have a piece)
  float hides = 1.0;        // the ground a piece hides at this angle
  float wTop = 1.0;
  float toTop = 0.0, toSide = 0.0;     // of a painted piece's sides seen as top, or the other way about
  // The donut's own form, from afar. The lamp hangs over the Pass's side of the ring: the far side has two thirds of its light. The inside
  // of the hole sees the ring across from it and not the room.
  vec3 fromLamp = LAMP_AT - vWorld;
  float farLamp = mix(1.0, min(LAMP_NEAR2 / dot(fromLamp, fromLamp), 1.1) * min(LAMP_NEAR2 / dot(fromLamp, fromLamp), 1.1), whole);
  float farOpen = 1.0 - whole * (0.3 * smoothstep(0.35, 1.75, -v) + 0.25 * smoothstep(1.15, 1.9, v));
  // the light on each, in parts (glsl.ts candyParts), for every colour lit here
  vec3 kdT = vec3(0.0), kbT = vec3(0.0), ksT = vec3(0.0), kdA = vec3(0.0), kbA = vec3(0.0), ksA = vec3(0.0), kdB = vec3(0.0), kbB = vec3(0.0), ksB = vec3(0.0);
  vec4 made2 = mix(uZoneMade2[zone0], uZoneMade2[zone0 + 1], zoneK);
  if (small || (onGrid && coverA > 0.0)) {
    float elev = degrees(asin(sinE));
    float ek = ${FAR_ELEVATIONS.slice(1).map((e, i) => `clamp((elev - ${FAR_ELEVATIONS[i]}.0) / ${e - FAR_ELEVATIONS[i]}.0, 0.0, 1.0)`).join(' + ')};
    vec3 at3 = vec3(1.0 / ${FAR_DEPTHS.length * 3}.0, (ek + 0.5) / ${FAR_ELEVATIONS.length}.0, (zoneC + 0.5) / ${ZONES.length + 1}.0);
    hides = textureLod(uSeen, vec3(${FAR_DEPTHS.length * 2}.5 * at3.x, at3.yz), 0.0).z / sinE;
    float ak = clamp(log2(1.0 + nPerM2 * evenly * max(hides - fl.x, 0.0)), 0.0, ${FAR_DEPTHS.length - 1}.0);
    vec4 sn = textureLod(uSeen, vec3((ak + 0.5) * at3.x, at3.yz), 0.0);
    vec4 sn2 = textureLod(uSeen, vec3((ak + ${FAR_DEPTHS.length}.5) * at3.x, at3.yz), 0.0);
    vec2 rho = textureLod(uSeen, vec3((ak + ${FAR_DEPTHS.length * 2}.5) * at3.x, at3.yz), 0.0).xy;
    vec3 nTop = normalize(eyeH * sn.y + N * sn.z);
    vec3 nSideA = normalize(eyeH * sn.w + acrossH * sn2.x + N * sn2.y);
    vec3 nSideB = normalize(eyeH * sn.w - acrossH * sn2.x + N * sn2.y);
    wTop = sn.x;
    if (wA > 0.0) {
      // (as much of what the painted pieces show is tops as of the modelled ones from here: painted, a piece has its foot for a top)
      float foot = clamp(fl.x / hides, 0.05, 0.95);
      toTop = clamp((wTop - foot) / (1.0 - foot), 0.0, 1.0);
      toSide = clamp(1.0 - wTop / foot, 0.0, 1.0);
      seenA = topAndSides(seenA, toTop, toSide);
    }
    vec4 made = mix(uZoneMade[zone0], uZoneMade[zone0 + 1], zoneK);
    // (a glint, small and many times as bright as white, is held at white on the screen before it is averaged with what is round it; here it is
    // spread over a whole face, and what is left of it is this)
    if (screenMix()) made.x = min(made.x, GLINT_ROOM * (1.0 + log(max(made.x, GLINT_ROOM) / GLINT_ROOM)));
    float lampP = (1.0 - held.r) * farLamp;
    float openP = (1.0 - 0.6 * held.g) * farOpen;
    candyParts(nTop, V, made, made2, lampP, sn2.z * openP, rho.x, kdT, kbT, ksT);
    candyParts(nSideA, V, made, made2, lampP, sn2.w * openP, rho.y, kdA, kbA, ksA);
    candyParts(nSideB, V, made, made2, lampP, sn2.w * openP, rho.y, kdB, kbB, ksB);
    float even = 1.0 - METAL_DARK * made2.y * made2.y;
    kdT *= even;
    kdA *= even;
    kdB *= even;
  }
  vec3 sM = vec3(1.0, 0.0, 0.0);
  vec3 colB = colM;     // the pieces' mean colour about here ...
  vec3 own = colM;      // ... and the colour of the one piece this pixel shows most of
  float ownK = 0.0;     // by how much
  if (small) {
    // Each piece hides the ground its closest model casts along the line of sight (shapes.ts silhouette: from
    // above its outline, at a low angle that and what stands up of it, laid along the ground toward the eye);
    // lying about at random they would hide 1 - exp(-n a) of the ground, and they lie more evenly than that. In the
    // hand-over band, only the share of the pieces that the near field no longer draws.
    coverM = 1.0 - exp(-nPerM2 * tPix * evenly * hides);
    vec3 all = mix(texelFetch(uPalette, ivec2(${PALETTE_ALL}, zone0), 0).rgb, texelFetch(uPalette, ivec2(${PALETTE_ALL}, zone0 + 1), 0).rgb, zoneK);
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
      own = isCandy(ci.x, ci.y, slot) ? uCandyFar : texelFetch(uPalette, ivec2(${PALETTE_OWN} + int((slotRoll(h) * nv) >> 8u), int(zone)), 0).rgb;
      float nFp = nPerM2 * tPix * pxMaj * pxMin;   // pieces whose foot lies under this pixel
      ownK = inversesqrt(1.0 + nFp) * (1.0 - far);
    }
    // (it stands out from that by what the pieces about it happen to be, which keeps a grain in the sugar: as soft as the ground it is
    // counted over is wide, and as strong from far off, where thousands lie under it and their chances even out, as from nearer by)
    float grain = clamp(0.28 * wide * sqrt(under9), 0.9, 3.2) * (1.0 - smoothstep(0.02, 0.14, abs(zFree)));
#ifdef BAGEL
    // (salt comes in white, pink, blue and smoked, farther apart than the colours of any candy)
    grain *= 0.68;
#endif
    // (mixed as light, all the colours of a zone's candy come to grey; the eye that made out the pieces a moment ago keeps their colour)
    colB = mix(colM, max(vivid(all, 1.0 + 0.55 * whole) + (colM - all) * grain, vec3(0.0)), far);
    colG = max(colB + (own - all) * ownK, vec3(0.0));
    sM = vec3(wTop, 0.5 - 0.5 * wTop, 0.5 - 0.5 * wTop);
    litM = colG * (kdT * sM.x + kdA * sM.y + kdB * sM.z) + colG * colG * (kbT * sM.x + kbA * sM.y + kbB * sM.z) + ksT * sM.x + ksA * sM.y + ksB * sM.z;
  }

  float cover = mix(coverM, coverA, wA);
  vec3 sprAlbedo = colM;
  vec3 sprLit = vec3(0.0);
  if (cover > 1e-4) {
    sprAlbedo = (colG * coverM * (1.0 - wA) + colA * coverA * wA) / cover;
    // (painted pieces are lit the same way, by what they show here: tops, or sides to either hand)
    vec3 litA = colA * (kdT * seenA.x + kdA * seenA.y + kdB * seenA.z) + colA * colA * (kbT * seenA.x + kbA * seenA.y + kbB * seenA.z) + ksT * seenA.x + ksA * seenA.y + ksB * seenA.z;
    sprLit = (litM * coverM * (1.0 - wA) + litA * coverA * wA) / cover;
  }
  vec3 sprEnc = vec3(0.0);
  vec3 sprSq = vec3(0.0);
  vec4 more = vec4(0.0);
  if (cover > 1e-4 && screenMix()) {
    float farK = coverM * (1.0 - wA) / cover;
    if (farK > 0.0) {
      // the piece this pixel shows most of
      vec3 e3 = litEnc(own, sM, kdT, kbT, ksT, kdA, kbA, ksA, kdB, kbB, ksB, sprSq);
      // Under a far pixel the samples fall on pieces of every colour the zone has: on the screen their mean is the mean of each
      // colour as it goes on the screen, a shade darker than the mean colour's. Two colours stand for all of them (worldtex.ts
      // twoFor), moved by as much as the pieces about here differ from the zone's, and more of the pixel is the one piece's the fewer lie
      // under it.
      vec3 one = texelFetch(uPalette, ivec2(${PALETTE_TWO}, int(zoneC + 0.5)), 0).rgb;
      vec3 two = texelFetch(uPalette, ivec2(${PALETTE_TWO + 1}, int(zoneC + 0.5)), 0).rgb;
      vec3 share = texelFetch(uPalette, ivec2(${PALETTE_TWO + 2}, int(zoneC + 0.5)), 0).rgb;
      vec3 moved = colB - mix(one, two, share);
      vec3 q1 = vec3(0.0), q2 = vec3(0.0);
      vec3 e1 = litEnc(max(one + moved, vec3(0.0)), sM, kdT, kbT, ksT, kdA, kbA, ksA, kdB, kbB, ksB, q1);
      vec3 e2 = litEnc(max(two + moved, vec3(0.0)), sM, kdT, kbT, ksT, kdA, kbA, ksA, kdB, kbB, ksB, q2);
      sprEnc = mix(mix(e1, e2, share), e3, ownK);
      sprSq = mix(mix(q1, q2, share), sprSq, ownK);
      // A pixel's four samples are averaged on the screen: a quarter of what tells them apart is left from pixel to pixel where each falls
      // on another piece, all of it where pieces are many pixels wide (fitted by strewing pieces: tests/rules/farlook.test.ts). A painted
      // piece's pixels differ as the near field's do. (From afar there is no near field to go on from: all is averaged in light.)
      float px = 58.0 * pxMin;
      float apart = mix(0.25 + 0.75 * exp(-px * sqrt(px)), 1.0, calm);
      vec3 differ = (e2 - e1) * (cover * ownK);
      more = vec4(differ * differ * share * (1.0 - share) * (1.0 - apart), apart) * farK;
    }
    if (farK < 1.0) {
      // The painted pieces under a pixel's samples, each lit by itself and then averaged as they go on the screen: mixed as light first, a
      // pixel with a pale piece and a dark one in it came out paler than the screen shows such a pair of the near field's.
      vec3 sum = vec3(0.0);
      for (int k = 0; k < 4; k++) {
        if (k >= int(nS)) break;
        vec3 c = colS[k];
        vec3 seen = topAndSides(seenS[k].xyz, toTop, toSide);
        sum += seenS[k].w * encodeS(c * (kdT * seen.x + kdA * seen.y + kdB * seen.z) + c * c * (kbT * seen.x + kbA * seen.y + kbB * seen.z) + ksT * seen.x + ksA * seen.y + ksB * seen.z);
      }
      vec3 eA = sum / max(coverA * nS, 1e-4);
      sprEnc = mix(eA, sprEnc, farK);
      sprSq = mix(eA * eA, sprSq, farK);
      // (a modelled piece has a glint on it, and its faces are lit unevenly, where a painted one is of one shade)
      more.xyz -= eA * eA * (PAINTED_SPREAD * cover * (1.0 - farK));
    }
  }

  // ---- the glaze, and the dough where it ends ----
  cover *= 1.0 - strewnK;
  more.xyz *= 1.0 - strewnK;
  // Sparse ground (VER-067): a few stragglers cover too little of the glaze to show from afar, and the glaze between them
  // would read as cleaned. Close by the edge of work says what is cleaned; from farther off, where the pieces are told apart no
  // more, glaze is worked glaze, dull and scuffed, as long as any are left round it, more of it the more are (worked(): a
  // tile at the Clean Sweep's 3% looks three-quarters worked), read from the grid over two cells or the pixel, whichever is
  // more.
  float farOff = smoothstep(0.12, 0.6, fpc);
  float workedW = 0.0;
  if (onGrid && farOff > 0.0) workedW = worked(textureLod(uPieces, cw * inv, log2(max(2.0, fpc))).a * kf);
  float clean = bare * (1.0 - max(workedW, fillM) * farOff);
#ifdef BAGEL
  // Cream cheese is wiped off, down to the crust, and between the two there is an edge, a little ragged as the cheese was spread, where the
  // donut's glaze goes from dull to wet over a hand's breadth. From here on what is clean is what is crust, below the cheese too.
  float row = onGrid || sideA ? cy : cy - uCyWrap;
  const vec2 spreadAt = vec2(1.0 / SPREAD_CELLS);
  vec4 spread = textureGrad(uSpread, vec2(cx, row) * spreadAt, dcx * spreadAt, dcy * spreadAt);
  vec4 sweeps = textureGrad(uSpread, vec2(cx, row) * (spreadAt / LARGER), dcx * (spreadAt / LARGER), dcy * (spreadAt / LARGER));
  const vec2 crustAt = vec2(1.0 / CRUST_CELLS);
  vec4 baked = textureGrad(uCrust, vec2(cx, row) * crustAt, dcx * crustAt, dcy * crustAt);
  vec4 patches = textureGrad(uCrust, vec2(cx, row) * (crustAt / LARGER), dcx * (crustAt / LARGER), dcy * (crustAt / LARGER));
  past += (spread.b - 0.25) * 0.09 * atLip * (1.0 - smoothstep(0.02, 0.12, acrossW));
  float wiped = smoothstep(-0.6 * acrossW, 0.6 * acrossW, past - CHEESE_FOOT * lipW);
  wiped = mix(wiped, bare, calm * smoothstep(0.3, 0.8, acrossW)) * (1.0 - max(workedW, fillM) * farOff);
  float crusty = 1.0 - iced * (1.0 - wiped);
  clean = crusty;
#else
  // (the glaze shines between pieces larger than life, half as much as where they are gone)
  clean = max(clean, 0.5 * strewnK);
#endif

  // A slow swell on the surface, so that reflections move. Seen from far off a pixel covers many swells: they average out to
  // a flat surface a little rougher, instead of breaking the reflection into blotches.
  float still = 1.0 - smoothstep(0.1, 0.8, fpc);
#ifndef BAGEL
  float row = onGrid || sideA ? cy : cy - uCyWrap;    // (it goes on over the drips and the dough on either side)
#endif
  vec3 sw = ringNoiseD(cc.x, RN_SWELL, row * ${RING_NOISE.swell}, vec2(0.0));
  vec2 tilt = sw.yz * (0.022 * still);
  // (under the skin that mirrors the room the glaze is poured more unevenly than that: its body takes the light in soft cushions)
  vec2 poured = sw.yz * (CUSHION * (1.0 - smoothstep(0.8, 3.0, fpc)));
#ifdef BAGEL
  // the cheese as the knife left it, in strokes as wide as a stride and in sweeps as wide as a room; and the crust's own bumps and blisters
  vec2 knife = (spread.rg - 0.502) * SPREAD_STEEP + (sweeps.rg - 0.502) * (0.42 * SPREAD_STEEP);
  vec2 bumps = (baked.rg - 0.502) * CRUST_STEEP + (patches.rg - 0.502) * (0.3 * CRUST_STEEP);
  tilt += mix(knife, bumps, crusty);
  poured *= 1.0 - crusty;
  bankA *= 1.0 - crusty;
#else
  // pieces that are gone have left their beds in it, so shallow that only what the glaze mirrors shows them
  tilt += dentA * (BED_K * bare * (1.0 - smoothstep(0.15, 0.6, pxEff / BANK_W)));
#endif
  tilt += bankA * (BANK_K * (1.0 - smoothstep(0.35, 0.9, pxEff / BANK_W)));
  // The lip along the edge of work: covered glaze ends in a rounded bank, a finger high, that falls to the cleaned glaze.
  // Off to where a pixel is as wide as it, it is a line of light on the lamp's side and of shade on the other.
  float x = past / lipW;
  float bank = clamp(1.0 - abs(x + 0.1) / 0.75, 0.0, 1.0);
  bank = bank * bank * (3.0 - 2.0 * bank);
#ifdef BAGEL
  float edgeK = LIP_W / lipW * (1.0 - smoothstep(0.35, 1.0, acrossW)) * atLip;
#else
  float edgeK = onGrid ? LIP_W / lipW * (1.0 - smoothstep(0.35, 1.0, acrossW)) * atLip : 0.0;
#endif
  // (A pixel sees a strip of it, and from farther off the lip leans a good way over under one pixel. A light mirrored in it is a line thinner than
  // that and would break into dots: the strip is taken in four parts, below.)
  vec2 level = tilt;
  vec3 leanTo = Tu * clearDir.x + Tv * clearDir.y;
  float strip = acrossW / lipW;
  vec4 leans = edgeK * vec4(lipLean(x - 0.375 * strip), lipLean(x - 0.125 * strip), lipLean(x + 0.125 * strip), lipLean(x + 0.375 * strip));
  float turns = max(max(leans.x, leans.y), max(leans.z, leans.w)) - min(min(leans.x, leans.y), min(leans.z, leans.w));
  tilt += clearDir * dot(leans, vec4(0.25));
  // ... and lies in the light, or in its own shade where the lamp is behind it
  float behind = max(-dot(clearDir, toLamp), 0.0);
#ifdef BAGEL
  // (as thick as it is, it lays a shadow on the crust, and holds light off close under it whatever way it faces)
  float lipShade = max(smoothstep(-0.5, 0.3, x) * (1.0 - smoothstep(0.35, 0.6 + 1.6 * behind, x)) * min(1.6 * behind, 1.0), 0.6 * exp(-7.0 * abs(x - CHEESE_FOOT))) * edgeK;
#else
  float lipShade = smoothstep(-0.4, 0.2, x) * (1.0 - smoothstep(0.4, 1.7, x)) * behind * edgeK;
#endif

  // the glaze rolls over where it ends
  float roll = onGrid ? 0.0 : 1.0 - clamp(lip / DRIP_ROUND, 0.0, 1.0);
  vec2 outward = normalize(vec2(-steep, sideA ? 1.0 : -1.0));
#ifdef BAGEL
  roll *= 1.0 - crusty;
#endif
  tilt += outward * (roll * roll * 1.9);

#ifdef BAGEL
  // The cheese is one colour through, a breath lighter where it stands thin along a stroke. The crust is its zone's, toasted darker and lighter in
  // specks, in blisters and in patches metres wide, and below the last row it goes over into one that is the same all round the bagel.
  float below = onGrid ? 0.0 : min(pastA, pastB) * CELL_H;
  vec3 base = frost * (0.97 + 0.05 * spread.b + 0.1 * spread.a);
  if (crusty > 0.0) {
    float tone = CRUST_LEAST + CRUST_TONE * baked.b + CRUST_PATCH * (patches.b - 0.5) + CRUST_BLISTER * baked.a;
    vec3 toast = mix(tint, uDough, smoothstep(1.0, 14.0, below));
    // (what is baked darker is redder as well, and what is baked less more golden)
    vec3 crust = toast * mix(vec3(tone, tone * tone, tone * tone * tone), vec3(tone), step(1.0, tone));
    base = mix(base, crust, crusty);
  }
#else
  // cleaned glaze is wet through: its colour is deeper and clearer than under the dust of sugar that lies between the pieces
  vec3 base = mix(mix(frost, tint, 0.1), frost * mix(vec3(1.0), frost, 0.3), clean);
#endif
  // worked glaze with only a few pieces left on it is smeared, a shade darker (sugar dust): read from afar
  // as not yet clean, where the pieces themselves are too small to see
  base *= 1.0 - 0.18 * workedW * (1.0 - fillM) * farOff;

#ifdef BAGEL
  float cheeseEdge = max(-lip, 0.0);
  float under = (1.0 - iced) * (1.0 - wiped) * exp(-cheeseEdge * 1.5);
  // (in a trough between two ridges less of the room is seen)
  float trough = mix(clamp(0.8 + 0.8 * spread.b, 0.0, 1.12) * clamp(0.9 + 0.4 * sweeps.b, 0.0, 1.1), 1.0, crusty);
  // (and what light there is has been through the cheese: its shade is deeper in colour, not grey)
  base *= mix(vec3(1.0), 0.3 + 0.7 * frost / max(max(frost.r, frost.g), max(frost.b, 1e-3)), clamp(1.7 * (1.0 - trough), 0.0, 1.0));
#else
  // The dough: a fried skin, paler toward the glaze, with its bumps, crumbs and pores (crust.ts), a little darker and lighter in soft
  // patches a metre or two wide that calm down from afar.
  float below = max(-lip, 0.0);
  float pore = 0.0;
  if (iced < 1.0) {
    vec2 crumbAt = 1.0 / vec2(${CRUMB_CELLS}.0);
    vec4 crumb = textureGrad(uCrumb, vec2(cx, cy) * crumbAt, dcx * crumbAt, dcy * crumbAt);
    pore = crumb.a;
    float baked = DOUGH_LEAST + DOUGH_TONE * crumb.b + 0.3 * (sw.x - 0.5) * (1.0 - smoothstep(0.8, 2.5, fpc));
    vec3 dough = mix(uDoughShadow, uDough, clamp(baked, 0.0, 1.0));
    dough = mix(dough, uDough * vec3(1.12, 1.2, 1.3), 0.5 * exp(-below * 0.9));
    dough *= 1.0 - DOUGH_PORE * pore;
    base = mix(dough, base, iced);
    tilt = mix((crumb.rg - 0.502) * 1.3, tilt, iced);
  }
  float dry = 1.0 - iced;
#endif

  // How much of the lamp's light reaches this place, and of the light from all round.
  float shadeM = 1.0 - exp(-nPerM2 * max(fl.y * slant * fl.z + fl.w, 0.0));
  float shade = onGrid ? mix(shadeM, shadeA, wA) * SHADE_K * (1.0 - strewnK) : 0.0;
#ifndef BAGEL
  float under = dry * exp(-below * 2.2);          // the dough under the glaze's edge
#endif
  float lamp = (1.0 - shade) * (1.0 - held.r) * (1.0 - 0.6 * lipShade) * (1.0 - 0.75 * under) * farLamp;
  float touched = onGrid ? mix(exp(-nPerM2 * evenly * mix(uZoneShape[zone0].w, uZoneShape[zone0 + 1].w, zoneK)), touchA, wA) * (1.0 - CROWD * fillM) : 1.0;
  touched = mix(touched, 1.0, strewnK);
#ifdef BAGEL
  touched *= trough;
#endif
  float open = touched * (1.0 - 0.6 * held.g) * (1.0 - 0.25 * lipShade) * (1.0 - 0.35 * under) * farOpen;

  vec3 Ng = normalize(N + Tu * tilt.x + Tv * tilt.y);
  vec3 Nb = normalize(N + Tu * (tilt.x + poured.x) + Tv * (tilt.y + poured.y));     // its body's
  float ndv = max(dot(Ng, V), 0.0);
#ifdef BAGEL
  // (what the crust mirrors is as soft as its shine: a bump lights up on one side, and does not break the room in it to pieces)
  vec3 Nm = normalize(N + Tu * (tilt.x - 0.75 * crusty * bumps.x) + Tv * (tilt.y - 0.75 * crusty * bumps.y));
#else
#define Nm Ng
#endif
  // reflectance of sugar glaze head-on is a few percent (a wet coat over it when clean); at a grazing look it is held to 0.4 so far
  // glaze keeps its zone's colour
#ifdef BAGEL
  // (cream cheese has the soft light of a satin on it; the crust was boiled and shines)
  float fr = mix(min(0.6 * fresnel(0.04, ndv), 0.06), min(fresnel(0.05, ndv), 0.17), clean);
#else
  float fr = min(fresnel(mix(0.045, 0.1, clean), ndv), 0.4);
  // ... and covered glaze has little of the room in it, scuffed as it is and with pieces lying all over it. On a pale
  // frosting that hardly shows; over a deep one the full few percent of a bright room would lie as a grey light.
  fr *= mix(mix(0.3, 1.0, smoothstep(0.1, 0.45, dot(frost, LUMA))), 1.0, clean);
  fr = mix(0.3 * (1.0 - pore) * fresnel(0.02, ndv), fr, iced);
#endif
  // Light goes into the glaze and comes back out coloured, farther on: it keeps its colour in the shade instead of going
  // grey, and where it is thin, at a lip, it glows.
  float kw = clamp(dot(Nb, uKeyDir) * 0.5 + 0.5, 0.0, 1.0);
  float thin = max(bank * edgeK, roll * iced);
#ifdef BAGEL
  thin = max(thin, 0.5 * spread.a) * (1.0 - crusty);
#endif
  vec3 sss = base * mix(vec3(1.0), base, 0.6) * (uKeyCol * (kw * (1.0 - 0.6 * held.r)) + uFillCol * 0.5) * (0.16 + 0.16 * thin) * open;
#ifdef BAGEL
  sss *= 1.0 - 0.7 * crusty;
#endif
  // (in the shade it is what comes through the glaze that is seen: a deeper colour, not a greyer one)
  vec3 pure = base / max(max(base.r, max(base.g, base.b)), 1e-3);
  vec3 glaze = (base * mix(vec3(1.0), pure, 0.6 * (1.0 - lamp * touched)) * diffuseShaded(Nb, lamp) * open + sss) * (1.0 - fr);

  // Gloss: cleaned glaze is thick wet sugar with the room in it (the lamps soft discs, the window its shape),
  // covered glaze a dull scuffed sheen. That contrast is the reward. (What the glaze shows is softer than its
  // swell bends it, so a lamp is one glow in it and never a row of streaks; where the swells are too far off to be seen
  // one by one, they blur what the glaze shows instead.)
#ifdef BAGEL
  float rough = mix(0.6, mix(0.5, 0.42, still), clean);
#else
  float rough = mix(0.9, mix(0.55, mix(0.34, 0.17, still), clean * clean), iced);
#endif
  float spec = open * (1.0 - 0.75 * max(held.r, shade));
  // covered glaze is rough and mostly hidden: the room's outline is all it shows; the whole room comes in
  // as the glaze is cleaned
  vec3 rdir = reflect(-V, Nm);
  reflW = turning(edgeK > 0.0 ? reflect(-V, normalize(N + Tu * level.x + Tv * level.y)) : rdir);
  vec3 mirrored = envLite(rdir, rough) * (fr * spec);
#ifdef BAGEL
  float roomIn = smoothstep(0.35, 0.65, clean);
#else
  float roomIn = smoothstep(0.35, 0.65, clean) * iced;
#endif
  if (roomIn > 0.0) {
    // The zone's own colour wins, at every time of day. Head-on a tenth of the room lies on the glaze and at a low angle four tenths, and
    // the room is ten times as bright as a deep glaze: left as it is, cream walls lay over violet like milk. So a wall only makes the glaze a
    // little lighter, mostly in its own colour; the brighter a part of the room is, the more of it there is, and what is a light (the lamps,
    // the neon, the panes of the window) lies on the glaze in the room's colour, with a clear edge, held back as film holds it.
    vec3 room;
    if (turns > 0.01) {
      vec3 flat0 = N + Tu * level.x + Tv * level.y;
      reflW += 0.5 * turns * abs(Ng * dot(V, leanTo) + leanTo * ndv);
      room = 0.25 * (envColorFrom(vWorld, reflect(-V, normalize(flat0 + leanTo * leans.x)), rough) + envColorFrom(vWorld, reflect(-V, normalize(flat0 + leanTo * leans.y)), rough)
                   + envColorFrom(vWorld, reflect(-V, normalize(flat0 + leanTo * leans.z)), rough) + envColorFrom(vWorld, reflect(-V, normalize(flat0 + leanTo * leans.w)), rough));
    } else {
      room = envColorFrom(vWorld, rdir, rough);
    }
    float lum = max(dot(room, LUMA), 1e-3);
    float own = max(dot(glaze, LUMA), 1e-3);
    float isLight = smoothstep(IS_LIGHT.x, IS_LIGHT.y, lum);
    float most = own * WALL_MOST / (1.0 + WALL_LESS * own) + LIGHT_MOST * isLight;
    float y = fr * spec * lum * lum / (lum + WALL_DIM);
    mirrored = mix(mirrored, mix(glaze / own, room / lum, mix(0.2, 0.85, isLight)) * (y / (1.0 + y / most)), roomIn);
  }
  glaze += mirrored;
  // the lamp overhead, small and soft in what does not show the room, and on every rounded edge
  float sharp = mix(16.0, 48.0, max(clean, thin));
  float hot = specTerm(Ng, V, uKeyDir, sharp / (1.0 + 0.25 * sharp * turns * turns));
#ifdef BAGEL
  glaze += uKeyCol * (hot * spec * (mix(0.05, 0.15, clean) + 0.05 * thin));
#else
  glaze += uKeyCol * (hot * spec * (mix(0.06 * (1.0 - roomIn), 0.06, clean) * iced + 0.09 * thin));
#endif

  // The glossy trail an area tool leaves (trail.ts): the glaze it just cleaned is wet, its reflections
  // sharper and brighter, drying from each patch's edge inward. Only as far as the glaze about this pixel is
  // clean: close by, wherever no piece is left within a finger's breadth, so the disc a brush just emptied
  // shines while the ground round it, and the glaze by any piece left, does not; further off, where the pieces are no
  // longer told apart, its cell's own pieces (pcs). Not the half-metre read of the worked
  // look: that would keep a cleaned strip dry for its uncleaned neighbours. It never makes ground with
  // pieces on it read as clean (D368).
  float wetClean = onGrid ? mix(1.0 - max(fillM, worked(pcs.a * kf)), openA * (1.0 - fillM), wA) : 0.0;
  if (uTrailK.z > 0.5 && wetClean > 0.05 && length(surfDelta(cc, uTrailB.xy)) < uTrailB.z) {
    float most = 0.0;
    int top = -1;
    for (int i = 0; i < ${FEEDBACK_CAPS.trailPoints}; i++) {
      if (float(i) >= uTrailK.z) break;
      float age = (uTrailK.x - uTrail[i].w) / uTrailK.y;
      if (age < 0.0 || age >= 1.0) continue;
      // (nothing of it here, or a wetter one already: most pixels, for most points)
      float dry = (1.0 - age) * (1.0 - age);
      if (dry <= most) continue;
      vec2 d = surfDelta(cc, uTrail[i].xy);
      if (dot(d, d) > 2.4 * uTrail[i].z * uTrail[i].z) continue;
      vec4 way = uTrailWay[i];
      vec2 q = vec2(dot(d, way.xy), way.x * d.y - way.y * d.x);      // along the way it was drawn, and across it
      float r = uTrail[i].z * (1.0 - 0.35 * age);
      // a stroke runs out in points where the bristles leave the glaze; a blade's band is even to its edge; the rest are pools
      float a;
      if (way.z > 0.5 && way.z < 1.5) {
        float ragged = vnoise(vec2((q.y + 0.35 * q.x * q.x / r) * 26.0, way.w * 71.0));
        a = (1.0 - smoothstep(0.8, 1.0, abs(q.y) / r)) * (1.0 - smoothstep(0.55 + 0.35 * ragged, 0.7 + 0.45 * ragged, abs(q.x) / r));
      } else if (way.z > 1.5 && way.z < 2.5) a = (1.0 - smoothstep(0.96, 1.0, abs(q.y) / uTrail[i].z)) * (1.0 - smoothstep(0.35, 0.8, abs(q.x) / uTrail[i].z));
      else a = 1.0 - smoothstep(0.45 * r, r, length(d));
      a *= dry * min(age * 30.0, 1.0);
      if (a > most) { most = a; top = i; }
    }
    if (top >= 0 && most > 0.02) {
      float wet = most - 0.02;
      vec4 by = uTrailWay[top];
      vec2 d = surfDelta(cc, uTrail[top].xy);
      vec2 at = vec2(dot(d, by.xy), by.x * d.y - by.y * d.x);
      float bodyAge = (uTrailK.x - uTrail[top].w) / uTrailK.y;
      float k = wetClean * wetClean * uTrailK.w * spec;
      // the lines the tool drew in it, while a pixel is narrow enough to show them: hollows and ridges, lit on the side that faces the
      // lamp, running level again as the glaze settles
      float lines = 0.0;
      float lean = 0.0;
      if (by.z > 0.5 && by.z < 2.5 && wet > 0.08) {
        bool brush = by.z < 1.5;
        float fine = 1.0 - smoothstep(brush ? 0.004 : 0.008, brush ? 0.018 : 0.03, pxMaj);
        if (fine > 0.0) {
          // (a stroke is a little bowed, as a wrist draws it)
          float y = brush ? at.y + 0.35 * at.x * at.x / 0.5 : at.y;
          vec2 g = vec2(y * (brush ? 62.0 : 19.0) + by.w * 53.0, at.x * (brush ? 1.7 : 0.5) + by.w * 31.0);
          float here = vnoise(g);
          float there = vnoise(g + vec2(0.45, 0.0));
          if (brush) {
            // (finer hairs between; a blade's band, which can lie over half the view, has none)
            vec2 g2 = vec2(y * 150.0 + by.w * 97.0, at.x * 2.6);
            here += 0.45 * vnoise(g2);
            there += 0.45 * vnoise(g2 + vec2(0.45, 0.0));
          } else {
            here += 0.22;
            there += 0.22;
          }
          float settle = (1.0 - bodyAge) * fine * (brush ? 1.0 : 0.45);
          lines = (here - 0.72) * settle;
          lean = (there - here) * settle * clamp(dot(vec2(-by.y, by.x), toLamp) + 0.5, 0.3, 1.0);
        }
      }
      // wet glaze is deeper in colour, and a sharp mirror whatever the glaze round it reads as: the bright things of the room in it (all
      // of the room would only lie over it as a haze) and the key's glint
      vec3 room = envLite(normalize(rdir + (Tu * -by.y + Tv * by.x) * (lean * 0.5)), 0.04);
      float bright = smoothstep(0.45, 1.3, dot(room, vec3(0.2126, 0.7152, 0.0722)));
      vec3 wetLight = room * (0.05 + 0.3 * bright) + uKeyCol * specTerm(Ng, V, uKeyDir, 900.0) * 0.5;
      glaze = mix(glaze, vivid(glaze, 1.4) * 0.84, wet * wetClean * uTrailK.w);
      glaze += wetLight * (wet * k * (1.0 + 1.1 * lines));
      glaze *= 1.0 + clamp(lean * 1.5 - 0.35 * max(-lines, 0.0), -0.4, 0.5) * wet * wetClean * uTrailK.w;
    }
  }

  // ---- sprinkles painted on top ----
  vec3 col = glaze;
  if (cover > 1e-3) col = overGlaze(glaze, sprLit, sprEnc, sprSq, cover, more);
  // (so many colours under one pixel come to a dull one: the duller, the more its own colour is brought out)
  float most = max(max(col.r, max(col.g, col.b)), 1e-3);
  col = vivid(col, 1.0 + (0.15 + FAR_VIVID * min(col.r, min(col.g, col.b)) / most) * whole * cover);
  if (calm > 0.0 && onGrid) {
    // Sugar as a whole has a sheen, broad and soft, where the round of the ring turns the lamp to the eye ...
    float nh = max(dot(N, normalize(uKeyDir + V)), 0.0);
    float nh2 = nh * nh;
    float nh4 = nh2 * nh2;
    float metal = made2.y;
    col += uKeyCol * mix(vec3(0.1 * nh4 * nh4 * nh2), sprAlbedo * (0.5 * nh4 * nh2), metal) * (whole * cover * farLamp);
    // ... and here and there a grain of it catches the light: one in each patch some sixteen pixels wide, that lights up and goes
    // out again slowly as the eye moves on. (Patches of two sizes, one going over into the other as the eye goes away.)
    float patchL = max(log2(sqrt(pxMaj * pxMin) * 16.0), 0.0);
    float patchF = floor(patchL);
    for (int i = 0; i < 2; i++) {
      vec2 size = exp2(patchF + float(i)) / (m.y * vec2(1.6, 1.0));    // of a patch, cells
      vec2 g = cc / size;
      vec2 gi = floor(g);
      uint hg = hash32((uint(int(gi.x) + 65536) << 12u) ^ uint(int(gi.y) + int(patchF + float(i)) * 1031));
      vec2 d = (g - gi - 0.2 - 0.6 * vec2(float(hg & 255u), float((hg >> 8u) & 255u)) / 255.0) * size * m;
      vec2 dp = vec2(d.x * ey.y - d.y * ey.x, d.y * ex.x - d.x * ex.y) * over;    // pixels off it
      vec3 turned = vec3(float((hg >> 16u) & 255u) / 127.5 - 1.0, 0.4, float((hg >> 4u) & 255u) / 127.5 - 1.0);
      float turn = 0.5 + 0.5 * cos(6.2832 * float(hg >> 24u) / 255.0 + 40.0 * dot(V, turned));
      turn *= turn;
      col += (uKeyCol + sprAlbedo * metal) * ((i == 0 ? 1.0 - (patchL - patchF) : patchL - patchF) * (0.5 + 0.4 * metal) * turn * turn * turn * exp(-1.6 * dot(dp, dp)) * calm * cover * farLamp);
    }
  }

  if (uAfar.x > 0.0) col = strewn(col, vec2(cx, row), Look(V, N, Tu, Tv, eyeH, acrossH, toCam2, dot(V, N), m, pxMin, toLamp, farLamp, farOpen, kf, uAfarShape[zone].y * min(uAfarShape[zone].z, 1.0)));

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
    // it runs out from where it fell, in the first third of a second; rings run out over it after the crown has fallen in
    float from = length(sp);
    d = max(d, from - 0.6 - 9.0 * smoothstep(0.0, 0.35, uSpillT));
    float inside = 1.0 - smoothstep(-fw, fw, d);
    float ringing = 0.0;
    if (uSpillT < 1.6) {
      float x2 = from - 2.6 * uSpillT;
      ringing = cos(x2 * 13.0) * exp(-x2 * x2 * 1.6) * smoothstep(0.0, 0.12, uSpillT) * (1.0 - smoothstep(0.5, 1.6, uSpillT)) * (1.0 - smoothstep(0.03, 0.12, fw));
    }
    vec3 Nc = N;
    if (ringing != 0.0) Nc = normalize(N + (Tu * sp.x + Tv * sp.y) * (0.45 * ringing / max(from, 0.05)));
    // Black diner coffee, read as coffee from across the glaze: its sky reflection is kept low and warm,
    // or at a glancing look the puddle turns the colour of the backdrop.
    vec3 coffee = vec3(0.16, 0.075, 0.03);
    float fc = pow5(1.0 - max(dot(N, V), 0.0));
    vec3 wetCol = coffee * diffuseLight(N) * 0.9 + envColorFrom(vWorld, reflect(-V, Nc), 0.0) * vec3(1.0, 0.82, 0.66) * (0.04 + 0.3 * fc)
                + uKeyCol * (specTerm(Nc, V, uKeyDir, 240.0) * 0.6 + 0.12 * abs(ringing) * max(dot(Nc, uKeyDir), 0.0));
    col = mix(col, wetCol, inside * uSpillK.x * 0.94);
    // the ring a drying drop leaves, wide enough to see from a few metres off at a glancing look
    float off = (d + 0.3) / 0.3;
    float ring = exp(-off * off) * inside;
    col = mix(col, coffee * diffuseLight(N) * 0.8, ring * uSpillK.y * 0.75);
  }
  col *= shadeAt(vWorld);

  // Light passing over the glaze for the feedback table (glsl.ts SHEEN): a gloss wipe over finished tiles or
  // a finished zone, a colour wave over a new zone (over the pieces painted here too, as over the near field's)
  if (uSheenN > 0 && onGrid) {
    vec3 wipe;
    col += sheenAt(cc, zone, (flags & 2u) != 0u, tilt + poured, false, wipe);
    if (wipe.x > 0.002) {
      // how far inside finished ground: metres to the nearest of the four tiles about here that is not finished
      vec2 tf = cc / 8.0 - 0.5;
      ivec2 t0 = ivec2(floor(tf));
      tf -= vec2(t0);
      float open2 = 1.0;
      for (int k = 0; k < 4; k++) {
        ivec2 o = ivec2(k & 1, k >> 1);
        ivec2 tt = ivec2((t0.x + o.x) & 511, clamp(t0.y + o.y, 0, ${TV - 1}));
        if ((uint(texelFetch(uTileData, tt, 0).g * 255.0 + 0.5) & 2u) != 0u) continue;
        vec2 gap = max(mix(tf - 0.5, 0.5 - tf, vec2(o)), 0.0) * 8.0 * m;
        open2 = min(open2, length(gap) / 0.45);
      }
      col += wipe * (open2 * open2 * (3.0 - 2.0 * open2));
    }
  }

  // Stragglers glow (a perk; every tile at Last Call): a golden halo on the glaze about each piece, and
  // the pieces lit from within; from far off, where a pixel is wider than a halo and it would only
  // shimmer, the tile goes golden by how many it has left. Gold reads on every glaze, light or dark.
  if (glows) {
    // (sampled once a pixel, so it is the whole footprint that counts, not the share of it a sample takes)
    float wH = 1.0 - smoothstep(0.25 * HALO_R, 0.75 * HALO_R, pxMaj);
    float halo = wH > 0.0 ? stragglerHalo(cc, m) : 0.0;
    vec3 gold = uStragglerCol * 1.25;
    col = mix(col, gold, halo * wH * (1.0 - cover) * uStraggler.y);
    col = mix(col, gold, sqrt(clamp(fillM * 10.0, 0.0, 1.0)) * (1.0 - wH) * uStraggler.z);
    col = mix(col, sprAlbedo * 1.1 + uStragglerCol * 0.3, cover * uStraggler.x);
  }

  // The aim marks (marks.ts): rims pressed into the glaze, each along the very line the rules clear to.
  // What a pixel takes in across a line is asked along the way out from it, so that a rim is as wide on screen at any angle.
  // The ring the tweezers catch in, and the brush's.
  if (uRing.w > 0.0) {
    vec2 rd = (cc - uRing.xy) * m;
    rd.x -= GU * m.x * round(rd.x / (GU * m.x));
    float rl = max(length(rd), 1e-5);
    vec2 rn = rd / rl;
    col = rim(col, rl - uRing.z, rn, toLamp, max(abs(dot(rn, ex)) + abs(dot(rn, ey)), 0.002), uRing.w);
  }

  // Placing: how far the thing being placed reaches, a rim with its colour lying within, thinning inward.
  if (uRing2.w > 0.0) {
    vec2 rd = surfDelta(cc, uRing2.xy);
    float rl = max(length(rd), 1e-5);
    vec2 rn = rd / rl;
    float fw = max(abs(dot(rn, ex)) + abs(dot(rn, ey)), 0.002);
    float within = uRing2.z - rl;
    float dye = within > 0.0 ? 0.07 + 0.55 * exp(-within / max(0.05, fw * 2.5)) + 0.16 * exp(-within / 0.5) : 0.0;
    col = mix(col, uRing2Col, uRing2.w * dye);
    col = rim(col, -within, rn, toLamp, fw, uRing2.w);
  }

  // The scraper's blade on the glaze (and the Glazier's deck): where it clears, before and while it acts.
  if (uStripDir.z > 0.0) {
    vec2 d = surfDelta(cc, uStrip.xy);
    vec2 f = uStripDir.xy;
    vec2 p2 = vec2(dot(d, f), f.x * d.y - f.y * d.x);
    vec2 q = abs(p2) - uStrip.wz;
    float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
    // straight out from the nearest side
    vec2 w2 = max(q, 0.0);
    w2 = (sd > 1e-5 ? w2 / sd : (q.x > q.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0))) * vec2(p2.x < 0.0 ? -1.0 : 1.0, p2.y < 0.0 ? -1.0 : 1.0);
    vec2 rn = f * w2.x + vec2(-f.y, f.x) * w2.y;
    float fw = max(abs(dot(rn, ex)) + abs(dot(rn, ey)), 0.002);
    col = mix(col, vec3(1.0), uStripDir.z * (0.05 + 0.1 * uStripDir.w) * (1.0 - smoothstep(-fw, 0.0, sd)));
    col = rim(col, sd, rn, toLamp, fw, uStripDir.z);
  }

  // The vac's cone on the glaze: its rim, and while it pulls, threads of dust drawn in toward the nozzle.
  if (uCone.w > 0.0) {
    vec2 d = surfDelta(cc, uCone.xy);
    vec2 f = uConeDir.xy;
    vec2 q = vec2(dot(d, f), f.x * d.y - f.y * d.x);
    float hand = q.y < 0.0 ? -1.0 : 1.0;
    q.y = abs(q.y);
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
    vec2 w2 = dArc < dSide ? q / max(r, 1e-4) : vec2(-e.y, e.x);
    vec2 rn = f * w2.x + vec2(-f.y, f.x) * (w2.y * hand);
    float fw = max(abs(dot(rn, ex)) + abs(dot(rn, ey)), 0.002);
    if (inside && uConeDir.w > 0.0 && pxMin < 0.05) {
      float ang = atan(q.y * hand, max(q.x, 1e-4));
      float run = r + uTime * uConeDir.w * 1.6;
      float dust = vnoise(vec2(ang * 17.0 + 40.0, run * 1.3)) * vnoise(vec2(ang * 41.0 + 11.0, run * 2.1));
      float thread = smoothstep(0.3, 0.62, dust) * smoothstep(0.05, 0.5, r) * (1.0 - smoothstep(0.75 * R, R, r));
      col = mix(col, uSkyCol * 0.3 + vec3(0.7), uCone.w * thread * 0.3 * (1.0 - smoothstep(0.01, 0.05, pxMin)));
    }
    // (the two sides run together at the nozzle: they begin a hand's breadth out from it)
    col = rim(col, sd, rn, toLamp, fw, uCone.w * smoothstep(0.08, 0.4, r));
  }

  // The Fan Remote's swath on the glaze. Before a gust: where it would land, its rim and chevrons the way it will run, faint past
  // where the fan has come round to. While one blows: the same ahead of its front, which rolls over the ground as a wave, a shade
  // before it and light on its crest, the dust it stirred lying in lines behind.
  if (uGustDir.z > 0.0) {
    vec2 ab = gustFrame(cc);
    float a = ab.x;
    float b = ab.y;
    float L = uGust.w;
    vec2 f = uGustDir.xy;
    vec2 q = vec2(abs(a - 0.5 * L) - 0.5 * L, abs(b) - uGust.z);
    float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
    vec2 w2 = q.x > q.y ? vec2(a < 0.5 * L ? -1.0 : 1.0, 0.0) : vec2(0.0, b < 0.0 ? -1.0 : 1.0);
    vec2 rn = f * w2.x + vec2(-f.y, f.x) * w2.y;
    float fw = max(abs(dot(rn, ex)) + abs(dot(rn, ey)), 0.002);
    float inside = 1.0 - smoothstep(-fw, 0.0, sd);
    float front = uGustK.x;
    float ahead = front < 0.0 ? 1.0 : smoothstep(front - fw, front + fw, a);
    float washTo = uGustDir.w * L;
    float ready = mix(1.0, 0.4, smoothstep(washTo - fw, washTo + fw, a));
    // chevrons every 3 m pointing on, drawn only where a pixel is narrow enough to show them
    vec2 cw2 = normalize(vec2(1.0, b < 0.0 ? -0.6 : 0.6));
    vec2 cn = f * cw2.x + vec2(-f.y, f.x) * cw2.y;
    float cfw = max(abs(dot(cn, ex)) + abs(dot(cn, ey)), 0.002);
    float chev = inside * ahead * ready * (1.0 - smoothstep(0.2, 0.5, cfw));
    if (chev > 0.0) {
      // (each one broad groove, its dark side toward the player)
      float cs = (fract((a + 0.6 * abs(b)) / 3.0) - 0.5) * 3.0 * 0.857;
      col = rim(col, cs, cn, toLamp, max(cfw, 0.055), uGustDir.z * chev * 0.5);
    }
    col = rim(col, sd, rn, toLamp, fw * 1.3, uGustDir.z * ready * mix(1.0, ahead, step(0.0, front)));
    if (front >= 0.0 && inside > 0.0 && a < front + 2.5 && a > front - 9.0) {
      float x = a - front + 0.35 * (vnoise(vec2(b * 0.9, uTime * 3.0)) - 0.5);
      float crest = exp(-(x + 0.25) * (x + 0.25) / 0.16);
      float shadow = exp(-(x - 0.55) * (x - 0.55) / 0.22);
      float wake = x < 0.0 ? exp(x / 2.2) * smoothstep(0.35, 0.75, vnoise(vec2(b * 5.0, a * 0.55))) : 0.0;
      col *= 1.0 - inside * uGustDir.z * shadow * 0.45;
      col = mix(col, uSkyCol * 0.2 + vec3(0.85, 0.82, 0.76), inside * uGustDir.z * min(crest * 0.55 + wake * 0.3, 0.7));
    }
  }

  // The fan's reach round the feet, dashed, when the remote points beyond it (or at no glaze at all).
  if (uGustReach.w > 0.0) {
    vec2 rd = surfDelta(cc, uGustReach.xy);
    float rl = max(length(rd), 1e-5);
    vec2 rn = rd / rl;
    float fw = max(abs(dot(rn, ex)) + abs(dot(rn, ey)), 0.002);
    float k = rl > 1e-5 ? fract(atan(rd.y, rd.x) * uGustReach.z / 1.6) : 0.0;
    float dash = smoothstep(0.0, 0.08, k) * (1.0 - smoothstep(0.55, 0.63, k));
    col = rim(col, rl - uGustReach.z, rn, toLamp, fw * 1.3, uGustReach.w * dash);
  }

  // A faint dashed guide along the edge of the previous lane, fading away from the player.
  if (uGuideS.x > 0.0) {
    vec2 d = surfDelta(cc, uGuide.xy);
    vec2 f = uGuide.zw;
    float across = f.x * d.y - f.y * d.x;
    float along = dot(d, f);
    vec2 nrm = vec2(-f.y, f.x);
    float fw = max(abs(dot(nrm, ex)) + abs(dot(nrm, ey)), 0.002);
    float dash = smoothstep(0.1, 0.16, fract(along / 0.7)) * (1.0 - smoothstep(0.6, 0.66, fract(along / 0.7)));
    float near = 1.0 - smoothstep(8.0, 30.0, length(surfDelta(cc, uGuideS.zw)));
    col = rim(col, across, nrm, toLamp, fw * 0.8, uGuideS.x * dash * near);
  }

  col = applyFog(col, dist);
  fragColor = finalize(col);
}
`;

export interface DonutUniforms {
  [name: string]: IUniform;
}

export interface DonutMesh {
  group: Group;
  /** What is set from outside, on whichever plate: the same numbers whether the donut or the bagel is on screen. */
  uniforms: DonutUniforms;
  /** Put a plate on screen (content/plates.ts): its ground is made the first time it is. */
  serve(plate: PlateDef): void;
}

/** Everything the ground reads of a plate's zones and of the pieces that lie on each. */
function groundOf(plate: PlateDef): Record<string, IUniform> {
  const zoneShape: Vector4[] = [new Vector4(0.03, 0.01, 0.02, 0.5)];
  const zoneFar: Vector4[] = [new Vector4(0.002, 0, 0, 0)];
  const zoneMade: Vector4[] = [new Vector4(0, 20, 0, 0)];
  const zoneMade2: Vector4[] = [new Vector4(0, 0, 0, 0)];
  // the far pieces' look (shapes.ts seenTable): a layer a zone, a row an elevation, a texel a depth,
  // in three parts (ten numbers); zone 0 is no zone
  const D = FAR_DEPTHS.length;
  const E = FAR_ELEVATIONS.length;
  const seen = new Uint16Array(3 * D * (ZONES.length + 1) * E * 4);
  const put = (zone: number, e: number, d: number, v: number[]): void => {
    const row = (zone * E + e) * 3 * D;
    for (let k = 0; k < 12; k++) seen[(row + Math.floor(k / 4) * D + d) * 4 + (k % 4)] = DataUtils.toHalfFloat(v[k] ?? 0);
  };
  for (let e = 0; e < E; e++) for (let d = 0; d < D; d++) put(0, e, d, [1, 0, 1, 1, 0, 0, 1, 1, 1, 1, 0.002]);
  const afar: Vector4[] = [new Vector4(0.03, 0.01, 1, 0)];
  const zoneFaces: Vector3[] = [new Vector3(1, 1, 0)];
  const zoneTint: Vector4[] = [new Vector4(1, 1, 1, 1)];
  const zoneFrost: Vector3[] = [new Vector3(1, 1, 1)];
  const zoneCap: Vector2[] = [new Vector2(0, 0)];
  for (const z of plate.zones) {
    const tp = plate.toppings[z.topping];
    const p = paintedShape(tp);
    zoneShape.push(new Vector4(p.a, p.b, p.h, touchOf(tp)));
    afar.push(afarUniform(tp));
    const faces = paintedFaces(tp);
    zoneFaces.push(new Vector3(faces.dull, faces.bright, faces.share * 256));
    const f = tp.finish;
    zoneMade.push(new Vector4(f.glint, f.sharp, f.sheen, f.room));
    zoneMade2.push(new Vector4(f.through, f.metal, f.pearl, touchMost(tp)));
    const far = farLookOf(tp);
    const shade = shadeOf(tp);
    zoneFar.push(new Vector4(far.top, shade.high, shade.perMetre, shade.rim));
    far.seen.forEach((row, e) =>
      row.forEach((l, d) =>
        put(zoneFar.length - 1, e, d, [l.top, l.topOut, l.topUp, l.sideOut, l.sideAcross, l.sideUp, l.topContact, l.sideContact, l.topRho, l.sideRho, far.hides[e] * Math.sin((FAR_ELEVATIONS[e] * Math.PI) / 180)]),
      ),
    );
    // the frosting and the tint go to the shader as sRGB values: it mixes them so, then decodes (zoneblend.ts)
    const t = srgbOf(z.glazeTint);
    zoneTint.push(new Vector4(t[0], t[1], t[2], tp.variants.length));
    zoneFrost.push(new Vector3(...srgbOf(z.frosting)));
    zoneCap.push(new Vector2(z.blendCap[0], z.blendCap[1]));
  }
  const seenTex = new Data3DTexture(seen, 3 * D, E, ZONES.length + 1);
  seenTex.format = RGBAFormat;
  seenTex.type = HalfFloatType;
  seenTex.minFilter = LinearFilter;
  seenTex.magFilter = LinearFilter;
  seenTex.needsUpdate = true;
  return {
    uZoneShape: { value: zoneShape },
    uZoneFar: { value: zoneFar },
    uZoneMade: { value: zoneMade },
    uZoneMade2: { value: zoneMade2 },
    uSeen: { value: seenTex },
    uZoneTint: { value: zoneTint },
    uZoneFaces: { value: zoneFaces },
    uZoneFrost: { value: zoneFrost },
    uZoneCap: { value: zoneCap },
    uAfarShape: { value: afar },
  };
}

/** The crust a bagel has all round below its last row of seeds, wherever its zones are. */
export const BAGEL_CRUST = '#C4813F';

export function makeDonut(shared: Record<string, IUniform>, tex: WorldTextures, hdr: boolean): DonutMesh {
  const ground = groundOf(PLATES[PLATE_DONUT]);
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
    ...ground,
    uZoneField: { value: tex.zoneField },
    uAfar: { value: new Vector4(0, 0, 0, 0) },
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
    uGustReach: { value: new Vector4(0, 0, 20, 0) },
    uDrip: { value: dripTexture() },
    uCrumb: { value: crumbTexture() },
    uSpill: { value: [0, 1, 2, 3].map(() => new Vector4(0, 0, 1, 1)) },
    uSpillK: { value: new Vector4(0, 0, 0, 0) },
    uSpillT: { value: 0 },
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
  const grounds = new Map<PlateDef, RawShaderMaterial>([[PLATES[PLATE_DONUT], material]]);
  const meshes: Mesh[] = [];
  const serve = (plate: PlateDef): void => {
    let its = grounds.get(plate);
    if (its === undefined) {
      const crust = linearRgb(BAGEL_CRUST);
      const holes = [0, ...plate.zones.map((z) => (plate.toppings[z.topping].shape === 'ring' ? holeOf(plate.toppings[z.topping]) : 0))];
      its = new RawShaderMaterial({
        glslVersion: GLSL3,
        vertexShader: VERT,
        fragmentShader: FRAG,
        // (whatever both plates have is the very same entry: set once, it is set for both)
        uniforms: {
          ...uniforms,
          ...groundOf(plate),
          uZoneHole: { value: holes },
          uDough: { value: new Vector3(crust[0], crust[1], crust[2]) },
          uDrip: { value: lobeTexture() },
          uSpread: { value: spreadTexture() },
          uCrust: { value: crustTexture() },
        },
        defines: { ...material.defines, BAGEL: 1 },
      });
      grounds.set(plate, its);
    }
    for (const mesh of meshes) mesh.material = its;
  };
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
    meshes.push(mesh);
  });
  return { group, uniforms, serve };
}
