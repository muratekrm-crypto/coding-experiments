import { DOT_ANGLE, GLSL_PRINT, LIGHT } from '../ink.ts';
import { INK, mix, PAPER, PINK, rgb, SUNFLOWER, TOMATO, TURQUOISE } from '../palette.ts';
import { SKIN } from '../people/look.ts';
import { GAP, HOLE, MAX_HOLES } from './holes.ts';
import { CAPS, FIRST, MANY } from './looks.ts';
import { DOME, FADE, GIRTH, GOLDEN, HOLD, JITTER, START } from './order.ts';
import { COLORS, DARK, LOOSE, TEAMS_H, TEAMS_W } from './teams.ts';

const f = (n: number): string => (Number.isInteger(n) ? `${n}.0` : String(n));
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
in vec4 aBase;    // steps to the neighbours: persons, heights
in vec4 aFeel;    // pressure, relief, cheer; holes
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
flat out vec4 vBase;
flat out float vMask;
void main() {
  vPos = aPos; vPlace = aPlace; vStep = aStep; vWall = aWall;
  vFeel = vec4(aFeel.xyz, aFree.x); vSide = aFree.yzw;
  vBase = aBase; vMask = aFeel.w;
  gl_Position = vec4((uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix * vec3(aPos, 1.0)).xy, 0.0, 1.0);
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
flat in vec4 vBase;
flat in float vMask;
uniform sampler2D uAtlas;
uniform sampler2D uNoise;
uniform sampler2D uLooks;
uniform sampler2D uFeel;
uniform sampler2D uTeams;
uniform vec4 uCells[${cells}];   // middle in the atlas; middle and half size of the box, two numbers in one
uniform vec4 uHoles[${(MAX_HOLES * HOLE) / 4}];
uniform ivec4 uCount;   // reference person, bits of their height, people aboard, holes
uniform vec4 uMore;     // height of the reference, n, how far the newest is in, debug
uniform vec4 uBreath;   // breath -1 out .. 1 in, strain, time, atlas pixels per unit
uniform vec4 uLook;     // what they look at, how much; quality
uniform vec2 uUnit;     // atlas per unit of a drawing
uniform vec4 uForm;     // shade of the whole mass: width of the shaded rim, strength; lean, pressure at rest
out vec4 finalColor;
${GLSL_PRINT}
${id(MOUTHS, 0)}
${id(EXTRAS, MOUTHS.length)}
const vec3 cTomato = ${v3(TOMATO)};
const vec3 cSun = ${v3(SUNFLOWER)};
const vec3 cTurq = ${v3(TURQUOISE)};
const vec3 cPink = ${v3(PINK)};
const vec2 toLight = vec2(${f(LIGHT.x)}, ${f(LIGHT.y)});
const vec3 CAPS[${COLORS}] = vec3[${COLORS}](${CAPS.map(v3).join(', ')});
const vec3 HEADS[8] = vec3[8](${[mix(INK, TURQUOISE, 0.24), mix(INK, TOMATO, 0.42), SUNFLOWER, TOMATO, TURQUOISE, mix(TURQUOISE, PAPER, 0.55), PINK, mix(SUNFLOWER, TOMATO, 0.5)].map(v3).join(', ')});
const vec3 cHair = ${v3(mix(INK, TOMATO, 0.1))};
const vec3 cHeads = ${v3(mix(mix(TOMATO, SUNFLOWER, 0.45), mix(TURQUOISE, INK, 0.3), 0.4))};
const vec3 cSkin = ${v3(mix(mix(SKIN.peach, SKIN.olive, 0.4), PAPER, 0.13))};
const vec3 SKINS[8] = vec3[8](${[SKIN.rose, SKIN.rose, SKIN.peach, SKIN.peach, SKIN.olive, SKIN.olive, SKIN.tan, SKIN.brown].map((c) => v3(mix(c, PAPER, 0.13))).join(', ')});

// ------------------------------------------------------------------------------------------------ order (the same as order.ts)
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

// ------------------------------------------------------------------------------------------------ teams (the same as teams.ts)
struct Team { int a; int b; int sure; int second; int dark; int gloss; };
Team teamOf(int k, uint d) {
  int age = int(floatBitsToUint(float(k + 64)) >> 15) - 127 * 256;
  ivec4 at = ivec4(texelFetch(uTeams, ivec2((age + int((d >> 8) & 1u)) & ${TEAMS_W - 1}, min(int(heightBits(k) >> 24) + int((d >> 10) & 1u), ${TEAMS_H - 1})), 0) * 255.0 + 0.5);
  int x = at.z - 128, y = at.w - 128, edge = at.y;
  uint g = dice(uint(at.x + 977));
  int level = clamp((age >> 8) - 8, 0, 6), style = int(g >> 8) & 7;
  Team t;
  t.a = at.x % ${COLORS};
  t.b = (t.a + 1 + (int(g >> 4) & 3)) % ${COLORS};
  t.sure = 186 + level * 10;
  t.second = style == 7 ? (((y + 128) >> 4) & 1) * 256 : style == 4 ? (((x + y + 256) >> 4) & 1) * 256 : style == 5 ? ((edge >> 5) & 1) * 256 : style == 6 ? 110 : 12;
  t.dark = max(edge < 9 ? 244 : edge < 14 ? 90 : 0, clamp(((x * 2 + y * 3) >> 1) - 66, 0, 120)) * level * level / 36;
  t.gloss = (x + 36) * (x + 36) + (y + 40) * (y + 40) * 2 < 200 && level > 3 ? 190 : 0;
  if (style < 3 && level > 4) {
    int ex = abs(x) - 29, yy = (y + 4) * (y + 4), e = ex * ex + yy;
    int px = x - (x < 0 ? -29 : 29) - (int(g >> 12) & 15) + 7, m = x * x + (y - 16) * (y - 16);
    int brim = y + 34 - x * x / 160;
    if (t.a == 4) t.a = t.b == 3 ? 1 : 3;
    t.second = brim < 0 ? 256 : 0;
    t.gloss = e < 480 ? 250 : 0;
    if (px * px + yy < 130 || (e >= 480 && e < 700) || (m > 900 && m < 1500 && y > 30) || (brim >= 0 && brim < 5 && e >= 480)) t.dark = 250;
    else if (e < 480) t.dark = 0;
  }
  return t;
}
uint wearDice(int k) { return dice(uint(k) + 0x51ed27u); }
int classOf(Team t, uint d) {
  int r = int(d & 255u);
  return r < t.dark ? ${DARK} : r < t.dark + t.gloss ? 4 : int(d >> 24) >= t.sure ? ${LOOSE} : int((d >> 12) & 255u) < t.second ? t.b : t.a;
}
const int FIRST[7] = int[7](${FIRST.join(', ')});
const int MANY[7] = int[7](${MANY.join(', ')});
int rowOf(int k) {
  uint d = wearDice(k);
  int c = classOf(teamOf(k, d), d);
  return FIRST[c] + int(d >> 12) % MANY[c];
}
vec3 unpack(float c) { return vec3(floor(c / 65536.0), mod(floor(c / 256.0), 256.0), mod(c, 256.0)) / 255.0; }

// ----------------------------------------------------------------------------------------------------- holes (as in holes.ts)
vec2 along(int h, vec2 u) {
  vec4 a = uHoles[h * 3], b = uHoles[h * 3 + 1], c = uHoles[h * 3 + 2];
  float p = dot(u, a.xy - b.xy);
  float rho = p + sqrt(p * p + b.z);
  float w = -dot(u, c.xy);
  return vec2(rho, max(rho * 1.05, w > 0.0 ? min(a.w, b.w / w) : a.w));
}
const float GG = ${f(GAP * GAP)}, G1 = ${f(1 - GAP * GAP)};
void stepAside(int h, inout vec2 p) {
  vec2 o = uHoles[h * 3 + 1].xy, d = p - o;
  float l = length(d) + 1e-6;
  vec2 dir = d / l, e = along(h, dir);
  if (l >= e.y) return;
  float way = 0.0;
  for (int i = 0; i < 2; i++) {
    vec2 q = d / e.y;
    float b = q.x * q.x + q.y * q.y * G1 - GG;
    float u = min(1.0, (b + sqrt(b * b + 4.0 * G1 * GG * q.y * q.y)) / (2.0 * G1));
    way = sqrt(max(0.0, u));
    dir.x = clamp(q.x * inversesqrt(GG + G1 * u), -1.0, 1.0);
    dir.y = sqrt(1.0 - dir.x * dir.x) * (d.y < 0.0 ? -1.0 : 1.0);
    e = along(h, dir);
  }
  p = o + dir * mix(e.x, e.y, way);
}
float stepBack(int h, inout vec2 p) {
  vec2 o = uHoles[h * 3 + 1].xy, d = p - o;
  float l = length(d) + 1e-6;
  vec2 dir = d / l, e = along(h, dir);
  if (l < e.y) {
    float way = max(0.0, l - e.x) / (e.y - e.x);
    p = o + dir * e.y * vec2(sqrt(GG + G1 * way * way), way);
  }
  return l - e.x;
}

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
  int row = rowOf(k);
  vec4 t0 = texelFetch(uLooks, ivec2(0, row), 0);
  vec4 shape = texelFetch(uLooks, ivec2(11, row), 0);
  vec3 skin = unpack(t0.x), cap = unpack(t0.y), cloth = unpack(t0.z);
  float aa = gPx / R;
  float seed = float(d >> 24) / 255.0;
  float seed2 = float((d >> 8) & 255u) / 255.0;

  // -- what is felt here
  float strain = uBreath.y;
  float press = clamp(feel.x + (seed - 0.5) * 0.26, 0.0, 1.0);
  float ease = feel.y;
  float cheer = feel.z;
  float flush = 0.2 * max(0.0, press - 0.35);
  // The smaller they are, the more they are their caps, and the lighter their faces: or many colours make one brown.
  float small = 1.0 - smoothstep(12.0, 52.0, S);
  skin = mix(mix(skin, mix(cPink, cPaper, 0.55), 0.46 * small), cTomato, flush);
  vec3 col = skin;

  // -- small: a cap, a face, two dots
  float big = smoothstep(10.0, 17.0, S);
  float pull = 0.3 * small * small + 0.06 * small + 0.4 * (1.0 - smoothstep(4.0, 22.0, S));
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
      vec4 t = plates(int(t4.x), low + vec2(0.0, t4.w));
      lay(col, t, unpack(t4.y), unpack(t4.z), print);
    }
    // Round: shade on the side away from the light, blush on the cheeks.
    float dark = -dot(low, toLight);
    float tone = 0.62 * smoothstep(0.34, 1.05, dark * 0.72 + dot(low, low) * 0.42);
    vec2 cheek = vec2(abs(u.x - 0.08 * turn) - 0.55, u.y - 0.2);
    tone = max(tone, (0.34 + 0.4 * a1) * smoothstep(0.32, 0.05, length(cheek)));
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
    if (t2.x >= 0.0) lay(col, plates(int(t2.x), up), unpack(t2.y), unpack(t2.z), print);
    vec4 t1 = texelFetch(uLooks, ivec2(1, row), 0);
    if (t1.x >= 0.0) {
      // Hats sit askew, the more the tighter it is.
      float tip = (seed - 0.5) * (0.16 + 0.3 * a1) * t1.w;
      vec2 at = turned(up, tip);
      at.x *= t1.w > 0.5 ? side : 1.0;
      lay(col, plates(int(t1.x), at), unpack(t1.y), unpack(t1.z), print);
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
    float eyeSize = t8.x * (1.0 + 0.08 * a1 + 0.2 * a3) * mix(1.42, 1.0, smoothstep(9.0, 46.0, S));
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
      // Dark glasses come with the glasses; when small they are two dark spots.
      col = mix(col, cInk, cover(length(q) - 0.8, paaren) * (1.0 - smoothstep(21.0, 34.0, S)) * seen);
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
    // A few hands against the glass.
    if (fine > 0.0 && !cat && float((d >> 4) & 255u) < 255.0 * (0.08 + 0.12 * a1 + 0.5 * cheer)) {
      float hs = (d & 8u) != 0u ? 1.0 : -1.0;
      vec2 at = turned(u - vec2(hs * 0.62, 0.72 - 0.9 * cheer), 3.14159 + hs * 0.35) / 0.86;
      show(col, plates(K_OPEN, at), skin, skin, fine);
    }
  }
  return col;
}

