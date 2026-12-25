// Short-lived pooled effects. Nothing here accumulates: every effect lives in a
// fixed ring buffer and is animated entirely in its vertex shader from a birth
// time, so the cost per frame does not depend on how many have ever been made.
//
//   Flyers  a plucked sprinkle pops off the glaze, spins and arcs into the pouch
//   Pours   while pouring, sprinkles leave the pouch and arc into the inlet's
//           mouth, one piece per sprinkle poured, in a stream as wide as the rate
//   Pulls   the vac and the suction posts: a sprinkle skids a little way over
//           the glaze toward the mouth, lifts, and is drawn in, faster and faster
//   Shines  the small glint left on the glaze where it sat
//   Blasts  a piece of popping candy goes: the sprinkles around it are blown
//           up and away from it, tumbling and shrinking to nothing
//   Sparks  short bright streaks thrown out of a popping piece, and a burst
//           where it sat; both have hard caps, and past them fewer, larger
//           sparks stand for more (the renderer decides how many)
//   Gusted  a gust from the Fan Remote: the sprinkles it takes are blown off
//           along its heading, low and fast, tumbling to nothing
//   Wind    pale streaks of moving air racing along a gust's swath, laid on
//           the torus so that they follow the frosting's curve; thin and faint,
//           so a gust never changes the brightness of a large part of the view
//   Skitter the brush's, the scraper's and the Glazier's deck's pieces skitter a
//           short way over the glaze along the stroke, then lift into the
//           pouch (or the hopper) (job M6-21)
//   Leaps   a tile finished: its stragglers leap in a high arc to whoever
//           finished it (the pouch, a post, the swarm, a colony, a bot)
//   Puffs   a soft puff of sugar dust that stands for the pieces past a
//           frame's cap: merged, never dropped, as large as the square root of
//           how many it stands for
//   Confetti paper bits over a finished zone, fluttering down onto the glaze

import {
  NormalBlending,
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  DoubleSide,
  DynamicDrawUsage,
  GLSL3,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  RawShaderMaterial,
  Vector3,
  type IUniform,
} from 'three';
import { FEEDBACK_CAPS, FEEDBACK_TIMES } from '../content/feedback.ts';
import { MODEL_GLSL, PLACE, ownDefines, wear, type ToppingAssets } from './field.ts';
import { HASH, HEADER, LIGHTING, TORUS } from './glsl.ts';

/**
 * Flying pieces alive at once, per model: plucks, pours, pulls, skitters and leaps share one pool; the pieces
 * blown off by popping candy have a pool of their own of the same size (their rate keeps them under it, pops.ts),
 * and so do the pieces a gust blows off, so that neither can write over the player's pieces in the air.
 */
export const FLYER_CAP = 384;
/** Mouths that pulled pieces fly to: 0 is the vac's nozzle, 1..8 the suction posts, 9 the swarm with the player, 10 the swarm on its flag. */
export const SUCK_SLOTS = 11;
/** Suction posts that have a mouth of their own (the nearest). */
export const POST_MOUTHS = 8;
export const SWARM_MOUTH = 9;
export const FLAG_MOUTH = 10;
const SHINE_CAP = 48;
/** Hard caps on sparks and bursts alive at once (the renderer keeps under them by rate). */
export const SPARK_CAP = 384;
export const BURST_CAP = 40;

/** Seconds a spark flies, a burst glows, and a blown-off piece takes to go. */
export const SPARK_LIFE = 0.42;
/** A spark's life is jittered up to this factor either way of SPARK_LIFE (1.25: from 0.75 to 1.25 of it). */
export const SPARK_LIFE_JITTER = 1.25;
export const BURST_LIFE = 0.28;
export const BLAST_FLIGHT = 0.5;

/** Seconds for a plucked sprinkle to reach the pouch (the brief asks for under 180 ms). */
export const PLUCK_FLIGHT = 0.165;
/** Seconds for a poured sprinkle to reach the mouth of the inlet. */
export const POUR_FLIGHT = 0.42;
/** Poured pieces drawn per display frame at most; a faster pour widens the stream instead. */
export const POUR_PIECES_PER_FRAME = 6;
/** The poured stream's half-width, metres, for a pour of `rate` sprinkles a second: "as wide as the pour rate", up to a hand's width. */
export function pourWidth(rate: number): number {
  return Math.min(0.12, 0.012 + 0.006 * Math.sqrt(Math.max(0, rate)));
}
/** Seconds for a pulled sprinkle to reach the vac's nozzle, and a post's mouth. */
export const VAC_FLIGHT = 0.26;
export const POST_FLIGHT = 0.6;
/** Seconds for a piece the swarm picks up to reach it. */
export const SWARM_FLIGHT = 0.5;
/** Seconds a sprinkle blown off by a gust flies; wind streaks live about this long. */
export const GUST_FLIGHT = 0.55;
/** A skittering piece's time over the glaze and into the pouch, and a straggler's leap (the feedback table's). */
export const SKITTER_FLIGHT = FEEDBACK_TIMES.skitter;
export const LEAP_FLIGHT = FEEDBACK_TIMES.leap;
/** A merged puff: how long it lasts, its size for one piece (metres), and the largest it grows. */
export const PUFF_LIFE = FEEDBACK_TIMES.puff;
export const PUFF_SIZE = 0.05;
export const PUFF_MAX = 0.45;
export const CONFETTI_LIFE = FEEDBACK_TIMES.confetti;
export const WIND_LIFE = 0.32;
/** Seconds a streak of air takes into the vac's nozzle, and how long the dent of a plucked piece takes to close. */
export const AIR_LIFE = 0.34;
export const DENT_LIFE = 0.45;
/** Wind streaks alive at once, and how opaque one is at its brightest (and with reduced flashing). */
export const WIND_CAP = 384;
export const WIND_ALPHA = 0.42;
export const WIND_ALPHA_CALM = 0.22;
/** Puffs of sugar dust alive at once, how long one lasts, and its colour (linear). */
export const PUFF_CAP = 48;
export const PUFF_COLOUR: readonly [number, number, number] = [0.93, 0.88, 0.8];
/** Confetti pieces alive at once (the feedback table's cap), and how long a piece takes from the burst to lying on the glaze. */
export const CONFETTI_CAP = FEEDBACK_CAPS.confetti;
/** Mouths a tile's stragglers leap to besides the pouch: posts, the swarm, colonies, bots (set by the renderer each frame they are needed). */
export const LEAP_SLOTS = 6;
/** The kind code of a leap to the pouch; a leap to uLeapTo[k] is LEAP_KIND - 1 - k. */
export const LEAP_KIND = -21;
/** The kind code of a skittering piece. */
export const SKITTER_KIND = 0.2;
/** Segments along a wind streak, so that it can curl. */
const WIND_SEGMENTS = 8;

/** How high the tweezers lift a piece before it leaves them for the pouch, metres. */
export const PLUCK_RISE = 0.12;
/** When the tips close on the piece, as a share of the time they hold it till (hand.ts meets it there). */
export const PLUCK_GRAB = 0.45;
/** The rim of the mouth poured into, where some of the pieces hop: how far out, and how high over the point poured at. */
const POUR_RIM = 0.17;
const POUR_RIM_UP = 0.08;
/** The kind code of a shoved piece is SHOVE_KIND and, on top, the blade's speed times this (0.04 at the most: 10 m/s). */
export const SHOVE_KIND = 0.12;
export const SHOVE_SPEED = 0.004;

/** How far up a plucked piece held till `held` of its flight has come at `t` of it, 0 to 1 (GLSL below; hand.ts keeps the tips on it). */
export function pluckRise(t: number, held: number): number {
  if (held <= 0) return 0;
  const x = Math.min(1, Math.max(0, (t / held - PLUCK_GRAB) / (1 - PLUCK_GRAB)));
  return x * x * (3 - 2 * x);
}

/**
 * GLSL: the way of what a mouth draws in (the vac, the posts, the swarm), pieces and air alike: a short skid over the glaze toward it, then
 * up and in, faster and faster, round it in a last half turn.
 */
const DRAWN_IN = /* glsl */ `
float pluckRise(float t, float held) { return held > 0.0 ? smoothstep(${PLUCK_GRAB.toFixed(3)}, 1.0, t / held) : 0.0; }
vec3 drawnIn(vec3 start, vec3 N, vec3 target, float t, float seed, out float lift) {
  vec3 dir = target - start;
  float up = dot(dir, N);
  vec3 skid = dir - N * up;
  float far = max(length(skid), 1e-3);
  vec3 side = cross(N, skid) / far;
  float e = t * t * (0.35 + 0.65 * t);
  lift = smoothstep(0.15, 0.6, t);
  float wob = sin(t * 30.0 + seed * 20.0) * 0.012 * (1.0 - lift);
  // (a low bow to one side or the other, as air turns into a mouth)
  float bow = (fract(seed * 3.7) - 0.5) * 0.3 * min(far, 1.5) * 4.0 * e * (1.0 - e);
  return start + skid * (e + 0.07 * (1.0 - lift) * smoothstep(0.0, 0.18, t) / max(1.0, far)) + N * (up * e * lift + 0.02 * lift * (1.0 - e)) + side * (wob + bow);
}
`;

