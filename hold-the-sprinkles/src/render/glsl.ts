// Shared GLSL (ES 3.00) chunks. Every material in the game is a RawShaderMaterial
// assembled from these, so lighting, fog and the output transform agree
// everywhere, and the slot hash matches src/sim/geom.ts bit for bit.

import { DU, DV, GU, GV, R_MAJOR, R_TUBE, SLOT_JITTER, SLOT_SALT, V_MAX } from '../sim/geom.ts';
import { linearRgb } from './build.ts';
import { BLUR, DISPENSER, FIGURE, MUG, leftArm, rightShoulder, worldDir, worldOf } from './customer.ts';
import { AMBIENT_W, COVE, FILL_BASE, FILL_W, KEY_WRAP, LAMP_GAIN, LAMP_ROWS, NEON_W, SKIN, STRIPS, WASH, WINDOW_GAIN } from './rig.ts';
import { TONE_GLSL } from './tone.ts';
import { FEEDBACK_CAPS } from '../content/feedback.ts';

const f = (x: number): string => {
  const s = String(x);
  return /[.e]/.test(s) ? s : s + '.0';
};

/**
 * What every shader starts with: its precisions, and the powers it may take. No shader calls pow() itself: that of less
 * than nothing is no number, a cosine or a dot product that should be nothing is often a hair less, and what one pixel
 * without a number does to the picture is told in D481. Where a value may be well below nothing the shader says
 * max(x, 0.0) itself (tests/e2e/numbers.spec.ts holds both rules).
 */
export const HEADER = /* glsl */ `
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp usampler2D;

float power(float x, float y) { return pow(max(x, 0.0), y); }
vec3 power(vec3 x, vec3 y) { return pow(max(x, vec3(0.0)), y); }
float pow5(float x) {
  float y = x * x;
  return y * y * x;
}
`;

export const TORUS = /* glsl */ `
const float R_MAJOR = ${f(R_MAJOR)};
const float R_TUBE = ${f(R_TUBE)};
const float V_MAX = ${f(V_MAX)};
const float GU = ${f(GU)};
const float GV = ${f(GV)};
const float DU = ${f(DU)};
const float DV = ${f(DV)};
const float CELL_H = ${f(R_TUBE * DV)};
const float PI = 3.141592653589793;
const float TAU = 6.283185307179586;

vec3 torusPos(float u, float v, float h) {
  float sv = sin(v);
  float ring = R_MAJOR + (R_TUBE + h) * sv;
  return vec3(ring * cos(u), (R_TUBE + h) * cos(v), ring * sin(u));
}
vec3 torusNormal(float u, float v) {
  float sv = sin(v);
  return vec3(sv * cos(u), cos(v), sv * sin(u));
}
// Tangent along +u, tangent along +v.
vec3 torusTu(float u) { return vec3(-sin(u), 0.0, cos(u)); }
vec3 torusTv(float u, float v) { float cv = cos(v); return vec3(cv * cos(u), -sin(v), cv * sin(u)); }
`;

export const HASH = /* glsl */ `
uint hash32(uint x) {
  x = (x ^ (x >> 16u)) * 0x7feb352du;
  x = (x ^ (x >> 15u)) * 0x846ca68bu;
  return x ^ (x >> 16u);
}
uint slotHash(uint cell, uint slot) {
  return hash32(((cell << 4u) | slot) ^ ${SLOT_SALT >>> 0}u);
}
// Position of a slot inside its cell, in cell units [0,1).
vec2 slotPos(uint slot, uint h) {
  float jx = (float(h & 255u) / 255.0 - 0.5) * ${f(2 * SLOT_JITTER)};
  float jy = (float((h >> 8u) & 255u) / 255.0 - 0.5) * ${f(2 * SLOT_JITTER)};
  return vec2(float(slot & 3u) + 0.5 + jx, float(slot >> 2u) + 0.5 + jy) * 0.25;
}
float slotRot(uint h) { return float((h >> 16u) & 255u) * (6.283185307179586 / 256.0); }
uint slotRoll(uint h) { return h >> 24u; }
uint popcount16(uint x) {
  x = x - ((x >> 1u) & 0x5555u);
  x = (x & 0x3333u) + ((x >> 2u) & 0x3333u);
  x = (x + (x >> 4u)) & 0x0f0fu;
  return (x + (x >> 8u)) & 0x1fu;
}
float hash1(vec2 p) {
  uvec2 q = uvec2(ivec2(floor(p)));
  return float(hash32(q.x * 0x9e3779b1u ^ (q.y + 0x7f4a7c15u)) >> 8u) / 16777216.0;
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash1(i);
  float b = hash1(i + vec2(1.0, 0.0));
  float c = hash1(i + vec2(0.0, 1.0));
  float d = hash1(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
`;

/**
 * GLSL (after TORUS and HASH): the hand-over between the near field's pieces (geometry, field.ts) and the
 * frosting's (painted or in the mean, donut.ts). In a band round the field's centre each piece goes over at
 * its own distance, picked by its own hash, so the edge is a dither some metres wide, not a line. Both
 * shaders decide every piece by these two functions, so each piece is drawn by one of them, never both and
 * never neither.
 */
export const FIELD_FADE = /* glsl */ `
uniform vec4 uFieldAt;   // the field's centre (cell x, cell y), where the band starts and where it ends (metres)

// Metres from the field's centre to a point (cell coordinates), round the ring at the ring's radius midway.
float fieldDist(vec2 c) {
  float du = c.x - uFieldAt.x;
  du -= GU * round(du / GU);
  float vm = -V_MAX + 0.5 * (c.y + uFieldAt.y) * DV;
  return length(vec2(du * (R_MAJOR + R_TUBE * sin(vm)) * DU, (c.y - uFieldAt.y) * CELL_H));
}
// 0 before the band, 1 past it, and between: the share of the pieces there that the frosting draws.
float fieldFade(vec2 c) {
  return clamp((fieldDist(c) - uFieldAt.z) / max(uFieldAt.w - uFieldAt.z, 1e-3), 0.0, 1.0);
}
// A piece's turn in the band, 0..1, from its second hash (h2 = hash32(h ^ 0x68bc21eb), field.ts): it is
// geometry while the fade is below its turn, and the frosting's from there on.
float fadeTurn(uint h2) { return float(h2 >> 16u) * (1.0 / 65536.0); }
`;

/**
 * The Fan Remote's swath (renderer.ts, gustFootprint), drawn on the glaze
 * (donut.ts) and on the pieces lying in it (field.ts). Needs TORUS.
 */