// ------------------------------------------------------------------------------------------------------- the crowd from afar
vec3 dot_(int k, vec2 e, float size, float S, float cheer) {
  uint d = wearDice(k);
  Team t = teamOf(k, d);
  int c = classOf(t, d);
  vec3 cap = c < ${COLORS} ? CAPS[c] : c == ${DARK} ? cHair : HEADS[int(d >> 21) & 7];
  // Seen from far enough, people are their caps.
  float share = mix(0.8, cover((e.y / size - 0.14) * S, 1.6), smoothstep(1.4, 3.6, S));
  if (c == ${DARK}) share = mix(1.0, share, smoothstep(1.4, 3.6, S));
  vec3 col = mix(SKINS[int(d >> 17) & 7], cap, share);
  // And from further away than that, one sees what a few of them make together.
  float one = smoothstep(0.35, 1.3, S);
  if (one < 1.0) {
    vec3 all = mix(cHeads, mix(CAPS[t.a], CAPS[t.b], float(t.second) / 256.0), float(t.sure) / 256.0);
    all = mix(all, CAPS[4], float(t.gloss) / 256.0);
    all = mix(mix(cSkin, all, 0.84), cHair, float(t.dark) / 256.0);
    col = mix(all, col, one);
  }
  // Arms up.
  return mix(col, cPaper, cheer * 0.8 * float((d >> 6) & 1u));
}

