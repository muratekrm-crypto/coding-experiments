// Shared GLSL (ES 3.00) chunks. Every material in the game is a RawShaderMaterial
// assembled from these, so lighting, fog and the output transform agree
// everywhere, and the slot hash matches src/sim/geom.ts bit for bit.

import { DU, DV, GU, GV, R_MAJOR, R_TUBE, SLOT_JITTER, SLOT_SALT, V_MAX } from '../sim/geom.ts';
import { linearRgb } from './build.ts';
import { AXIS_A, BLUR, COUNTER, EYE, KEY_LAMP, LAMP, LAMP_GAIN, LAMP_WHITE, LEVELS, SHELL } from './diner.ts';
import { AMBIENT_W, FILL_BASE, FILL_W, KEY_WRAP, NEON_W, SKIN } from './rig.ts';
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
precision highp samplerCube;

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

// An angle's cosine and sine, to four ten-millionths. The graphics chip's own may be off by 5 in 10,000 as its standard has it, and are by 2 in
// 10,000 where this was measured: on a ring of 170 m that draws a sprinkle 3 cm from where the rules have it and the reticle looks for it.
vec2 cosSin(float a) {
  float q = floor(a * 0.63661977 + 0.5);   // the nearest quarter turn; r, what the angle is past it
  float r = a - q * 1.57079633;
  float rr = r * r;
  float s = r + r * rr * (-1.6666654611e-1 + rr * (8.3321608736e-3 - 1.9515295891e-4 * rr));
  float c = 1.0 - 0.5 * rr + rr * rr * (4.1666645683e-2 + rr * (-1.3887316255e-3 + 2.4433157118e-5 * rr));
  int turn = int(q) & 3;
  vec2 at = (turn & 1) == 1 ? vec2(-s, c) : vec2(c, s);
  return (turn & 2) == 2 ? -at : at;
}
vec3 torusPos(float u, float v, float h) {
  vec2 cu = cosSin(u);
  vec2 cv = cosSin(v);
  float ring = R_MAJOR + (R_TUBE + h) * cv.y;
  return vec3(ring * cu.x, (R_TUBE + h) * cv.x, ring * cu.y);
}
vec3 torusNormal(float u, float v) {
  vec2 cu = cosSin(u);
  vec2 cv = cosSin(v);
  return vec3(cv.y * cu.x, cv.x, cv.y * cu.y);
}
// Tangent along +u, tangent along +v.
vec3 torusTu(float u) { vec2 cu = cosSin(u); return vec3(-cu.y, 0.0, cu.x); }
vec3 torusTv(float u, float v) { vec2 cu = cosSin(u); vec2 cv = cosSin(v); return vec3(cv.x * cu.x, -cv.y, cv.x * cu.y); }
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

// From the field's centre to a point (cell coordinates), metres along u and v, round the ring at the ring's radius midway.
vec2 fieldDelta(vec2 c) {
  float du = c.x - uFieldAt.x;
  du -= GU * round(du / GU);
  float vm = -V_MAX + 0.5 * (c.y + uFieldAt.y) * DV;
  return vec2(du * (R_MAJOR + R_TUBE * sin(vm)) * DU, (c.y - uFieldAt.y) * CELL_H);
}
float fieldDist(vec2 c) { return length(fieldDelta(c)); }
// 0 before the band, 1 past it, and between: the share of the pieces there that the frosting draws.
float fadeAt(float far) { return clamp((far - uFieldAt.z) / max(uFieldAt.w - uFieldAt.z, 1e-3), 0.0, 1.0); }
float fieldFade(vec2 c) { return fadeAt(fieldDist(c)); }
// Where pieces overlap one lies over the other as a whole: 0 lowest, 3 highest, by the place in the lattice, so that no two side
// by side are alike. (Those of one height would cut through each other in ragged lines.) A layer counts as LAYER metres nearer the
// eye, and only for what hides what: every piece is drawn where it lies.
const float LAYER = 0.012;
float layerOf(uint slot) { return float((slot & 1u) | ((slot >> 1u) & 2u)); }
// A piece's turn in the band, 0..1, from its layer and its second hash (h2 = hash32(h ^ 0x68bc21eb), field.ts): it is
// geometry while the fade is below its turn, and the frosting's from there on. The lowest layer goes over first: what is
// still geometry lies over all the frosting draws, as it should.
float fadeTurn(uint slot, uint h2) { return (layerOf(slot) + float(h2 >> 16u) * (1.0 / 65536.0)) * 0.25; }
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