export const GUST = /* glsl */ `
uniform vec4 uGust;      // where it touches down (cell x, cell y), half width, length (metres)
uniform vec4 uGustDir;   // its heading (cos, sin in metres along u, v), strength (0: not drawn), share of its length washed in
uniform vec4 uGustK;     // the front of a gust on its way, metres from where it touched down (-1: none on its way)

// Metres along the swath from where it touches down, and across it, for a point in cell coordinates.
vec2 gustFrame(vec2 cc) {
  float du = cc.x - uGust.x;
  du -= GU * round(du / GU);
  float vm = -V_MAX + 0.5 * (cc.y + uGust.y) * DV;
  vec2 d = vec2(du * (R_MAJOR + R_TUBE * sin(vm)) * DU, (cc.y - uGust.y) * CELL_H);
  vec2 f = uGustDir.xy;
  return vec2(dot(d, f), f.x * d.y - f.y * d.x);
}
`;

/**
 * Light that passes over the glaze for the feedback table (sheen.ts, job M6-21): a gloss wipe across a rect
 * of finished tiles (a tile's in 300 ms, or several finished together as one), a gloss wipe rolling across a
 * finished zone, and a colour wave rolling once across a newly certified zone. It is light, never paint: it
 * is added to the colour as drawn, and it changes nothing of what the pieces or the glaze are. The glaze
 * (donut.ts) takes every kind; the near field's pieces (field.ts) take the colour wave, the only kind that
 * passes over pieces (finished tiles have none), with the same light at the same place, so the wave looks
 * the same on either side of the hand-over band. Needs TORUS.
 */
export const SHEEN = /* glsl */ `
#define SHEEN_SLOTS ${FEEDBACK_CAPS.sheens}
uniform vec4 uSheen[SHEEN_SLOTS];   // a rect wipe: first cell x, y and width, height (cells); a rolling one: its centre (cell x, y), front and band (metres)
uniform vec4 uSheenK[SHEEN_SLOTS];  // kind (1 rect wipe, 2 zone wipe, 3 colour wave), how far along (0..1, rect wipes), strength, zone (rolling) or which corner it starts at (rect)
uniform int uSheenN;
uniform vec3 uSheenGloss;           // the gloss's light
uniform vec3 uSheenWave;            // the colour wave's light

// 0..1 across a band: soft at its leading edge, a longer tail behind.
float sheenBand(float x) {
  if (x <= 0.0 || x >= 1.0) return 0.0;
  float b = x < 0.25 ? x / 0.25 : (1.0 - x) / 0.75;
  return b * b * (3.0 - 2.0 * b);
}

// Metres from the centre c to the point cc (cells), round the ring at the ring's radius midway.
vec2 sheenDelta(vec2 cc, vec2 c) {
  float du = cc.x - c.x;
  du -= GU * round(du / GU);
  float vm = -V_MAX + 0.5 * (cc.y + c.y) * DV;
  return vec2(du * (R_MAJOR + R_TUBE * sin(vm)) * DU, (cc.y - c.y) * CELL_H);
}

// The light the sheens add at the point cc (cells) of a tile in \`zone\`, finished or not; \`waveOnly\`
// for a piece (only the colour wave passes over pieces).
vec3 sheenAt(vec2 cc, uint zone, bool done, bool waveOnly) {
  vec3 add = vec3(0.0);
  for (int i = 0; i < SHEEN_SLOTS; i++) {
    if (i >= uSheenN) break;
    vec4 a = uSheen[i];
    vec4 k = uSheenK[i];
    if (k.x < 1.5) {
      if (waveOnly || !done) continue;
      float lx = cc.x - a.x;
      lx -= GU * floor(lx / GU);
      float ly = cc.y - a.y;
      if (lx >= a.z || ly < 0.0 || ly >= a.w) continue;
      float fx = lx / a.z;
      float fy = ly / a.w;
      int corner = int(k.w + 0.5);
      if ((corner & 1) != 0) fx = 1.0 - fx;
      if ((corner & 2) != 0) fy = 1.0 - fy;
      // the band runs diagonally from the starting corner to the far one
      float s = 0.5 * (fx + fy);
      float front = k.y * 1.6 - 0.3;
      add += uSheenGloss * (sheenBand((front - s) / 0.3 + 0.25) * k.z);
    } else {
      bool wave = k.x > 2.5;
      if (waveOnly && !wave) continue;
      if (uint(k.w + 0.5) != zone) continue;
      float r = length(sheenDelta(cc, a.xy));
      add += (wave ? uSheenWave : uSheenGloss) * (sheenBand((a.z - r) / a.w) * k.z);
    }
  }
  return add;
}
`;

/**
 * The output transform: exposure, the tone curve (tone.ts), the brightness
 * setting and sRGB. Low draws straight to the screen and does this in every
 * material's finalize(); the other presets draw linear light into a target and
 * do it once, in the post pass's composite (post.ts), with the same curve.
 */
export const OUTPUT = /* glsl */ `
${TONE_GLSL}

vec3 linearToSrgb(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  return mix(c * 12.92, 1.055 * power(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
}

// Linear light in, what goes on the screen out.
vec3 displayColour(vec3 hdr, float exposure, float brightness) {
  return linearToSrgb(toneMap(hdr * exposure) * brightness);
}
`;

const v3 = (a: readonly number[]): string => `vec3(${f(a[0])}, ${f(a[1])}, ${f(a[2])})`;

/** Numbers for the shader, rounded to a centimetre (or 1e-5 for directions). */
const v3m = (a: readonly number[]): string => v3(a.map((x) => Math.round(x * 100) / 100));
const v3d = (a: readonly number[]): string => v3(a.map((x) => Math.round(x * 1e5) / 1e5));

/**
 * The customer at Table 7, the mug and the napkin dispenser (customer.ts): soft shapes found along a ray, each
 * with its edge blurred over a fixed angle, so that it stays out of focus however near it is; lit by the rig,
 * hazed with distance, and drawn over whatever lies behind. The backdrop draws it (backdrop.ts) and the whole
 * room's reflection shows it (envColorFrom). Needs LIGHTING's lights and fog.
 */