// ------------------------------------------------------------------------------------------------------------------- a bubble
vec3 bubble(int h, vec2 p, float air) {
  vec4 a = uHoles[h * 3], c = uHoles[h * 3 + 2];
  vec2 q = (p - a.xy) / a.z;
  float aa = gPx / a.z, w = max(0.05, 1.3 * aa);
  if (c.z > 1.5) return cInk;
  float ang = atan(q.y, q.x), time = uBreath.z;
  float r = length(q) / (0.955 + 0.02 * sin(ang * 3.0 + time * 2.1 + c.w * 6.0) + 0.012 * sin(ang * 5.0 - time * 3.3 + c.w * 9.0));
  vec3 col = mix(cPaper, mix(cTurq, cPaper, 0.55), 0.35);
  float dark = -dot(q, toLight);
  col = mix(col, mix(cTurq, cPaper, 0.42), dots(0.85 * smoothstep(0.1, 1.05, r * 0.75 + dark * 0.45)));
  col = mix(col, mix(cPink, cPaper, 0.35), dots(0.55 * smoothstep(0.35, 0.95, r) * smoothstep(0.1, -0.7, dark)));
  // A window in it, as in every bubble.
  vec2 l = turned(q, -0.62);
  float shine = max(cover(abs(length(l) - 0.7) - 0.07, aa) * cover(abs(l.x) - 0.3, aa) * step(l.y, 0.0), cover(length(l - vec2(0.45, -0.52)) - 0.075, aa));
  col = mix(col, cPaper, shine);
  col = grain(col, gGrain);
  return mix(col, cInk, cover(1.0 - r - w * (1.0 + 0.3 * dark) + gRough * 0.02, aa));
}

