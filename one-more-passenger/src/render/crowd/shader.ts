import { DOT_ANGLE, GLSL_PRINT, LIGHT } from '../ink.ts';
import { INK, mix, PAPER, PINK, rgb, SUNFLOWER, TOMATO, TURQUOISE } from '../palette.ts';
import { SKIN } from '../people/look.ts';
import { COLS, ROWS } from './floor.ts';
import { HOLE, MAX_HOLES } from './holes.ts';
import { SHEET } from './giants.ts';
import { LOOKS } from './looks.ts';
import { LIST, LONG, STRIDE, TRIES, WIDE } from './net.ts';
import { TABLE } from './pack.ts';
import { CALM, DOME, FADE, GIRTH, GOLDEN, HOLD, JITTER, START, WAVES } from './order.ts';
import { RIM } from './show.ts';

const f = (n: number): string => (Number.isInteger(n) ? `${n}.0` : String(n));
const v4 = (c: number[]): string => `vec4(${c.map(f).join(', ')})`;
const v3 = (c: number): string => `vec3(${rgb(c).map((v) => v.toFixed(4)).join(', ')})`;

/** The drawings a face may need, by number. The others (hats, noses, …) come with the look. */
export const MOUTHS = ['m_bored', 'm_flat', 'm_grit', 'm_wavy', 'm_frown', 'm_pout', 'm_scream', 'm_blow', 'm_grin', 'm_o', 'm_sleep', 'm_cat', 'm_yowl'] as const;
export const EXTRAS = ['e_tight', 'e_sleep', 'e_joy', 'x_sweat', 'k_open', 'x_wrinkle', 'x_mole', 'x_whisker'] as const;
const id = (list: readonly string[], base: number): string => list.map((n, i) => `const int ${n.toUpperCase()} = ${base + i};`).join('\n');
export const TEXELS = 12;

export const VERTEX = /* glsl */ `#version 300 es
precision highp float;
in vec2 aPos;
in vec2 aPlace;   // person and height, from the reference
in vec4 aStep;    // units per person, units per height
in vec4 aWall;    // to the roof and to the floor, their slopes
in vec4 aFeel;    // -, -, cheer, -
in vec4 aFree;    // freedom, way beyond the seam of a hem, to the rear and to the front wall
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
out vec2 vPos;
out vec2 vPlace;
out vec4 vStep;
out vec4 vWall;
out vec4 vFeel;
out vec3 vSide;
out vec2 vNet;
void main() {
  vNet = vec2(gl_VertexID % ${COLS + 1}, gl_VertexID / ${COLS + 1});
  vPos = aPos; vPlace = aPlace; vStep = aStep; vWall = aWall;
  vFeel = vec4(aFeel.xyz, aFree.x); vSide = aFree.yzw;
  gl_Position = vec4((uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix * vec3(aPos, 1.0)).xy, 0.0, 1.0);
}
`;

// What both programs know: who lives where (`fragment`), and where that is in this frame (`SEATER`).
const GLSL_ORDER = /* glsl */ `// ------------------------------------------------------------------------------------------------ order (the same as order.ts)
uint dice(uint k) {
  uint x = k + 0x3c6ef372u;
  x = (x ^ (x >> 16)) * 0x7feb352du;
  x = (x ^ (x >> 15)) * 0x846ca68bu;
  return x ^ (x >> 16);
}
uint heightBits(int k) { return uint(k) * ${GOLDEN}u + ${START}u; }
// Height of person k, from the reference: small numbers near it, so that nothing is lost.
float heightAt(int k) {
  float t = float(int(heightBits(k) - uint(uCount.y))) * ${f(2 ** -32)};
  float all = t + uMore.x;
  return all < 0.0 ? t + 1.0 : all >= 1.0 ? t - 1.0 : t;
}

// How far the slow wave carries whoever belongs at (c, r), in cells.
vec2 sway(vec2 p) {
  vec2 q = clamp(min(p, uGrid.xy - p) * ${f(1 / CALM)}, 0.0, 1.0);
  vec4 w = ${v4(WAVES.map((w) => w[0]))} * p.x + ${v4(WAVES.map((w) => w[1]))} * p.y + ${v4(WAVES.map((w) => w[2]))};
  w = sin(w) * ${v4(WAVES.map((w) => w[3]))};
  return q.x * q.y * (w.xz + w.yw);
}

vec2 jitter(uint r) { vec2 v = vec2(float(r & 1023u), float((r >> 10) & 1023u)) / 511.5 - 1.0; return v * ${f(JITTER)} * (1.0 - 0.25 * dot(v, v)); }
// Their place, in cells from the cab and from the roof.
vec2 cellOf(int k) { return vec2((float(k) + 0.5) / uGrid.y, (heightAt(k) + uMore.x) * uGrid.y); }

`;
const GLSL_NODE = /* glsl */ `vec4 node(ivec2 c, int i) { return texelFetch(uNet, ivec2(c.x * ${STRIDE / 4} + i, c.y), 0); }
`;
const GLSL_NET = /* glsl */ `${GLSL_NODE}ivec2 gA, gB, gC;   // the corners of its triangle, and how much of each
vec3 gMix;
void corners(vec2 uv) {
  ivec2 c = clamp(ivec2(floor(uv)), ivec2(1, 0), ivec2(${COLS - 2}, ${ROWS - 1}));
  vec2 q = uv - vec2(c);
  bool low = q.x + q.y > 1.0;
  gA = low ? c + 1 : c; gB = c + ivec2(1, 0); gC = c + ivec2(0, 1);
  gMix = low ? vec3(q.x + q.y - 1.0, 1.0 - q.y, 1.0 - q.x) : vec3(1.0 - q.x - q.y, q);
}
vec4 net(int i) { return node(gA, i) * gMix.x + node(gB, i) * gMix.y + node(gC, i) * gMix.z; }
`;

