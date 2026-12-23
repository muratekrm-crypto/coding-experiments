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
  AdditiveBlending,
  NormalBlending,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  DynamicDrawUsage,
  GLSL3,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  RawShaderMaterial,
  Vector3,
  type IUniform,
} from 'three';
import { FEEDBACK_CAPS, FEEDBACK_TIMES } from '../content/feedback.ts';
import { PLACE, type ToppingAssets } from './field.ts';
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
export const BURST_LIFE = 0.16;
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

const FLYER_VERT = /* glsl */ `
${HEADER}
${TORUS}
${HASH}
${PLACE}
in vec3 position;
in vec3 normal;
in uint aSlot;
in vec4 aAnim;            // birth time, duration, kind (0 pluck, 1 + half-width for a pour, -1 - mouth for a pull, 0.5 blown off, 0.75 gusted), seed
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
#ifdef CANDY
out float vSeed;
#endif

vec3 rotY(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); }
vec3 rotZ(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z); }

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
  float seed = aAnim.w;
  float size = (0.9 + 0.2 * float(pl.h2 & 255u) / 255.0) * mix(1.0, 0.4, t * t);
  float tumble = t * (7.0 + 5.0 * seed);
  vec3 centreL = vec3(0.0, 0.0, uSize.y * 0.5);
  vec3 lp = rotZ(rotY((position - centreL) * size, tumble), pl.rot + tumble * 0.6);
  vec3 ln = rotZ(rotY(normal, tumble), pl.rot + tumble * 0.6);
  vec3 centre;
  if (aAnim.z <= -20.5) {
    // A finished tile's straggler: a high leap to whoever finished it (the pouch, or a mouth of uLeapTo),
    // spinning, a little smaller as it goes in.
    int k = int(-aAnim.z - 20.5);
    vec3 target = k == 0 ? uPouch : uLeapTo[clamp(k - 1, 0, ${LEAP_SLOTS - 1})];
    vec3 start = pl.P + pl.N * (uSize.y * 0.5);
    float far = length(target - start);
    float e = t * t * (3.0 - 2.0 * t);
    float h = 0.3 + 0.12 * min(far, 6.0) + 0.1 * seed;
    centre = mix(start, target, e) + pl.N * (h * 4.0 * t * (1.0 - t));
    size = (0.9 + 0.2 * float(pl.h2 & 255u) / 255.0) * mix(1.0, 0.55, t * t);
    tumble = t * (9.0 + 6.0 * seed);
    lp = rotZ(rotY((position - centreL) * size, tumble), pl.rot + tumble * 0.6);
    ln = rotZ(rotY(normal, tumble), pl.rot + tumble * 0.6);
  } else if (aAnim.z <= -0.5) {
    // Pulled: a short skid over the glaze toward the mouth, then up and in,
    // faster and faster, shrinking as it goes in.
    vec3 target = uSuckTo[clamp(int(-aAnim.z - 0.5), 0, ${SUCK_SLOTS - 1})];
    vec3 start = pl.P + pl.N * (uSize.y * 0.5);
    vec3 dir = target - start;
    float up = dot(dir, pl.N);
    vec3 skid = dir - pl.N * up;
    float e = t * t * (0.35 + 0.65 * t);
    float lift = smoothstep(0.18, 0.55, t);
    vec3 side = normalize(cross(pl.N, skid) + vec3(1e-5, 0.0, 0.0));
    float wob = sin(t * 34.0 + seed * 20.0) * 0.012 * (1.0 - lift);
    centre = start + skid * (e + 0.06 * (1.0 - lift) * smoothstep(0.0, 0.18, t) / max(1.0, length(skid))) + pl.N * (up * e * lift) + side * wob;
    size = (0.9 + 0.2 * float(pl.h2 & 255u) / 255.0) * mix(1.0, 0.45, t * t);
    tumble = t * (11.0 + 7.0 * seed);
    lp = rotZ(rotY((position - centreL) * size, tumble), pl.rot + tumble * 0.6);
    ln = rotZ(rotY(normal, tumble), pl.rot + tumble * 0.6);
  } else if (aAnim.z >= 1.0) {
    // Poured: from the pouch, over a low arc, down into the mouth. The pieces
    // leave from a disc as wide as the stream and narrow into the funnel.
    float w = aAnim.z - 1.0;
    vec3 travel = uFunnel - uPourFrom;
    vec3 side = normalize(cross(travel, uFunnelN) + vec3(1e-5, 0.0, 0.0));
    vec3 lift = normalize(cross(side, travel) + vec3(0.0, 1e-5, 0.0));
    float a = seed * 39.47;
    float rr = w * sqrt(fract(seed * 17.31));
    vec3 off = (side * cos(a) + lift * sin(a)) * rr;
    vec3 start = uPourFrom + off;
    vec3 end = uFunnel + off * 0.35 - uFunnelN * 0.12;
    float arc = 0.16 + 0.08 * fract(seed * 5.3);
    centre = mix(start, end, t) + uFunnelN * (arc * 4.0 * t * (1.0 - t));
    size = (0.9 + 0.2 * float(pl.h2 & 255u) / 255.0) * mix(1.0, 0.7, t);
    lp = rotZ(rotY((position - centreL) * size, tumble), pl.rot + tumble * 0.6);
  } else if (aAnim.z > 0.25) {
    // Blown off by a piece of popping candy going: up and away from it (the seed
    // is the direction, a turn), tumbling fast, shrinking to nothing as it goes.
    // Gusted (0.75): the same, but low and fast, along the gust.
    float gust = step(0.7, aAnim.z);
    float az = seed * 6.2831853;
    vec3 away = pl.Tu * cos(az) + pl.Tv * sin(az);
    float secs = t * aAnim.y;
    float upV = mix(1.0 + 0.7 * fract(seed * 17.31), 0.8 + 1.4 * fract(seed * 17.31), gust);
    float outV = mix(0.45 + 0.55 * fract(seed * 29.17), 6.0 + 7.0 * fract(seed * 29.17), gust);
    vec3 start = pl.P + pl.N * (uSize.y * 0.5);
    centre = start + away * (outV * secs) + pl.N * max(0.0, upV * secs - 4.9 * secs * secs);
    size = (0.9 + 0.2 * float(pl.h2 & 255u) / 255.0) * (1.0 - t) * (1.0 - t * 0.3);
    tumble = t * (14.0 + 9.0 * fract(seed * 7.7));
    lp = rotZ(rotY((position - centreL) * size, tumble), pl.rot + tumble * 0.6);
    ln = rotZ(rotY(normal, tumble), pl.rot + tumble * 0.6);
  } else if (aAnim.z > 0.1) {
    // Skittering (brush, scraper, deck): a short slide over the glaze along the stroke (the seed is its
    // heading, a turn), slowing, with a hop or two; then up and into the pouch, shrinking as it goes in.
    float az = seed * 6.2831853;
    vec3 along = pl.Tu * cos(az) + pl.Tv * sin(az);
    vec3 start = pl.P + pl.N * (uSize.y * 0.5);
    float slideLen = 0.12 + 0.2 * fract(seed * 17.31);
    float sx = min(t / 0.55, 1.0);
    vec3 slid = start + along * (slideLen * (1.0 - (1.0 - sx) * (1.0 - sx))) + pl.N * (0.012 * abs(sin(sx * 9.42)) * (1.0 - sx));
    float lift = max(0.0, (t - 0.55) / 0.45);
    float le = lift * lift;
    centre = mix(slid, uPouch, le) + pl.N * (0.18 * 4.0 * lift * (1.0 - lift));
    size = (0.9 + 0.2 * float(pl.h2 & 255u) / 255.0) * mix(1.0, 0.45, le);
    tumble = sx * (3.0 + 4.0 * seed) + lift * 8.0;
    lp = rotZ(rotY((position - centreL) * size, tumble * 0.3), pl.rot + tumble);
    ln = rotZ(rotY(normal, tumble * 0.3), pl.rot + tumble);
  } else {
    // Plucked: pop straight up first, then arc to the pouch.
    float e = smoothstep(0.18, 1.0, t);
    e = e * e * (3.0 - 2.0 * e) * 0.35 + e * 0.65;
    float pop = (0.03 + 0.11 * smoothstep(0.0, 0.3, t)) * (1.0 - e);
    vec3 start = pl.P + pl.N * (uSize.y * 0.5);
    centre = mix(start, uPouch, e) + pl.N * pop;
  }
  vec3 world = centre + pl.Tu * lp.x + pl.Tv * lp.y + pl.N * lp.z;
  vN = pl.Tu * ln.x + pl.Tv * ln.y + pl.N * ln.z;
  vTone = length(normal);
  vWorld = world;
  int variant = int((slotRoll(pl.h) * uint(uVarCount + 0.5)) >> 8u);
  vCol = uVar[variant];
  vPattern = uVarPattern[variant];
  vLocal = position;
#ifdef CANDY
  vSeed = float(pl.h2 >> 16u) / 65535.0;
#endif
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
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
out float vLife;
out float vHue;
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
  float up = 0.5 + 0.45 * fract(seed * 13.7);
  float speed = 1.3 + 1.7 * fract(seed * 31.1);
  vec3 dir = (pl.Tu * cos(az) + pl.Tv * sin(az)) * sqrt(1.0 - up * up) + pl.N * up;
  float secs = t * aAnim.y;
  vec3 P = pl.P + pl.N * 0.015 + dir * (speed * secs) - pl.N * (4.9 * secs * secs);
  float h = dot(P - pl.P, pl.N);
  if (h < 0.004) P += pl.N * (0.004 - h);
  vec3 vel = dir * speed - pl.N * (9.8 * secs);
  // A short streak along its flight, as seen from the camera.
  vec3 view = normalize(P - uCamPos);
  vec3 along = vel - view * dot(vel, view);
  float la = length(along);
  vec3 ax = la > 1e-4 ? along / la : uCamRight;
  vec3 ay = normalize(cross(view, ax));
  float w = aAnim.z * (1.0 - 0.5 * t);
  float l = w + la * 0.03;
  vec3 world = P + ax * (position.x * l) + ay * (position.y * w);
  vP = position.xy;
  vLife = t;
  vHue = fract(seed * 5.31);
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

const SPARK_FRAG = /* glsl */ `
${HEADER}
${LIGHTING}
in vec2 vP;
in float vLife;
in float vHue;
out vec4 fragColor;
uniform float uSparkGain;  // lower with reduced flashing
void main() {
  float core = exp(-dot(vP, vP) * 4.5);
  float fade = (1.0 - vLife) * (1.0 - vLife);
  vec3 hot = vHue < 0.55 ? vec3(1.0, 0.36, 0.66) : vHue < 0.8 ? vec3(0.45, 0.72, 1.0) : vec3(1.0, 0.9, 0.55);
  vec3 col = mix(hot, vec3(1.0), 0.5 * core) * core * fade * 2.6 * uSparkGain;
  fragColor = vec4(finalizeAdd(col), 1.0);
}
`;

const BURST_FRAG = /* glsl */ `
${HEADER}
${LIGHTING}
in vec2 vP;
in float vLife;
out vec4 fragColor;
void main() {
  // A soft pink puff with six short rays, brightest at once and gone in a moment.
  float r = length(vP);
  float a = atan(vP.y, vP.x);
  float rays = power(max(0.0, cos(a * 3.0)), 18.0) * max(0.0, 1.0 - r) * 0.8;
  float core = exp(-r * r * 9.0);
  float fade = (1.0 - vLife) * (1.0 - vLife);
  vec3 col = mix(vec3(1.0, 0.42, 0.7), vec3(1.0), core * 0.6) * (core + rays) * fade * 1.8;
  fragColor = vec4(finalizeAdd(col), 1.0);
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
uniform vec3 uCamRight;
uniform vec3 uCamUp;
out vec2 vP;
out float vLife;
void main() {
  float t = (uFxTime - aAnim.x) / aAnim.y;
  if (t < 0.0 || t >= 1.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  Placed pl = placeSlot(aSlot);
  float grow = smoothstep(0.0, 0.18, t);
  float s = aAnim.z * (0.4 + 0.6 * grow);
  vec3 world = pl.P + pl.N * 0.012 + (uCamRight * position.x + uCamUp * position.y) * s;
  vP = position.xy;
  vLife = t;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

const SHINE_FRAG = /* glsl */ `
${HEADER}
${LIGHTING}
in vec2 vP;
in float vLife;
out vec4 fragColor;
void main() {
  // A four-pointed glint: two thin crossed rays and a soft core.
  vec2 p = abs(vP);
  float ray = max(0.0, 1.0 - p.x) * exp(-p.y * 26.0) + max(0.0, 1.0 - p.y) * exp(-p.x * 26.0);
  float core = exp(-dot(vP, vP) * 22.0);
  float fade = (1.0 - vLife) * (1.0 - vLife) * smoothstep(0.0, 0.12, vLife);
  float a = (ray * 0.7 + core) * fade;
  vec3 col = mix(uKeyCol, vec3(1.0), 0.6) * a * 1.6;
  fragColor = vec4(finalizeAdd(col), 1.0);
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
void main() {
  float t = (uFxTime - aAnim.x) / aAnim.y;
  if (t < 0.0 || t >= 1.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  Placed pl = placeSlot(aSlot);
  // it billows out and drifts up a little as it settles
  float s = aAnim.z * (0.55 + 0.65 * (1.0 - (1.0 - t) * (1.0 - t)));
  vec3 world = pl.P + pl.N * (0.04 + 0.6 * aAnim.z * t) + (uCamRight * position.x + uCamUp * position.y) * s;
  vP = position.xy;
  vLife = t;
  vSeed = aAnim.w;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

const PUFF_FRAG = /* glsl */ `
${HEADER}
${LIGHTING}
in vec2 vP;
in float vLife;
in float vSeed;
out vec4 fragColor;
uniform vec3 uPuffCol;
void main() {
  // a soft round cloud of sugar dust, lumpy at its edge, fading as it settles
  float a0 = atan(vP.y, vP.x);
  float r = length(vP) * (1.0 + 0.12 * sin(a0 * 5.0 + vSeed * 20.0));
  float body = 1.0 - smoothstep(0.35, 1.0, r);
  float fade = (1.0 - vLife) * smoothstep(0.0, 0.15, vLife);
  float a = body * fade * 0.5;
  if (a < 0.004) discard;
  fragColor = vec4(finalize(uPuffCol * diffuseLight(vec3(0.0, 1.0, 0.0)) * 0.9).rgb, a);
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
in vec3 position;
in vec4 aWindA;           // u, v where it starts, heading (radians from +u toward +v), seed
in vec4 aWindB;           // birth, duration, speed (m/s), length (m)
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
uniform float uFxTime;
uniform vec3 uCamPos;
out vec2 vP;
out float vLife;
void main() {
  float t = (uFxTime - aWindB.x) / aWindB.y;
  if (t < 0.0 || t >= 1.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  float seed = aWindA.w;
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
  vP = position.xy;
  vLife = t;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

const WIND_FRAG = /* glsl */ `
${HEADER}
${LIGHTING}
in vec2 vP;
in float vLife;
out vec4 fragColor;
uniform float uWindA;     // how strong a streak is at its brightest (lower with reduced flashing)
void main() {
  // brightest a third of the way along from its tail, soft at the edges, in and out quickly
  float along = 1.0 - smoothstep(0.0, 1.0, abs(vP.x - 0.3) / 1.3);
  float across = exp(-vP.y * vP.y * 3.0);
  float life = smoothstep(0.0, 0.15, vLife) * (1.0 - smoothstep(0.55, 1.0, vLife));
  float a = along * across * life * uWindA;
  vec3 col = mix(uSkyCol, vec3(1.0), 0.7);
  fragColor = vec4(finalizeAdd(col), a);
}
`;

/** The wind streaks' pool: two attributes per streak, written in a ring like the others. */
interface WindPool {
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
  /** Pieces written over one still in the air (a ring overwrites its oldest): what the caps upstream are there to keep at zero. */
  cut: number;
  /** Spray not drawn because the pool was full (spray only). */
  full: number;
}

function ring(cap: number, base: BufferGeometry, material: RawShaderMaterial, order: number): Ring {
  const geo = new InstancedBufferGeometry();
  geo.setAttribute('position', base.getAttribute('position'));
  const nrm = base.getAttribute('normal');
  if (nrm) geo.setAttribute('normal', nrm);
  geo.setIndex(base.getIndex());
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
 * come free out of turn (the confetti): a piece still falling or lying is never written over. False when every
 * place is taken (counted in `full`): the caller keeps the piece for later.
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

export class Effects {
  readonly group = new Group();
  /** The effects clock, seconds. It restarts from zero when everything has died down, so it stays precise. */
  time = 0;
  /**
   * Counters for the feedback tests: how many of each cue have fired; `pourFor`, the sprinkles the poured pieces
   * stood for (a frame's stream draws a few and is as wide as the rate), as `puffFor` counts the puffs'.
   */
  readonly fired = { flyer: 0, shine: 0, pour: 0, pourFor: 0, pull: 0, spark: 0, burst: 0, blast: 0, gusted: 0, wind: 0, skitter: 0, leap: 0, puff: 0, puffFor: 0, confetti: 0 };
  /** For the feedback tests: the half-width of the stream poured last (metres). */
  streamWidth = 0;
  /**
   * One pool of flying pieces per model (the toppings', then popping candy's). All are made with the renderer, so that
   * their shaders are there for it to compile ahead (compileAhead, D467), and no pool is made in the middle of play.
   */
  private readonly flyers: Ring[];
  /** The same for the pieces blown off by popping candy, and for those a gust blows off, drawn with the same material. */
  private readonly blasts: Ring[];
  private readonly gusts: Ring[];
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

  constructor(assets: ToppingAssets[], shared: Record<string, IUniform>, hdr: boolean) {
    this.shared = shared;
    this.hdr = hdr;
    this.group.matrixAutoUpdate = false;
    this.flyers = assets.map((a) => ring(FLYER_CAP, a.whole, this.flyerMaterial(a), 5));
    const another = (f: Ring): Ring => ring(FLYER_CAP, f.geo, f.mesh.material as RawShaderMaterial, 5);
    this.blasts = this.flyers.map(another);
    this.gusts = this.flyers.map(another);
    for (const r of [...this.flyers, ...this.blasts, ...this.gusts]) this.group.add(r.mesh);
    const quad = new BufferGeometry();
    quad.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    quad.setIndex([0, 1, 2, 0, 2, 3]);
    const mat = new RawShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: SHINE_VERT,
      fragmentShader: SHINE_FRAG,
      uniforms: { ...shared, uFxTime: this.uFxTime, uCamRight: this.uCamRight, uCamUp: this.uCamUp },
      blending: AdditiveBlending,
      depthWrite: false,
      transparent: true,
      defines: hdr ? { HDR_TARGET: 1 } : {},
    });
    this.shine = ring(SHINE_CAP, quad, mat, 6);
    this.group.add(this.shine.mesh);
    const glow = (vert: string, frag: string, extra: Record<string, IUniform>): RawShaderMaterial =>
      new RawShaderMaterial({
        glslVersion: GLSL3,
        vertexShader: vert,
        fragmentShader: frag,
        uniforms: { ...shared, uFxTime: this.uFxTime, uCamRight: this.uCamRight, uCamUp: this.uCamUp, ...extra },
        blending: AdditiveBlending,
        depthWrite: false,
        transparent: true,
        defines: hdr ? { HDR_TARGET: 1 } : {},
      });
    this.sparks = ring(SPARK_CAP, quad, glow(SPARK_VERT, SPARK_FRAG, { uSparkGain: this.uSparkGain }), 7);
    this.bursts = ring(BURST_CAP, quad, glow(SHINE_VERT, BURST_FRAG, {}), 6);
    this.group.add(this.sparks.mesh, this.bursts.mesh);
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
    geo.instanceCount = WIND_CAP;
    const mat = new RawShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: WIND_VERT,
      fragmentShader: WIND_FRAG,
      uniforms: { ...this.shared, uFxTime: this.uFxTime, uWindA: this.uWindA },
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
    return { a, b, head: 0, mesh, until: -1, cut: 0 };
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
      },
      side: a.material.side,
      // popping candy flies as itself, coloured by its own shader
      defines: { ...(a.material.defines?.CANDY ? { CANDY: 1 } : {}), ...(this.hdr ? { HDR_TARGET: 1 } : {}) },
    });
  }

  private rnd(): number {
    // Effects have their own random source so that they can never disturb the game's.
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  /** A sprinkle leaves the glaze for the pouch. delay staggers the pieces of a multi-pluck. */
  pluck(topping: number, id: number, delay: number): void {
    emit(this.flyers[topping], this.time, id, this.time + delay, PLUCK_FLIGHT, 0, this.rnd());
    emit(this.shine, this.time, id, this.time + delay + 0.03, 0.5, 0.07 + this.rnd() * 0.03, this.rnd());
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
    emit(this.flyers[topping], this.time, id >>> 0, this.time + delay, POUR_FLIGHT, 1 + Math.min(0.9, Math.max(0, width)), this.rnd());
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
    emit(this.flyers[topping], this.time, id, this.time + delay, flight, -1 - mouth, this.rnd());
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
    const w = this.winds;
    const i = w.head;
    w.head = (w.head + 1) % WIND_CAP;
    const a = w.a.array as Float32Array;
    const b = w.b.array as Float32Array;
    if (b[i * 4] + b[i * 4 + 1] > this.time) w.cut++;
    const life = WIND_LIFE * (0.75 + 0.5 * this.rnd());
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
    w.mesh.visible = true;
    this.fired.wind++;
  }

  /**
   * A piece the brush, the scraper or the deck took skitters along `azimuth` (radians from +u toward +v)
   * a short way over the glaze, then lifts into the pouch.
   */
  skitter(topping: number, id: number, azimuth: number, delay = 0): void {
    const turn = azimuth / (2 * Math.PI);
    emit(this.flyers[topping], this.time, id, this.time + delay, SKITTER_FLIGHT * (0.85 + 0.3 * this.rnd()), SKITTER_KIND, turn - Math.floor(turn));
    this.fired.skitter++;
  }

  /** A finished tile's straggler leaps to its collector: 0 the pouch, 1.. uLeapTo[mouth - 1]. */
  leap(topping: number, id: number, mouth: number, delay = 0): void {
    emit(this.flyers[topping], this.time, id, this.time + delay, LEAP_FLIGHT * (0.9 + 0.2 * this.rnd()), LEAP_KIND - mouth, this.rnd());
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
    let alive = this.shine.until > this.time || this.sparks.until > this.time || this.bursts.until > this.time || this.winds.until > this.time || this.puffs.until > this.time || this.confettiRing.until > this.time;
    for (const r of this.flyers) if (r.until > this.time) alive = true;
    for (const r of this.blasts) if (r.until > this.time) alive = true;
    for (const r of this.gusts) if (r.until > this.time) alive = true;
    if (!alive) {
      // Everything has finished: hide the pools and rewind the clock.
      if (this.time !== 0) this.clear();
    } else {
      this.time += dt;
      fit(this.shine, this.time);
      fit(this.sparks, this.time);
      fit(this.bursts, this.time);
      fit(this.puffs, this.time);
      fit(this.confettiRing, this.time);
      for (const r of this.flyers) fit(r, this.time);
      for (const r of this.blasts) fit(r, this.time);
      for (const r of this.gusts) fit(r, this.time);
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
    for (const r of this.rings()) {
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
    const b = w.b.array as Float32Array;
    for (let i = 0; i < WIND_CAP; i++) b[i * 4] = -1e6;
    w.b.needsUpdate = true;
  }

  /** For the feedback tests: everything of every pool alive now (still to set off, in the air, or lying on the glaze). */
  inAir(): number {
    let n = 0;
    for (const r of this.rings()) n += alive(r, this.time);
    const b = this.winds.b.array;
    for (let i = 0; i < WIND_CAP; i++) if (b[i * 4] + b[i * 4 + 1] > this.time) n++;
    return n;
  }

  /** Every pool but the wind's, which is a kind of its own. */
  private rings(): Ring[] {
    return [this.shine, this.sparks, this.bursts, this.puffs, this.confettiRing, ...this.flyers, ...this.blasts, ...this.gusts];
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