// The number as a colour; or (2) a scramble of it, to tell real ones from colours that antialiasing has mixed.
vec4 debugId(int k) { int v = uMore.w > 1.5 ? int(dice(uint(k)) >> 8) : k + 1; return vec4(float(v & 255), float((v >> 8) & 255), float((v >> 16) & 255), 255.0) / 255.0; }

void main() {
  gPx = max(length(vec2(dFdx(vPos.x), dFdy(vPos.x))), 1e-9);
  float ka = vBase.x, kb = vBase.y, ta = vBase.z, tb = vBase.w;
  vec2 sv = vStep.xy, tv = vStep.zw;
  float det0 = sv.x * tv.y - sv.y * tv.x;
  float size = sqrt(abs(det0));
  float S = size / gPx;
  vec2 P = vPos;
  vec2 ref = vec2(P.x - vSide.x, P.y);

  // -- holes: who is seen here stood somewhere else before
  vec2 Q = P;
  int mask = int(vMask + 0.5);
  float air = 1e9;
  int hole = -1;
  vec2 inHole = P;
  if (mask != 0) {
    for (int h = uCount.w - 1; h >= 0; h--) {
      if (((mask >> h) & 1) == 0) continue;
      vec2 q = Q;
      float d = stepBack(h, Q);
      // Two bubbles side by side press each other out of shape, like everybody else.
      if (d < air) { air = d; hole = h; inHole = q; }
      if (d < 0.0) break;
    }
  }
  bool debug = uMore.w > 0.5;
  if (debug && air < 0.0) { finalColor = vec4(0.0, 0.0, 0.0, 1.0); return; }

  // -- the nearest place in the order
  vec2 q0 = Q - ref;
  float kPix = vPlace.x + (q0.x * tv.y - q0.y * tv.x) / det0;
  float tPix = vPlace.y + (q0.y * sv.x - q0.x * sv.y) / det0;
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
  float loose = size * vFeel.w;
  float cross_ = vWall.w - vWall.z;

  // -- print
  gGrain = texture(uNoise, grainAt(P / gPx));
  gRough = (gGrain.r - 0.5) * 0.34;
  screen(P / gPx, 6.4);
  if (air < 0.0) { finalColor = vec4(bubble(hole, inHole, air), 1.0); return; }

  // Lower quality: details come later, and the simple way of drawing lasts longer.
  float nearOn = debug ? 1.0 : smoothstep(3.0, 4.4, S * (0.6 + 0.2 * uLook.w));
  vec3 col = vec3(0.0);
  float ink = 0.0;

  if (nearOn < 1.0) {
    ivec2 c0 = ivec2(floor(ab));
    float d[4];
    vec3 c[4];
    float least = 1e9;
    for (int i = 0; i < 4; i++) {
      int k = K0 + (c0.x + (i & 1)) * iA + (c0.y + (i >> 1)) * iB;
      if (k < 0 || k >= N) { d[i] = 1e9; c[i] = cInk; continue; }
      uint r = dice(uint(k));
      float dk = float(k - uCount.x) - vPlace.x, dh = heightAt(k) - vPlace.y;
      vec2 at = sv * dk + tv * dh + vec2(0.0, cross_ * sv.x * dk * dh) + (vec2(float(r & 1023u), float((r >> 10) & 1023u)) / 511.5 - 1.0) * ${f(JITTER)} * loose;
      vec2 e = q0 - at;
      d[i] = dot(e, e);
      least = min(least, d[i]);
      c[i] = dot_(k, e, size, S, vFeel.z);
    }
    float soft = 1.0 / (size * gPx * 0.8), all = 0.0, next = 0.0;
    for (int i = 0; i < 4; i++) {
      float w = exp(-(d[i] - least) * soft);
      col += c[i] * w;
      all += w;
      next = max(next, w * step(w, 0.9999));
    }
    col /= all;
    // The lines between people, as far as there is room for them.
    ink = 0.34 * next * smoothstep(1.2, 3.4, S);
  }

  vec3 close = vec3(0.0);
  float closeInk = 0.0;
  if (nearOn > 0.0) {
    ivec2 c0 = ivec2(floor(ab + 0.5));
    vec2 c[9];
    float fs[9];
    float best = 1e18;
    int own = -1, me = 0;
    uint dMe = 0u;
    bool nearWall = min(min(vWall.x, vWall.y), min(vSide.y, vSide.z)) < 4.0 * size;
    float cT = inversesqrt(1.0 + vWall.z * vWall.z), cB = inversesqrt(1.0 + vWall.w * vWall.w);
    for (int i = 0; i < 9; i++) {
      int k = K0 + (c0.x + i / 3 - 1) * iA + (c0.y + i % 3 - 1) * iB;
      fs[i] = 1e18;
      c[i] = vec2(0.0);
      if (k < 0 || k >= N) continue;
      uint r = dice(uint(k));
      float dk = float(k - uCount.x) - vPlace.x, dh = heightAt(k) - vPlace.y;
      vec2 at = sv * dk + tv * dh + vec2(0.0, cross_ * sv.x * dk * dh) + (vec2(float(r & 1023u), float((r >> 10) & 1023u)) / 511.5 - 1.0) * ${f(JITTER)} * loose;
      if (nearWall) {
        vec4 w = vec4(vWall.x + (at.y - at.x * vWall.z) * cT, vWall.y - (at.y - at.x * vWall.w) * cB, vSide.y - vSide.x + at.x, vSide.z + vSide.x - at.x);
        w = exp(max(w, 0.0) * (${f(-1 / FADE)} / size)) * ${f(HOLD)} * size;
        at += vec2(w.z - w.w - w.x * cT * vWall.z + w.y * cB * vWall.w, w.x * cT - w.y * cB);
      }
      if (mask != 0) {
        vec2 p = ref + at;
        for (int h = 0; h < uCount.w; h++) if (((mask >> h) & 1) != 0) stepAside(h, p);
        at = p - ref;
      }
      vec2 e = P - ref - at;
      float girth = (float((r >> 20) & 255u) / 127.5 - 1.0) * ${f(GIRTH)} * vFeel.w * vFeel.w - (k == N - 1 ? 0.9 * (1.0 - uMore.z) : 0.0);
      float g = e.x * e.x * (1.0 - ${f(DOME)} * clamp(e.y / size, -1.0, 1.0)) + e.y * e.y - girth * size * size;
      c[i] = at;
      fs[i] = g;
      if (g < best) { best = g; own = k; me = i; dMe = r; }
    }
    if (own < 0) { finalColor = vec4(cInk, 1.0); return; }
    if (debug) { finalColor = debugId(own); return; }

    // -- its edge: the lines to the neighbours, with round corners
    vec2 mine = c[me], e = P - ref - mine;
    float edge = 1e9, sum = 0.0, soft = 0.16 * size;
    for (int i = 0; i < 9; i++) {
      if (i == me || fs[i] > 1e17) continue;
      float l = length(c[i] - mine) + 1e-9;
      float dd = (fs[i] - best) / (2.0 * l);
      float h = max(soft - abs(edge - dd), 0.0) / soft;
      edge = min(edge, dd) - h * h * soft * 0.25;
      float t = max(0.0, 1.0 - 2.0 * dd / l);
      t *= t; t *= t; sum += t * t;
    }
    if (nearWall) {
      vec4 here = vec4(vWall.xy, vSide.yz);
      vec4 there = vec4(vWall.x + (mine.y - mine.x * vWall.z) * cT, vWall.y - (mine.y - mine.x * vWall.w) * cB, vSide.y - vSide.x + mine.x, vSide.z + vSide.x - mine.x);
      vec4 t = clamp(1.0 - here / max(there, vec4(1e-6)), 0.0, 1.3);
      t *= t; t *= t; t *= t;
      sum += t.x + t.y + t.z + t.w;
      float dd = min(min(here.x, here.y), min(here.z, here.w));
      float h = max(soft - abs(edge - dd), 0.0) / soft;
      edge = min(edge, dd) - h * h * soft * 0.25;
    }
    if (hole >= 0) {
      vec2 p = ref + mine;
      float there = stepBack(hole, p);
      float t = clamp(1.0 - air / max(there, 1e-6), 0.0, 1.3);
      t *= t; t *= t; sum += t * t;
      float h = max(soft - abs(edge - air), 0.0) / soft;
      edge = min(edge, air) - h * h * soft * 0.25;
    }
    float rho = min(1.15, pow(sum, 0.125));
    vec4 feel = textureLod(uFeel, vec2((float(own) + 0.5) / uMore.y, heightAt(own) + uMore.x), 0.0);

    // -- the body in it
    float R = size * (0.545 + 0.03 * sin(float(dMe & 63u)));
    if (own == N - 1) R *= 0.3 + 0.7 * uMore.z;
    gLod = clamp(log2(uBreath.w * gPx / R), 0.0, 5.0);
    gK = uBreath.w * gPx / R;
    vec2 seedAt = vec2(float(dMe & 255u), float((dMe >> 8) & 255u));
    gGrain = texture(uNoise, grainAt(e / gPx + seedAt));
    gRough = (gGrain.r - 0.5) * 0.34;
    screen(e / gPx, clamp(S * 0.13, 4.0, 7.0));
    vec2 dir = e / max(length(e), 1e-9);
    float r2 = rho * rho;
    close = person(own, dMe, e, dir * rho * (1.0 + 0.42 * r2 * rho), dir * rho * 1.1, R, S * (0.5 + 0.25 * uLook.w), e / gPx, feel);
    close = grain(close, gGrain);

    // -- the ink between them. Out of breath they are thinner, and more of the dark is seen.
    float a = float((dMe >> 3) & 255u);
    float uneven = 1.0 + 0.22 * sin(atan(e.y, e.x) * 3.0 + a) - 0.34 * dot(dir, toLight);
    float wide = size * (0.027 - 0.010 * uBreath.x) * uneven;
    wide = max(wide, 0.42 * gPx * smoothstep(5.0, 11.0, S));
    closeInk = cover(edge - wide + gRough * gPx, gPx * 1.1) * smoothstep(2.6, 7.0, S);
  }
  col = mix(mix(col, cInk, ink), mix(close, cInk, closeInk), nearOn);

  // -- the crowd as one round mass: shaded towards floor and front, by overprinting
  if (uForm.y > 0.0) {
    float rim = uForm.x;
    float shade = max(exp(-vWall.y / rim), 0.75 * exp(-vSide.z / rim));
    shade = max(shade, 0.5 * exp(-vWall.x / (rim * 0.6)));
    // A shove goes through the crowd as a dark crest with a light one behind it.
    float push = vFeel.x - uForm.w;
    shade = max(shade, clamp(push * 1.5 - 0.06, 0.0, 0.85) / uForm.y);
    col = mix(col, cPaper, clamp(-push * 0.45 - 0.04, 0.0, 0.1));
    screen(P / gPx, 7.5);
    col = mix(col, overprint(col, 0.9), dots(shade * uForm.y) * (1.0 - closeInk));
  }
  finalColor = vec4(col, 1.0);
}
`;