export const SEATER_VERTEX = /* glsl */ `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

/** One texel for each person: x, y, size of their cell, how freely they stand. The same sums as in `Net.home`. */
export const SEATER = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D uNet;
uniform ivec4 uCount;
uniform vec4 uMore;
uniform vec4 uGrid;
out vec4 seatOut;
${GLSL_ORDER}${GLSL_NET}
void main() {
  int k = (int(gl_FragCoord.y) + int(uGrid.w) - 1) * ${WIDE} + int(gl_FragCoord.x);
  if (k >= uCount.z) { seatOut = vec4(0.0); return; }
  // Their place in the order. The newest one is still half outside.
  vec2 want = vec2(min(float(k - uCount.x), uMore.y - float(uCount.x) - 0.5), heightAt(k));
  // About where in the net that is: along the row that would be theirs if nothing moved, and then down the column.
  int row = clamp(int((want.y + uMore.x) * ${f(ROWS)}), 0, ${ROWS - 1}), a = 1, b = ${COLS - 1};
  float way = node(ivec2(b, row), 0).z > node(ivec2(a, row), 0).z ? 1.0 : -1.0;
  for (int i = 0; i < 6; i++) {
    if (b - a <= 1) break;
    int m = (a + b) >> 1;
    if ((node(ivec2(m, row), 0).z - want.x) * way <= 0.0) a = m; else b = m;
  }
  int lo = 0, hi = ${ROWS};
  for (int i = 0; i < 5; i++) {
    int m = (lo + hi) >> 1;
    if (node(ivec2(a, m), 0).w <= want.y) lo = m; else hi = m;
  }
  vec2 uv = vec2(float(a) + 0.4, float(lo) + 0.4);
  // From there from triangle to triangle, each of which is flat. Whoever goes to and fro between two of them takes smaller steps.
  for (int i = 0; i < 14; i++) {
    corners(uv);
    vec2 pa = node(gA, 0).zw, pb = node(gB, 0).zw, pc = node(gC, 0).zw;
    bool low = gA.y > gB.y;
    vec2 U = low ? pa - pc : pb - pa, V = low ? pa - pb : pc - pa, d = want - (pa * gMix.x + pb * gMix.y + pc * gMix.z);
    vec2 by = vec2(d.x * V.y - d.y * V.x, U.x * d.y - U.y * d.x) / (U.x * V.y - U.y * V.x);
    uv = clamp(uv + by * (i < 7 ? 1.0 : 0.6), vec2(1.0, 0.0), vec2(${f(COLS - 1)}, ${f(ROWS)}));
    if (abs(by.x) + abs(by.y) < 1e-4) break;
  }
  corners(uv);
  vec4 here = net(0), slant = net(1), wall = net(2), near = net(5);
  float room = sqrt(abs(slant.x * slant.w - slant.y * slant.z));
  vec2 at = (jitter(dice(uint(k))) + sway(cellOf(k))) * room * near.x;
  // Off the walls.
  float cT = inversesqrt(1.0 + wall.z * wall.z), cB = inversesqrt(1.0 + wall.w * wall.w);
  vec4 w = vec4(wall.x + (at.y - at.x * wall.z) * cT, wall.y - (at.y - at.x * wall.w) * cB, near.z + at.x, near.w - at.x);
  w = exp(max(w, 0.0) * (${f(-1 / FADE)} / room)) * ${f(HOLD)} * room;
  at += vec2(w.z - w.w - w.x * cT * wall.z + w.y * cB * wall.w, w.x * cT - w.y * cB);
  seatOut = vec4(here.xy + at, room, near.x);
}
`;