const LEFT = leftArm();
const SEVEN_FRAME = { f: worldDir([1, 0, 0]), r: worldDir([0, 1, 0]) };
/** The group's bounding sphere: round the chest, wide enough for the elbows, the mug at the mouth and the dispenser. */
const SEVEN_C = worldOf([180, 60, 230]);
const SEVEN_R = 640;
const TABLE_SEVEN = /* glsl */ `
const vec3 SEVEN_C = ${v3m(SEVEN_C)};
const float SEVEN_R2 = ${f(SEVEN_R * SEVEN_R)};
const vec3 SEVEN_F = ${v3d(SEVEN_FRAME.f)};
const vec3 SEVEN_RT = ${v3d(SEVEN_FRAME.r)};
const vec3 SEVEN_TORSO = ${v3m(worldOf(FIGURE.torso.c))};
const vec3 SEVEN_TORSO_R = ${v3m(FIGURE.torso.r)};
const vec3 SEVEN_NECK_A = ${v3m(worldOf(FIGURE.neck.a))};
const vec3 SEVEN_NECK_B = ${v3m(worldOf(FIGURE.neck.b))};
const float SEVEN_NECK_R = ${f(FIGURE.neck.r)};
const vec3 SEVEN_HEAD = ${v3m(worldOf(FIGURE.head.c))};
const vec3 SEVEN_HEAD_R = ${v3m(FIGURE.head.r)};
const vec3 SEVEN_SH_R = ${v3m(rightShoulder())};
const vec3 SEVEN_SH_L = ${v3m(LEFT.shoulder)};
const vec3 SEVEN_EL_L = ${v3m(LEFT.elbow)};
const vec3 SEVEN_WR_L = ${v3m(LEFT.wrist)};
const vec3 SEVEN_TIP_L = ${v3m(LEFT.tip)};
const float SEVEN_UPPER_R = ${f(FIGURE.upperR)};
const float SEVEN_FORE_R = ${f(FIGURE.foreR)};
const float SEVEN_HAND_R = ${f(FIGURE.handR)};
const float MUG7_R = ${f(MUG.radius)};
const float MUG7_H = ${f(MUG.height)};
const float MUG7_HANDLE = ${f(MUG.handleR)};
const vec3 DISP_C = ${v3m(worldOf([DISPENSER.at[0], DISPENSER.at[1], DISPENSER.height / 2]))};
const vec3 DISP_HALF = ${v3m([DISPENSER.half[0], DISPENSER.half[1], DISPENSER.height / 2])};
const float DISP_ROUND = ${f(DISPENSER.round)};
const float BLUR_FIGURE = ${f(BLUR.figure)};
const float BLUR_THINGS = ${f(BLUR.things)};
// The haze over Table 7: the room's own air across a kilometre and more, whatever the time of day (per metre),
// and the time of day's fog, this share of the glaze's; and how much of that haze takes the colour of what is
// behind it rather than the fog's (the far wall is not hazed: a shape hazed to the fog alone stood out against
// it, darker at closing time). A soft shape across the room in every light: at lunch, the clearest air, it
// stood out most.
const float SEVEN_AIR = 0.0003;
const float SEVEN_FOG = 0.3;
const float SEVEN_ROOM = 0.65;
const vec3 C_SHIRT = ${v3(linearRgb('#5A6A7E'))};
const vec3 C_HAIR = ${v3(linearRgb('#4A3A30'))};
const vec3 C_MUG7 = ${v3(linearRgb('#EFE6D6'))};
const vec3 C_STRIPE7 = ${v3(linearRgb('#B8463A'))};
const vec3 C_COFFEE7 = ${v3(linearRgb('#3A2213'))};
const vec3 C_CHROME7 = ${v3(linearRgb('#C9CED6'))};
const vec3 C_NAPKIN = ${v3(linearRgb('#FAFAF7'))};

// A capsule (a..b, radius r) along the ray o + t d (d of unit length): x how much of the ray it covers (its
// edge blurred over blur * t), y where its front is along the ray, n its normal there.
vec2 sevenCapsule(vec3 o, vec3 d, vec3 a, vec3 b, float r, float blur, out vec3 n) {
  vec3 ba = b - a;
  vec3 w = o - a;
  float bb = dot(ba, ba);
  float bd = dot(ba, d);
  float dw = dot(d, w);
  float den = bb - bd * bd;
  float s = clamp(den > 1e-6 ? (dot(ba, w) - dw * bd) / den : 0.0, 0.0, 1.0);
  float t = s * bd - dw;
  vec3 q = a + ba * s;
  float dist = length(o + d * t - q);
  float wd = blur * max(t, 0.0);
  float cov = t > 0.0 ? 1.0 - smoothstep(r - wd, r + wd, dist) : 0.0;
  float tf = t - sqrt(max(r * r - dist * dist, 0.0));
  n = normalize(o + d * tf - q);
  return vec2(cov, tf);
}

// An ellipsoid (centre c, radii along the giant's forward, right and up), as for a capsule.
vec2 sevenEllipsoid(vec3 o, vec3 d, vec3 c, vec3 rad, float blur, out vec3 n) {
  vec3 oc = o - c;
  vec3 ol = vec3(dot(oc, SEVEN_F), dot(oc, SEVEN_RT), oc.y) / rad;
  vec3 dl = vec3(dot(d, SEVEN_F), dot(d, SEVEN_RT), d.y) / rad;
  float dd = dot(dl, dl);
  float t = -dot(ol, dl) / dd;
  float dist = length(ol + dl * t);
  float wd = blur * max(t, 0.0) * 3.0 / (rad.x + rad.y + rad.z);
  float cov = t > 0.0 ? 1.0 - smoothstep(1.0 - wd, 1.0 + wd, dist) : 0.0;
  float tf = t - sqrt(max(1.0 - dist * dist, 0.0) / dd);
  vec3 g = (ol + dl * tf) / rad;
  n = normalize(SEVEN_F * g.x + SEVEN_RT * g.y + vec3(0.0, g.z, 0.0));
  return vec2(cov, tf);
}

// Whether a shape found along the ray shows at all: some cover, nearer than what hides it (tMax). Only then is
// it lit (most of the rays round Table 7 miss most of its shapes).
bool sevenShows(vec2 h, float tMax) { return h.x > 0.0 && h.y < tMax; }

// c (lit, not yet hazed) over col by cover h.x times k, hazed from h.y toward the fog and what is behind it.
vec3 sevenOver(vec3 col, vec3 c, vec2 h, float k) {
  float fog = 1.0 - exp(-h.y * (SEVEN_AIR + SEVEN_FOG * uFogDensity));
  return mix(col, mix(c, mix(uFogCol, col, SEVEN_ROOM), fog), h.x * k);
}

// The figure's cloth and skin, lit softly: the normal leans up, so the shape reads with little shading. The
// face and hands are skin (skinLight), greyed by half: a shape across the room, not a portrait.
vec3 sevenShirt(vec3 n) { return C_SHIRT * diffuseLight(normalize(n + vec3(0.0, 0.5, 0.0))); }
vec3 sevenSkin(vec3 n) {
  vec3 s = skinLight(C_SKIN, normalize(n + vec3(0.0, 0.3, 0.0)));
  return mix(vec3(dot(s, vec3(0.2126, 0.7152, 0.0722))), s, 0.5);
}

// The mug: a cylinder from its foot along its axis, two stripes under the rim, coffee in it. x, y as for a
// capsule; c its lit colour.
vec2 sevenMug(vec3 o, vec3 d, float blur, out vec3 c) {
  vec3 S = uSevenMugSide;
  vec3 A = uSevenMugAxis;
  vec3 T = cross(A, S);
  vec3 ol = o - uSevenMug;
  vec3 lo = vec3(dot(ol, S), dot(ol, A), dot(ol, T));
  vec3 ld = vec3(dot(d, S), dot(d, A), dot(d, T));
  vec2 o2 = lo.xz;
  vec2 d2 = ld.xz;
  float dd = max(dot(d2, d2), 1e-6);
  float tc = -dot(o2, d2) / dd;
  float dist = length(o2 + d2 * tc);
  float hc = sqrt(max(MUG7_R * MUG7_R - dist * dist, 0.0) / dd);
  float ya = lo.y + ld.y * (tc - hc);
  float yb = lo.y + ld.y * (tc + hc);
  float e = min(MUG7_R - dist, min(max(ya, yb), MUG7_H - min(ya, yb)));
  float wd = blur * max(tc, 0.0);
  float cov = tc > 0.0 ? smoothstep(-wd, wd, e) : 0.0;
  c = vec3(0.0);
  if (cov <= 0.0) return vec2(0.0, 1e9);
  // the front: the top if the ray comes down through it, else the side
  float tTop = abs(ld.y) > 1e-5 ? (MUG7_H - lo.y) / ld.y : -1.0;
  vec3 pt = lo + ld * tTop;
  bool top = tTop > 0.0 && dot(pt.xz, pt.xz) < MUG7_R * MUG7_R && ld.y < 0.0 && ya > MUG7_H;
  float tf = top ? tTop : tc - hc;
  vec3 pl = lo + ld * tf;
  if (top) {
    float inside = 1.0 - smoothstep(MUG7_R - 5.0, MUG7_R - 3.0, length(pl.xz));
    c = mix(C_MUG7 * diffuseLight(A), C_COFFEE7 * diffuseLight(A) * 0.8, inside);
  } else {
    vec2 rd = normalize(pl.xz + vec2(1e-4, 0.0));
    vec3 n = S * rd.x + T * rd.y;
    float y = pl.y;
    float stripe = (step(MUG7_H - 22.0, y) - step(MUG7_H - 17.0, y)) + (step(MUG7_H - 27.0, y) - step(MUG7_H - 25.5, y));
    vec3 alb = mix(C_MUG7, C_STRIPE7, stripe);
    // glazed white: lit as if a little more toward the lamps, with a soft sheen of the room
    c = alb * diffuseLight(normalize(n + A * 0.4)) + envLite(reflect(d, n), 0.5) * 0.08;
  }
  return vec2(cov, tf);
}

// The napkin dispenser: a chrome box with rounded edges, a white napkin in its face toward the donut. x, y as
// for a capsule; c its lit colour.
vec2 sevenDispenser(vec3 o, vec3 d, float blur, out vec3 c) {
  vec3 oc = o - DISP_C;
  vec3 lo = vec3(dot(oc, SEVEN_F), dot(oc, SEVEN_RT), oc.y);
  vec3 ld = vec3(dot(d, SEVEN_F), dot(d, SEVEN_RT), d.y);
  // its edge from the rounded box's distance where the ray passes nearest its middle
  float tm = max(-dot(lo, ld), 0.0);
  vec3 q = abs(lo + ld * tm) - DISP_HALF + DISP_ROUND;
  float sd = length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - DISP_ROUND;
  float wd = blur * tm;
  float cov = tm > 0.0 ? 1.0 - smoothstep(-wd, wd, sd) : 0.0;
  c = vec3(0.0);
  if (cov <= 0.0) return vec2(0.0, 1e9);
  // its front: where the ray enters the box
  vec3 sl = vec3(ld.x < 0.0 ? -1.0 : 1.0, ld.y < 0.0 ? -1.0 : 1.0, ld.z < 0.0 ? -1.0 : 1.0);
  vec3 inv = sl / max(abs(ld), vec3(1e-6));
  vec3 t1 = (-DISP_HALF - lo) * inv;
  vec3 t2 = (DISP_HALF - lo) * inv;
  vec3 tn = min(t1, t2);
  float tf = max(tn.x, max(tn.y, tn.z));
  vec3 nl = tf == tn.x ? vec3(-sl.x, 0.0, 0.0) : tf == tn.y ? vec3(0.0, -sl.y, 0.0) : vec3(0.0, 0.0, -sl.z);
  if (tf <= 0.0) tf = tm;
  vec3 n = SEVEN_F * nl.x + SEVEN_RT * nl.y + vec3(0.0, nl.z, 0.0);
  vec3 p = lo + ld * tf;
  float napkin = nl.x > 0.5 ? (1.0 - step(DISP_HALF.y - 14.0, abs(p.y))) * step(-DISP_HALF.z + 34.0, p.z) * (1.0 - step(DISP_HALF.z - 16.0, p.z)) : 0.0;
  vec3 chrome = C_CHROME7 * (diffuseLight(n) * 0.35 + envLite(reflect(d, n), 0.4) * 0.6);
  // the napkin: paper, lit softly (as the figure's cloth), so it reads white in the chrome
  c = mix(chrome, C_NAPKIN * diffuseLight(normalize(n + vec3(0.0, 0.6, 0.0))), napkin);
  return vec2(cov, tf);
}

vec3 tableSeven(vec3 col, vec3 o, vec3 d, float tMax, float soft) {
  vec3 oc = SEVEN_C - o;
  float tb = dot(oc, d);
  if (tb < -${f(SEVEN_R)} || dot(oc, oc) - tb * tb > SEVEN_R2) return col;
  float px = length(reflW);
  float bf = BLUR_FIGURE + soft + px;
  float bt = BLUR_THINGS + soft + px;
  float on = uSevenOn.x;
  vec3 n;
  vec3 c;
  vec2 h;
  if (on > 0.0) {
    // back to front as the donut sees it: the body, the upper arms, the neck and head
    h = sevenEllipsoid(o, d, SEVEN_TORSO, SEVEN_TORSO_R, bf, n);
    if (sevenShows(h, tMax)) col = sevenOver(col, sevenShirt(n), h, on);
    h = sevenCapsule(o, d, SEVEN_SH_L, SEVEN_EL_L, SEVEN_UPPER_R, bf, n);
    if (sevenShows(h, tMax)) col = sevenOver(col, sevenShirt(n), h, on);
    h = sevenCapsule(o, d, SEVEN_SH_R, uSevenElbow, SEVEN_UPPER_R, bf, n);
    if (sevenShows(h, tMax)) col = sevenOver(col, sevenShirt(n), h, on);
    h = sevenCapsule(o, d, SEVEN_NECK_A, SEVEN_NECK_B, SEVEN_NECK_R, bf, n);
    if (sevenShows(h, tMax)) col = sevenOver(col, sevenSkin(n), h, on);
    h = sevenEllipsoid(o, d, SEVEN_HEAD, SEVEN_HEAD_R, bf, n);
    if (sevenShows(h, tMax)) {
      // hair over the top and the back of the head
      vec3 hp = o + d * h.y - SEVEN_HEAD;
      float hair = smoothstep(0.1, 0.3, hp.y / SEVEN_HEAD_R.z - 0.6 * dot(hp, SEVEN_F) / SEVEN_HEAD_R.x);
      col = sevenOver(col, mix(sevenSkin(n), C_HAIR * diffuseLight(n), hair), h, on);
    }
    // the forearms and hands, in front of the body
    h = sevenCapsule(o, d, SEVEN_EL_L, SEVEN_WR_L, SEVEN_FORE_R, bf, n);
    if (sevenShows(h, tMax)) col = sevenOver(col, sevenShirt(n), h, on);
    h = sevenCapsule(o, d, SEVEN_WR_L, SEVEN_TIP_L, SEVEN_HAND_R, bf, n);
    if (sevenShows(h, tMax)) col = sevenOver(col, sevenSkin(n), h, on);
    h = sevenCapsule(o, d, uSevenElbow, uSevenWrist, SEVEN_FORE_R, bf, n);
    if (sevenShows(h, tMax)) col = sevenOver(col, sevenShirt(n), h, on);
  }
  // the napkin dispenser, and the mug (when it is on the table) with its handle
  h = sevenDispenser(o, d, bt, c);
  if (sevenShows(h, tMax)) col = sevenOver(col, c, h, 1.0);
  float mug = uSevenOn.y;
  if (mug > 0.0) {
    h = sevenMug(o, d, bt, c);
    if (sevenShows(h, tMax)) col = sevenOver(col, c, h, mug);
    vec3 S = uSevenMugSide;
    vec3 A = uSevenMugAxis;
    // the handle, only for rays that pass near it
    vec3 hc = uSevenMug + S * (MUG7_R + 10.0) + A * 50.0 - o;
    float hb = dot(hc, d);
    if (dot(hc, hc) - hb * hb < 40.0 * 40.0) {
      vec3 p0 = uSevenMug + S * (MUG7_R - 2.0) + A * 71.0;
      vec3 p1 = uSevenMug + S * (MUG7_R + 15.0) + A * 67.0;
      vec3 p2 = uSevenMug + S * (MUG7_R + 20.0) + A * 50.0;
      vec3 p3 = uSevenMug + S * (MUG7_R + 15.0) + A * 33.0;
      vec3 p4 = uSevenMug + S * (MUG7_R - 2.0) + A * 30.0;
      h = sevenCapsule(o, d, p0, p1, MUG7_HANDLE, bt, n);
      if (sevenShows(h, tMax)) col = sevenOver(col, C_MUG7 * diffuseLight(n), h, mug);
      h = sevenCapsule(o, d, p1, p2, MUG7_HANDLE, bt, n);
      if (sevenShows(h, tMax)) col = sevenOver(col, C_MUG7 * diffuseLight(n), h, mug);
      h = sevenCapsule(o, d, p2, p3, MUG7_HANDLE, bt, n);
      if (sevenShows(h, tMax)) col = sevenOver(col, C_MUG7 * diffuseLight(n), h, mug);
      h = sevenCapsule(o, d, p3, p4, MUG7_HANDLE, bt, n);
      if (sevenShows(h, tMax)) col = sevenOver(col, C_MUG7 * diffuseLight(n), h, mug);
    }
  }
  if (on > 0.0) {
    // the right hand last: it holds the handle
    h = sevenCapsule(o, d, uSevenWrist, uSevenTip, SEVEN_HAND_R, bf, n);
    if (sevenShows(h, tMax)) col = sevenOver(col, sevenSkin(n), h, on);
  }
  return col;
}
`;