// How far past its sides a tile's wipe runs out (metres), and how much the glaze's own swells bend a band: a tile's (in
// lengths of its way) and a rolling one (metres). A cleared tile is a dish, whose lean runs against the band's way: bent
// by much more than this, all of its floor would light at the same moment.
const float SHEEN_SOFT = 0.5;
const float SHEEN_BEND = 0.15;
const float SHEEN_ROLL_BEND = 3.3;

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

// The light the sheens add at the point cc (cells) of a tile in \`zone\`; \`waveOnly\` for a piece (only the colour wave passes over
// pieces). \`wipe\`: that of the wipes over finished tiles, apart (none but on \`finished\` ground), for the glaze to end softly where finished ground ends (which only the
// few pixels that have any of it need ask). \`lean\`: which way the glaze leans there (along u and v): the band is a lamp's light, and
// bends with it.
vec3 sheenAt(vec2 cc, uint zone, bool finished, vec2 lean, bool waveOnly, out vec3 wipe) {
  vec3 add = vec3(0.0);
  wipe = vec3(0.0);
  for (int i = 0; i < SHEEN_SLOTS; i++) {
    if (i >= uSheenN) break;
    vec4 a = uSheen[i];
    vec4 k = uSheenK[i];
    if (k.x < 1.5) {
      if (waveOnly || !finished) continue;
      // metres from the middle of the rect; past its sides the light runs out softly over what was finished before
      vec2 half2 = 0.5 * a.zw * vec2((R_MAJOR + R_TUBE * sin(-V_MAX + cc.y * DV)) * DU, CELL_H);
      vec2 d = sheenDelta(cc, a.xy + 0.5 * a.zw);
      vec2 past = max(abs(d) - half2, 0.0);
      float soft = 1.0 - smoothstep(0.0, SHEEN_SOFT, length(past));
      if (soft <= 0.0) continue;
      int corner = int(k.w + 0.5);
      vec2 way = vec2((corner & 1) != 0 ? -1.0 : 1.0, (corner & 2) != 0 ? -1.0 : 1.0);
      // the band runs from the starting corner to the far one, a little bowed, as a lamp's light is on something round
      vec2 q = d / half2 * way;
      float s = 0.5 + 0.25 * (q.x + q.y) + 0.035 * (q.x - q.y) * (q.x - q.y) + dot(lean * way, vec2(SHEEN_BEND));
      float front = k.y * 1.5 - 0.25;
      float x = (front - s) / (front > s ? 0.1 : 0.045);
      float ends = smoothstep(0.0, 0.1, k.y) * (1.0 - smoothstep(0.88, 1.0, k.y));
      wipe += uSheenGloss * (exp(-x * x) * k.z * soft * ends);
    } else {
      bool wave = k.x > 2.5;
      if (waveOnly && !wave) continue;
      if (uint(k.w + 0.5) != zone) continue;
      float r = length(sheenDelta(cc, a.xy)) + (wave ? 0.0 : dot(lean, vec2(SHEEN_ROLL_BEND)));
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

/**
 * How the room's pictures (room.ts) hold light in 8 bits: the square root of its share of itself and white. Black to
 * white takes the lower seven tenths, in steps about as fine as the screen's; a lamp five times as bright as white is
 * nine tenths, and what is brighter still closes in on one.
 */
export const PACKING = /* glsl */ `
vec3 packed(vec3 c) { return sqrt(1.004 * c / (1.0 + c)); }
vec3 unpacked(vec3 p) { vec3 q = p * p; return q / (1.004 - q); }
`;

const v3 = (a: readonly number[]): string => `vec3(${f(a[0])}, ${f(a[1])}, ${f(a[2])})`;

/**
 * Lighting, environment, fog and the output transform. The light rig is the
 * diner (rig.ts): a warm key from the pendant lamps, a cool fill from the
 * window, and the light the room throws back from every side (its ceiling, its
 * walls, the counter; harmonics.ts), so that no side of the donut is ever dark.
 * What the glaze, the candy and the metal reflect is the room itself: something
 * nearly a mirror looks it up in the picture the game has drawn of it (room.ts;
 * envColorFrom), something rough or small takes it from a few coefficients of the
 * same room (envLite). The backdrop (backdrop.ts) shows the same picture, so
 * what is reflected is what is there.
 */
export const LIGHTING = /* glsl */ `
${OUTPUT}
${PACKING}
uniform vec3 uCamPos;
uniform float uTime;
uniform vec3 uKeyDir;
uniform vec3 uKeyCol;
uniform vec3 uFillDir;
uniform vec3 uFillCol;
uniform vec3 uSkyCol;      // the room's light from all round (daylight.ts)
uniform vec3 uRoomLight[4];   // the light the room throws back onto things: from all round, and more from above, along z and along x
uniform vec3 uRoomShine[9];   // the room as a rough surface reflects it (harmonics.ts), without the key lamp
uniform samplerCube uRoomA;   // the room's picture (room.ts), in the room's own axes
uniform samplerCube uRoomB;   // ... and the one it is easing into, as the time of day changes
uniform float uRoomMix;       // how far it has eased (0: at rest)
uniform sampler2D uSeven;     // the customer at Table 7 and what stands before them (seven.ts), as the eye sees them
uniform vec3 uSevenN;         // the upright sheet they are drawn on: its normal (along the room, across it) and how far off it stands
uniform vec4 uSevenBox;       // the part of it the picture covers: its low corner (across, up), and one over its width and height
uniform vec3 uFogCol;
uniform float uFogDensity;
uniform float uExposure;
uniform float uBrightness;
uniform float uPost;       // 1 while drawing linear light into the post pass's target (post.ts)
uniform float uHalo;       // the glow round the lamps and the neon: the bloom setting (0..1.5)
uniform float uHaloFrom;   // ... of what is brighter than this
uniform vec3 uNeon;
uniform vec4 uShade;    // a soft round shadow from something falling onto the glaze: world centre, radius in metres
uniform float uShadeK;  // how dark at its middle (0: none)
uniform vec4 uSpot;     // the light narrowed to a spotlight on the last sprinkle: world centre, radius in metres
uniform float uSpotK;   // how far it has narrowed (0: not at all)
uniform vec3 uSpotLevels; // at full narrowing: light outside the circle, on the room beyond the donut, inside the circle

const float KEY_WRAP = ${f(KEY_WRAP)};
const float FILL_BASE = ${f(FILL_BASE)};
const float FILL_W = ${f(FILL_W)};
const float AMBIENT_W = ${f(AMBIENT_W)};
const float NEON_W = ${f(NEON_W)};
const vec3 C_LAMP = ${v3(LAMP_WHITE)};
const vec3 C_SKIN = ${v3(linearRgb(SKIN.albedo))};
const float SKIN_SCATTER = ${f(SKIN.scatter)};
const float SKIN_KEY = ${f(SKIN.keyShare)};
const float SKIN_FOG = ${f(SKIN.fog)};
// the room (diner.ts): its walls, floor and ceiling in its own axes (along it, up, toward the window), where its
// picture is drawn from, the counter's top and how far out it goes
const vec3 ROOM_LO = ${v3([SHELL.a0, SHELL.floor, SHELL.w0])};
const vec3 ROOM_HI = ${v3([SHELL.a1, SHELL.ceiling, SHELL.w1])};
const vec3 ROOM_EYE = ${v3(EYE)};
const vec2 ROOM_AXIS = vec2(${f(AXIS_A[0])}, ${f(AXIS_A[1])});
const float COUNTER_TOP = ${f(SHELL.top)};
const float COUNTER_R = ${f(COUNTER.radius)};
const float COUNTER_UNDER = ${f(COUNTER.under - 30)};
// the picture's blur, radians: each of its levels is twice as blurred as the one before
const float ROOM_BLUR = ${f(BLUR)};
const float ROOM_LEVELS = ${f(LEVELS - 1)};
// the key lamp as a rough surface reflects it: its light, and its radius as an angle
const float KEY_LAMP_R = ${f(LAMP.bowl / Math.hypot(...KEY_LAMP))};
const float LAMP_GAIN = ${f(LAMP_GAIN)};

// How far the reflected ray turns from one pixel to the next, along each axis of the world (fwidth of the ray),
// where a shader knows it (the glaze, donut.ts; the props, solid.ts): the room is taken from a level of its picture
// at least that blurred, so that nothing in it flickers or breaks into specks where one pixel takes in a lot of it (a
// balloon, a marble, the far side of the donut).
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

// The world's axes to the room's.
vec3 roomAxes(vec3 v) { return vec3(dot(v.xz, ROOM_AXIS), v.y, ROOM_AXIS.x * v.z - ROOM_AXIS.y * v.x); }

// The room's picture in the way q (room axes, any length), at a level of its blur.
vec3 roomTexel(vec3 q, float level) {
  vec3 c = unpacked(textureLod(uRoomA, q, level).rgb);
  if (uRoomMix > 0.0) c = mix(c, unpacked(textureLod(uRoomB, q, level).rgb), uRoomMix);
  return c;
}

// Where a ray from o along d (room axes) leaves the room, as the way to look that place up in the picture: the room
// is a box, so its walls stand right from wherever they are seen.
vec3 roomWay(vec3 o, vec3 d) {
  vec3 inv = 1.0 / (d + vec3(equal(d, vec3(0.0))) * 1e-6);
  vec3 k = max((ROOM_LO - o) * inv, (ROOM_HI - o) * inv);
  return o + d * min(k.x, min(k.y, k.z)) - ROOM_EYE;
}

// Table 7 along a ray from o along d (room axes): light, and how much of what is behind it hides.
vec4 tableSeven(vec3 o, vec3 d) {
  float toward = dot(d.xz, uSevenN.xy);
  if (toward < 0.3) return vec4(0.0);
  vec3 q = o + d * ((uSevenN.z - dot(o.xz, uSevenN.xy)) / toward);
  vec2 st = (vec2(q.z * uSevenN.x - q.x * uSevenN.y, q.y) - uSevenBox.xy) * uSevenBox.zw;
  if (st.x <= 0.0 || st.y <= 0.0 || st.x >= 1.0 || st.y >= 1.0) return vec4(0.0);
  vec4 c = textureLod(uSeven, st, 0.0);
  return vec4(unpacked(c.rgb), c.a);
}

// The room as something small or rough reflects it (a sprinkle, a sprinkled patch of glaze, a matt prop): its
// coefficients, and the key lamp overhead, as wide as the surface is rough.
vec3 envLite(vec3 d, float rough) {
  vec3 col = uRoomShine[0] + uRoomShine[1] * d.y + uRoomShine[2] * d.z + uRoomShine[3] * d.x
           + uRoomShine[4] * (d.x * d.y) + uRoomShine[5] * (d.y * d.z) + uRoomShine[6] * (3.0 * d.y * d.y - 1.0)
           + uRoomShine[7] * (d.x * d.z) + uRoomShine[8] * (d.x * d.x - d.z * d.z);
  float lr = KEY_LAMP_R + rough * rough * 0.5;
  float lamp = 1.0 - smoothstep(lr * 0.7, lr * 1.2, length(d - uKeyDir));
  return max(col, vec3(0.0)) + uKeyCol * C_LAMP * (LAMP_GAIN * lamp * (KEY_LAMP_R * KEY_LAMP_R) / (lr * lr));
}

// The whole room in the way d (world) as a surface at p reflects it: its own picture, blurred as much as the surface
// is rough and as a pixel is wide. (Lamps are many times brighter than white there: a few hundredths of reflectance
// still show one.)
vec3 envColorFrom(vec3 p, vec3 d, float rough) {
  vec3 o = roomAxes(p);
  vec3 r = roomAxes(d);
  vec3 q = roomWay(o, r);
  if (r.y < 0.0) {
    // down: the counter is in the way, out to its edge
    vec2 c = o.xz + r.xz * ((COUNTER_TOP - o.y) / r.y);
    float out2 = dot(c, c);
    if (out2 < COUNTER_R * COUNTER_R) q = vec3(c * min(1.0, COUNTER_UNDER / sqrt(out2)), COUNTER_TOP - ROOM_EYE.y).xzy;
  }
  float wide = rough * rough * 0.5 + 0.5 * (reflW.x + reflW.y + reflW.z);
  vec3 col = roomTexel(q, clamp(log2(wide / ROOM_BLUR + 1.0), 0.0, ROOM_LEVELS));
  vec4 seven = tableSeven(o, r);
  return mix(col, seven.rgb, seven.a);
}
vec3 envColor(vec3 d, float rough) { return envColorFrom(uCamPos, d, rough); }
vec3 envColor(vec3 d) { return envColor(d, 0.0); }

// The light falling on a surface facing n (world normal), with this share of the lamp's light reaching it. Weights in rig.ts.
vec3 diffuseShaded(vec3 n, float lamp) {
  float kl = dot(n, uKeyDir);
  float kw = clamp(kl * 0.5 + 0.5, 0.0, 1.0);
  float key = mix(max(kl, 0.0), kw * kw, KEY_WRAP) * lamp;
  float fd = dot(n, uFillDir);
  float fl = max(fd * (1.0 - FILL_BASE) + FILL_BASE, 0.0);
  vec3 around = uRoomLight[0] + uRoomLight[1] * n.y + uRoomLight[2] * n.z + uRoomLight[3] * n.x;
  return uKeyCol * key + uFillCol * (fl * FILL_W) + around * AMBIENT_W + uNeon * (max(fd, 0.0) * NEON_W);
}
// ... with nothing in the lamp's way.
vec3 diffuseLight(vec3 n) { return diffuseShaded(n, 1.0); }

// A normalised Blinn-Phong lobe: shininess from about 8 (a broad sheen) to a few hundred (a glint).
float specTerm(vec3 n, vec3 v, vec3 l, float shininess) {
  vec3 h = normalize(l + v);
  return power(max(dot(n, h), 0.0), shininess) * (shininess + 8.0) / 25.0;
}

// Schlick's Fresnel for a surface whose reflectance head-on is f0.
float fresnel(float f0, float ndv) {
  return f0 + (1.0 - f0) * pow5(1.0 - ndv);
}

// Candy (finish.ts says what each topping is made of): a coloured body that light goes into and comes out of further on,
// under a clear skin that shows the lamp, small and bright, and a thin rim of the room at a grazing look. White stays in those two: the
// soft sheen round the glint is light that has been in the candy, in the candy's own colour, or it would lie on it as a veil. The pieces
// of the near field (field.ts) and those the frosting draws (donut.ts) are both lit here, so nothing changes where one hands
// over to the other. The far field lights many faces at once with their mean normal: rho is how closely they keep to it (the
// length of their mean, 1 for one face), and the lamp's glint widens and dims as they spread (Toksvig), keeping its light: a
// round piece glints somewhere whatever its turn. A near piece does the same for how far its face turns within a pixel, or
// its glint would be a row of dots.
//   k: how bright the glint is, how narrow (an exponent), the sheen round it, how much of the room it shows head-on
//   g: how much light passes through; 1 for metal (what it reflects takes its colour); a coat of pearl; (field.ts) face tones
//   lamp: the share of the lamp's light that reaches it; contact: how open it lies to all light
const vec3 PEARL_FACE = vec3(1.06, 1.02, 0.96);
const vec3 PEARL_EDGE = vec3(0.92, 0.55, 0.66);
const vec3 METAL_DEEP = vec3(0.5, 0.365, 0.235);
const vec3 METAL_LIT = vec3(1.55, 1.5, 1.4);
float spreadShine(float s, float rho) { return s * rho / (rho + s * (1.0 - rho)); }
// The light in parts, for an albedo a: a * kd + a * a * kb + ks (so one set of faces can light many colours).
void candyParts(vec3 n, vec3 V, vec4 k, vec4 g, float lamp, float contact, float rho, out vec3 kd, out vec3 kb, out vec3 ks) {
  kb = uKeyCol * (g.x * lamp * contact * (1.0 - max(dot(n, uKeyDir), 0.0)));
  float ndv = max(dot(n, V), 0.0);
  float nh = max(dot(n, normalize(uKeyDir + V)), 0.0);
  float s = spreadShine(k.y, rho);
  float nh2 = nh * nh;
  float nh4 = nh2 * nh2;
  vec3 r = reflect(-V, n);
  // (a piece is a few pixels across: the room's outline and the lamp are all it shows, the wider the more ways its faces are turned)
  vec3 coat = envLite(r, min(0.6 + 1.5 * (1.0 - rho), 1.5)) * (k.w + 0.12 * pow5(1.0 - ndv));
  // metal shows the bright half of the room and the dark one, and little between (faces turned many ways: some of each). What is dark in
  // it is seen in its own folds, twice over, and comes out warmer, not greyer
  float mixed = 3.0 * (1.0 - rho);
  float bright = smoothstep(-0.3 - mixed, 1.0 + mixed, dot(r, uKeyDir));
  coat *= mix(vec3(1.0), mix(METAL_DEEP, METAL_LIT, bright * bright), g.y);
  coat = (coat + uKeyCol * (k.x * power(nh, s) * (s / k.y) * lamp)) * contact;
  // pearl: its own colour where it faces the eye, a deep rose toward its edge
  vec3 body = diffuseShaded(n, lamp) * mix(vec3(1.0), mix(PEARL_EDGE, PEARL_FACE, sqrt(ndv)), g.z);
  kd = (body * (1.0 - 0.8 * g.y) + uKeyCol * (k.z * nh4 * nh4 * lamp)) * contact + coat * g.y;
  ks = coat * (1.0 - g.y);
}

vec3 applyFog(vec3 col, float dist) {
  float fog = 1.0 - exp(-dist * uFogDensity);
  return mix(col, uFogCol, fog);
}

// Skin: the giant's hands (rig.ts SKIN, skinOn; the customer's is lit alike with the room, room.ts). Light goes into
// skin and comes back out warm, red farthest, as much as the light round it is bright: the side away from the lamps
// stays warm instead of taking the window's blue.
vec3 skinLight(vec3 albedo, vec3 n) {
  vec3 around = uKeyCol * SKIN_KEY + uSkyCol * AMBIENT_W + uFillCol * (FILL_W * FILL_BASE);
  float through = dot(around, vec3(0.2126, 0.7152, 0.0722));
  return albedo * diffuseLight(n) + albedo * albedo * through * SKIN_SCATTER;
}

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