const FLYER_VERT = /* glsl */ `
${HEADER}
${TORUS}
${HASH}
${PLACE}
in vec3 position;
in vec3 normal;
${MODEL_GLSL}
in uint aSlot;
in vec4 aAnim;            // birth time, duration, kind (see fx.ts: 0 to 0.1 pluck, 0.12 to 0.16 shoved, 0.2 skitter, 0.5 blown off, 0.75 gusted, 1 + half-width for a pour, -1 - mouth for a pull, -21 - mouth for a leap), seed
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
uniform vec3 uVar[6];
uniform float uVarPattern[6];
uniform float uVarCount;
uniform float uFxTime;
uniform vec3 uPouch;      // world position plucked pieces fly to
uniform vec3 uPourFrom;   // where poured pieces come into view: the pouch held out, at the bottom of the view
uniform vec3 uFunnel;     // world position of the mouth being poured into
uniform vec3 uFunnelN;    // surface normal there
uniform vec3 uSuckTo[${SUCK_SLOTS}]; // mouths that pull: the vac's nozzle, then the posts
uniform vec3 uLeapTo[${LEAP_SLOTS}];  // where a finished tile's stragglers leap to, besides the pouch
uniform vec2 uSize;
centroid out vec3 vN;
centroid out float vTone;  // its face's tone (field.ts)
centroid out vec3 vWorld;
out vec3 vCol;
centroid out vec3 vLocal;
out float vPattern;
out float vGlow;          // the field's straggler glow (field.ts): a piece in flight has left its tile
out float vGust;          // the field's Fan Remote swath (field.ts): likewise
out vec3 vSheen;          // the field's colour wave (field.ts): likewise
out vec3 vAx;             // the ways its model's x and z point (clear.ts)
out vec3 vAz;
out vec3 vUp;             // straight up from the glaze it left, which throws its colour up at it (field.ts, IN_AIR)
#ifdef CANDY
out float vSeed;
#endif

${DRAWN_IN}
// p turned by an angle about an axis one long
vec3 turnAbout(vec3 p, vec3 ax, float a) { float c = cos(a), s = sin(a); return p * c + cross(ax, p) * s + ax * (dot(ax, p) * (1.0 - c)); }
// 0 before a, 1 after b, eased
float eased(float a, float b, float t) { return smoothstep(a, b, t); }

void main() {
  vGlow = 0.0;
  vGust = 0.0;
  vSheen = vec3(0.0);
  float t = (uFxTime - aAnim.x) / aAnim.y;
  if (t < 0.0 || t >= 1.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  Placed pl = placeSlot(aSlot);
#ifdef BAGEL
  int variant = int((slotRoll(pl.h) * uint(uVarCount + 0.5)) >> 8u);
  vSkin = vec2(uVarSkin[variant], float(pl.h2 >> 24u) / 40.0);
  vBall = vec3(0.0);
  vEye = vec3(0.0, 0.0, 1.0);
#endif
  float seed = aAnim.w;
  float size = 0.9 + 0.2 * float(pl.h2 & 255u) / 255.0;
  vec3 start = pl.P + pl.N * (uSize.y * 0.5);
  vec3 centre;
  // It tumbles end over end about an axis of its own, near enough level, so that it shows the lamp every side in turn.
  float tumble;
  float aa = seed * 43.98;
  vec3 axis = vec3(cos(aa), sin(aa), 0.5 * fract(seed * 7.7) - 0.25);
  if (aAnim.z <= -20.5) {
    // A finished tile's straggler: a high leap to whoever finished it (the pouch, or a mouth of uLeapTo),
    // spinning, a little smaller as it goes in.
    int k = int(-aAnim.z - 20.5);
    vec3 target = k == 0 ? uPouch : uLeapTo[clamp(k - 1, 0, ${LEAP_SLOTS - 1})];
    float far = length(target - start);
    float e = t * t * (3.0 - 2.0 * t);
    float h = 0.3 + 0.12 * min(far, 6.0) + 0.1 * seed;
    centre = mix(start, target, e) + pl.N * (h * 4.0 * t * (1.0 - t));
    size *= mix(1.0, 0.55, t * t);
    tumble = t * (9.0 + 6.0 * seed);
  } else if (aAnim.z <= -0.5) {
    // Pulled: a short skid over the glaze toward the mouth, then up and in, faster and faster (drawnIn).
    vec3 target = uSuckTo[clamp(int(-aAnim.z - 0.5), 0, ${SUCK_SLOTS - 1})];
    float lift;
    centre = drawnIn(start, pl.N, target, t, seed, lift);
    size *= mix(1.0, 0.5, t * t * t);
    // it skids flat, then is whirled round as it is lifted
    tumble = t * 2.0 * seed + lift * lift * (9.0 + 9.0 * seed);
  } else if (aAnim.z >= 1.0) {
    // Poured: out of the pouch, over a low arc and down into the mouth, gathering way as it falls. The pieces leave from a disc as
    // wide as the stream and draw together into the funnel. One in seven comes down on its rim, hops, and drops in after the rest.
    float w = aAnim.z - 1.0;
    vec3 travel = uFunnel - uPourFrom;
    vec3 side = normalize(cross(travel, uFunnelN) + vec3(1e-5, 0.0, 0.0));
    vec3 lift = normalize(cross(side, travel) + vec3(0.0, 1e-5, 0.0));
    float a = seed * 39.47;
    float rr = w * sqrt(fract(seed * 17.31));
    vec3 off = (side * cos(a) + lift * sin(a)) * rr;
    vec3 from = uPourFrom + off;
    float hop = step(fract(seed * 91.7), 0.15);
    vec3 back = normalize(side * cos(a) - normalize(travel - uFunnelN * dot(travel, uFunnelN)) * (0.4 + abs(sin(a))));
    vec3 rim = uFunnel + back * ${POUR_RIM.toFixed(3)} + uFunnelN * ${POUR_RIM_UP.toFixed(3)};
    vec3 end = uFunnel + off * 0.3 - uFunnelN * 0.12;
    float arc = 0.2 + 0.07 * fract(seed * 5.3);
    float land = mix(1.0, 0.7, hop);
    float s = min(t / land, 1.0);
    float along = s * (0.8 + 0.2 * s);
    centre = mix(from, hop > 0.5 ? rim : end, along) + uFunnelN * (arc * 4.0 * s * (1.0 - s));
    float b = max(t - land, 0.0) / max(1.0 - land, 0.1);
    centre += (uFunnel - uFunnelN * 0.1 - rim) * (b * b) * hop + uFunnelN * (0.13 * 4.0 * b * (1.0 - b) * hop);
    // (by the pouch they are right before the eye: small at first, or a few of them would hide the rest)
    size *= mix(0.5, 0.95, smoothstep(0.0, 0.55, t));
    tumble = t * (6.0 + 6.0 * seed) + b * 8.0;
  } else if (aAnim.z > 0.25) {
    // Blown off by a piece of popping candy going: up and away from it (the seed is the direction, a turn), tumbling fast, small
    // only at the very end.
    // Gusted (0.75): picked up as leaves are, low at first, then up on the wind with a sway from side to side, and gone.
    float gust = step(0.7, aAnim.z);
    float az = seed * 6.2831853;
    vec3 away = pl.Tu * cos(az) + pl.Tv * sin(az);
    vec3 aside = pl.Tv * cos(az) - pl.Tu * sin(az);
    float r1 = fract(seed * 17.31);
    float r2 = fract(seed * 29.17);
    float secs = t * aAnim.y;
    if (gust > 0.5) {
      float run = (5.0 + 7.0 * r2) * secs * (0.35 + 0.65 * eased(0.0, 0.35, t));
      float sway = 0.22 * sin(t * (5.0 + 5.0 * r1) + seed * 40.0) * t;
      centre = start + away * run + aside * sway + pl.N * ((0.35 + 1.5 * r1 * r1) * t * (0.35 + 0.65 * t) + 0.05 * abs(sin(t * 9.0 + seed * 9.0)));
      tumble = t * (7.0 + 9.0 * r2);
    } else {
      centre = start + away * ((0.5 + 0.9 * r2) * secs) + pl.N * max(0.0, (1.5 + 1.1 * r1) * secs - 4.9 * secs * secs);
      tumble = t * (12.0 + 9.0 * fract(seed * 7.7));
    }
    size *= 1.0 - eased(0.55, 1.0, t);
  } else if (aAnim.z > 0.16) {
    // Skittering (the brush): a short slide over the glaze along the stroke (the seed is its heading, a turn), slowing, rolling
    // and hopping; then up and into the pouch, shrinking as it goes in.
    float az = seed * 6.2831853;
    vec3 along = pl.Tu * cos(az) + pl.Tv * sin(az);
    float slideLen = 0.14 + 0.24 * fract(seed * 17.31);
    float sx = min(t / 0.55, 1.0);
    vec3 slid = start + along * (slideLen * (1.0 - (1.0 - sx) * (1.0 - sx))) + pl.N * (0.035 * abs(sin(sx * 9.42)) * (1.0 - sx));
    float lift = max(0.0, (t - 0.55) / 0.45);
    float le = lift * lift;
    centre = mix(slid, uPouch, le) + pl.N * (0.18 * 4.0 * lift * (1.0 - lift));
    size *= mix(1.0, 0.45, le);
    axis = vec3(-sin(az), cos(az), 0.7);
    tumble = sx * (2.0 + 4.0 * seed) + lift * 8.0;
  } else if (aAnim.z > 0.12) {
    // Shoved (the scraper's blade, the Glazier's deck): it rides ahead of the blade, up over the pieces before it and down again as
    // the wave a boat pushes, spreading to the sides; then up and into the pouch (or the hopper). aAnim.z says how fast the blade goes.
    float az = seed * 6.2831853;
    vec3 along = pl.Tu * cos(az) + pl.Tv * sin(az);
    vec3 aside = pl.Tv * cos(az) - pl.Tu * sin(az);
    float r1 = fract(seed * 171.31);
    float r2 = fract(seed * 291.7);
    float sx = min(t / 0.6, 1.0);
    float way = (aAnim.z - 0.12) * ${(1 / SHOVE_SPEED).toFixed(1)} * 0.6 * aAnim.y + 0.05 + 0.08 * r1;
    vec3 slid = start + along * (way * sx) + aside * ((r2 - 0.5) * 0.24 * sx) + pl.N * ((0.03 + 0.1 * r1) * sin(3.14159 * sqrt(sx)) + 0.012 * sx);
    float lift = max(0.0, (t - 0.6) / 0.4);
    float le = lift * lift;
    centre = mix(slid, uPouch, le) + pl.N * (0.14 * 4.0 * lift * (1.0 - lift));
    size *= mix(1.0, 0.45, le);
    axis = vec3(-sin(az), cos(az), 0.4 * (r2 - 0.5));
    tumble = sx * (5.0 + 5.0 * r1) + lift * 7.0;
  } else {
    // Plucked. With the tweezers' tips on it (aAnim.z says till when, as a share of the flight; hand.ts meets it): it lies until they
    // close, comes up between them, and then goes in an arc to the pouch. Without: straight up first, then the arc.
    float held = max(aAnim.z, 0.0) * 10.0;
    float up = pluckRise(t, held);
    float e = (t - held) / (1.0 - held);
    e = held > 0.0 ? max(e, 0.0) : smoothstep(0.18, 1.0, t);
    e = e * e * (3.0 - 2.0 * e) * 0.5 + e * e * 0.5;
    vec3 off = start + pl.N * (held > 0.0 ? ${PLUCK_RISE.toFixed(3)} * up : 0.03 + 0.11 * smoothstep(0.0, 0.3, t));
    centre = mix(off, uPouch, e) + pl.N * (0.16 * e * (1.0 - e));
    size *= mix(1.0, 0.45, e * e);
    tumble = e * (8.0 + 5.0 * seed) + up * 0.35;
  }
  vec3 lp = (MODEL_AT - vec3(0.0, 0.0, uSize.y * 0.5)) * size;
  float cr = cos(pl.rot), sr = sin(pl.rot);
  lp = vec3(cr * lp.x - sr * lp.y, sr * lp.x + cr * lp.y, lp.z);
  vec3 look = MODEL_LOOK;
  vec3 ln = vec3(cr * look.x - sr * look.y, sr * look.x + cr * look.y, look.z);
  axis = normalize(axis);
  lp = turnAbout(lp, axis, tumble);
  ln = turnAbout(ln, axis, tumble);
  vec3 world = centre + pl.Tu * lp.x + pl.Tv * lp.y + pl.N * lp.z;
  vN = pl.Tu * ln.x + pl.Tv * ln.y + pl.N * ln.z;
  vTone = length(look);
  vUp = pl.N;
  vec3 ax = turnAbout(vec3(cr, sr, 0.0), axis, tumble);
  vec3 az = turnAbout(vec3(0.0, 0.0, 1.0), axis, tumble);
  vAx = pl.Tu * ax.x + pl.Tv * ax.y + pl.N * ax.z;
  vAz = pl.Tu * az.x + pl.Tv * az.y + pl.N * az.z;
  vWorld = world;
#ifndef BAGEL
  int variant = int((slotRoll(pl.h) * uint(uVarCount + 0.5)) >> 8u);
#endif
  vCol = uVar[variant];
  vPattern = uVarPattern[variant];
  vLocal = MODEL_AT;
#ifdef CANDY
  vSeed = float(pl.h2 >> 16u) / 65535.0;
#endif
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

/** GLSL: matter that covers `a` of what is behind it, with light laid over it, for OVER_BLEND. Needs LIGHTING. */
const OVER = /* glsl */ `
vec4 over(vec3 lit, float a, vec3 light) { return vec4(finalize(lit).rgb * a + finalizeAdd(light), a); }
`;

const SPARK_VERT = /* glsl */ `
${HEADER}
${TORUS}
${HASH}
${PLACE}
in vec3 position;
in uint aSlot;
in vec4 aAnim;            // birth, duration, width in metres, seed
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
uniform float uFxTime;
uniform vec3 uCamRight;
uniform vec3 uCamPos;
out vec2 vP;
out float vTail;
out float vLife;
out float vSeed;
out float vGlint;
void main() {
  float t = (uFxTime - aAnim.x) / aAnim.y;
  if (t < 0.0 || t >= 1.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  Placed pl = placeSlot(aSlot);
  float seed = aAnim.w;
  // Thrown out of the piece, mostly upward, then falling back; it slides on once it reaches the glaze.
  float az = seed * 43.98;
  float up = 0.55 + 0.4 * fract(seed * 13.7);
  float speed = 1.2 + 1.5 * fract(seed * 31.1);
  vec3 dir = (pl.Tu * cos(az) + pl.Tv * sin(az)) * sqrt(1.0 - up * up) + pl.N * up;
  float secs = t * aAnim.y;
  vec3 P = pl.P + pl.N * 0.015 + dir * (speed * secs) - pl.N * (4.9 * secs * secs);
  float h = dot(P - pl.P, pl.N);
  if (h < 0.004) P += pl.N * (0.004 - h);
  vec3 vel = dir * speed - pl.N * (9.8 * secs);
  // A crystal with its light drawn out behind it along its flight, as seen from the camera.
  vec3 view = normalize(P - uCamPos);
  vec3 along = vel - view * dot(vel, view);
  float la = length(along);
  vec3 ax = la > 1e-4 ? along / la : uCamRight;
  vec3 ay = normalize(cross(view, ax));
  float w = aAnim.z * (1.0 - 0.6 * t * t);
  float l = w + la * 0.013;
  vec3 world = P + ax * ((position.x - 1.0) * l + w) + ay * (position.y * w);
  vP = vec2((position.x - 1.0) * l / w + 1.0, position.y);
  vTail = max(2.0 * l / w - 2.0, 0.01);
  vLife = t;
  vSeed = seed;
  // it turns over as it flies, and each time a face of it meets the lamp it flashes
  float turn = 0.5 + 0.5 * cos(secs * (22.0 + 26.0 * fract(seed * 5.7)) + seed * 60.0);
  vGlint = turn * turn * turn * turn;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

const SPARK_FRAG = /* glsl */ `
${HEADER}
${LIGHTING}
${OVER}
in vec2 vP;            // in the crystal's half-widths: it lies about the middle, its light behind it
in float vTail;
in float vLife;
in float vSeed;
in float vGlint;
out vec4 fragColor;
uniform float uSparkGain;  // lower with reduced flashing
void main() {
  // a sugar crystal, lying any way round: cut corners, three faces of different brightness
  float lie = vSeed * 25.0;
  vec2 k = mat2(cos(lie), sin(lie), -sin(lie), cos(lie)) * vP;
  vec2 q = abs(k) * vec2(1.0, 1.3);
  float cut = max(max(q.x, q.y), (q.x + q.y) * 0.74);
  float body = 1.0 - smoothstep(0.62, 0.74, cut);
  float hue = fract(vSeed * 5.31);
#ifdef BAGEL
  // a crumb of the crust, or a fleck of cream cheese
  vec3 sugar = hue < 0.5 ? vec3(0.8, 0.42, 0.13) : hue < 0.75 ? vec3(0.42, 0.17, 0.05) : vec3(1.0, 0.92, 0.76);
#else
  vec3 sugar = hue < 0.5 ? vec3(1.0, 0.45, 0.7) : hue < 0.75 ? vec3(0.62, 0.82, 1.0) : vec3(1.0, 0.95, 0.88);
#endif
  float face = k.y > 0.35 * k.x ? 1.2 : k.x > 0.0 ? 0.85 : 0.55;
  float fade = 1.0 - smoothstep(0.7, 1.0, vLife);
  // the flash of the lamp in it, and the light it leaves behind it
  float core = exp(-dot(vP, vP) * 2.2);
  float tail = vP.x < 0.0 ? exp(-vP.y * vP.y * (9.0 - 9.0 * vP.x)) * max(1.0 + vP.x / vTail, 0.0) : 0.0;
  vec3 light = (uKeyCol * (core * vGlint * 1.1) + sugar * (tail * tail * 0.45 * (1.0 - vLife))) * (fade * uSparkGain);
  fragColor = over(sugar * diffuseLight(vec3(0.0, 1.0, 0.0)) * face, body * fade, light);
}
`;

const BURST_VERT = /* glsl */ `
${HEADER}
${TORUS}
${HASH}
${PLACE}
in vec3 position;         // z: 0 the ring of light on the glaze, 1 the hot core, 2 the wisp of dust
in uint aSlot;
in vec4 aAnim;            // birth, duration, size in metres, seed
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
uniform float uFxTime;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
out vec2 vP;
out float vLife;
out float vPart;
out float vHigh;          // how high over the glaze this corner is, in sizes: the light fades into it, never cut by it
out float vSeed;
void main() {
  float t = (uFxTime - aAnim.x) / aAnim.y;
  if (t < 0.0 || t >= 1.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  Placed pl = placeSlot(aSlot);
  float s = aAnim.z;
  float out1 = 1.0 - (1.0 - t) * (1.0 - t);
  vec3 off;
  if (position.z < 0.5) off = (pl.Tu * position.x + pl.Tv * position.y) * (s * (0.4 + 2.1 * out1)) + pl.N * 0.02;
  else if (position.z < 1.5) off = pl.N * (s * (0.45 + 0.5 * out1)) + (uCamRight * position.x + uCamUp * position.y) * (s * (0.8 + 0.7 * out1));
  else off = pl.N * (s * (0.7 + 1.5 * t)) + (uCamRight * position.x + uCamUp * position.y) * (s * (0.6 + 1.1 * out1));
  vP = position.xy;
  vLife = t;
  vPart = position.z;
  vHigh = dot(off, pl.N) / s;
  vSeed = aAnim.w;
  gl_Position = projectionMatrix * viewMatrix * vec4(pl.P + off, 1.0);
}
`;

const BURST_FRAG = /* glsl */ `
${HEADER}
${LIGHTING}
${HASH}
${OVER}
in vec2 vP;
in float vLife;
in float vPart;
in float vHigh;
in float vSeed;
out vec4 fragColor;
void main() {
  float r = length(vP);
  float left = 1.0 - vLife;
  if (vPart < 0.5) {
    // the ring of light running out over the glaze: soft inside, sharper at its front
    float x = (r - 0.84) / (r < 0.84 ? 0.11 : 0.06);
    float ring = exp(-x * x) * left * left;
    float pool = exp(-r * r * 9.0) * left * left * left * left;
    fragColor = over(vec3(0.0), 0.0, mix(vec3(1.0, 0.62, 0.6), uKeyCol, 0.6) * (0.36 * ring + 0.22 * pool));
    return;
  }
  float clear = smoothstep(0.0, 0.5, vHigh);
  if (vPart < 1.5) {
    // the hot core and a few ragged tongues of light out of it, gone in the first half
    float a = r > 1e-6 ? atan(vP.y, vP.x) : 0.0;
    float rag = 0.62 + 0.38 * vnoise(vec2(a * 2.2 + vSeed * 31.0, vSeed * 17.0)) + 0.2 * sin(a * 7.0 + vSeed * 40.0);
    float hot = max(1.0 - 1.7 * vLife, 0.0);
    float core = exp(-r * r * 26.0) * 1.7;
    float tongue = exp(-r * r * 9.0 / max(rag * rag, 0.05)) * max(1.0 - r, 0.0);
    vec3 col = vec3(1.0, 0.93, 0.8) * core + vec3(1.0, 0.36, 0.56) * tongue * 0.9;
    fragColor = over(vec3(0.0), 0.0, col * (hot * hot * clear * 1.15));
    return;
  }
  // a wisp of sugar dust rising out of it
  vec2 q = vP * 2.3 + vec2(vSeed * 40.0, vSeed * 23.0 - vLife * 1.2);
  float puffy = vnoise(q) * 0.6 + vnoise(q * 2.3) * 0.4;
  float a = smoothstep(0.3, 0.75, puffy + 0.45 - r * 0.75) * (1.0 - smoothstep(0.7, 1.0, r)) * smoothstep(0.05, 0.35, vLife) * left * clear * 0.5;
  fragColor = over(vec3(1.0, 0.86, 0.88) * diffuseLight(vec3(0.0, 1.0, 0.0)), a, vec3(0.0));
}
`;

const SHINE_VERT = /* glsl */ `
${HEADER}
${TORUS}
${HASH}
${PLACE}
in vec3 position;
in uint aSlot;
in vec4 aAnim;            // birth, duration, size in metres, seed
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
uniform float uFxTime;
uniform vec3 uKeyDir;
out vec2 vP;
out float vLife;
void main() {
  float t = (uFxTime - aAnim.x) / aAnim.y;
  if (t < 0.0 || t >= 1.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  Placed pl = placeSlot(aSlot);
  float s = aAnim.z * (0.75 + 0.25 * smoothstep(0.0, 0.3, t));
  // (flat on the glaze, turned so that its x points at the lamp)
  vec2 to = vec2(dot(uKeyDir, pl.Tu), dot(uKeyDir, pl.Tv));
  float tl = length(to);
  to = tl > 1e-3 ? to / tl : vec2(1.0, 0.0);
  vec3 ax = pl.Tu * to.x + pl.Tv * to.y;
  vec3 ay = pl.Tv * to.x - pl.Tu * to.y;
  vec3 world = pl.P + pl.N * 0.004 + (ax * position.x + ay * position.y) * s;
  vP = position.xy;
  vLife = t;
  // its depth is that of a point a little nearer the eye: the glaze it lies on swells, and never cuts through it
  vec4 eye = viewMatrix * vec4(world, 1.0);
  gl_Position = projectionMatrix * eye;
  float nearer = 1.0 - 0.01 / max(length(eye.xyz), 0.25);
  gl_Position.z = (projectionMatrix * vec4(eye.xyz * nearer, 1.0)).z / nearer;
}
`;

const SHINE_FRAG = /* glsl */ `
${HEADER}
${LIGHTING}
${OVER}
in vec2 vP;               // x toward the lamp
in float vLife;
out vec4 fragColor;
void main() {
  // The dent a piece leaves in wet glaze as it comes away: the side toward the lamp in its own shade, the far side lit, a glint on
  // the raised lip; it closes over as the glaze runs back.
  float r = length(vP);
  float open = 1.0 - smoothstep(0.35, 1.0, vLife);
  float w = 0.17 + 0.12 * vLife;
  float x = (r - 0.5 * (1.0 - 0.35 * vLife)) / w;
  float slope = exp(-x * x);
  float far = r > 1e-3 ? -vP.x / r : 0.0;
  float lip = (r - 0.74) / 0.12;
  float gleam = exp(-lip * lip) * smoothstep(0.2, 1.0, -far);
  float dark = (slope * (1.0 - smoothstep(-0.85, 0.35, far)) * 0.36 + (1.0 - smoothstep(0.1, 0.5, r)) * 0.1) * open;
  vec3 light = uKeyCol * ((slope * smoothstep(-0.1, 1.0, far) * 0.3 + gleam * 0.22) * open);
  fragColor = over(vec3(0.0), dark, light);
}
`;

const PUFF_VERT = /* glsl */ `
${HEADER}
${TORUS}
${HASH}
${PLACE}
in vec3 position;
in uint aSlot;
in vec4 aAnim;            // birth, duration, size in metres, seed
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
uniform float uFxTime;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
out vec2 vP;
out float vLife;
out float vSeed;
out float vHigh;          // how high over the glaze, in sizes: the dust thins out into it, never cut by it
void main() {
  float t = (uFxTime - aAnim.x) / aAnim.y;
  if (t < 0.0 || t >= 1.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  Placed pl = placeSlot(aSlot);
  // it billows out and drifts up a little as it settles
  float s = aAnim.z * (0.55 + 0.65 * (1.0 - (1.0 - t) * (1.0 - t)));
  vec3 off = pl.N * (0.35 * s + 0.6 * aAnim.z * t) + (uCamRight * position.x + uCamUp * position.y) * s;
  vec3 world = pl.P + off;
  vHigh = dot(off, pl.N) / s;
  vP = position.xy;
  vLife = t;
  vSeed = aAnim.w;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

const PUFF_FRAG = /* glsl */ `
${HEADER}
${LIGHTING}
${HASH}
in vec2 vP;
in float vLife;
in float vSeed;
in float vHigh;
out vec4 fragColor;
uniform vec3 uPuffCol;
void main() {
  // A cloud of sugar dust: billows that come apart as it thins, lit from above, a grain here and there catching the lamp.
  float r = length(vP);
  vec2 q = vP * 2.1 + vec2(vSeed * 37.0, vSeed * 19.0);
  float billow = vnoise(q) * 0.55 + vnoise(q * 2.1 + 3.0) * 0.3 + vnoise(q * 4.3 + 7.0) * 0.15;
  float body = smoothstep(0.0, 0.55, billow + 0.5 - r * 1.25 - vLife * 0.3) * (1.0 - smoothstep(0.6, 1.0, r));
  float fade = (1.0 - vLife) * smoothstep(0.0, 0.12, vLife) * smoothstep(0.0, 0.45, vHigh);
  float a = body * fade * 0.5;
  if (a < 0.004) discard;
  vec2 g = vP * 13.0 + vSeed * 50.0;
  float grain = step(0.93, hash1(floor(g))) * (1.0 - smoothstep(0.1, 0.4, length(fract(g) - 0.5)));
  float lit = 0.82 + 0.2 * vP.y + 0.25 * (billow - 0.5);
  fragColor = vec4(finalize(uPuffCol * diffuseLight(vec3(0.0, 1.0, 0.0)) * lit + uKeyCol * grain * 0.5).rgb, a);
}
`;

const CONFETTI_VERT = /* glsl */ `
${HEADER}
${TORUS}
${HASH}
${PLACE}
in vec3 position;
in uint aSlot;
in vec4 aAnim;            // birth, duration, height it starts at (metres), seed
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
uniform float uFxTime;
uniform vec3 uConfettiCol[4];
out vec3 vN;
out vec3 vCol;
out float vLife;
vec3 turnAbout(vec3 p, vec3 ax, float a) { float c = cos(a), s = sin(a); return p * c + cross(ax, p) * s + ax * dot(ax, p) * (1.0 - c); }
void main() {
  float t = (uFxTime - aAnim.x) / aAnim.y;
  if (t < 0.0 || t >= 1.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  Placed pl = placeSlot(aSlot);
  float seed = aAnim.w;
  // thrown up out of the burst, then fluttering down to lie on the glaze for the last part of its time
  float secs = t * aAnim.y;
  float fallT = 0.8 * aAnim.y;
  float k = min(secs / fallT, 1.0);
  float h = aAnim.z * (1.0 - k * k) + 0.35 * sin(3.14159 * k) * (1.0 - k) + 0.004;
  float az = seed * 6.2831853;
  vec3 drift = (pl.Tu * cos(az) + pl.Tv * sin(az)) * (0.25 * sin(secs * 5.0 + seed * 11.0) * (1.0 - k));
  vec3 ax = normalize(vec3(fract(seed * 7.13) - 0.5, fract(seed * 3.71) - 0.5, fract(seed * 5.31) - 0.5) + 1e-3);
  float spin = secs * (7.0 + 6.0 * fract(seed * 2.9)) * (1.0 - k * 0.9);
  vec3 lp = vec3(position.x * 0.026, position.y * 0.042, 0.0);
  lp = k >= 1.0 ? lp : turnAbout(lp, ax, spin);
  vec3 ln = k >= 1.0 ? vec3(0.0, 0.0, 1.0) : turnAbout(vec3(0.0, 0.0, 1.0), ax, spin);
  vec3 world = pl.P + pl.N * h + drift + pl.Tu * lp.x + pl.Tv * lp.y + pl.N * lp.z;
  vN = pl.Tu * ln.x + pl.Tv * ln.y + pl.N * ln.z;
  vCol = uConfettiCol[int(fract(seed * 13.7) * 3.999)];
  vLife = t;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

const CONFETTI_FRAG = /* glsl */ `
${HEADER}
${LIGHTING}
in vec3 vN;
in vec3 vCol;
in float vLife;
out vec4 fragColor;
void main() {
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  // paper: matte, lit by the room; gone in the last tenth of its time
  if (vLife > 0.9 && fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) < (vLife - 0.9) * 10.0) discard;
  fragColor = finalize(vCol * diffuseLight(n));
}
`;

const WIND_VERT = /* glsl */ `
${HEADER}
${TORUS}
${DRAWN_IN}
in vec3 position;
in vec4 aWindA;           // u, v where it starts, heading (radians from +u toward +v), seed
in vec4 aWindB;           // birth, duration, speed (m/s), length (m); speed below nothing: air drawn into the vac's nozzle, its length a share of the way
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
uniform float uFxTime;
uniform vec3 uCamPos;
uniform vec3 uSuckTo[${SUCK_SLOTS}];
out vec2 vP;
out float vLife;
out float vSeed;
out float vDrawn;
void main() {
  float t = (uFxTime - aWindB.x) / aWindB.y;
  if (t < 0.0 || t >= 1.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  float seed = aWindA.w;
  vP = position.xy;
  vLife = t;
  vSeed = seed;
  vDrawn = 0.0;
  if (aWindB.z < 0.0) {
    // A streak of air and sugar dust on its way into the nozzle: laid along the way a piece goes (drawnIn), so that it bends as they do.
    vec3 N = torusNormal(aWindA.x, aWindA.y);
    vec3 from = torusPos(aWindA.x, aWindA.y, 0.02 + 0.1 * fract(seed * 7.3));
    float s = clamp(t * (1.0 + aWindB.w) + (position.x - 1.0) * 0.5 * aWindB.w, 0.0, 0.985);
    float lift;
    vec3 at = drawnIn(from, N, uSuckTo[0], s, seed, lift);
    vec3 next = drawnIn(from, N, uSuckTo[0], s + 0.015, seed, lift);
    vec3 way = next - at;
    vec3 look = normalize(at - uCamPos);
    vec3 broad = cross(look, way);
    float bl = length(broad);
    broad = bl > 1e-5 ? broad / bl : N;
    // (never finer than three pixels or so: candy lies close, in many light colours, and a thread is lost among it)
    float wide = max(0.024 + 0.03 * fract(seed * 3.7), 0.0042 * distance(at, uCamPos)) * mix(1.0, 0.3, s * s);
    vDrawn = 1.0;
    gl_Position = projectionMatrix * viewMatrix * vec4(at + broad * (position.y * wide), 1.0);
    return;
  }
  float c = cos(aWindA.z);
  float s = sin(aWindA.z);
  // metres along the heading so far; it rides this high over the glaze, rising a little
  float m = aWindB.z * t * aWindB.y;
  float h = 0.12 + 0.9 * fract(seed * 7.31) + 0.25 * t;
  float v = aWindA.y + m * s / R_TUBE;
  float u = aWindA.x + m * c / (R_MAJOR + R_TUBE * sin(aWindA.y));
  vec3 P = torusPos(u, v, h);
  vec3 along = normalize(torusTu(u) * c + torusTv(u, v) * s);
  vec3 view = normalize(P - uCamPos);
  vec3 across = cross(view, along);
  float la = length(across);
  across = la > 1e-4 ? across / la : torusNormal(u, v);
  // it stretches out as it gets going and thins as it goes
  float len = aWindB.w * (0.4 + 0.6 * smoothstep(0.0, 0.3, t));
  float w = 0.045 + 0.05 * fract(seed * 3.7);
  // it curls to one side along its length, and a little up at its ends, like a line drawn in the wind:
  // seen from behind (the way a player sees a gust go) a straight streak would be end-on and vanish
  vec3 nrm = torusNormal(u, v);
  vec3 side = normalize(cross(nrm, along));
  float x = position.x;
  float bend = (fract(seed * 5.13) - 0.5) * 0.6 * len;
  float lift = 0.12 * len * fract(seed * 2.71);
  vec3 world = P + along * (x * len * 0.5) + side * (bend * x * x * 0.5) + nrm * (lift * x * x * 0.5) + across * (position.y * w);
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

const WIND_FRAG = /* glsl */ `
${HEADER}
${LIGHTING}
${HASH}
in vec2 vP;
in float vLife;
in float vSeed;
in float vDrawn;
out vec4 fragColor;
uniform float uWindA;     // how strong a streak is at its brightest (lower with reduced flashing)
void main() {
  // brightest a third of the way along from its tail, soft at the edges, in and out quickly; and not one ribbon but threads of dust
  float along = 1.0 - smoothstep(0.0, 1.0, abs(vP.x - 0.3) / 1.3);
  float across = exp(-vP.y * vP.y * 3.0) * (1.0 - vP.y * vP.y);
  float threads = 0.45 + 0.85 * vnoise(vec2(vP.x * 2.2 + vSeed * 50.0, vP.y * 3.2 + vSeed * 91.0));
  float life = smoothstep(0.0, 0.15, vLife) * (1.0 - smoothstep(0.55, 1.0, vLife));
  float a = along * across * threads * life * uWindA * mix(1.0, 2.4, vDrawn);
  // lit along one side, in its own shade along the other, so that it shows on pale glaze and among pale pieces too
  vec3 col = mix(uSkyCol, vec3(1.0), 0.7) * mix(1.15, mix(0.42, 0.16, vDrawn), smoothstep(-0.25, 0.55, vP.y) * mix(0.5, 1.0, vDrawn));
  fragColor = vec4(finalizeAdd(col), min(a, 1.0));
}
`;

/** The wind streaks' pool: two attributes per streak, written in a ring like the others. */
interface WindPool {
  geo: InstancedBufferGeometry;
  a: InstancedBufferAttribute;
  b: InstancedBufferAttribute;
  head: number;
  mesh: Mesh;
  until: number;
  /** Streaks written over one still in the air: what the caps upstream are there to keep at zero. */
  cut: number;
}

interface Ring {
  geo: InstancedBufferGeometry;
  slot: InstancedBufferAttribute;
  anim: InstancedBufferAttribute;
  head: number;
  cap: number;
  mesh: Mesh;
  /** Latest death time in the buffer, so idle pools can be skipped. */
  until: number;
  /** Pieces written over one still in the air (a ring overwrites its oldest, a full pool of flyers the next in turn): what the caps upstream are there to keep at zero. */
  cut: number;
  /** Spray not drawn because the pool was full (spray only). */
  full: number;
}

function ring(cap: number, base: BufferGeometry, material: RawShaderMaterial, order: number): Ring {
  const geo = new InstancedBufferGeometry();
  wear(geo, base);
  const slot = new InstancedBufferAttribute(new Uint32Array(cap), 1);
  slot.setUsage(DynamicDrawUsage);
  const animData = new Float32Array(cap * 4);
  for (let i = 0; i < cap; i++) animData[i * 4] = -1e6;
  const anim = new InstancedBufferAttribute(animData, 4);
  anim.setUsage(DynamicDrawUsage);
  geo.setAttribute('aSlot', slot);
  geo.setAttribute('aAnim', anim);
  geo.instanceCount = 0;
  const mesh = new Mesh(geo, material);
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = order;
  mesh.visible = false;
  return { geo, slot, anim, head: 0, cap, mesh, until: -1, cut: 0, full: 0 };
}

/**
 * Spray: written only into a free slot. When the oldest piece of the pool is still in the air the pool is full,
 * and the piece is not drawn (the spray is a sample of what went; counted in `full`). True when it was drawn.
 */
function spray(r: Ring, now: number, id: number, birth: number, dur: number, a: number, b: number): boolean {
  const an = r.anim.array as Float32Array;
  if (an[r.head * 4] + an[r.head * 4 + 1] > now) {
    r.full++;
    return false;
  }
  emit(r, now, id, birth, dur, a, b);
  return true;
}

/**
 * Written into the first free place from the head on, for a pool whose pieces live different lengths and so
 * come free out of turn (the confetti, the flyers): a piece still in the air or lying is never written over. False
 * when every place is taken (counted in `full`): the caller keeps the piece for later.
 */
function emitFree(r: Ring, now: number, id: number, birth: number, dur: number, a: number, b: number): boolean {
  const an = r.anim.array as Float32Array;
  for (let k = 0; k < r.cap; k++) {
    const i = (r.head + k) % r.cap;
    if (an[i * 4] + an[i * 4 + 1] <= now) {
      r.head = i;
      emit(r, now, id, birth, dur, a, b);
      return true;
    }
  }
  r.full++;
  return false;
}

/**
 * A piece in flight: into the first free place too, as a pool holds flights of all lengths (a pluck's is done in a third
 * of a straggler's), and with none free over the next in turn (counted in `cut`): a pluck or a pull is always drawn.
 */
function fly(r: Ring, now: number, id: number, birth: number, dur: number, a: number, b: number): void {
  if (!emitFree(r, now, id, birth, dur, a, b)) emit(r, now, id, birth, dur, a, b);
}

/** Pieces of a pool alive now: still to set off, in the air, or (confetti) lying on the glaze. */
function alive(r: Ring, now: number): number {
  const an = r.anim.array as Float32Array;
  let n = 0;
  for (let i = 0; i < r.cap; i++) if (an[i * 4] + an[i * 4 + 1] > now) n++;
  return n;
}

function emit(r: Ring, now: number, id: number, birth: number, dur: number, a: number, b: number): void {
  const i = r.head;
  r.head = (r.head + 1) % r.cap;
  (r.slot.array as Uint32Array)[i] = id;
  const an = r.anim.array as Float32Array;
  if (an[i * 4] + an[i * 4 + 1] > now) r.cut++;
  an[i * 4] = birth;
  an[i * 4 + 1] = dur;
  an[i * 4 + 2] = a;
  an[i * 4 + 3] = b;
  r.slot.needsUpdate = true;
  r.anim.needsUpdate = true;
  if (birth + dur > r.until) r.until = birth + dur;
  if (i >= r.geo.instanceCount) r.geo.instanceCount = i + 1;
  r.mesh.visible = true;
}

/**
 * A pool draws as far as its last piece alive, and one with none starts again from its first place: drawn whole, two pools
 * with a handful of popping candy in the air cost 55,000 triangles a frame, none of them to be seen (job M7-12). (A
 * hundredth of a second to spare, so that the shader's own rounding never misses a piece's last frame.)
 */
function fit(r: Ring, now: number): void {
  if (!r.mesh.visible) return;
  const an = r.anim.array as Float32Array;
  let n = r.geo.instanceCount;
  while (n > 0 && an[(n - 1) * 4] + an[(n - 1) * 4 + 1] < now - 0.01) n--;
  r.geo.instanceCount = n;
  if (n > 0) return;
  r.mesh.visible = false;
  r.head = 0;
}

/** What a plate's pieces fly in: a pool a model for what is plucked, pulled or poured, one for what popping candy blows off, one for the gusts'. */
interface Air {
  flyers: Ring[];
  blasts: Ring[];
  gusts: Ring[];
  /** The sparks of a pluck: sugar, or crumbs. */
  sparks: RawShaderMaterial;
}

export class Effects {
  readonly group = new Group();
  /** The effects clock, seconds. It restarts from zero when everything has died down, so it stays precise. */
  time = 0;
  /**
   * Counters for the feedback tests: how many of each cue have fired; `pourFor`, the sprinkles the poured pieces
   * stood for (a frame's stream draws a few and is as wide as the rate), as `puffFor` counts the puffs'.
   */
  readonly fired = { flyer: 0, shine: 0, pour: 0, pourFor: 0, pull: 0, spark: 0, burst: 0, blast: 0, gusted: 0, wind: 0, air: 0, skitter: 0, leap: 0, puff: 0, puffFor: 0, confetti: 0 };
  /** For the feedback tests: the half-width of the stream poured last (metres). */
  streamWidth = 0;
  /**
   * One pool of flying pieces per model (the toppings', then popping candy's). All are made with the renderer, so that
   * their shaders are there for it to compile ahead (compileAhead, D467), and no pool is made in the middle of play.
   */
  private flyers: Ring[];
  /** The same for the pieces blown off by popping candy, and for those a gust blows off, drawn with the same material. */
  private blasts: Ring[];
  private gusts: Ring[];
  private readonly shine: Ring;
  private readonly sparks: Ring;
  private readonly bursts: Ring;
  private readonly winds: WindPool;
  private readonly puffs: Ring;
  private readonly confettiRing: Ring;
  /** Sparks are dimmer with reduced flashing. */
  readonly uSparkGain: IUniform = { value: 1 };
  /** How strong a wind streak is at its brightest; fainter with reduced flashing. */
  readonly uWindA: IUniform = { value: WIND_ALPHA };
  private readonly uFxTime: IUniform = { value: 0 };
  readonly uPouch: IUniform = { value: new Vector3() };
  readonly uPourFrom: IUniform = { value: new Vector3() };
  readonly uFunnel: IUniform = { value: new Vector3() };
  readonly uFunnelN: IUniform = { value: new Vector3(0, 1, 0) };
  /** World positions of the mouths that pull: 0 the vac's nozzle, 1..8 the suction posts. */
  readonly uSuckTo: IUniform<Vector3[]> = { value: Array.from({ length: SUCK_SLOTS }, () => new Vector3()) };
  /** World positions a finished tile's stragglers leap to, besides the pouch (renderer.ts sets them as they are needed). */
  readonly uLeapTo: IUniform<Vector3[]> = { value: Array.from({ length: LEAP_SLOTS }, () => new Vector3()) };
  /** The confetti's papers (linear). */
  readonly uConfettiCol: IUniform<Vector3[]> = { value: [new Vector3(0.9, 0.12, 0.3), new Vector3(1, 0.78, 0.3), new Vector3(0.25, 0.75, 0.72), new Vector3(0.98, 0.95, 0.88)] };
  readonly uCamRight: IUniform = { value: new Vector3(1, 0, 0) };
  readonly uCamUp: IUniform = { value: new Vector3(0, 1, 0) };
  private readonly shared: Record<string, IUniform>;
  private readonly hdr: boolean;
  private seed = 1;
  /** Every pool but the wind's, which is a kind of its own. */
  private every: readonly Ring[];
  /** By the plate's list of assets: each plate's own. */
  private readonly airs = new Map<readonly ToppingAssets[], Air>();
  private readonly crumbs: (defines: Record<string, number>) => RawShaderMaterial;

  constructor(assets: ToppingAssets[], shared: Record<string, IUniform>, hdr: boolean) {
    this.shared = shared;
    this.hdr = hdr;
    this.group.matrixAutoUpdate = false;
    const air = this.airOf(assets);
    this.flyers = air.flyers;
    this.blasts = air.blasts;
    this.gusts = air.gusts;
    const quad = new BufferGeometry();
    quad.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    quad.setIndex([0, 1, 2, 0, 2, 3]);
    // what is light and matter at once: it covers what is behind it by its alpha, and its light is laid over that (GLSL OVER)
    const over = (vert: string, frag: string, extra: Record<string, IUniform>, defines: Record<string, number> = {}): RawShaderMaterial =>
      new RawShaderMaterial({
        glslVersion: GLSL3,
        vertexShader: vert,
        fragmentShader: frag,
        uniforms: { ...shared, uFxTime: this.uFxTime, uCamRight: this.uCamRight, uCamUp: this.uCamUp, ...extra },
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
        depthWrite: false,
        transparent: true,
        // (what lies flat on the glaze is laid out by the lamp, whichever way round that comes)
        side: DoubleSide,
        defines: { ...defines, ...(hdr ? { HDR_TARGET: 1 } : {}) },
      });
    this.shine = ring(SHINE_CAP, quad, over(SHINE_VERT, SHINE_FRAG, {}), 4);
    this.crumbs = (define) => over(SPARK_VERT, SPARK_FRAG, { uSparkGain: this.uSparkGain }, define);
    this.sparks = ring(SPARK_CAP, quad, this.crumbs({}), 7);
    this.airs.set(assets, { ...air, sparks: this.sparks.mesh.material as RawShaderMaterial });
    // a burst: the ring on the glaze, the wisp of dust, the hot core over it
    const three = new BufferGeometry();
    three.setAttribute('position', new BufferAttribute(new Float32Array([0, 2, 1].flatMap((z) => [-1, -1, z, 1, -1, z, 1, 1, z, -1, 1, z])), 3));
    three.setIndex([0, 4, 8].flatMap((k) => [k, k + 1, k + 2, k, k + 2, k + 3]));
    this.bursts = ring(BURST_CAP, three, over(BURST_VERT, BURST_FRAG, {}), 6);
    this.group.add(this.shine.mesh, this.sparks.mesh, this.bursts.mesh);
    this.winds = this.windPool();
    this.group.add(this.winds.mesh);
    // the merged puffs of dust and the confetti: drawn over the glaze as matter, not light
    const dust = new RawShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: PUFF_VERT,
      fragmentShader: PUFF_FRAG,
      uniforms: { ...shared, uFxTime: this.uFxTime, uCamRight: this.uCamRight, uCamUp: this.uCamUp, uPuffCol: { value: new Vector3(...PUFF_COLOUR) } },
      blending: NormalBlending,
      depthWrite: false,
      transparent: true,
      defines: hdr ? { HDR_TARGET: 1 } : {},
    });
    this.puffs = ring(PUFF_CAP, quad, dust, 6);
    const paper = new RawShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: CONFETTI_VERT,
      fragmentShader: CONFETTI_FRAG,
      uniforms: { ...shared, uFxTime: this.uFxTime, uConfettiCol: this.uConfettiCol },
      side: DoubleSide,
      defines: hdr ? { HDR_TARGET: 1 } : {},
    });
    this.confettiRing = ring(CONFETTI_CAP, quad, paper, 5);
    this.group.add(this.puffs.mesh, this.confettiRing.mesh);
    this.every = [this.shine, this.sparks, this.bursts, this.puffs, this.confettiRing, ...this.flyers, ...this.blasts, ...this.gusts];
  }

  /** The pools a plate's pieces fly in, as many as it has models. */
  private airOf(assets: readonly ToppingAssets[]): Omit<Air, 'sparks'> {
    const flyers = assets.map((a) => ring(FLYER_CAP, a.whole, this.flyerMaterial(a), 5));
    const another = (f: Ring): Ring => ring(FLYER_CAP, f.geo, f.mesh.material as RawShaderMaterial, 5);
    const air = { flyers, blasts: flyers.map(another), gusts: flyers.map(another) };
    for (const r of [...air.flyers, ...air.blasts, ...air.gusts]) this.group.add(r.mesh);
    return air;
  }

  /** Another plate is on the counter: from now on these are the pieces that fly. Its pools are made the first time and kept (nothing is in the air: clear). */
  serve(assets: ToppingAssets[]): void {
    this.clear();
    let air = this.airs.get(assets);
    if (!air) this.airs.set(assets, (air = { ...this.airOf(assets), sparks: this.crumbs({ BAGEL: 1 }) }));
    this.flyers = air.flyers;
    this.blasts = air.blasts;
    this.gusts = air.gusts;
    this.sparks.mesh.material = air.sparks;
    this.every = [this.shine, this.sparks, this.bursts, this.puffs, this.confettiRing, ...this.flyers, ...this.blasts, ...this.gusts];
  }

  private windPool(): WindPool {
    // a strip along x from -1 to 1 in WIND_SEGMENTS pieces, two vertices across (y = -1, 1)
    const pos: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= WIND_SEGMENTS; i++) {
      const x = -1 + (2 * i) / WIND_SEGMENTS;
      pos.push(x, -1, 0, x, 1, 0);
      if (i < WIND_SEGMENTS) idx.push(2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3);
    }
    const geo = new InstancedBufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    geo.setIndex(idx);
    const bData = new Float32Array(WIND_CAP * 4);
    for (let i = 0; i < WIND_CAP; i++) bData[i * 4] = -1e6;
    const a = new InstancedBufferAttribute(new Float32Array(WIND_CAP * 4), 4);
    const b = new InstancedBufferAttribute(bData, 4);
    a.setUsage(DynamicDrawUsage);
    b.setUsage(DynamicDrawUsage);
    geo.setAttribute('aWindA', a);
    geo.setAttribute('aWindB', b);
    geo.instanceCount = 0;
    const mat = new RawShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: WIND_VERT,
      fragmentShader: WIND_FRAG,
      uniforms: { ...this.shared, uFxTime: this.uFxTime, uWindA: this.uWindA, uSuckTo: this.uSuckTo },
      blending: NormalBlending,
      // its width is laid out across the line of sight, whichever way that turns it
      side: DoubleSide,
      depthWrite: false,
      transparent: true,
      defines: this.hdr ? { HDR_TARGET: 1 } : {},
    });
    const mesh = new Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    mesh.renderOrder = 7;
    mesh.visible = false;
    return { geo, a, b, head: 0, mesh, until: -1, cut: 0 };
  }

  /** What the pieces of `a` fly with: their own colours and light. */
  private flyerMaterial(a: ToppingAssets): RawShaderMaterial {
    return new RawShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: FLYER_VERT,
      fragmentShader: a.material.fragmentShader,
      uniforms: {
        ...a.uniforms,
        uFxTime: this.uFxTime,
        uPouch: this.uPouch,
        uPourFrom: this.uPourFrom,
        uFunnel: this.uFunnel,
        uFunnelN: this.uFunnelN,
        uSuckTo: this.uSuckTo,
        uLeapTo: this.uLeapTo,
        // nothing touches it: no side of it has the shade of a foot in the glaze
        uFoot: { value: 1 },
        // a ball in the air is drawn all round, not as the half of it that faces the eye (field.ts, facingBall)
        uBall: { value: [0, 0] },
      },
      side: a.material.side,
      // popping candy flies as itself, coloured by its own shader
      defines: { IN_AIR: 1, ...ownDefines(a), ...(this.hdr ? { HDR_TARGET: 1 } : {}) },
    });
  }

  private rnd(): number {
    // Effects have their own random source so that they can never disturb the game's.
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  /**
   * A sprinkle leaves the glaze for the pouch. `delay` staggers the pieces of a multi-pluck. `held`: seconds until which the
   * tweezers' tips have it (hand.ts), 0 when it leaves by itself.
   */
  pluck(topping: number, id: number, delay: number, held = 0): void {
    fly(this.flyers[topping], this.time, id, this.time + delay, PLUCK_FLIGHT, 0.1 * Math.min(0.75, held / PLUCK_FLIGHT), this.rnd());
    emit(this.shine, this.time, id, this.time + delay + held * PLUCK_GRAB, DENT_LIFE, 0.062 + this.rnd() * 0.012, this.rnd());
    this.fired.flyer++;
    this.fired.shine++;
  }

  /**
   * One poured sprinkle leaves the pouch for the inlet's mouth (uFunnel). Its
   * colour is one of the topping's variants; width is the stream's half-width
   * in metres.
   */
  pour(topping: number, width: number, delay = 0): void {
    // any slot of the grid will do: only its variant (colour) and spin are used
    const id = (Math.floor(this.rnd() * 4096 * 1024) << 4) | Math.floor(this.rnd() * 16);
    fly(this.flyers[topping], this.time, id >>> 0, this.time + delay, POUR_FLIGHT, 1 + Math.min(0.9, Math.max(0, width)), this.rnd());
    this.fired.pour++;
  }

  /** A frame's pour, for the feedback tests: its pieces stand for `n` sprinkles poured, in a stream `width` wide (half-width, metres). */
  stream(n: number, width: number): void {
    this.fired.pourFor += n;
    this.streamWidth = width;
  }

  /**
   * A sprinkle is pulled off the glaze into a mouth: 0 the vac's nozzle, 1..8 a
   * suction post (uSuckTo). id is the sprinkle's slot ((cell << 4) | slot).
   */
  pull(topping: number, id: number, mouth: number, flight: number, delay = 0): void {
    fly(this.flyers[topping], this.time, id, this.time + delay, flight, -1 - mouth, this.rnd());
    this.fired.pull++;
  }

  /**
   * A piece blown off the glaze by a piece of popping candy going: from where
   * it sat, up and away along `azimuth` (radians from +u toward +v). `asset` is
   * its model (a topping's, or popping candy's for another vein's piece).
   */
  blast(asset: number, id: number, azimuth: number, delay = 0): void {
    const turn = azimuth / (2 * Math.PI);
    if (spray(this.blasts[asset], this.time, id, this.time + delay, BLAST_FLIGHT, 0.5, turn - Math.floor(turn))) this.fired.blast++;
  }

  /**
   * A sprinkle taken by a gust, blown off low and fast along `azimuth`
   * (radians from +u toward +v, the gust's heading with a little spread).
   * False when the spray's pool was full and it was not drawn.
   */
  gusted(asset: number, id: number, azimuth: number, delay = 0): boolean {
    const turn = azimuth / (2 * Math.PI);
    if (!spray(this.gusts[asset], this.time, id, this.time + delay, GUST_FLIGHT * (0.8 + 0.4 * this.rnd()), 0.75, turn - Math.floor(turn))) return false;
    this.fired.gusted++;
    return true;
  }

  /**
   * A streak of moving air from (u, v), along `heading` (radians from +u toward
   * +v) at `speed` metres a second, `length` metres long.
   */
  wind(u: number, v: number, heading: number, speed: number, length: number): void {
    this.streak(u, v, heading, WIND_LIFE * (0.75 + 0.5 * this.rnd()), speed, length);
    this.fired.wind++;
  }

  /** A streak of air and sugar dust drawn from (u, v) into the vac's nozzle, along the way a piece goes. */
  air(u: number, v: number): void {
    this.streak(u, v, 0, AIR_LIFE * (0.8 + 0.4 * this.rnd()), -1, 0.3 + 0.2 * this.rnd());
    this.fired.air++;
  }

  private streak(u: number, v: number, heading: number, life: number, speed: number, length: number): void {
    const w = this.winds;
    const i = w.head;
    w.head = (w.head + 1) % WIND_CAP;
    const a = w.a.array as Float32Array;
    const b = w.b.array as Float32Array;
    if (b[i * 4] + b[i * 4 + 1] > this.time) w.cut++;
    a[i * 4] = u;
    a[i * 4 + 1] = v;
    a[i * 4 + 2] = heading;
    a[i * 4 + 3] = this.rnd();
    b[i * 4] = this.time;
    b[i * 4 + 1] = life;
    b[i * 4 + 2] = speed;
    b[i * 4 + 3] = length;
    w.a.needsUpdate = true;
    w.b.needsUpdate = true;
    if (this.time + life > w.until) w.until = this.time + life;
    if (i >= w.geo.instanceCount) w.geo.instanceCount = i + 1;
    w.mesh.visible = true;
  }

  /**
   * A piece the brush took skitters along `azimuth` (radians from +u toward +v)
   * a short way over the glaze, then lifts into the pouch.
   */
  skitter(topping: number, id: number, azimuth: number, delay = 0): void {
    const turn = azimuth / (2 * Math.PI);
    fly(this.flyers[topping], this.time, id, this.time + delay, SKITTER_FLIGHT * (0.85 + 0.3 * this.rnd()), SKITTER_KIND, turn - Math.floor(turn));
    this.fired.skitter++;
  }

  /** A piece the scraper's blade or the Glazier's deck took is pushed along ahead of it at `speed` metres a second, then lifts into the pouch. */
  shove(topping: number, id: number, azimuth: number, speed: number, delay = 0): void {
    const turn = azimuth / (2 * Math.PI);
    fly(this.flyers[topping], this.time, id, this.time + delay, SKITTER_FLIGHT * (0.85 + 0.3 * this.rnd()), SHOVE_KIND + 0.001 + SHOVE_SPEED * Math.min(9.5, Math.max(0, speed)), turn - Math.floor(turn));
    this.fired.skitter++;
  }

  /** A finished tile's straggler leaps to its collector: 0 the pouch, 1.. uLeapTo[mouth - 1]. */
  leap(topping: number, id: number, mouth: number, delay = 0): void {
    fly(this.flyers[topping], this.time, id, this.time + delay, LEAP_FLIGHT * (0.9 + 0.2 * this.rnd()), LEAP_KIND - mouth, this.rnd());
    this.fired.leap++;
  }

  /** A puff of sugar dust at the slot `id` standing for `n` pieces past a frame's cap: larger as the square root of n. */
  puff(id: number, n: number): void {
    if (n <= 0) return;
    emit(this.puffs, this.time, id, this.time, PUFF_LIFE, Math.min(PUFF_MAX, PUFF_SIZE * Math.sqrt(n)), this.rnd());
    this.fired.puff++;
    this.fired.puffFor += n;
  }

  /**
   * A paper of confetti over the slot `id`, starting `height` metres up, `delay` seconds from now, in a free place
   * of the pool. False when every place holds a paper still falling or lying (never written over): the caller
   * throws it later, as papers land (juice.ts).
   */
  confetti(id: number, height: number, delay: number): boolean {
    if (!emitFree(this.confettiRing, this.time, id, this.time + delay, CONFETTI_LIFE * (0.85 + 0.3 * this.rnd()), height, this.rnd())) return false;
    this.fired.confetti++;
    return true;
  }

  /** Confetti papers alive now (still to set off, falling or lying on the glaze): at most CONFETTI_CAP. */
  confettiAlive(): number {
    return alive(this.confettiRing, this.time);
  }

  /** How many more papers of confetti the pool has room for now. */
  confettiRoom(): number {
    return CONFETTI_CAP - this.confettiAlive();
  }

  /** A spark thrown out of the popping piece `id`; `width` in metres (larger when it stands for several). */
  spark(id: number, width: number, delay = 0): void {
    emit(this.sparks, this.time, id, this.time + delay, SPARK_LIFE * (1 + (2 * this.rnd() - 1) * (SPARK_LIFE_JITTER - 1)), width, this.rnd());
    this.fired.spark++;
  }

  /** A burst where the popping piece `id` sat; `size` in metres. */
  burst(id: number, size: number): void {
    emit(this.bursts, this.time, id, this.time, BURST_LIFE, size, this.rnd());
    this.fired.burst++;
  }

  update(dt: number): void {
    // (by index: every frame comes through here, and a loop's own iterator is a thing made)
    const rings = this.every;
    let alive = this.winds.until > this.time;
    for (let i = 0; i < rings.length; i++) if (rings[i].until > this.time) alive = true;
    if (!alive) {
      // Everything has finished: hide the pools and rewind the clock.
      if (this.time !== 0) this.clear();
    } else {
      this.time += dt;
      for (let i = 0; i < rings.length; i++) fit(rings[i], this.time);
      const w = this.winds;
      if (w.mesh.visible) {
        const b = w.b.array;
        let n = w.geo.instanceCount;
        while (n > 0 && b[(n - 1) * 4] + b[(n - 1) * 4 + 1] < this.time - 0.01) n--;
        w.geo.instanceCount = n;
        if (n === 0) {
          w.mesh.visible = false;
          w.head = 0;
        }
      }
    }
    this.uFxTime.value = this.time;
    void this.shared;
  }

  /**
   * Nothing in the air, on the glaze or still to set off (another game on screen, or everything has finished): every
   * pool hidden and emptied, and the clock back at zero.
   */
  clear(): void {
    this.time = 0;
    for (const r of this.every) {
      r.mesh.visible = false;
      r.until = -1;
      r.geo.instanceCount = 0;
      r.head = 0;
      const an = r.anim.array as Float32Array;
      for (let i = 0; i < r.cap; i++) an[i * 4] = -1e6;
      r.anim.needsUpdate = true;
    }
    const w = this.winds;
    w.mesh.visible = false;
    w.until = -1;
    w.head = 0;
    w.geo.instanceCount = 0;
    const b = w.b.array as Float32Array;
    for (let i = 0; i < WIND_CAP; i++) b[i * 4] = -1e6;
    w.b.needsUpdate = true;
  }

  /** For the feedback tests: everything of every pool alive now (still to set off, in the air, or lying on the glaze). */
  inAir(): number {
    let n = 0;
    for (const r of this.every) n += alive(r, this.time);
    const b = this.winds.b.array;
    for (let i = 0; i < WIND_CAP; i++) if (b[i * 4] + b[i * 4 + 1] > this.time) n++;
    return n;
  }

  /**
   * For the feedback tests: by pool, the pieces written over one still in the air (the caps keep these at zero),
   * and the spray not drawn because its pool was full (`blastFull`, `gustFull`: not cut short; a gust's pieces
   * are a sample of what it took), and papers of confetti refused a place (`confettiFull`: none, since the
   * confetti asks only for the room there is and keeps the rest for later, juice.ts).
   */
  cutShort(): Record<string, number> {
    const sum = (list: Ring[], k: 'cut' | 'full'): number => list.reduce((n, r) => n + r[k], 0);
    return {
      flyers: sum(this.flyers, 'cut'),
      blasts: sum(this.blasts, 'cut'),
      gusts: sum(this.gusts, 'cut'),
      shine: this.shine.cut,
      sparks: this.sparks.cut,
      bursts: this.bursts.cut,
      winds: this.winds.cut,
      puffs: this.puffs.cut,
      confetti: this.confettiRing.cut,
      blastFull: sum(this.blasts, 'full'),
      gustFull: sum(this.gusts, 'full'),
      confettiFull: this.confettiRing.full,
    };
  }
}