/**
 * Lighting, environment, fog and the output transform. The light rig is the
 * diner (rig.ts): a warm key from the pendant lamps, a cool fill from the
 * window, the room's soft light from every side and a little bounce from the
 * counter, so that no side of the donut is ever dark. The environment the glaze
 * and the candy reflect is the same room, made of gradients and emissive
 * shapes: the row of pendant lamps, the window with its neon sign, the booths
 * along the wall and the counter below. The backdrop (backdrop.ts) draws the
 * room from the same functions, so what is reflected is what is there.
 */
export const LIGHTING = /* glsl */ `
${OUTPUT}
uniform vec3 uCamPos;
uniform float uTime;
uniform vec3 uKeyDir;
uniform vec3 uKeyCol;
uniform vec3 uFillDir;
uniform vec3 uFillCol;
uniform vec3 uSkyCol;      // the room's light from above; its walls give a little less from the sides
uniform vec3 uGroundCol;   // the counter's light from below
uniform vec3 uWindowCol;   // the street through the window (time of day)
uniform vec3 uRoomTint;    // the light on the room's walls and booths (time of day)
uniform vec3 uFogCol;
uniform float uFogDensity;
uniform float uExposure;
uniform float uBrightness;
uniform float uPost;       // 1 while drawing linear light into the post pass's target (post.ts)
uniform float uHalo;       // the glow round the lamps and the neon: the bloom setting (0..1.5)
uniform float uFullRoom;   // 1: the whole room in reflections; 0 (Low): its cheap outline (envColor)
uniform vec3 uNeon;
uniform vec4 uShade;    // a soft round shadow from something falling onto the glaze: world centre, radius in metres
uniform float uShadeK;  // how dark at its middle (0: none)
uniform vec4 uSpot;     // the light narrowed to a spotlight on the last sprinkle: world centre, radius in metres
uniform float uSpotK;   // how far it has narrowed (0: not at all)
uniform vec3 uSpotLevels; // at full narrowing: light outside the circle, on the room beyond the donut, inside the circle
// The customer at Table 7 (customer.ts): x the figure at the table (0: leaning in for the plate), y the mug on it
// (0: away for the drip); the right arm (elbow, wrist, the hand's end) and the mug (its foot, its axis, the way
// its handle points), world space.
uniform vec2 uSevenOn;
uniform vec3 uSevenElbow;
uniform vec3 uSevenWrist;
uniform vec3 uSevenTip;
uniform vec3 uSevenMug;
uniform vec3 uSevenMugAxis;
uniform vec3 uSevenMugSide;

const float KEY_WRAP = ${f(KEY_WRAP)};
const float FILL_BASE = ${f(FILL_BASE)};
const float FILL_W = ${f(FILL_W)};
const float AMBIENT_W = ${f(AMBIENT_W)};
const float NEON_W = ${f(NEON_W)};
const vec3 ROW_ALONG = ${v3(LAMP_ROWS.along)};
const vec3 ROW_OUT = ${v3(LAMP_ROWS.out)};
const int ROW_N = ${LAMP_ROWS.rows.length};
const vec3 ROW[${LAMP_ROWS.rows.length}] = vec3[${LAMP_ROWS.rows.length}](${LAMP_ROWS.rows.map((r) => `vec3(${f(r.off)}, ${f(r.radius)}, ${f(r.k)})`).join(', ')});
const float LAMP_SPACING = ${f(LAMP_ROWS.spacing)};
// the first row's middle lamp, straight along the key: its angular radius
const float KEY_LAMP_R = ${f(LAMP_ROWS.rows[0].radius / Math.hypot(LAMP_ROWS.rows[0].off, 1))};
const float LAMP_REACH = ${f(LAMP_ROWS.reach)};
const float LAMP_GAIN = ${f(LAMP_GAIN)};
const float STRIP_H = ${f(STRIPS.height)};
const float STRIP_GAP = ${f(STRIPS.gap)};
const float STRIP_W = ${f(STRIPS.width)};
const float STRIP_GAIN = ${f(STRIPS.gain)};
const float STRIP_SEEN = ${f(STRIPS.seen)};
const float STRIP_LOW = ${f(STRIPS.low)};
const float COVE_AT = ${f(COVE.at)};
const float COVE_W = ${f(COVE.width)};
const float COVE_GAIN = ${f(COVE.gain)};
const float COVE_SEEN = ${f(COVE.seen)};
const float WASH_N = ${f(WASH.pools)};
const float WASH_GAIN = ${f(WASH.gain)};
const float WINDOW_GAIN = ${f(WINDOW_GAIN)};
const vec3 C_LAMP = ${v3(linearRgb('#FFE3AE'))};
const vec3 C_NEON_AQUA = ${v3(linearRgb('#3FE0D0'))};
const vec3 C_NEON_PINK = ${v3(linearRgb('#FF4FA3'))};
const vec3 C_BOOTH = ${v3(linearRgb('#1F7A78'))};
const vec3 C_SKIN = ${v3(linearRgb(SKIN.albedo))};
const float SKIN_SCATTER = ${f(SKIN.scatter)};
const float SKIN_KEY = ${f(SKIN.keyShare)};
const float SKIN_FOG = ${f(SKIN.fog)};
// the counter's top, where Table 7 stands (customer.ts)
const float COUNTER_TOP = ${f(worldOf([0, 0, 0])[1])};

vec3 tableSeven(vec3 col, vec3 o, vec3 d, float tMax, float soft);
// How far the reflected ray turns from one pixel to the next, along each axis of the room (fwidth of the ray),
// where a shader knows it (the glaze, donut.ts; the props, solid.ts). What is thin in the room is spread at least
// that much in reflections: Table 7, so the glaze's swell never breaks its edges into streaks that shimmer near the
// horizon; and the ceiling's strips, the cove light and the pools on the wall, so that where one pixel takes in more
// than a strip (a balloon, a marble, any small round thing) they fade into the ceiling instead of drawing a net of
// bright wires (job M7-19). Each light takes the turning across itself only: a chrome post turns the room fast round
// it and not at all up and down, and the cove light in it stays as sharp as it is.
vec3 reflW = vec3(0.0);
// How far a direction turns from this pixel to the next. Where the pixel beside this one has left the shader by then
// (the dough beside the glaze's lip), the difference is taken with whatever lay there, which may be no number at all,
// and one pixel of that was a black patch 300 pixels across once the bloom had spread it (D481). So it is
// held to the most two directions can differ by, and what is no number counts as that (mix with a bool picks, it does
// not multiply).
vec3 turning(vec3 d) {
  vec3 w = fwidth(d);
  return mix(vec3(4.0), w, lessThan(w, vec3(4.0)));
}

// The spotlight on the last sprinkle (render/spotlight.ts): a little more light inside its circle, less outside.
float spotAt(vec3 p) {
  if (uSpotK <= 0.0) return 1.0;
  float inside = 1.0 - smoothstep(uSpot.w * 0.78, uSpot.w, length(p - uSpot.xyz));
  return mix(1.0, mix(uSpotLevels.x, uSpotLevels.z, inside), uSpotK);
}

// ... and the room beyond the donut, under it.
float spotRoom() {
  return mix(1.0, uSpotLevels.y, uSpotK);
}

// The falling drip's shadow (render/moments.ts): 1 away from it, darker toward its middle; and the spotlight.
float shadeAt(vec3 p) {
  float k = spotAt(p);
  if (uShadeK <= 0.0) return k;
  return k * (1.0 - uShadeK * (1.0 - smoothstep(uShade.w * 0.3, uShade.w, length(p - uShade.xyz))));
}

vec3 srgbToLinear(vec3 c) { return power(c, vec3(2.2)); }

float wrapAngle(float a) { return a - 6.283185307 * floor(a / 6.283185307 + 0.5); }

// The pendant lamps (rig.ts): rows of them across the room at one height over the counter. For a
// direction d, the lamp of each row nearest where d meets the lamps' height, and its neighbours.
// Each: its centre as seen from the donut, its angular radius, and its row's strength.
vec4 lampNear(vec3 d, int row, int j, out float strength) {
  vec3 q = d / max(d.y, 0.02);
  float k = round(dot(q, ROW_ALONG) / LAMP_SPACING) + float(j);
  vec3 r = ROW[row];
  strength = abs(k) <= LAMP_REACH ? r.z : 0.0;
  vec3 p = ROW_OUT * r.x + ROW_ALONG * (k * LAMP_SPACING) + vec3(0.0, 1.0, 0.0);
  float dist = length(p);
  return vec4(p / dist, r.y / dist);
}

// The pendant lamps in direction d: their lit bowls as discs, spread by soft (radians) on a rough surface
// and dimmed as they spread (the same light over more of the sky). In units of the key's colour.
float lampsAt(vec3 d, float soft) {
  if (d.y < 0.03) return 0.0;
  float s = 0.0;
  for (int row = 0; row < ROW_N; row++) {
    for (int j = -1; j <= 1; j++) {
      float k;
      vec4 l = lampNear(d, row, j, k);
      float rr = l.w + soft;
      float c = length(d - l.xyz);
      s += k * (1.0 - smoothstep(rr * 0.82, rr * 1.08, c)) * (l.w * l.w) / (rr * rr);
    }
  }
  return s * smoothstep(0.03, 0.1, d.y);
}

// The ceiling's light strips (rig.ts) in direction d: 0..1 of a strip's light. soft spreads them, as for
// the lamps; px is how wide a pixel is there (radians), so a strip far off fades instead of flickering.
float stripsAt(vec3 d, float soft, float px) {
  if (d.y < STRIP_LOW) return 0.0;
  float t = STRIP_H / d.y;                       // how far along d the ceiling is
  float across = dot(d.xz, ROW_OUT.xz) * t;
  float dc = abs(fract(across / STRIP_GAP + 0.5) - 0.5) * STRIP_GAP;
  // an angle at distance t on a ceiling seen at elevation d.y covers about angle * t / d.y of it
  float spread = (soft + px) * t / d.y;
  float hw = 0.5 * STRIP_W;
  float w = hw + spread;
  // (spread past half the gap, the strips run together: then it is their mean over the ceiling)
  float s = (1.0 - smoothstep(w - spread - 0.004, w + 0.004, dc)) * hw / min(w, 0.5 * STRIP_GAP);
  // the wall (and the window in it) hides the ceiling below the wall's top
  return s * smoothstep(STRIP_LOW, STRIP_LOW + 0.08, d.y);
}

// The cove light round the top of the wall (rig.ts), 0..1; soft and px as for the strips, in elevation.
float coveAt(vec3 d, float soft, float px) {
  float hw = 0.5 * COVE_W;
  float spread = soft + px;
  float w = hw + spread;
  return (1.0 - smoothstep(w - spread - 0.003, w + 0.003, abs(d.y - COVE_AT))) * hw / w;
}

// The light the pendants throw on the wall: a pool under each, all round the room (0..1), brightest just
// under the wall's top and spreading as it falls toward the booths. Cleaned glaze far off catches these
// as wavy bright streaks; a rough surface only sees their average (soft as for the lamps).
float wallWash(vec3 d, float soft) {
  float h = (d.y - 0.03) / (STRIP_LOW - 0.03);   // 0 at the booths' tops, 1 at the wall's top
  if (h <= 0.0 || h >= 1.0) return 0.0;
  float c = 0.5 + 0.5 * cos(atan(d.z, d.x) * WASH_N);
  float pool = power(c, mix(1.5, 9.0, h)) * smoothstep(0.0, 0.3, h) * (1.0 - smoothstep(0.8, 1.0, h));
  return mix(pool, 0.2 * smoothstep(0.0, 0.3, h) * (1.0 - smoothstep(0.8, 1.0, h)), smoothstep(0.0, 0.12, soft));
}

// The window, on the side the fill comes from: three tall panes (0..1); soft widens their edges.
float windowAt(vec3 d, float soft) {
  float az = atan(d.z, d.x);
  float wAz = atan(uFillDir.z, uFillDir.x);
  float da = wrapAngle(az - wAz);
  float pane = da / 0.34;
  float e = 0.06 + soft * 4.0;
  float inPane = (1.0 - smoothstep(0.44 - e, 0.5, abs(fract(pane + 0.5) - 0.5))) * (1.0 - smoothstep(1.5 - e, 1.5, abs(pane)));
  float tall = smoothstep(0.035 - soft, 0.06 + soft, d.y) * (1.0 - smoothstep(0.3 - soft, 0.34 + soft, d.y));
  return inPane * tall;
}

// The neon sign hanging in the window: a pink ring over an aqua bar. Its tubes, and a glow round them.
vec3 neonAt(vec3 d, float soft, float glow) {
  float az = atan(d.z, d.x);
  float wAz = atan(uFillDir.z, uFillDir.x);
  vec2 np = vec2(wrapAngle(az - wAz), d.y - 0.19);
  float ring = abs(length(np) - 0.062);
  float bar = max(abs(np.x) - 0.12, abs(np.y + 0.095) - 0.0015);
  float tw = 0.007 + soft;
  float k = 0.011 / tw;
  vec3 col = C_NEON_PINK * (1.0 - smoothstep(tw - 0.004, tw + 0.004, ring)) * 2.2 * k
           + C_NEON_AQUA * (1.0 - smoothstep(tw - 0.004, tw + 0.004, bar)) * 2.0 * k;
  col += (C_NEON_PINK * exp(-ring * ring * 900.0) * 0.35 + C_NEON_AQUA * exp(-bar * bar * 900.0) * 0.3) * glow;
  return col;
}

// The room as a surface reflects it, in direction d. rough is the surface's roughness (0 a mirror, 1 a
// broad sheen): the lamps and the window spread and dim with it, the gradients do not change.
// The room's outline: its gradients, the chrome trim and the cove light (every reflection has these).
vec3 envBase(vec3 d, float soft) {
  float up = d.y;
  vec3 wall = uSkyCol * uRoomTint * 0.9;
  // the counter below, the booths along the wall at the counter's height, the wall, the ceiling above
  vec3 col = mix(uGroundCol * 1.1, C_BOOTH * uSkyCol * 1.4, smoothstep(-0.3 - soft, -0.02, up));
  col = mix(col, wall, smoothstep(0.02 - soft, 0.08 + soft, up));
  col = mix(col, uSkyCol * 0.7, smoothstep(0.35, 0.9, up));
  // a chrome trim where the booths meet the wall catches the lamps
  col += uKeyCol * 0.25 * (1.0 - smoothstep(0.0, 0.012 + soft, abs(up - 0.02)));
  col += uKeyCol * C_LAMP * COVE_GAIN * coveAt(d, soft, reflW.y);
  return col;
}

// The room as something small or rough reflects it (a sprinkle, and every reflection on Low): the outline,
// the window as one soft patch on its side and the lamp straight overhead; nothing that loops.
vec3 envLite(vec3 d, float rough) {
  float soft = rough * rough * 0.5;
  vec3 col = envBase(d, soft);
  float win = smoothstep(0.9 - soft, 0.97, dot(d, normalize(vec3(uFillDir.x, 0.18, uFillDir.z)))) * smoothstep(0.03, 0.08, d.y);
  col = mix(col, uWindowCol * WINDOW_GAIN, win);
  float lr = KEY_LAMP_R + soft;
  col += uKeyCol * C_LAMP * LAMP_GAIN * (1.0 - smoothstep(lr * 0.82, lr * 1.08, length(d - uKeyDir))) * (KEY_LAMP_R * KEY_LAMP_R) / (lr * lr);
  return col;
}

// The whole room in direction d as a surface at p reflects it: the outline, the wall's pools, the window and
// its neon, the strips, the lamps, and the customer at Table 7 with the mug and the napkin dispenser (they are
// not far off, so where they show depends on where the surface is).
vec3 envColorFrom(vec3 p, vec3 d, float rough) {
  if (uFullRoom < 0.5) return envLite(d, rough);
  float up = d.y;
  float soft = rough * rough * 0.5;
  vec3 col = envBase(d, soft);
  col += uKeyCol * C_LAMP * WASH_GAIN * wallWash(d, soft + length(reflW.xz));
  float win = windowAt(d, soft);
  col = mix(col, uWindowCol * WINDOW_GAIN * (1.0 + 0.4 * smoothstep(0.05, 0.3, up)), win);
  col += neonAt(d, soft, 0.0) * length(uNeon) * 0.9;
  // the pixel's width across the strips, as an angle (stripsAt turns it into a width on the ceiling)
  float px = up * dot(reflW.xz, abs(ROW_OUT.xz)) + abs(dot(d.xz, ROW_OUT.xz)) * reflW.y;
  col += uSkyCol * STRIP_GAIN * stripsAt(d, soft, px);
  // the lamps far down the rows, low in the sky, are left out of reflections: through the glaze's swell
  // they broke into blotches across the far ground
  col += uKeyCol * C_LAMP * LAMP_GAIN * lampsAt(d, soft) * smoothstep(0.12, 0.26, up);
  // the counter hides what is below its top (the customer's lap)
  float tc = d.y < -1e-4 ? (COUNTER_TOP - p.y) / d.y : 1e9;
  return tableSeven(col, p, d, tc, soft);
}
vec3 envColor(vec3 d, float rough) { return envColorFrom(uCamPos, d, rough); }
vec3 envColor(vec3 d) { return envColor(d, 0.0); }

// The light falling on a surface facing n (world normal), without its shadows. Weights in rig.ts.
vec3 diffuseLight(vec3 n) {
  float kl = dot(n, uKeyDir);
  float kw = clamp(kl * 0.5 + 0.5, 0.0, 1.0);
  float key = mix(max(kl, 0.0), kw * kw, KEY_WRAP);
  float fd = dot(n, uFillDir);
  float fl = max(fd * (1.0 - FILL_BASE) + FILL_BASE, 0.0);
  vec3 wall = uSkyCol * 0.85;
  vec3 amb = n.y >= 0.0 ? mix(wall, uSkyCol, n.y) : mix(wall, uGroundCol, -n.y);
  return uKeyCol * key + uFillCol * (fl * FILL_W) + amb * AMBIENT_W + uNeon * (max(fd, 0.0) * NEON_W);
}

// A normalised Blinn-Phong lobe: shininess from about 8 (a broad sheen) to a few hundred (a glint).
float specTerm(vec3 n, vec3 v, vec3 l, float shininess) {
  vec3 h = normalize(l + v);
  return power(max(dot(n, h), 0.0), shininess) * (shininess + 8.0) / 25.0;
}

// Schlick's Fresnel for a surface whose reflectance head-on is f0.
float fresnel(float f0, float ndv) {
  return f0 + (1.0 - f0) * pow5(1.0 - ndv);
}

// Candy: a sugar shell over a coloured body. Saturated colour that keeps itself on the shaded side,
// a broad soft sheen from the lamps and a small glint, and the room in its shell at a grazing look.
// The pieces in the near field (field.ts) and the pieces painted on the glaze (donut.ts) are both lit
// here, so nothing changes where one hands over to the other. The far field lights many faces at once with
// their mean normal: rho is how closely they keep to it (the length of their mean, 1 for one face), and the
// glints widen as they spread (Toksvig), keeping their light: a round piece glints somewhere whatever its turn.
float spreadShine(float s, float rho) { return s * rho / (rho + s * (1.0 - rho)); }
// The light in parts, for an albedo a: a * kd + a * a * kb + ks (so one set of faces can light many colours).
void candyParts(vec3 n, vec3 V, float gloss, float contact, float rho, out vec3 kd, out vec3 kb, out vec3 ks) {
  kd = diffuseLight(n) * contact;
  // light that went into the candy and came out coloured: the shaded side keeps its colour
  float back = 1.0 - max(dot(n, uKeyDir), 0.0);
  kb = uKeyCol * (0.12 * back) * contact;
  float ndv = max(dot(n, V), 0.0);
  float fr = fresnel(0.04, ndv);
  ks = uKeyCol * specTerm(n, V, uKeyDir, spreadShine(mix(10.0, 48.0, gloss), rho)) * (0.1 + 0.25 * gloss) * contact;
  ks += uKeyCol * specTerm(n, V, uKeyDir, spreadShine(220.0, rho)) * gloss * 0.22 * contact;
  ks += uFillCol * specTerm(n, V, uFillDir, spreadShine(mix(12.0, 60.0, gloss), rho)) * gloss * 0.12;
  // a piece is a few pixels across: the room's outline, the window and the lamp overhead are all it shows
  ks += envLite(reflect(-V, n), 1.0 - gloss * 0.7) * fr * (0.25 + 0.4 * gloss) * contact;
}
vec3 candyLightSpread(vec3 albedo, vec3 n, vec3 V, float gloss, float contact, float rho) {
  vec3 kd, kb, ks;
  candyParts(n, V, gloss, contact, rho, kd, kb, ks);
  return albedo * kd + albedo * albedo * kb + ks;
}
vec3 candyLight(vec3 albedo, vec3 n, vec3 V, float gloss, float contact) {
  return candyLightSpread(albedo, n, V, gloss, contact, 1.0);
}

vec3 applyFog(vec3 col, float dist) {
  float fog = 1.0 - exp(-dist * uFogDensity);
  return mix(col, uFogCol, fog);
}

// Skin: the giant's hands and the customer's face (rig.ts SKIN, skinOn). Light goes into skin and comes back
// out warm, red farthest, as much as the light round it is bright: the side away from the lamps stays warm
// instead of taking the window's blue.
vec3 skinLight(vec3 albedo, vec3 n) {
  vec3 around = uKeyCol * SKIN_KEY + uSkyCol * AMBIENT_W + uFillCol * (FILL_W * FILL_BASE);
  float through = dot(around, vec3(0.2126, 0.7152, 0.0722));
  return albedo * diffuseLight(n) + albedo * albedo * through * SKIN_SCATTER;
}
${TABLE_SEVEN}

// Every fragment shader ends by calling this: straight to the screen (Low), or linear light into the
// post pass's target (the other presets; post.ts tone-maps it).
#ifdef HDR_TARGET
vec4 finalize(vec3 hdr) { return vec4(hdr, 1.0); }
#else
vec4 finalize(vec3 hdr) {
  if (uPost > 0.5) return vec4(hdr, 1.0);
  return vec4(displayColour(hdr, uExposure, uBrightness), 1.0);
}
#endif
// For light added on top of what is drawn (sparks, streaks): the same, in the units it is added in.
vec3 finalizeAdd(vec3 col) {
#ifdef HDR_TARGET
  return col;
#endif
  if (uPost > 0.5) return col;
  return linearToSrgb(col * uExposure * uBrightness);
}
`;