export const fragment = (cells: number): string => /* glsl */ `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
in vec2 vPos;
in vec2 vPlace;
in vec4 vStep;
in vec4 vWall;
in vec4 vFeel;
in vec3 vSide;
in vec2 vNet;            // column and row of the net
uniform sampler2D uAtlas;
uniform sampler2D uNet;  // all numbers of all nodes, as the vertices get them
uniform sampler2D uSeats; // where everybody sits, unless they are dots: field by field, or person by person
uniform sampler2D uTable; // who is near a place
uniform sampler2D uNoise;
uniform sampler2D uLooks;
uniform sampler2D uFeel;
uniform sampler2D uGiants;
uniform vec4 uCells[${cells}];   // middle in the atlas; middle and half size of the box, two numbers in one
uniform vec4 uHoles[${(MAX_HOLES * HOLE) / 4}];
uniform ivec4 uCount;   // reference person, bits of their height, people aboard, holes
uniform vec4 uMore;     // height of the reference, n, how far the newest is in, debug
uniform vec4 uBreath;   // breath -1 out .. 1 in, strain, time, atlas pixels per unit
uniform vec4 uLook;     // what they look at, how much; quality
uniform vec2 uUnit;     // atlas per unit of a drawing
uniform vec4 uForm;     // shade of the whole mass: width of the shaded rim, strength; lean, pressure at rest
uniform vec4 uGrid;     // the bus in cells: across, down; pixels per unit of the screen; -1 = seats field by field, 0 = nobody has a seat, else 1 + the first row of them that is there
uniform vec4 uField;    // corner of the table, size of a field, fields in a row
uniform vec4 uPics[3];  // where the pictures of giants lie on their sheet
uniform vec4 uShow;     // which one is held up, how far the next one has come, how many join in; 1 = doors on the left
out vec4 finalColor;
${GLSL_PRINT}
${id(MOUTHS, 0)}
${id(EXTRAS, MOUTHS.length)}
const vec3 cTomato = ${v3(TOMATO)};
const vec3 cSun = ${v3(SUNFLOWER)};
const vec3 cTurq = ${v3(TURQUOISE)};
const vec3 cPink = ${v3(PINK)};
const vec2 toLight = vec2(${f(LIGHT.x)}, ${f(LIGHT.y)});
const vec3 cHeads = ${v3(mix(mix(TOMATO, SUNFLOWER, 0.45), mix(TURQUOISE, INK, 0.3), 0.4))};
const vec3 cSkin = ${v3(mix(mix(SKIN.peach, SKIN.olive, 0.4), PAPER, 0.13))};
const vec3 cBack = ${v3(mix(INK, TURQUOISE, 0.3))};

${GLSL_ORDER}// --------------------------------------------------------------------------------- the picture they hold up (as in show.ts)
uint wearDice(int k) { return dice(uint(k) + 0x51ed27u); }
int rowOf(uint d) { return int(d >> 12) % ${LOOKS}; }
vec3 hung(int which, vec2 at, float S) {
  vec4 r = uPics[which];
  // As sharp as people can show it, and as pixels can.
  float grain_ = r.z * ${f(SHEET)} / uGrid.x;
  return textureLod(uGiants, r.xy + at * r.zw, max(0.0, log2(grain_ * max(0.45, 1.0 / S)))).rgb;
}
// The colour person k holds up, and whether they do.
vec4 shownBy(int k, uint d, float S) {
  if (uShow.z <= 0.0) return vec4(0.0);
  float s = (float(k) + 0.5) / uMore.y;
  vec2 at = vec2(uShow.w > 0.5 ? 1.0 - s : s, heightAt(k) + uMore.x);
  at += ${f(RIM)} * sin(6.2831853 * at);
  float turn = mix(1.0 - s, float((d >> 4) & 255u) / 255.0, 0.2), next = smoothstep(turn - 0.03, turn + 0.03, uShow.y * 1.06 - 0.03);
  int which = int(uShow.x);
  vec3 c = next < 1.0 ? hung(which, at, S) : vec3(0.0);
  if (next > 0.0) c = mix(c, hung(which + 1, at, S), next);
  float will = float(d & 255u) / 255.0;
  return vec4(c, smoothstep(will - 0.05, will + 0.05, uShow.z * 1.1 - 0.05));
}
vec3 unpack(float c) { return vec3(floor(c / 65536.0), mod(floor(c / 256.0), 256.0), mod(c, 256.0)) / 255.0; }

// ------------------------------------------------------------------------------------------------------------------------- seats
${GLSL_NODE}vec4 seat(int k) { return texelFetch(uSeats, ivec2(k & ${WIDE - 1}, (k >> ${Math.log2(WIDE)}) - int(uGrid.w) + 1), 0); }

// ------------------------------------------------------------------------------------------------------------------- printing
float gPx;       // units per pixel
float gDot;      // this pixel's place in its halftone dot: distance from the middle
float gDotAA;
float gRough;
vec4 gGrain;
void screen(vec2 p, float pitch) {
  vec2 g = mat2(${Math.cos(DOT_ANGLE).toFixed(4)}, ${(-Math.sin(DOT_ANGLE)).toFixed(4)}, ${Math.sin(DOT_ANGLE).toFixed(4)}, ${Math.cos(DOT_ANGLE).toFixed(4)}) * p / pitch;
  gDot = length(fract(g) - 0.5);
  gDotAA = 1.0 / pitch;
}
float dots(float amount) {
  float r = 0.72 * sqrt(clamp(amount, 0.0, 1.0));
  return mix(smoothstep(r + gDotAA * 0.75, r - gDotAA * 0.75, gDot) * step(0.03, amount), amount, smoothstep(0.24, 0.5, gDotAA));
}
float cover(float d, float aa) { return clamp(0.5 - d / aa, 0.0, 1.0); }

float gK;     // atlas pixels per pixel
float gLod;
vec4 plates(int cell, vec2 l) {
  vec4 a = uCells[cell];
  vec2 mid = floor(a.zw / 1024.0);
  vec2 d = l - mid / 128.0 + 4.0;
  if (any(greaterThan(abs(d), (a.zw - mid * 1024.0) / 128.0))) return vec4(0.0);
  return textureLod(uAtlas, a.xy + d * uUnit * (cell < ${MOUTHS.length} ? 1.05 : 1.0), gLod);
}
void lay(inout vec3 col, vec4 t, vec3 a, vec3 b, float ink) {
  vec3 c = mix(a, b, plate(t.b, gK, 0.0));
  c = mix(c, overprint(c, 0.8), dots(t.a * 0.8));
  col = mix(col, c, plate(t.g, gK, 0.0));
  col = mix(col, cInk, plate(t.r, gK, gRough) * ink);
}
// The same for things that come into view as one gets closer: all of it fades in, the colour as well as the ink.
void show(inout vec3 col, vec4 t, vec3 a, vec3 b, float on) {
  vec3 with = col;
  lay(with, t, a, b, 1.0);
  col = mix(col, with, on);
}
vec2 turned(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x + s * p.y, c * p.y - s * p.x); }

// ------------------------------------------------------------------------------------------------------------------ one person
// u: place on the face, 1 = radius of the body. bent: the same, but 1.4 lies on the edge of the cell all round. low: 1.1 there.
vec3 person(int k, uint d, vec2 e, vec2 bent, vec2 low, float R, float S, vec2 here, vec4 feel) {
  uint worn = wearDice(k);
  int row = rowOf(worn);
  vec4 pic = shownBy(k, worn, 4.0);
  vec4 t0 = texelFetch(uLooks, ivec2(0, row), 0);
  vec4 shape = texelFetch(uLooks, ivec2(11, row), 0);
  vec3 skin = unpack(t0.x), cap = unpack(t0.y), cloth = unpack(t0.z);
  float aa = gPx / R;
  float seed = float(d >> 24) / 255.0;
  float seed2 = float((d >> 8) & 255u) / 255.0;
  // How large they look, on a fine screen as on a coarse one.
  float F = S / uGrid.z;

  // -- what is felt here
  float strain = uBreath.y;
  float press = clamp(feel.x + (seed - 0.5) * 0.26, 0.0, 1.0);
  float ease = feel.y;
  float cheer = feel.z;
  float flush = 0.09 * max(0.0, press - 0.4);
  // The smaller they are, the more they are their caps, and the lighter their faces: or many colours make one brown.
  float small = 1.0 - smoothstep(14.0, 64.0, F);
  skin = mix(mix(skin, mix(cPink, cPaper, 0.55), 0.6 * small), cTomato, flush);
  // Who holds up a picture does it with all they have, the more the smaller they are.
  float far = 1.0 - smoothstep(10.0, 34.0, F);
  bool hatted = texelFetch(uLooks, ivec2(1, row), 0).x >= 0.0;
  cap = mix(cap, pic.rgb, pic.a * (hatted ? 1.0 : far));
  // Faces in a dark patch stay faces.
  float tint = pic.a * mix(0.28, 0.72, smoothstep(0.2, 0.5, dot(pic.rgb, vec3(0.333))));
  float coat = 1.18 * tint * far;
  cloth = mix(cloth, pic.rgb, coat);
  skin = mix(skin, pic.rgb, tint * far);
  vec3 col = skin;

  // -- small: a cap, a face, two dots
  float big = smoothstep(10.0, 17.0, S);
  float pull = 0.05 + 0.44 * small + 0.22 * (1.0 - smoothstep(4.0, 22.0, F));
  float brim = pull + shape.x + (shape.y - shape.x) * min(1.0, bent.x * bent.x * 3.3) + (shape.z - shape.y) * smoothstep(0.62, 0.95, abs(bent.x));
  if (big < 1.0) {
    float a2 = aa * (1.0 + 1.6 * dot(bent, bent));
    vec3 c = mix(skin, cloth, cover(0.62 - low.y, aa));
    c = mix(c, cap, cover(bent.y - brim, a2));
    // A brim of ink where the cap ends, as soon as there is room for one.
    c = mix(c, cInk, 0.75 * smoothstep(5.0, 8.0, S) * cover(abs(bent.y - brim) - 0.05, a2) * step(-3.0, shape.x));
    if (cheer > 0.0) c = mix(c, cPaper, cheer * 0.85 * float((d >> 6) & 1u));
    col = c;
  }

  // -- attention
  float time = uBreath.z;
  vec2 gaze;
  {
    float tick = time * (0.35 + 0.3 * seed) + seed2 * 7.0;
    uint a = dice(uint(k) * 31u + uint(int(floor(tick)))), b = dice(uint(k) * 31u + uint(int(floor(tick)) - 1));
    float w = smoothstep(0.0, 0.07, fract(tick));
    float g = mix(float(b & 255u), float(a & 255u), w) / 255.0 * 6.283;
    gaze = vec2(cos(g) * 0.95, sin(g) * 0.5 + 0.08);
    vec2 to = uLook.xy - (vPos - e);
    gaze = mix(gaze, to / (length(to) + R * 2.0), uLook.z);
  }
  float lean = (seed2 - 0.5) * 0.42 + uForm.z * (0.6 + 0.4 * seed);
  float turn = clamp(gaze.x * 1.1, -1.0, 1.0);
  float side = turn >= 0.0 ? 1.0 : -1.0;
  vec2 u = turned(e, lean) / R;
  vec2 up = bent;
  // Moods, as in the queue: at ease, waiting, squeezed, at the end. Out with the breath, some blow their cheeks up.
  float a1 = smoothstep(0.3, 0.55, press), a3 = smoothstep(0.66, 0.86, press);
  bool blow = uBreath.x < -0.25 && seed2 < 0.42 && press < 0.8 && ease < 0.4;
  bool happy = ease > 0.45 || cheer > 0.45;
  if (happy) { a1 *= 0.2; a3 = 0.0; }

  vec4 t8 = texelFetch(uLooks, ivec2(8, row), 0);
  int flags = int(t8.w);
  bool cat = (flags & 4) != 0;
  float s = u.x - 0.13 * turn < 0.0 ? -1.0 : 1.0;

  if (big > 0.0) {
    vec3 was = col;
    col = skin;
    float print = 1.0 - 0.8 * small;
    // Clothes at the bottom, following the cell.
    if (low.y > 0.0) {
      vec4 t4 = texelFetch(uLooks, ivec2(4, row), 0);
      vec4 t = plates(int(t4.x), vec2(low.x, 1.1 - (1.1 - low.y) * (1.0 - 0.36 * small) + t4.w));
      lay(col, t, mix(unpack(t4.y), pic.rgb, coat), mix(unpack(t4.z), pic.rgb, coat), print);
    }
    // Round: shade on the side away from the light, blush on the cheeks.
    float dark = -dot(low, toLight);
    float tone = (0.62 - 0.5 * small) * smoothstep(0.34, 1.05, dark * 0.72 + dot(low, low) * 0.42);
    vec2 cheek = vec2(abs(u.x - 0.08 * turn) - 0.55, u.y - 0.2);
    tone = max(tone, (0.34 + 0.3 * a1) * smoothstep(0.32, 0.05, length(cheek)));
    col = mix(col, overprint(col, 0.72), dots(tone * smoothstep(12.0, 38.0, S)));

    vec4 t5 = texelFetch(uLooks, ivec2(5, row), 0);
    vec4 t6 = texelFetch(uLooks, ivec2(6, row), 0);
    vec4 t3 = texelFetch(uLooks, ivec2(3, row), 0);
    if (t3.x >= 0.0 && low.y > -0.3) {
      vec2 at = t3.w > 0.5 ? (u - vec2(0.1 * turn, 0.7)) / 0.9 : low;
      lay(col, plates(int(t3.x), at), unpack(t3.y), unpack(t3.z), 1.0);
    }
    if (t6.w >= 0.0 && low.y > 0.15) {
      vec4 t7 = texelFetch(uLooks, ivec2(7, row), 0);
      lay(col, plates(int(t6.w), low), unpack(t7.z), unpack(t7.w), 1.0);
    }
    // Drawn down over the forehead, not moved: its top stays at the edge.
    up.y = (up.y + 1.4) / (1.0 + pull / 1.1) - 1.4;
    vec4 t2 = texelFetch(uLooks, ivec2(2, row), 0);
    if (t2.x >= 0.0) lay(col, plates(int(t2.x), up), hatted ? unpack(t2.y) : cap, unpack(t2.z), print);
    vec4 t1 = texelFetch(uLooks, ivec2(1, row), 0);
    if (t1.x >= 0.0) {
      // Hats sit askew, the more the tighter it is.
      float tip = (seed - 0.5) * (0.16 + 0.3 * a1) * t1.w;
      // Hats stick out of the crowd and are cut; scarves follow the edge all round.
      vec2 round_ = low * 1.06;
      round_.y = (round_.y + 1.17) / (1.0 + pull / 1.1) - 1.17;
      vec2 at = turned(t1.w > 0.5 ? up : round_, tip);
      at.x *= t1.w > 0.5 ? side : 1.0;
      lay(col, plates(int(t1.x), at), cap, mix(unpack(t1.z), mix(pic.rgb, cPaper, 0.4), pic.a), print);
    }
    col = mix(was, col, big);

    // Things in the face, from the back to the front.
    float fine = smoothstep(21.0, 34.0, S);
    if ((flags & 48) != 0 && fine > 0.0) {
      vec4 t = (flags & 16) != 0 ? plates(X_WRINKLE, u - vec2(0.1 * turn, -0.14)) : plates(X_MOLE, (u - vec2(0.42 + 0.1 * turn, 0.32)) / 1.1);
      col = mix(col, cInk, plate(t.r, gK, 0.0) * fine);
    }
    // Mouth.
    float mouthOn = smoothstep(17.0, 28.0, S);
    if (mouthOn > 0.0) {
      vec4 ta = texelFetch(uLooks, ivec2(10, row), 0);
      int m = int(ta.x);
      if (press > 0.38) m = seed2 < 0.45 ? M_BORED : m;
      if (press > 0.55) m = seed < 0.36 ? M_GRIT : seed < 0.7 ? M_WAVY : M_FROWN;
      if (press > 0.78) m = seed2 < 0.4 ? M_GRIT : seed2 < 0.75 ? M_POUT : M_SCREAM;
      if (blow) m = M_BLOW;
      if (happy) m = M_GRIN;
      if (cat) m = press > 0.8 ? M_YOWL : M_CAT;
      if ((flags & 64) != 0) m = M_SLEEP;
      bool stache = t5.z >= 0.0;
      bool teeth = m == M_GRIT || m == M_GRIN || m == M_SCREAM || m == M_YOWL || m == M_SLEEP;
      float size = 0.88 * (1.0 + 0.16 * a3) * (1.0 + 0.25 * (1.0 - smoothstep(16.0, 40.0, S)));
      vec2 at = (u - vec2(0.1 * turn, cat ? 0.42 : stache ? 0.52 : 0.45)) / size;
      at.x *= side;
      show(col, plates(m, at), teeth ? mix(cTomato, cPink, 0.35) : mix(skin, cTomato, 0.42), m == M_SLEEP ? mix(cTurq, cPaper, 0.6) : cPaper, mouthOn);
    }
  }

  // -- eyes: at every size, down to two dots
  float lens = 0.0;
  if (S > 5.5) {
    bool shades = (flags & 8) != 0;
    int strainKind = int(texelFetch(uLooks, ivec2(10, row), 0).z);
    float eyeSize = t8.x * (1.0 + 0.08 * a1 + 0.2 * a3) * mix(1.42, 1.1, smoothstep(9.0, 46.0, S));
    float gap = max(t8.y * (1.0 + 0.05 * a3), 0.232 * eyeSize);
    vec2 mid = vec2(s * gap + 0.15 * turn, (cat ? -0.16 : -0.2) + 0.05 * gaze.y + pull * 0.75);
    float far = 1.0 - 0.18 * turn * s;
    vec2 rad = vec2(0.235 * far, 0.3) * eyeSize;
    vec2 q = (u - mid) / rad;
    q.x *= s;
    float blinkT = 2.4 + 3.0 * seed;
    bool blink = fract(time / blinkT + seed2 * 3.0) * blinkT < 0.13;
    bool tight = a3 > 0.5 && (strainKind == 0 || (strainKind == 2 && s == side));
    if ((flags & 64) != 0 || blow) tight = false;
    float paaren = aa / rad.y;
    float seen = smoothstep(5.5, 9.0, S);
    if (shades && a3 < 0.5) {
      // Dark glasses come with the glasses; when small they are one dark bar.
      vec2 bar = abs(u - vec2(0.15 * turn, mid.y)) - vec2(gap + 0.2, 0.15);
      col = mix(col, cInk, cover(max(bar.x, bar.y + 0.12 * step(bar.x, -gap)), aa) * (1.0 - smoothstep(21.0, 34.0, S)) * seen);
    } else if ((tight || blow || happy || (flags & 64) != 0) && !cat) {
      vec4 t = plates(tight ? E_TIGHT : happy ? E_JOY : E_SLEEP, (u - mid) * vec2(s, 1.0) / (eyeSize * 1.02));
      float line = max(plate(t.r, gK, gRough), cover(abs(q.y) - 0.2, paaren) * cover(abs(q.x) - 0.8, paaren) * (1.0 - smoothstep(12.0, 20.0, S)));
      col = mix(col, cInk, line * seen);
    } else if (dot(q, q) < 3.6) {
      float lid = blink ? 1.0 : max(0.0, t8.z * (a3 > 0.5 ? 0.2 : 1.0) + (press > 0.38 && press < 0.55 ? 0.14 : 0.0) - 0.12 * a1 - 0.3 * a3);
      float pupil = mix(mix(0.42, 0.34, a1), 0.22, a3);
      float whiteOn = smoothstep(6.0, 10.0, S);
      pupil = mix(max(0.62, 0.62 * paaren), max(pupil, 0.75 * paaren), whiteOn);
      float ang = atan(q.y, q.x);
      float r = length(q) / (1.0 + 0.045 * sin(ang * 2.0 + seed * 5.0) + 0.03 * sin(ang * 3.0 - seed * 9.0));
      float inside = cover(r - 1.0, paaren);
      float bow = 1.0 - q.x * q.x;
      float top = mix(-1.12, 1.0, lid) - 0.16 * (1.0 - 2.0 * lid) * bow;
      float room = 0.92 - pupil;
      vec2 look = vec2(clamp(gaze.x * 0.62, -room, room) * s, clamp(gaze.y * 0.7 + max(0.0, lid - 0.3) * 0.6, -room, room));
      vec2 pu = (q - look * whiteOn) / vec2(0.88, 1.0);
      float black = cover(length(pu) - pupil, paaren);
      black *= 1.0 - cover(length(pu + vec2(0.34, 0.38) * pupil) - 0.3 * pupil, paaren) * smoothstep(20.0, 34.0, S);
      vec3 eye = mix(mix(col, cPaper, whiteOn), cInk, black);
      vec3 lidColor = mix(skin, cTomato, 0.12);
      eye = mix(eye, mix(lidColor, overprint(lidColor, 0.9), dots(0.4 * smoothstep(1.0, -1.0, q.y))), cover(q.y - top, paaren) * whiteOn);
      float lw = max(0.17 / eyeSize * t8.x, 0.9 * paaren);
      eye = mix(eye, cInk, cover(abs(q.y - top) - lw * 0.55, paaren) * step(0.02, lid) * whiteOn);
      col = mix(col, eye, inside * seen);
      float ring = cover(abs(r - 1.0) + gRough * 0.05 - lw * (0.44 + 0.24 * smoothstep(0.2, -0.9, q.y)), paaren);
      col = mix(col, cInk, ring * whiteOn);
      if ((flags & 1) != 0) col = mix(col, cInk, cover(abs(length((q - vec2(0.0, 0.06)) / vec2(1.0, 1.06)) - 1.34) - lw * 0.28, paaren) * step(0.4, q.y) * smoothstep(26.0, 40.0, S));
      if ((flags & 2) != 0) {
        vec2 l1 = q - vec2(0.93, -0.4), l2 = q - vec2(0.62, -0.78);
        float d1 = max(abs(dot(l1, vec2(0.5, 0.87))) , abs(dot(l1, vec2(0.87, -0.5)) - 0.2) - 0.24);
        float d2 = max(abs(dot(l2, vec2(0.8, 0.6))), abs(dot(l2, vec2(0.6, -0.8)) - 0.2) - 0.24);
        col = mix(col, cInk, cover(min(d1, d2) - lw * 0.3, paaren) * smoothstep(20.0, 34.0, S));
      }
    }
  }

  if (big > 0.0) {
    float fine = smoothstep(21.0, 34.0, S);
    vec4 t5 = texelFetch(uLooks, ivec2(5, row), 0);
    vec4 t6 = texelFetch(uLooks, ivec2(6, row), 0);
    if (t5.z >= 0.0 && fine > 0.0) show(col, plates(int(t5.z), (u - vec2(0.12 * turn, 0.27)) / 0.84), unpack(t6.x), unpack(t6.y), fine);
    {
      vec2 at = cat ? (u - vec2(0.12 * turn, 0.2)) / 0.85 : (u - vec2(0.05 * side + 0.13 * turn, 0.02 + 0.02 * gaze.y)) / (0.8 * t5.y * (1.0 + 0.16 * (1.0 - smoothstep(16.0, 40.0, S))));
      at.x *= cat ? 1.0 : side;
      show(col, plates(int(t5.x), at), cat ? cPaper : skin, cat ? cPink : cInk, smoothstep(13.0, 26.0, S));
      if (cat && fine > 0.0) col = mix(col, cInk, plate(plates(X_WHISKER, u - vec2(0.0, 0.06)).r, gK, 0.0) * fine);
    }
    if (t6.z >= 0.0 && fine > 0.0) {
      vec4 t7 = texelFetch(uLooks, ivec2(7, row), 0);
      show(col, plates(int(t6.z), (u - vec2(0.14 * turn, -0.18)) / (0.88 * t8.x)), unpack(t7.x), unpack(t7.y), fine);
    }
    if (!cat && fine > 0.0) {
      vec4 t9 = texelFetch(uLooks, ivec2(9, row), 0);
      float lift = -0.2 - 0.3 * t8.x * (1.04 + 0.2 * a3) + t9.z - 0.04 * a1 - 0.09 * a3 + (s == side ? -0.025 : 0.015);
      vec2 at = turned(u - vec2(s * (t8.y + 0.03) + 0.13 * turn, lift), s * (t9.w * 0.8 + 0.3 * a1 + 0.1 * a3)) / 0.84;
      at.x *= s;
      vec4 t = plates(int(t9.x), at);
      vec3 c = unpack(t9.y);
      col = mix(col, c, plate(t.g, gK, 0.0) * fine);
      col = mix(col, cInk, plate(t.r, gK, gRough) * fine);
    }
    if (fine > 0.0 && a3 > 0.3 && seed < 0.4) {
      vec4 t = plates(X_SWEAT, (u - vec2(-side * 0.62, -0.36 + 0.3 * fract(time * 0.5 + seed2))) / 0.9);
      show(col, t, mix(cTurq, cPaper, 0.55), cPaper, fine);
    }
    // A few hands against the glass, and all of them up in the air when the wave comes by.
    if (fine > 0.0 && !cat && float((d >> 4) & 255u) < 255.0 * (0.08 + 0.12 * a1 + 0.86 * cheer)) {
      float hs = cheer > 0.3 ? (u.x < 0.0 ? -1.0 : 1.0) : (d & 8u) != 0u ? 1.0 : -1.0;
      vec2 at = turned(u - vec2(hs * (0.62 + 0.06 * cheer), 0.72 - 1.05 * cheer), 3.14159 + hs * 0.35) / (0.86 + 0.24 * cheer);
      vec3 palm = mix(skin, cPaper, 0.8 * cheer);
      show(col, plates(K_OPEN, at), palm, palm, fine);
    }
  }
  return col;
}

// ------------------------------------------------------------------------------------------------------- the crowd from afar
vec3 dot_(int k, vec2 e, float size, float S, float cheer) {
  uint d = wearDice(k);
  vec4 t0 = texelFetch(uLooks, ivec2(0, rowOf(d)), 0);
  vec4 pic = shownBy(k, d, S);
  vec3 cap = mix(unpack(t0.y), pic.rgb, pic.a);
  // Seen from far enough, people are their caps.
  float share = mix(0.86, cover((e.y / size - 0.14) * S, 1.6), smoothstep(1.4, 3.6, S));
  vec3 skin = mix(mix(unpack(t0.x), mix(cPink, cPaper, 0.55), 0.5), pic.rgb, 0.72 * pic.a);
  vec3 col = mix(skin, cap, share);
  // And from further away than that, one sees what a few of them make together.
  float one = smoothstep(0.35, 1.3, S);
  if (one < 1.0) col = mix(mix(mix(cSkin, cHeads, 0.84), mix(pic.rgb, cHeads, 0.04), uShow.z), col, one);
  // Arms up.
  return mix(col, cPaper, cheer * 0.8 * float((d >> 6) & 1u));
}

// ------------------------------------------------------------------------------------------------------------------- a bubble
vec3 bubble(int h, vec2 p, float seam) {
  vec4 a = uHoles[h * 2], c = uHoles[h * 2 + 1];
  vec2 q = (p - a.xy) / a.z;
  // The skin of a very large one is no thicker than that of a large one, and it does not wobble further.
  float aa = gPx / a.z, thin = min(1.0, 120.0 * aa), w = max(0.05 * thin, 1.3 * aa);
  if (c.z > 1.5) return cInk;
  float ang = atan(q.y, q.x), time = uBreath.z;
  float r = length(q) / (1.0 + thin * (0.02 * sin(ang * 3.0 + time * 2.1 + c.w * 6.0) + 0.012 * sin(ang * 5.0 - time * 3.3 + c.w * 9.0) - 0.045));
  vec3 col = mix(cPaper, mix(cTurq, cPaper, 0.55), 0.35);
  float dark = -dot(q, toLight);
  col = mix(col, mix(cTurq, cPaper, 0.42), dots(0.85 * smoothstep(0.1, 1.05, r * 0.75 + dark * 0.45)));
  col = mix(col, mix(cPink, cPaper, 0.35), dots(0.55 * smoothstep(0.35, 0.95, r) * smoothstep(0.1, -0.7, dark)));
  // A window in it, as in every bubble.
  vec2 l = turned(q, -0.62);
  float shine = max(cover(abs(length(l) - 0.7) - 0.07, aa) * cover(abs(l.x) - 0.3, aa) * step(l.y, 0.0), cover(length(l - vec2(0.45, -0.52)) - 0.075, aa));
  col = mix(col, cPaper, shine);
  col = grain(col, gGrain);
  // Where two of them touch there is one skin between them.
  return mix(col, cInk, max(cover(1.0 - r - w * (1.0 + 0.3 * dark) + gRough * 0.02 * thin, aa), cover(seam / a.z - w * 0.8, aa)));
}

// The number as a colour; or (2) a scramble of it, to tell real ones from colours that antialiasing has mixed.
vec4 debugId(int k) { int v = uMore.w > 1.5 ? int(dice(uint(k)) >> 8) : k + 1; return vec4(float(v & 255), float((v >> 8) & 255), float((v >> 16) & 255), 255.0) / 255.0; }

// Everybody who might be seen here: who, the way from the middle of their cell, how large that is; and how near they are, as heads go.
int gWho[${LIST}];
vec2 gWay[${LIST}];
float gSize[${LIST}], gFar[${LIST}];
int gMany = 0, gMe = -1;
float gBest = 1e18;
void weigh(int k, vec2 e, float size, float free) {
  if (gMany == ${LIST}) return;
  float girth = (float((dice(uint(k)) >> 20) & 255u) / 127.5 - 1.0) * ${f(GIRTH)} * free * free - (k == uCount.z - 1 ? 0.9 * (1.0 - uMore.z) : 0.0);
  float g = e.x * e.x * (1.0 - ${f(DOME)} * clamp(e.y / size, -1.0, 1.0)) + e.y * e.y - girth * size * size;
  gWho[gMany] = k; gWay[gMany] = e; gSize[gMany] = size; gFar[gMany] = g;
  if (g < gBest) { gBest = g; gMe = gMany; }
  gMany++;
}
// A soft smaller one of two, for corners that are round.
float round_(float a, float b, float soft) { float h = max(soft - abs(a - b), 0.0) / soft; return min(a, b) - h * h * soft * 0.25; }

void main() {
  gPx = max(length(vec2(dFdx(vPos.x), dFdy(vPos.x))), 1e-9);
  vec2 P = vPos;
  bool debug = uMore.w > 0.5, packed = uGrid.w < -0.5, seated = uGrid.w > 0.5;
  // Pixels are printed at the size of the screen, whatever is drawn.
  gGrain = texture(uNoise, grainAt(P / gPx));
  gRough = (gGrain.r - 0.5) * 0.34;
  screen(P / gPx, 6.4);
  // Lower quality: details come later, and the simple way of drawing lasts longer.
  float often = 0.6 + 0.2 * uLook.w;
  float air = 1e9;
  int hole = -1;

  // -- holes: those near this place, or, in a crowd of dots, all of them
  int wide = int(uField.w), here = 0, mask = 0xffffff;
  if (packed) {
    ivec2 c = max(ivec2((P - uField.xy) / uField.z), ivec2(1));
    here = c.y * wide + min(c.x, wide - 2);
    mask = int(texelFetch(uTable, ivec2(here & ${TABLE - 1}, here >> ${Math.log2(TABLE)}), 0).z + 0.5);
  }
  if (uCount.w > 0 && mask != 0) {
    float next = 1e9;
    for (int h = 0; h < uCount.w; h++) {
      if (((mask >> h) & 1) == 0) continue;
      vec3 o = uHoles[h * 2].xyz;
      float d = length(P - o.xy) - o.z;
      if (d < air) { next = air; air = d; hole = h; } else next = min(next, d);
    }
    if (air < 0.0) { finalColor = debug ? vec4(0.0, 0.0, 0.0, 1.0) : vec4(bubble(hole, P, next - air), 1.0); return; }
  }

  if (packed) {
    // -- whoever is near
    for (int row = here - wide; row <= here + wide; row += wide) {
      vec2 t = texelFetch(uTable, ivec2(row & ${TABLE - 1}, row >> ${Math.log2(TABLE)}), 0).xy;
      for (int i = int(t.x), end = i + int(t.y); i < end; i++) {
        vec4 s = texelFetch(uSeats, ivec2(i & ${WIDE - 1}, i >> ${Math.log2(WIDE)}), 0);
        weigh(int(s.w), P - s.xy, s.z, 1.0);
      }
    }
  } else {
    // -- the place in the order that belongs to this pixel: ref is a place of the net close by, and these are its numbers
    vec2 ref = vec2(P.x - vSide.x, P.y);
    vec4 basis = node(clamp(ivec2(floor(vNet)), ivec2(0), ivec2(${COLS - 1}, ${ROWS - 1})) + ivec2(1, 0), 3), slant = vStep;
    if (!seated) {
      // Dots without a seat: all pixels of a triangle take its own slopes, not something between those of its corners, and so they agree.
      vec4 U = vec4(dFdx(vPos - vec2(vSide.x, 0.0)), dFdx(vPlace)), V = vec4(dFdy(vPos - vec2(vSide.x, 0.0)), dFdy(vPlace));
      float d = U.z * V.w - U.w * V.z;
      if (abs(d) > 1e-12) slant = vec4(U.xy * V.w - V.xy * U.w, V.xy * U.z - U.xy * V.z) / d;
    }
    float ka = basis.x, kb = basis.y, ta = basis.z, tb = basis.w;
    vec2 sv = slant.xy, tv = slant.zw, q0 = P - ref;
    float det0 = sv.x * tv.y - sv.y * tv.x, size = sqrt(abs(det0)), loose = size * vFeel.w;
    float kPix = vPlace.x + (q0.x * tv.y - q0.y * tv.x) / det0;
    float tPix = vPlace.y + (q0.y * sv.x - q0.x * sv.y) / det0;
    // Whoever is seen here was carried here by the wave: look where they belong.
    for (int i = 0; i < 3; i++) {
      vec2 q = q0 - loose * sway(vec2((float(uCount.x) + kPix + 0.5) / uGrid.y, (tPix + uMore.x) * uGrid.y));
      kPix = vPlace.x + (q.x * tv.y - q.y * tv.x) / det0;
      tPix = vPlace.y + (q.y * sv.x - q.x * sv.y) / det0;
    }
    float k0 = floor(kPix);
    float dt = tPix - float(int(heightBits(uCount.x + int(k0)) - uint(uCount.y))) * ${f(2 ** -32)};
    dt -= floor(dt + 0.5);
    for (int i = 0; i < 2; i++) {
      vec2 a = sv * ka + tv * ta, b = sv * kb + tv * tb;
      float aa = dot(a, a), bb = dot(b, b);
      float m = floor(dot(a, b) / min(aa, bb) + 0.5);
      if (aa <= bb) { kb -= m * ka; tb -= m * ta; } else { ka -= m * kb; ta -= m * tb; }
    }
    float det = ka * tb - kb * ta;
    vec2 ab = vec2((kPix - k0) * tb - dt * kb, ka * dt - ta * (kPix - k0)) / det;
    int K0 = uCount.x + int(k0), iA = int(ka), iB = int(kb), N = uCount.z;
    // Of dots the four round it will do; of faces nine, and where the belly has a dent the nearest may be one further on: then again round them.
    bool four = !debug && size / gPx * often < 3.0;
    ivec2 c0 = ivec2(floor(ab + (four ? 0.0 : 0.5)));
    for (int look = 0; look < (seated && !four ? ${TRIES} : 1); look++) {
      if (look > 0) {
        if (gMe < 0 || gBest < 0.3 * size * size) break;
        int me = -1;
        for (int i = 0; i < 9; i++) if (K0 + (c0.x + i / 3 - 1) * iA + (c0.y + i % 3 - 1) * iB == gWho[gMe]) me = i;
        if (me == 4 || me < 0) break;
        c0 += ivec2(me / 3 - 1, me % 3 - 1);
        gMany = 0; gMe = -1; gBest = 1e18;
      }
      for (int i = 0; i < (four ? 4 : 9); i++) {
        ivec2 c = c0 + (four ? ivec2(i & 1, i >> 1) : ivec2(i / 3 - 1, i % 3 - 1));
        int k = K0 + c.x * iA + c.y * iB;
        if (k < 0 || k >= N) continue;
        if (seated) { vec4 s = seat(k); weigh(k, P - s.xy, s.z, s.w); }
        else weigh(k, q0 - sv * (float(k - uCount.x) - vPlace.x) - tv * (heightAt(k) - vPlace.y) - (jitter(dice(uint(k))) + sway(cellOf(k))) * loose, size, vFeel.w);
      }
    }
  }
  // Nobody near: a dark gap.
  if (gMe < 0) { finalColor = vec4(cInk, 1.0); return; }
  int own = gWho[gMe];
  uint dMe = dice(uint(own));
  vec2 e = gWay[gMe];
  float size = gSize[gMe], S = size / gPx;
  float nearOn = debug ? 1.0 : smoothstep(3.0, 4.4, S * often);
  // Nobody reaches further than that, whoever is or is not beside them; nor further than one field of the table, where they would not be found.
  float reach = (packed ? min(${f(LONG)} * size, 0.98 * uField.z) : ${f(LONG)} * size) - length(e);
  vec3 col = vec3(0.0);
  float ink = 0.0;

  if (nearOn < 1.0) {
    float least = 1e18;
    for (int i = 0; i < gMany; i++) least = min(least, dot(gWay[i], gWay[i]));
    float soft = 1.0 / (size * gPx * 0.8), all = 0.0, next = 0.0;
    for (int i = 0; i < gMany; i++) {
      float w = exp(-(dot(gWay[i], gWay[i]) - least) * soft);
      if (w < 0.004) continue;
      col += dot_(gWho[i], gWay[i], size, S, vFeel.z) * w;
      all += w;
      next = max(next, w * step(w, 0.9999));
    }
    col /= all;
    // The lines between people, as far as there is room for them.
    ink = 0.34 * next * smoothstep(1.2, 3.4, S);
  }

  vec3 close = vec3(0.0);
  float closeInk = 0.0;
  vec3 behind = cInk;
  if (nearOn > 0.0) {
    if (debug) { finalColor = debugId(own); return; }
    // -- its edge: the lines to the neighbours, with round corners
    float edge = 1e9, sum = 0.0, sum4 = 0.0, soft = 0.16 * size;
    for (int i = 0; i < gMany; i++) {
      if (i == gMe) continue;
      float l = length(gWay[i] - e) + 1e-9;
      float dd = (gFar[i] - gBest) / (2.0 * l);
      edge = round_(edge, dd, soft);
      float t = max(0.0, 1.0 - 2.0 * dd / l);
      t *= t; t *= t; sum4 += t; sum += t * t;
    }
    if (min(min(vWall.x, vWall.y), min(vSide.y, vSide.z)) < 3.0 * size) {
      vec4 here = vec4(vWall.xy, vSide.yz);
      // How far they are from the walls that are near this pixel.
      vec2 m = vec2(vSide.x, 0.0) - e;
      vec4 there = vec4(vWall.x + (m.y - m.x * vWall.z) * inversesqrt(1.0 + vWall.z * vWall.z), vWall.y - (m.y - m.x * vWall.w) * inversesqrt(1.0 + vWall.w * vWall.w), vSide.y - vSide.x + m.x, vSide.z + vSide.x - m.x);
      vec4 t = clamp(1.0 - here / max(there, vec4(1e-6)), 0.0, 1.3);
      t *= t; t *= t; sum4 += t.x + t.y + t.z + t.w;
      t *= t; sum += t.x + t.y + t.z + t.w;
      edge = round_(edge, min(min(here.x, here.y), min(here.z, here.w)), soft);
    }
    if (hole >= 0) {
      vec3 o = uHoles[hole * 2].xyz;
      float t = clamp(1.0 - air / max(length(P - e - o.xy) - o.z, 1e-6), 0.0, 1.3);
      t *= t; t *= t; sum4 += t; sum += t * t;
      edge = round_(edge, air, soft);
    }
    edge = min(edge, reach);
    vec4 feel = textureLod(uFeel, vec2((float(own) + 0.5) / uMore.y, heightAt(own) + uMore.x), 0.0);
    // Flesh is round where nobody presses, and fills the corners as it gets tight.
    float rho = min(1.15, mix(sqrt(sqrt(sum4)), sqrt(sqrt(sqrt(sum))), 0.45 + 0.45 * smoothstep(0.2, 0.9, feel.x)));
    edge = min(edge, length(e) * (1.0 / max(rho, 1e-3) - 1.0) * 0.94);

    // -- the body in it
    float R = size * (0.545 + 0.03 * sin(float(dMe & 63u)));
    if (own == uCount.z - 1) R *= 0.3 + 0.7 * uMore.z;
    gLod = clamp(log2(uBreath.w * gPx / R), 0.0, 5.0);
    gK = uBreath.w * gPx / R;
    vec2 seedAt = vec2(float(dMe & 255u), float((dMe >> 8) & 255u));
    gGrain = texture(uNoise, grainAt(e / gPx + seedAt));
    gRough = (gGrain.r - 0.5) * 0.34;
    screen(e / gPx, clamp(S * 0.13, 4.0, 7.0));
    vec2 dir = e / max(length(e), 1e-9);
    float r2 = rho * rho;
    close = person(own, dMe, e, dir * rho * (1.0 + 0.28 * r2 * rho), dir * rho * 1.1, R, S * (0.5 + 0.25 * uLook.w), e / gPx, feel);
    close = grain(close, gGrain);

    // -- the ink between them. Out of breath they are thinner, and more of the dark is seen.
    float a = float((dMe >> 3) & 255u);
    float uneven = 1.0 + 0.22 * sin(atan(e.y, e.x) * 3.0 + a) - 0.34 * dot(dir, toLight);
    float wide = size * (0.036 - 0.012 * uBreath.x) * uneven;
    wide = max(wide, 0.42 * gPx * smoothstep(5.0, 11.0, S));
    closeInk = cover(edge - wide + gRough * gPx, gPx * 1.1) * smoothstep(2.6, 7.0, S) * mix(0.55, 1.0, smoothstep(6.0, 14.0, S));
    behind = mix(cInk, cBack, cover(edge + size * 0.035, gPx * 1.1) * smoothstep(22.0, 40.0, S));
  }
  // The ink between small heads is thin; where there is nobody it is not.
  col = mix(mix(col, cInk, ink), mix(close, behind, closeInk), nearOn);
  col = mix(col, behind, cover(reach, gPx));

  // -- the crowd as one round mass: shaded towards floor and front, by overprinting
  if (uForm.y > 0.0) {
    float rim = uForm.x;
    float shade = max(exp(-vWall.y / rim), 0.75 * exp(-vSide.z / rim));
    shade = max(shade, 0.5 * exp(-vWall.x / (rim * 0.6)));
    screen(P / gPx, 7.5);
    col = mix(col, overprint(col, 0.9), dots(shade * uForm.y) * (1.0 - closeInk));
  }
  finalColor = vec4(col, 1.0);
}
`;
