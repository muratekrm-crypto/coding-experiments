// The near field: every sprinkle within a few metres of the camera as real
// geometry. One instance is one bit of the simulation's mask and carries nothing
// but its identity, (cell << 4) | slot; position, angle, size and colour are
// derived in the vertex shader from the same hash the rules use, so what is
// drawn is exactly what can be plucked.
//
// Tiles choose a level of detail by distance. Tiles are grouped in chunks of
// 4 x 4 so that three.js can cull whole chunks against the view; a chunk has
// one draw per level of detail and topping present in it, and is rebuilt only
// when one of its tiles changes.
//
// The field's edge is not a line of tiles but a band (FieldQuality.fade wide,
// ending at its radius) in which each piece hands over to the frosting at its
// own distance, picked by its own hash (FIELD_FADE in glsl.ts): the vertex
// shader drops a piece past its turn and the frosting draws it instead. Every
// tile that reaches into the band is drawn, so no piece is left to neither.
//
// A piece of popping candy is the same instance as any other sprinkle (its
// cell's candy slot, where the rules have it); it is only drawn in its own
// draw, with its own model and material (CANDY_ASSET).
//
// The pieces of another plate (content/plates.ts) take the same places: their models and materials are made when that
// plate is first served (renderer.ts serve) and stand where the donut's stood in the list of assets. What only the
// bagel's pieces need of the shaders is under BAGEL there, so that the donut's are what they were.

import {
  BackSide,
  BufferGeometry,
  DoubleSide,
  DynamicDrawUsage,
  FrontSide,
  GLSL3,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  RawShaderMaterial,
  Sphere,
  Vector3,
  Vector4,
  type IUniform,
} from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { POPPING_CANDY, TOPPINGS, type FinishDef, type ToppingDef, type ToppingShape } from '../content/toppings.ts';
import { WORLD_GEN, ZONES } from '../content/zones.ts';
import { TAU, wrapPi } from '../sim/dmath.ts';
import { DU, DV, GU_SHIFT, R_TUBE, TILES, TU, TU_SHIFT, TV, V_MAX, ringAt, surfacePoint, tileOfCell } from '../sim/geom.ts';
import type { Sim } from '../sim/state.ts';
import { candySlot, isCandyCell, type World } from '../sim/worldgen.ts';
import { ballAxes } from './bagelmodels.ts';
import { linearRgb } from './build.ts';
import { CAST } from './castmap.ts';
import { CLEAR_GLSL } from './clear.ts';
import { MESH_U, MESH_V } from './donut.ts';
import { FIELD_FADE, GUST, HASH, HEADER, LIGHTING, SHEEN, TORUS } from './glsl.ts';
import { MARKS } from './marks.ts';
import { PATTERN_GLSL } from './pattern.ts';
import { CANDY_GRANULES, CONTACT_GLSL, LOD_COUNT, TONED_GLSL, ballOf, buildCandyGeometry, buildSprinkleGeometry, groundOf, isThinShape, modelsOf, patternSpan, sugared, wholeSprinkle } from './shapes.ts';
import type { WorldTextures } from './worldtex.ts';

export interface FieldQuality {
  /** Radius within which sprinkles are geometry, metres: the outer edge of the hand-over band. */
  radius: number;
  /** Width of the band in which pieces hand over to the frosting one by one, metres, ending at the radius. */
  fade: number;
  /** Outer radius of the two closer levels of detail. */
  lod0: number;
  lod1: number;
}

const CHUNK = 4; // tiles per chunk side
const CU = TU / CHUNK; // 128
const CV = TV / CHUNK; // 32
const CHUNKS = CU * CV;
/**
 * Tiles a side of what is drawn, and left out of view, as one, by level of detail: a chunk is what is rebuilt together. The
 * near levels are a circle of a few metres round the player, who sees a fifth of it, and a whole chunk (some 11 m by 7) that
 * is in view by a corner brought most of the circle with it: 1.66 million triangles in the densest view, an untouched
 * zone 6, against the brief's 1.2. (The farthest level by whole chunks is 26 draw calls less and 180,000 triangles more in
 * the densest views: 151 and 1.17 million, against 177 and 0.99. Job M7-12.)
 */
const GROUP = [1, 2, 2] as const;
/** Hard maximum for one draw: a group's tiles x 64 cells x 16 slots. Nothing is ever dropped. */
const capacityOf = (group: number): number => group * group * 64 * 16;
const HYST = 0.6;
/**
 * Tiles are drawn out to this much past the radius, measured to their nearest point: the camera may have
 * moved 0.2 m since the tiles were chosen (update), and the shaders measure with the ring's radius at the
 * middle of the two points where the choice took the tile's nearest point (up to 1% different).
 */
const REACH_SPARE = 0.45;

/** GLSL: where instance (cell, slot) sits and how it is turned. Shared with the effects. */
export const PLACE = /* glsl */ `
const float MESH_DU = ${(TAU / MESH_U).toPrecision(10)};
const float MESH_DV = ${((2 * V_MAX) / MESH_V).toPrecision(10)};

struct Placed { vec3 P; vec3 Tu; vec3 Tv; vec3 N; float rot; uint h; uint h2; };

// The point of the ground mesh (flat facets, two triangles per tile) under a surface coordinate.
Placed placeAt(float u, float v) {
  Placed pl;
  vec2 atU = cosSin(u), atV = cosSin(v);
  float su = atU.y, cu = atU.x, sv = atV.y, cv = atV.x;
  pl.N = vec3(sv * cu, cv, sv * su);
  pl.Tu = vec3(-su, 0.0, cu);
  pl.Tv = vec3(cv * cu, -sv, cv * su);
  float ringR = R_MAJOR + R_TUBE * sv;
  vec3 P = vec3(ringR * cu, R_TUBE * cv, ringR * su);
  float fu = fract(u / MESH_DU);
  float fv = fract((v + V_MAX) / MESH_DV);
  float w = (fu + fv < 1.0) ? fu * fv : (1.0 - fu) * (1.0 - fv);
  P -= vec3(cu, 0.0, su) * (0.5 * fu * (1.0 - fu) * MESH_DU * MESH_DU * ringR);
  P -= pl.N * (0.5 * fv * (1.0 - fv) * MESH_DV * MESH_DV * R_TUBE);
  P -= pl.Tu * (w * MESH_DU * MESH_DV * R_TUBE * cv);
  pl.P = P;
  pl.rot = 0.0;
  pl.h = 0u;
  pl.h2 = 0u;
  return pl;
}

Placed placeSlot(uint id) {
  uint cell = id >> 4u;
  uint slot = id & 15u;
  uint h = slotHash(cell, slot);
  vec2 sp = slotPos(slot, h);
  float u = (float(cell & 4095u) + sp.x) * DU;
  float v = -V_MAX + (float(cell >> 12u) + sp.y) * DV;
  Placed pl = placeAt(u, v);
  pl.rot = slotRot(h);
  pl.h = h;
  pl.h2 = hash32(h ^ 0x68bc21ebu);
  return pl;
}
`;

/**
 * GLSL: the model of a piece, whose place in the list of a kind's colours is `variant`. Of the big seeds (KINDS_IN_ONE) each colour
 * has its own, all three of the same corners, and MODEL_AT and MODEL_LOOK are its own one's; of every other kind the one there is.
 */
export const MODEL_GLSL = /* glsl */ `
#ifdef KINDS_IN_ONE
in vec3 position1;
in vec3 normal1;
in vec3 position2;
in vec3 normal2;
#define MODEL_AT (variant == 0 ? position : variant == 1 ? position1 : position2)
#define MODEL_LOOK (variant == 0 ? normal : variant == 1 ? normal1 : normal2)
#else
#define MODEL_AT position
#define MODEL_LOOK normal
#endif
#ifdef BAGEL
uniform vec3 uAxes;           // how far a ball is drawn in along it, across it and up (bagelmodels.ts ballAxes)
uniform float uVarSkin[6];    // how rough the skin of each colour is
out vec2 vSkin;               // that, and where in the pattern of its skin this piece begins
out vec3 vBall;               // of a ball: where on its disc this corner lies, and the way to the eye, both in the ball before it is drawn in
out vec3 vEye;
#endif
`;

const VERT = /* glsl */ `
${HEADER}
${TORUS}
${HASH}
${PLACE}
${GUST}
${SHEEN}
${FIELD_FADE}
${CAST}
in vec3 position;
in vec3 normal;
in uint aSlot;
${MODEL_GLSL}
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
uniform vec3 uVar[6];
uniform float uVarPattern[6];
uniform float uVarCount;
uniform float uScale;
uniform float uLift;
uniform float uTop;            // the least layer it may have (the piece aimed at lies over all others)
uniform vec2 uBall;            // a ball's radius and how high its middle is, metres (shapes.ts facingBall), or nothing
uniform float uVary;           // how much one piece is longer and narrower than another (what is chopped, broken or torn)
uniform vec3 uCamPos;
uniform sampler2D uTileData;   // the tile flags (worldtex.ts): bit 2, its stragglers glow
centroid out vec3 vN;
centroid out float vTone;   // its face's tone (shapes.ts)
centroid out vec3 vWorld;
out vec3 vCol;
centroid out vec3 vLocal;
out float vPattern;
out float vGlow;          // above nothing: a straggler that glows; below: in a shadow, by how much of the lamp's light is kept from it
out float vGust;
uniform vec4 uCone;       // the vac's cone (donut.ts): its nozzle (cell x, y), reach in metres, strength
uniform vec4 uConeDir;    // its heading (cos, sin in metres along u, v), half its angle
out vec3 vSheen;          // light a colour wave passing over the piece adds (glsl.ts SHEEN), as on the glaze
out vec3 vAx;             // the ways its model's x and z point (clear.ts)
out vec3 vAz;
#ifdef CANDY
out float vSeed;
#endif
void main() {
  Placed pl = placeSlot(aSlot);
  uint cell = aSlot >> 4u;
  vec2 sp = slotPos(aSlot & 15u, pl.h);
  vec2 at = vec2(float(cell & 4095u) + sp.x, float(cell >> 12u) + sp.y);
  vec2 off = fieldDelta(at);
  float far = length(off);
#ifdef HANDOVER
  // Past its turn in the hand-over band the frosting draws this piece instead: nothing is left of it here.
  // (A sliver of overlap, so that rounding never leaves a piece to neither.)
  if (fadeTurn(aSlot & 15u, pl.h2) < fadeAt(far) - 0.002) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
#endif
  // In the Fan Remote's swath (and still ahead of a gust's front), as the glaze under it is drawn
  // (donut.ts): the pieces along its rim and on its chevrons lit up, the rest as they are.
  vGust = 0.0;
  if (uGustDir.z > 0.0) {
    vec2 ab = gustFrame(at);
    float L = uGust.w;
    if (ab.x >= 0.0 && ab.x <= L && abs(ab.y) <= uGust.z && ab.x >= uGustK.x) {
      float rim = min(min(ab.x, L - ab.x), uGust.z - abs(ab.y));
      float chev = abs(fract((ab.x + 0.6 * abs(ab.y)) / 3.0) - 0.5) * 2.57;
      float washed = ab.x <= uGustDir.w * L ? 1.0 : 0.4;
      float k = rim < 0.18 ? 0.5 * washed : chev < 0.2 ? 0.38 * washed : 0.0;
      vGust = min(1.0, uGustDir.z * 1.5) * k;
    }
  }
  // The vac's cone, far off: there the pieces, seen flat, stand before the line pressed into the glaze between them, so those that lie on
  // it take its light. (Near by the line itself is seen, and is finer.)
  if (uCone.w > 0.0 && far > 5.0) {
    vec2 d = sheenDelta(at, uCone.xy);
    float r = length(d);
    if (r < uCone.z + 0.4 && r > 1.0) {
      float a = dot(d, uConeDir.xy);
      float b = abs(uConeDir.x * d.y - uConeDir.y * d.x);
      float side = b * cos(uConeDir.z) - a * sin(uConeDir.z);        // metres outside its nearer side
      // (its far end lies across the way one looks, where a metre of ground is but a few pixels: a broader line there)
      bool on = abs(r - uCone.z) < 0.024 * far ? side < 0.0 : abs(side) < 0.005 * far && r < uCone.z && a > 0.0;
      if (on) vGust = max(vGust, min(uCone.w, 1.0) * smoothstep(5.0, 7.5, far));
    }
  }
  vec4 td = texelFetch(uTileData, ivec2(int(cell & 4095u) >> 3, int(cell >> 12u) >> 3), 0);
  uint flags = uint(td.g * 255.0 + 0.5);
  // what stands about it keeps the lamp's light from it, as from the glaze it lies on (castmap.ts)
  vec2 held = castAt(off, far);
  vGlow = (flags & 4u) != 0u ? 1.0 : -held.r;
  vSheen = vec3(0.0);
  vec3 wipe;
  if (uSheenN > 0) vSheen = sheenAt(at, uint(td.r * 255.0 + 0.5), false, vec2(0.0), true, wipe);
  float size = uScale * (0.9 + 0.2 * float(pl.h2 & 255u) / 255.0);
  float cr = cos(pl.rot), sr = sin(pl.rot);
  vec3 world;
#ifdef BAGEL
  int variant = int((slotRoll(pl.h) * uint(uVarCount + 0.5)) >> 8u);
  vSkin = vec2(uVarSkin[variant], float(pl.h2 >> 24u) / 40.0);
  vBall = vec3(0.0);
  vEye = vec3(0.0, 0.0, 1.0);
  if (uBall.x > 0.0) {
    // the half that faces the eye of a ball drawn in to its own axes: seen from where the eye would stand if it, too, were drawn out again
    vec3 mid = pl.P + pl.N * (uBall.y * size + uLift);
    vec3 ax = pl.Tu * cr + pl.Tv * sr;
    vec3 ay = pl.Tv * cr - pl.Tu * sr;
    vec3 to = uCamPos - mid;
    vEye = normalize(vec3(dot(to, ax), dot(to, ay), dot(to, pl.N)) / uAxes);
    vec3 rgt = normalize(cross(abs(vEye.x) < 0.8 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0), vEye));
    vBall = rgt * position.x + cross(vEye, rgt) * position.y;
    vec3 on = (vBall + vEye * position.z) * uAxes;
    vec3 out3 = ax * on.x + ay * on.y + pl.N * on.z;
    vN = out3;
    vTone = 1.0;
    world = mid + out3 * (uBall.x * size);
    vLocal = vec3(on.xy * uBall.x, uBall.y + uBall.x * on.z);
  } else {
#else
  if (uBall.x > 0.0) {
    // the half of the ball that faces the eye
    vec3 mid = pl.P + pl.N * (uBall.y * size + uLift);
    vec3 fwd = normalize(uCamPos - mid);
    vec3 rgt = normalize(cross(abs(dot(fwd, pl.Tu)) < 0.8 ? pl.Tu : pl.Tv, fwd));
    // (how far out from its middle this corner lies, as seen: the pixels work out from that what way the ball's skin faces)
    vN = rgt * position.x + cross(fwd, rgt) * position.y;
    vTone = 1.0;
    vec3 out3 = rgt * position.x + cross(fwd, rgt) * position.y + fwd * position.z;
    world = mid + out3 * (uBall.x * size);
    // where that is on the piece, for its pattern and how open it lies
    vec2 xy = vec2(dot(out3, pl.Tu), dot(out3, pl.Tv));
    vLocal = vec3(vec2(cr * xy.x + sr * xy.y, cr * xy.y - sr * xy.x) * uBall.x, uBall.y + uBall.x * dot(out3, pl.N));
  } else {
#endif
    // A small random lean, so the pieces do not all lie perfectly flat.
    float lean = (float((pl.h2 >> 8u) & 255u) / 255.0 - 0.5) * 0.3;
    float vary = 1.0 + uVary * (float((pl.h2 >> 16u) & 255u) / 127.5 - 1.0);
    vec3 lp = MODEL_AT * vec3(vary, 1.0 / vary, 1.0) * size;
    lp.z += lp.x * lean;
    vec2 xy = vec2(cr * lp.x - sr * lp.y, sr * lp.x + cr * lp.y);
    world = pl.P + pl.Tu * xy.x + pl.Tv * xy.y + pl.N * (lp.z + uLift);
    vec3 look = MODEL_LOOK;
    vec3 ln = normalize(vec3((look.x - look.z * lean) / vary, look.y * vary, look.z + look.x * lean));
    vec2 nxy = vec2(cr * ln.x - sr * ln.y, sr * ln.x + cr * ln.y);
    vN = pl.Tu * nxy.x + pl.Tv * nxy.y + pl.N * ln.z;
    // (A corner's normal is as long as its face's tone, shapes.ts. The tone goes to the pixels by itself: between corners that face
    // different ways the length of a normal shrinks, most on the simplest models, whose nuts came out 6 L* darker than the closest.)
    vTone = length(look);
    vLocal = MODEL_AT;
  }
  vWorld = world;
  vAx = pl.Tu * cr + pl.Tv * sr;
  vAz = pl.N;
#ifndef BAGEL
  int variant = int((slotRoll(pl.h) * uint(uVarCount + 0.5)) >> 8u);
#endif
  vCol = uVar[variant] * (1.0 - 0.6 * held.g);
  vPattern = uVarPattern[variant];
#ifdef CANDY
  vSeed = float(pl.h2 >> 16u) / 65535.0;
#endif
  // Where two pieces meet, one lies over the other as a whole (glsl.ts, layerOf): its depth is that of a piece as much nearer the eye
  // as its layer says.
  vec4 eye = viewMatrix * vec4(world, 1.0);
  gl_Position = projectionMatrix * eye;
  float nearer = 1.0 - LAYER * max(layerOf(aSlot & 15u), uTop) / max(length(eye.xyz), 0.25);
  gl_Position.z = (projectionMatrix * vec4(eye.xyz * nearer, 1.0)).z / nearer;
}
`;

/** GLSL for popping candy (with CANDY defined): its granules' colours and the fizz. Shared with the effects. */
export const CANDY_GLSL = /* glsl */ `
#ifdef CANDY
in float vSeed;
uniform vec3 uCandy[${CANDY_GRANULES.length}];
uniform float uFizz;
const vec2 CANDY_AT[${CANDY_GRANULES.length}] = vec2[${CANDY_GRANULES.length}](${CANDY_GRANULES.map(([x, y]) => `vec2(${x.toFixed(4)}, ${y.toFixed(4)})`).join(', ')});
// The granule a point of the model belongs to: the nearest centre.
int candyGranule(vec3 p) {
  int gi = 0;
  float gd = 1e9;
  for (int k = 0; k < ${CANDY_GRANULES.length}; k++) {
    vec2 d = p.xy - CANDY_AT[k];
    float d2 = dot(d, d);
    if (d2 < gd) { gd = d2; gi = k; }
  }
  return gi;
}
// Now and then one facet of a granule catches a glint: brief, small, and gentler with reduced flashing (uFizz).
vec3 candyFizz(vec3 n, int gi) {
  float fh = fract(sin(dot(floor(n * 5.0 + 0.5), vec3(12.9898, 78.233, 37.719)) + float(gi) * 3.1) * 43758.5453);
  float beat = fract(uTime * (0.55 + 0.5 * fh) + vSeed * 7.0 + fh);
  float tw = smoothstep(0.0, 0.03, beat) * (1.0 - smoothstep(0.03, 0.14, beat)) * step(0.6, fh);
  return vec3(1.0, 0.96, 1.0) * tw * uFizz;
}
#endif
`;

/**
 * GLSL (with BAGEL): the skins the light finds on a ball of a poppy seed or a peppercorn. Lines where three crossed waves meet make a net all
 * over it: narrow ridges with round pits between them on the one, and drawn awry, broad folds with dark valleys on the other.
 */
const SKIN_GLSL = /* glsl */ `
#ifdef BAGEL
in vec2 vSkin;
in vec3 vBall;
in vec3 vEye;
uniform vec3 uAxes;
uniform vec4 uSkin;       // how many waves go round it (0: a smooth skin), how far awry they are, how high the ridges, how wide
uniform float uHilum;     // how dark the dent in its side is, where the seed was fast
// s: a point of the ball (its middle 0, its radius 1); look: which way its skin faces there; wide: what a pixel takes in, against the radius
vec3 skinned(vec3 s, vec3 look, float wide, inout vec3 albedo) {
  float seen = 1.0 - smoothstep(0.16, 0.42, wide * uSkin.x / 6.2831853);
  float dent = uHilum * smoothstep(0.62, 0.97, -s.y + 0.18 * s.z) * (1.0 - smoothstep(0.12, 0.62, abs(s.x)));
  albedo *= 1.0 - 0.55 * dent;
  if (seen <= 0.0 || vSkin.x <= 0.0) return look;
  vec3 p = s * uSkin.x + vSkin.y * vec3(1.0, 1.7, 2.3);
  p += uSkin.y * sin(p.yzx * 0.43 + 1.3);
  vec3 sp = sin(p), cp = cos(p);
  float g = dot(sp, cp.yzx);
  vec3 dg = cp * cp.yzx - sp.zxy * sp;
  float t = min(abs(g) / uSkin.w, 1.0);
  float ridge = 1.0 - t * t * (3.0 - 2.0 * t);
  vec3 slope = dg * (-6.0 * t * (1.0 - t) / uSkin.w * (g < 0.0 ? -1.0 : 1.0));
  slope -= s * dot(slope, s);
  float k = seen * vSkin.x;
  // (its mean over the skin is the piece's own colour, so that it neither pales nor darkens as the net is lost with the distance)
  albedo *= 1.0 + k * (ridge - 0.42) * 0.75;
  vec3 out3 = look - slope * (uSkin.z * k);
  return out3 / max(length(out3), 1e-3);
}
#endif
`;

const FRAG = /* glsl */ `
${HEADER}
${LIGHTING}
#ifdef IN_AIR
const float AIR_UNDER = 0.55;     // how much of the light all round reaches its under side, against its top
const float AIR_THROUGH = 0.14;
#endif
centroid in vec3 vN;
centroid in float vTone;
centroid in vec3 vWorld;
in vec3 vCol;
centroid in vec3 vLocal;
in float vPattern;
in float vGlow;
in float vGust;
in vec3 vSheen;
in vec3 vAx;
in vec3 vAz;
out vec4 fragColor;
uniform vec4 uFinish;     // what it is made of (toppings.ts): the glint, how narrow, the sheen, the room
uniform vec4 uFinish2;    // ... light passing through, metal, pearl, tones of its own faces
uniform vec3 uStraggler;     // the straggler glow on the pieces (x; y and z are the glaze's, donut.ts)
uniform vec3 uStragglerCol;
uniform vec4 uGround;     // the glaze it lies on (linear), and how clear it is
uniform float uFoot;      // how much of the light reaches its foot (toppings.ts FinishDef)
uniform vec4 uFlat;      // rgb + strength: outline shells are drawn in one flat colour
uniform float uGlow;
uniform vec2 uSize;      // length and thickness of the piece, metres
uniform float uSpan;     // the piece's extent along its length (model x), metres: what the patterns are laid out on
uniform vec2 uBall;      // a ball's radius, or nothing
#ifdef IN_AIR
in vec3 vUp;
#endif
${CANDY_GLSL}

${PATTERN_GLSL}
${CONTACT_GLSL}
${TONED_GLSL}
${CLEAR_GLSL}
${SKIN_GLSL}
#ifndef IN_AIR
${MARKS}
uniform vec4 uRimAt;     // the middle of the aim ring in the world, and its radius (0: none)
#endif

void main() {
  vec3 V = normalize(uCamPos - vWorld);
  vec3 n = vN / max(length(vN), 1e-4);
  // (a ball, however few its corners: how far out from its middle a point lies, as seen, says what way it faces)
#ifdef BAGEL
  vec3 zAx = vAz / max(length(vAz), 1e-4);
  vec3 xAx = vAx / max(length(vAx), 1e-4);
  vec3 yAx = cross(zAx, xAx);
  vec3 onBall = vBall + vEye * sqrt(max(1.0 - dot(vBall, vBall), 0.0));
  if (uBall.x > 0.0) {
    vec3 look = onBall / uAxes;
    look /= max(length(look), 1e-4);
    n = xAx * look.x + yAx * look.y + zAx * look.z;
  }
#else
  if (uBall.x > 0.0) n = normalize(vN + V * sqrt(max(1.0 - dot(vN, vN), 0.0)));
#endif
  // how far the face turns within this pixel (candyParts)
  vec3 nx = dFdx(n);
  vec3 ny = dFdy(n);
  float rho = 1.0 - min(0.045 * (dot(nx, nx) + dot(ny, ny)), 0.4);
  if (!gl_FrontFacing) n = -n;
  vec3 albedo = vCol;
#ifdef CANDY
  int gi = candyGranule(vLocal);
  albedo = uCandy[gi];
#endif
  // colour-blind mode: the variant's pattern, its mark laid on part of the piece (how much of it a pixel takes in is
  // asked here, where all four pixels of the quad run, not in the branch)
  vec2 pp = vLocal.xy / uSpan;
  vec2 pw = fwidth(pp);
  if (vPattern > 0.5) albedo = mix(albedo, patternMark(albedo), patternMask(vPattern, pp.x, pp.y, pw.x, pw.y));
  vec3 own = albedo;
  float pxW = min(length(dFdx(vWorld)), length(dFdy(vWorld)));     // a pixel at the piece, metres
#ifdef BAGEL
  if (uSkin.x > 0.0) {
    vec3 look = vec3(dot(n, xAx), dot(n, yAx), dot(n, zAx));
    // (in the air it is the model all round: where on the ball a point lies, goes by the way it faces)
    if (uBall.x <= 0.0) { onBall = look * uAxes; onBall /= max(length(onBall), 1e-4); }
    look = skinned(onBall, look, pxW / (0.5 * uSize.x), albedo);
    n = xAx * look.x + yAx * look.y + zAx * look.z;
  }
#endif
  // (what is clear shows the glaze it lies on in its deep faces, the more the less colour it has of its own)
  if (uFinish2.w > 0.5) {
    float pale = min(albedo.r, min(albedo.g, albedo.b)) / max(max(albedo.r, max(albedo.g, albedo.b)), 1e-3);
    albedo = mix(toned(albedo, vTone, uFinish2.w), uGround.rgb, uGround.a * pale * max(1.0 - vTone, 0.0));
  }
  vec3 kd, kb, ks;
  candyParts(n, V, uFinish, uFinish2, 1.0 + min(vGlow, 0.0), contactAt(vLocal.z / uSize.y, uFoot), rho, kd, kb, ks);
  vec3 col = albedo * kd + albedo * albedo * kb;
#ifdef BAGEL
  // salt: the light the ground under it throws back comes up through it, and out where one looks down into it
  if (uGround.a > 0.0) col += own * uGround.rgb * diffuseShaded(zAx, 1.0 + min(vGlow, 0.0)) * (uGround.a * 0.4 * max(dot(n, V), 0.0));
#else
  // clear sugar, close by: what comes through it (clear.ts)
  if (uGround.a > 0.0) {
    float seen = uGround.a * (1.0 - smoothstep(0.005, 0.012, pxW));
    if (seen > 0.0) {
      vec3 az = normalize(vAz);
      vec3 ax = normalize(vAx - az * dot(vAx, az));
      vec3 ay = cross(az, ax);
      float lamp = 1.0 + min(vGlow, 0.0);
      vec3 day = diffuseShaded(az, lamp);
      vec3 through = clearThrough(own, vLocal, vec3(dot(n, ax), dot(n, ay), dot(n, az)), vec3(dot(V, ax), dot(V, ay), dot(V, az)),
                                  vec3(dot(uKeyDir, ax), dot(uKeyDir, ay), dot(uKeyDir, az)), uGround.rgb, day, lamp, pxW);
      col = mix(col, (albedo * kd + albedo * albedo * kb) * CLEAR_BODY + through, seen);
    }
  }
#endif
  col += ks + albedo * uGlow;
#ifdef IN_AIR
  // In the air (fx.ts) nothing touches it, so it has no foot in the shade: its under side is only turned away from the lamp and the room,
  // and has the colour of the glaze thrown up at it instead; and what shines on its far side comes through a little.
  vec3 upN = normalize(vUp);
  float top = 0.5 + 0.5 * dot(n, upN);
  col = (col - ks) * mix(AIR_UNDER, 1.0, top) + ks;
  col += albedo * uGround.rgb * diffuseLight(upN) * (0.3 * (1.0 - top)) + albedo * albedo * uKeyCol * (AIR_THROUGH * max(-dot(n, uKeyDir), 0.0));
#endif
#ifdef CANDY
  col += candyFizz(n, gi);
#endif
  col *= shadeAt(vWorld);
  // a colour wave passing over (glsl.ts SHEEN): the same light as on the glaze about it
  col += vSheen;
  // a straggler lit from within: not shaded, as it gives light, and a little warmer
  col = mix(col, albedo * 1.1 + uStragglerCol * 0.3, max(vGlow, 0.0) * uStraggler.x);
  // in the Fan Remote's swath: lit toward white, as the glaze under it is (donut.ts)
  col = mix(col, vec3(1.0, 0.94, 0.84), vGust * 0.85);
#ifndef IN_AIR
  // the tool's ring where it runs over pieces: the same rim as on the glaze between them
  if (uRimAt.w > 0.0) {
    float rl = length(vWorld - uRimAt.xyz);
    if (abs(rl - uRimAt.w) < 0.06) col = rim(col, rl - uRimAt.w, vec2(0.0), vec2(0.0), 0.002 * length(uCamPos - vWorld), 0.8);
  }
#endif
  col = applyFog(col, length(uCamPos - vWorld));
  col = mix(col, uFlat.rgb, uFlat.a);
  fragColor = finalize(col);
}
`;

interface Draw {
  mesh: Mesh;
  geo: InstancedBufferGeometry;
  attr: InstancedBufferAttribute;
  data: Uint32Array;
  count: number;
  chunk: number;
  /** The model (bits 0 to 3), the level of detail (4 to 7) and the group within the chunk (from 8). */
  key: number;
}

const lodOf = (key: number): number => (key >> 4) & 15;
/** The key of what draws tile (ti, tj)'s pieces of a model at a level of detail. */
function drawKey(ti: number, tj: number, lod: number, asset: number): number {
  const g = GROUP[lod];
  const at = Math.floor((tj % CHUNK) / g) * (CHUNK / g) + Math.floor((ti % CHUNK) / g);
  return (at << 8) | (lod << 4) | asset;
}

export interface ToppingAssets {
  /** The models of pieces lying on the glaze, closest first. */
  lods: BufferGeometry[];
  /** The closest model all round, for a piece in the air. */
  whole: BufferGeometry;
  material: RawShaderMaterial;
  uniforms: Record<string, IUniform>;
}

/** Popping candy's model and material, after the ten toppings' in the list of assets. */
export const CANDY_ASSET = TOPPINGS.length;

/** The model a piece is drawn with: popping candy's for a candy cell's candy slot, else its zone's topping. */
export function pieceAsset(world: World, cell: number, slot: number): number {
  if (isCandyCell(world, cell) && candySlot(world, cell) === slot) return CANDY_ASSET;
  return ZONES[world.tileZone[tileOfCell(cell)] - 1].topping;
}

/**
 * Geometry and material for each topping, and then popping candy's
 * (CANDY_ASSET), shared by the field, the highlight and the flying pieces.
 */
export function makeToppingAssets(shared: Record<string, IUniform>, hdr: boolean): ToppingAssets[] {
  const assets = TOPPINGS.map((tp) => toppingAssets(tp, shared, hdr));
  assets.push(makeCandyAsset(shared, hdr));
  return assets;
}

/** The same for another plate's kinds. What it has in common with the donut (popping candy, and the models of gold leaf) it shares with it. */
export function makePlateAssets(toppings: readonly ToppingDef[], shared: Record<string, IUniform>, hdr: boolean, donut: readonly ToppingAssets[]): ToppingAssets[] {
  const assets = toppings.map((tp, i) => toppingAssets(tp, shared, hdr, tp.shape === TOPPINGS[i].shape ? donut[i] : undefined));
  assets.push(donut[CANDY_ASSET]);
  return assets;
}

/** The shapes the donut has none of: their shaders are the bagel's. */
const DONUT_SHAPES: ReadonlySet<ToppingShape> = new Set(TOPPINGS.map((tp) => tp.shape));

/** The skins of the bagel's balls (field.ts, SKIN_GLSL; uSkin and uHilum), and how rough each colour's is. */
const SKINS: Partial<Record<ToppingShape, { skin: readonly [number, number, number, number]; hilum: number; rough: readonly number[] }>> = {
  bean: { skin: [19, 0.35, 0.022, 0.55], hilum: 1, rough: [0.8, 1, 1, 1, 1.15] },
  // (white pepper has lost its skin; pink pepper's is thin as paper)
  corn: { skin: [11.5, 1.5, 0.045, 0.85], hilum: 0, rough: [0.3, 0.5, 1.2] },
};

/** The models of a kind, or of one of its levels of detail, as one: where each colour has its own, side by side in it (MODEL_GLSL). */
function inOne(tp: ToppingDef, make: (which: number) => BufferGeometry): BufferGeometry {
  const geo = make(0);
  for (let i = 1; i < modelsOf(tp); i++) {
    const g = make(i);
    geo.setAttribute(`position${i}`, g.getAttribute('position'));
    geo.setAttribute(`normal${i}`, g.getAttribute('normal'));
  }
  return mergeVertices(geo, 1e-5);
}

/** The parts a model may have, in the order they are given to a draw. */
const MODEL_PARTS = ['position', 'normal', 'position1', 'normal1', 'position2', 'normal2'] as const;

/** Give a draw this model: all parts it has, and none that the last one had. */
export function wear(geo: BufferGeometry, model: BufferGeometry): void {
  for (let i = 0; i < MODEL_PARTS.length; i++) {
    const part = model.getAttribute(MODEL_PARTS[i]);
    if (part !== undefined) geo.setAttribute(MODEL_PARTS[i], part);
    else if (geo.hasAttribute(MODEL_PARTS[i])) geo.deleteAttribute(MODEL_PARTS[i]);
  }
  geo.setIndex(model.getIndex());
}

/** What of an asset's own shader (its `defines`) goes with its pieces wherever they are drawn. */
export function ownDefines(a: ToppingAssets): Record<string, number> {
  const out: Record<string, number> = {};
  for (const name of ['CANDY', 'BAGEL', 'KINDS_IN_ONE']) if (a.material.defines?.[name] !== undefined) out[name] = 1;
  return out;
}

/** One topping's; `like`: with the models of that one. */
function toppingAssets(tp: ToppingDef, shared: Record<string, IUniform>, hdr: boolean, like?: ToppingAssets): ToppingAssets {
  const lods: BufferGeometry[] = like ? like.lods : [];
  if (!like) for (let l = 0; l < LOD_COUNT; l++) lods.push(inOne(tp, (i) => buildSprinkleGeometry(tp, l, i)));
  const vars: Vector3[] = [];
  const pats: number[] = [];
  for (let i = 0; i < 6; i++) {
    vars.push(new Vector3(1, 1, 1));
    pats.push(0);
  }
  const uniforms: Record<string, IUniform> = {
    ...shared,
    uVar: { value: vars },
    uVarPattern: { value: pats },
    uVarCount: { value: tp.variants.length },
    uScale: { value: 1 },
    uLift: { value: 0 },
    uTop: { value: 0 },
    ...finishOf(tp.finish),
    uGround: { value: [...groundOf(tp), tp.finish.clear] },
    uFlat: { value: [0, 0, 0, 0] },
    uGlow: { value: 0 },
    uSize: { value: [tp.length, tp.thickness] },
    uSpan: { value: patternSpan(tp) },
    uBall: { value: ballOf(tp) },
    uVary: { value: VARY[tp.shape] ?? 0 },
  };
  const bagel = !DONUT_SHAPES.has(tp.shape);
  if (bagel) {
    const skin = SKINS[tp.shape];
    uniforms.uAxes = { value: new Vector3(...ballAxes(tp)) };
    uniforms.uSkin = { value: new Vector4(...(skin?.skin ?? [0, 0, 0, 1])) };
    uniforms.uHilum = { value: skin?.hilum ?? 0 };
    uniforms.uVarSkin = { value: Array.from({ length: 6 }, (_, i) => skin?.rough[i] ?? 0) };
  }
  const material = new RawShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms,
    side: isThinShape(tp.shape) ? DoubleSide : FrontSide,
    defines: { ...(hdr ? { HDR_TARGET: 1, HANDOVER: 1 } : { HANDOVER: 1 }), ...(bagel ? { BAGEL: 1 } : {}), ...(modelsOf(tp) > 1 ? { KINDS_IN_ONE: 1 } : {}) },
  });
  return { lods, whole: like ? like.whole : inOne(tp, (i) => wholeSprinkle(tp, i)), material, uniforms };
}

/** How much one piece is longer and narrower than another, by what they are: chopped, broken and torn things are no two alike. */
const VARY: Partial<Record<ToppingShape, number>> = { nut: 0.16, crystal: 0.16, curl: 0.2, leaf: 0.18, drop: 0.07, crescent: 0.08, scale: 0.18, ring: 0.05, seed: 0.06, slice: 0.14, block: 0.16 };

/** A finish as the shaders take it (glsl.ts, candyParts). */
export function finishOf(f: FinishDef): { uFinish: { value: Vector4 }; uFinish2: { value: Vector4 }; uFoot: { value: number } } {
  return { uFinish: { value: new Vector4(f.glint, f.sharp, f.sheen, f.room) }, uFinish2: { value: new Vector4(f.through, f.metal, f.pearl, f.tones) }, uFoot: { value: f.foot } };
}

function makeCandyAsset(shared: Record<string, IUniform>, hdr: boolean): ToppingAssets {
  const lods: BufferGeometry[] = [];
  for (let l = 0; l < LOD_COUNT; l++) lods.push(mergeVertices(buildCandyGeometry(l), 1e-5));
  const uniforms: Record<string, IUniform> = {
    ...shared,
    uVar: { value: Array.from({ length: 6 }, () => new Vector3(1, 1, 1)) },
    uVarPattern: { value: [0, 0, 0, 0, 0, 0] },
    uVarCount: { value: 1 },
    uScale: { value: 1 },
    uLift: { value: 0 },
    uTop: { value: 0 },
    ...finishOf(POPPING_CANDY.finish),
    uGround: { value: [0, 0, 0, 0] },
    uFlat: { value: [0, 0, 0, 0] },
    uGlow: { value: 0 },
    uSize: { value: [POPPING_CANDY.length, POPPING_CANDY.thickness] },
    uSpan: { value: POPPING_CANDY.length },
    uBall: { value: [0, 0] },
    uVary: { value: 0 },
    uCandy: { value: POPPING_CANDY.granules.map((h) => new Vector3(...sugared(linearRgb(h)))) },
    uFizz: { value: 1 },
  };
  const material = new RawShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms,
    side: FrontSide,
    defines: hdr ? { HDR_TARGET: 1, CANDY: 1, HANDOVER: 1 } : { CANDY: 1, HANDOVER: 1 },
  });
  return { lods, whole: lods[0], material, uniforms };
}

/** The fizz on popping candy: full, or gentler with reduced flashing. */
export function setCandyFizz(assets: ToppingAssets[], reduceFlashing: boolean): void {
  assets[CANDY_ASSET].uniforms.uFizz.value = reduceFlashing ? CANDY_FIZZ_CALM : CANDY_FIZZ;
}

/** How bright the fizz's glint is, normally and with reduced flashing (added linear light). */
export const CANDY_FIZZ = 1.4;
export const CANDY_FIZZ_CALM = 0.35;

/** The pieces' colours, a plate's: the display colours, or the colour-blind palette with (normally) its patterns. */
export function setToppingColours(assets: ToppingAssets[], toppings: readonly ToppingDef[], colourBlind: boolean, patterns = colourBlind): void {
  toppings.forEach((tp, i) => {
    const vars = assets[i].uniforms.uVar.value as Vector3[];
    const pats = assets[i].uniforms.uVarPattern.value as number[];
    tp.variants.forEach((v, k) => {
      const c = sugared(linearRgb(colourBlind ? v.safeColor : v.color));
      vars[k].set(c[0], c[1], c[2]);
      pats[k] = patterns ? v.pattern : 0;
    });
  });
}

export class SprinkleField {
  readonly group = new Group();
  /** Level of detail of each tile, or -1 when it is not drawn as geometry. */
  readonly tileLod = new Int8Array(TILES).fill(-1);
  /** Totals for the performance overlay and the tests. */
  instances = 0;
  draws = 0;
  rebuilds = 0;
  /** Where the field is centred now (surface u, v): the hand-over band is measured from here (uFieldAt). */
  atU = 0;
  atV = 0;

  private q: FieldQuality;
  private assets: ToppingAssets[];
  private readonly tex: WorldTextures;
  private readonly active = new Int32Array(4096);
  private nActive = 0;
  private readonly chunkDraws: (Draw[] | undefined)[] = Array.from({ length: CHUNKS });
  private readonly chunkDirty = new Uint8Array(CHUNKS);
  private readonly dirtyList = new Int32Array(CHUNKS);
  private nDirty = 0;
  /** Draws not in use, by the tiles a side they have room for. */
  private readonly pool: Record<(typeof GROUP)[number], Draw[]> = { 1: [], 2: [] };
  private lastU = 1e9;
  private lastV = 1e9;
  /** Where the eye was when the levels of detail were last given out. */
  private lastEye = 1e9;
  private lastEyeV = 1e9;
  private lastOver = 0;
  private readonly tmp = new Float64Array(3);

  constructor(assets: ToppingAssets[], tex: WorldTextures, quality: FieldQuality) {
    this.assets = assets;
    this.tex = tex;
    this.q = quality;
    this.group.matrixAutoUpdate = false;
  }

  setQuality(q: FieldQuality): void {
    this.q = q;
    this.lastU = 1e9;
  }

  /** Another plate's pieces are drawn from now on (nothing is drawn yet: reset). */
  serve(assets: ToppingAssets[]): void {
    this.reset();
    this.assets = assets;
  }

  /** Forget everything (new world, restored context). */
  reset(): void {
    for (let i = 0; i < this.nActive; i++) {
      const t = this.active[i];
      this.tileLod[t] = -1;
      this.tex.setInstanced(t, false);
    }
    this.nActive = 0;
    for (let c = 0; c < CHUNKS; c++) {
      const list = this.chunkDraws[c];
      if (list) {
        for (const d of list) this.release(d);
        this.chunkDraws[c] = undefined;
      }
    }
    this.chunkDirty.fill(0);
    this.nDirty = 0;
    this.lastU = 1e9;
    this.instances = 0;
    this.draws = 0;
  }

  /** Level of detail by the distance to a tile's centre (tileDist). */
  private lodFor(d: number): number {
    const q = this.q;
    return d < q.lod0 ? 0 : d < q.lod1 ? 1 : 2;
  }

  /** The hand-over band, for the shaders: where it starts, metres... */
  get bandFrom(): number {
    return Math.max(0, this.q.radius - this.q.fade);
  }

  /** ... and where it ends. */
  get bandTo(): number {
    return this.q.radius;
  }

  private markChunk(tile: number): void {
    const c = ((tile >>> TU_SHIFT) >> 2) * CU + ((tile & (TU - 1)) >> 2);
    if (this.chunkDirty[c] === 0) {
      this.chunkDirty[c] = 1;
      this.dirtyList[this.nDirty++] = c;
    }
  }

  private setLod(tile: number, lod: number): void {
    this.tileLod[tile] = lod;
    this.tex.setInstanced(tile, lod >= 0);
    this.markChunk(tile);
  }

  /**
   * Bring the field up to date: tiles change level as the camera moves, and
   * tiles the simulation changed are rebuilt. Call before WorldTextures.sync.
   * `camU`, `camV` is the field's middle, where the player stands. The eye is
   * over it but behind the Glazier: `eyeU`, `eyeV` is where, and `over` the
   * square of its height less the square of a standing player's, m^2.
   */
  update(sim: Sim, camU: number, camV: number, eyeU: number, eyeV: number, over: number): void {
    const q = this.q;
    const tileLod = this.tileLod;
    this.atU = camU;
    this.atV = camV;
    const reach = q.radius + REACH_SPARE;
    const du0 = wrapPi(camU - this.lastU);
    const moved = Math.abs(du0) * ringAt(camV) + Math.abs(camV - this.lastV) * R_TUBE;
    const turned = Math.abs(wrapPi(eyeU - this.lastEye)) * ringAt(eyeV) + Math.abs(eyeV - this.lastEyeV) * R_TUBE;
    if (moved > 0.2 || turned > 0.2 || Math.abs(over - this.lastOver) > 0.5) {
      this.lastU = camU;
      this.lastV = camV;
      this.lastEye = eyeU;
      this.lastEyeV = eyeV;
      this.lastOver = over;
      // 1. tiles already drawn: change level, or leave once wholly out of reach
      let n = 0;
      for (let i = 0; i < this.nActive; i++) {
        const t = this.active[i];
        if (this.tileNear(t, camU, camV) >= reach + HYST) {
          this.setLod(t, -1);
          continue;
        }
        const d = this.tileDist(t, eyeU, eyeV, over);
        const cur = tileLod[t];
        if (!(this.lodFor(d - HYST) <= cur && cur <= this.lodFor(d + HYST))) this.setLod(t, this.lodFor(d));
        this.active[n++] = t;
      }
      this.nActive = n;
      // 2. tiles coming into reach: any part of them
      const tj0 = Math.floor((camV + V_MAX) / (DV * 8));
      const nv = Math.ceil(reach / (R_TUBE * DV * 8)) + 1;
      for (let j = tj0 - nv; j <= tj0 + nv; j++) {
        if (j < 0 || j >= TV) continue;
        const v = -V_MAX + (j * 8 + 4) * DV;
        const tileW = ringAt(v) * DU * 8;
        const nu = Math.ceil(reach / tileW) + 1;
        const ti0 = Math.floor(camU / (DU * 8));
        for (let di = -nu; di <= nu; di++) {
          const i = (ti0 + di) & (TU - 1);
          const t = (j << TU_SHIFT) | i;
          if (tileLod[t] >= 0) continue;
          if (this.tileNear(t, camU, camV) >= reach || this.nActive >= this.active.length) continue;
          this.setLod(t, this.lodFor(this.tileDist(t, eyeU, eyeV, over) + HYST));
          this.active[this.nActive++] = t;
        }
      }
    }
    // 3. tiles the simulation changed
    const dirty = sim.dirty;
    for (let i = 0; i < dirty.n; i++) {
      const t = dirty.list[i];
      if (tileLod[t] >= 0) this.markChunk(t);
    }
    // 4. rebuild what changed
    for (let i = 0; i < this.nDirty; i++) {
      const c = this.dirtyList[i];
      this.chunkDirty[c] = 0;
      this.rebuildChunk(sim, c);
    }
    this.nDirty = 0;
  }

  /** Metres from where a player would stand whose eye is as far from the tile's centre as this one. */
  private tileDist(tile: number, eyeU: number, eyeV: number, over: number): number {
    const v = -V_MAX + ((tile >>> TU_SHIFT) * 8 + 4) * DV;
    const u = ((tile & (TU - 1)) * 8 + 4) * DU;
    const dx = wrapPi(u - eyeU) * ringAt(0.5 * (v + eyeV));
    const dy = (v - eyeV) * R_TUBE;
    return Math.sqrt(Math.max(0, dx * dx + dy * dy + over));
  }

  /** Metres to the nearest point of a tile, measured as the shaders measure (FIELD_FADE). */
  private tileNear(tile: number, camU: number, camV: number): number {
    const vc = -V_MAX + ((tile >>> TU_SHIFT) * 8 + 4) * DV;
    const uc = ((tile & (TU - 1)) * 8 + 4) * DU;
    const du = Math.max(0, Math.abs(wrapPi(uc - camU)) - 4 * DU);
    const dvs = vc - camV;
    const dv = Math.max(0, Math.abs(dvs) - 4 * DV);
    const vn = camV + Math.sign(dvs) * dv;
    const dx = du * ringAt(0.5 * (vn + camV));
    const dy = dv * R_TUBE;
    return Math.sqrt(dx * dx + dy * dy);
  }

  private acquire(chunk: number, key: number): Draw {
    const lod = lodOf(key);
    const group = GROUP[lod];
    let d = this.pool[group].pop();
    if (!d) {
      const data = new Uint32Array(capacityOf(group));
      const attr = new InstancedBufferAttribute(data, 1);
      attr.setUsage(DynamicDrawUsage);
      const geo = new InstancedBufferGeometry();
      geo.setAttribute('aSlot', attr);
      const mesh = new Mesh(geo, this.assets[0].material);
      mesh.matrixAutoUpdate = false;
      mesh.renderOrder = 2;
      geo.boundingSphere = new Sphere(new Vector3(), 8);
      d = { mesh, geo, attr, data, count: 0, chunk: -1, key: -1 };
    }
    const topping = key & 15;
    const base = this.assets[topping].lods[lod];
    wear(d.geo, base);
    d.mesh.material = this.assets[topping].material;
    d.chunk = chunk;
    d.key = key;
    d.count = 0;
    // Bounding sphere of the group, for view culling.
    const at = key >> 8;
    const across = CHUNK / group;
    const u = ((chunk % CU) * CHUNK + ((at % across) + 0.5) * group) * 8 * DU;
    const v = -V_MAX + (Math.floor(chunk / CU) * CHUNK + (Math.floor(at / across) + 0.5) * group) * 8 * DV;
    surfacePoint(u, v, 0, this.tmp);
    const halfW = ringAt(v) * DU * 4 * group;
    const halfH = R_TUBE * DV * 4 * group;
    d.geo.boundingSphere!.center.set(this.tmp[0], this.tmp[1], this.tmp[2]);
    d.geo.boundingSphere!.radius = Math.sqrt(halfW * halfW + halfH * halfH) + 0.5;
    this.group.add(d.mesh);
    return d;
  }

  /** The chunk's draw for this group, level of detail and model, taken from the pool the first time. */
  private drawFor(list: Draw[], chunk: number, key: number): Draw {
    for (const x of list) if (x.key === key) return x;
    const d = this.acquire(chunk, key);
    list.push(d);
    return d;
  }

  private release(d: Draw): void {
    this.group.remove(d.mesh);
    this.instances -= d.count;
    d.count = 0;
    d.geo.instanceCount = 0;
    this.pool[GROUP[lodOf(d.key)]].push(d);
  }

  private rebuildChunk(sim: Sim, c: number): void {
    this.rebuilds++;
    const w = sim.world;
    const rem = sim.s.rem;
    let list = this.chunkDraws[c];
    if (list) for (const d of list) {
      this.instances -= d.count;
      d.count = 0;
    }
    const cj = Math.floor(c / CU);
    const ci = c % CU;
    for (let tj = cj * CHUNK; tj < cj * CHUNK + CHUNK; tj++) {
      for (let ti = ci * CHUNK; ti < ci * CHUNK + CHUNK; ti++) {
        const t = (tj << TU_SHIFT) | ti;
        const lod = this.tileLod[t];
        if (lod < 0) continue;
        const zone = w.tileZone[t];
        const key = drawKey(ti, tj, lod, ZONES[zone - 1].topping);
        if (!list) this.chunkDraws[c] = list = [];
        const d = this.drawFor(list, c, key);
        const data = d.data;
        let n = d.count;
        // popping candy runs through the toppings from its first zone on: its pieces go in their own draw
        const veins = zone >= WORLD_GEN.candyFirstZone;
        let dc: Draw | null = null;
        for (let row = tj * 8; row < tj * 8 + 8; row++) {
          const base = (row << GU_SHIFT) | (ti * 8);
          for (let k = 0; k < 8; k++) {
            const cell = base + k;
            let m = rem[cell];
            if (veins && m !== 0 && isCandyCell(w, cell)) {
              const cs = candySlot(w, cell);
              if ((m >> cs) & 1) {
                m &= ~(1 << cs);
                dc ??= this.drawFor(list, c, drawKey(ti, tj, lod, CANDY_ASSET));
                dc.data[dc.count++] = (cell << 4) | cs;
              }
            }
            while (m !== 0) {
              const bit = m & -m;
              m ^= bit;
              data[n++] = (cell << 4) | (31 - Math.clz32(bit));
            }
          }
        }
        d.count = n;
      }
    }
    if (!list) return;
    let keep = 0;
    for (const d of list) {
      if (d.count === 0) {
        this.release(d);
        continue;
      }
      d.geo.instanceCount = d.count;
      d.attr.clearUpdateRanges();
      d.attr.addUpdateRange(0, d.count);
      d.attr.needsUpdate = true;
      this.instances += d.count;
      list[keep++] = d;
    }
    list.length = keep;
    if (keep === 0) this.chunkDraws[c] = undefined;
    this.draws = this.group.children.length;
  }

  /** Pieces drawn as popping candy right now (tests). */
  candyDrawn(): number {
    let n = 0;
    for (const list of this.chunkDraws) if (list) for (const d of list) if ((d.key & 15) === CANDY_ASSET) n += d.count;
    return n;
  }

  /** The instance ids currently drawn for a tile's cells, for the honesty test. */
  drawnIds(tile: number): number[] {
    const c = ((tile >>> TU_SHIFT) >> 2) * CU + ((tile & (TU - 1)) >> 2);
    const out: number[] = [];
    const list = this.chunkDraws[c];
    if (!list) return out;
    const tj = tile >>> TU_SHIFT;
    const ti = tile & (TU - 1);
    for (const d of list) {
      for (let i = 0; i < d.count; i++) {
        const cell = d.data[i] >>> 4;
        if ((cell >>> GU_SHIFT) >> 3 === tj && (cell & 4095) >> 3 === ti) out.push(d.data[i]);
      }
    }
    return out;
  }
}

/** The outline and glow around the sprinkle the tweezers will take next. */
interface Shell {
  mesh: Mesh;
  glow: Mesh;
  geo: InstancedBufferGeometry;
  attr: InstancedBufferAttribute;
  uniformsShell: Record<string, IUniform>;
  uniformsGlow: Record<string, IUniform>;
}

export class Highlight {
  readonly group = new Group();
  /** An outline for each kind of piece on screen, and those of every kind that has been. */
  private shells: Shell[] = [];
  private readonly made = new Map<ToppingAssets, Shell>();
  private current = -1;
  private readonly hdr: boolean;

  constructor(assets: ToppingAssets[], hdr: boolean) {
    this.group.matrixAutoUpdate = false;
    this.hdr = hdr;
    this.serve(assets);
  }

  /** Outline these kinds of piece from here on: another plate is on screen. */
  serve(assets: ToppingAssets[]): void {
    this.set(0, [], 0, 0, false);
    const hdr = this.hdr;
    this.shells = assets.map((a) => {
      const its = this.made.get(a);
      if (its !== undefined) return its;
      const data = new Uint32Array(8);
      const attr = new InstancedBufferAttribute(data, 1);
      attr.setUsage(DynamicDrawUsage);
      const geo = new InstancedBufferGeometry();
      geo.setAttribute('aSlot', attr);
      wear(geo, a.whole);
      geo.instanceCount = 0;
      const mk = (over: Record<string, IUniform>, side: typeof BackSide | typeof FrontSide | typeof DoubleSide): { mesh: Mesh; uniforms: Record<string, IUniform> } => {
        // (the model all round, not a ball's near half)
        const uniforms = { ...a.uniforms, uBall: { value: [0, 0] }, uTop: { value: 4 }, ...over };
        const mat = new RawShaderMaterial({
          glslVersion: GLSL3,
          vertexShader: VERT,
          fragmentShader: FRAG,
          uniforms,
          side,
          // popping candy's outline is its own model's, coloured by its own shader; the piece outlined is
          // always whole (no hand-over)
          defines: { ...ownDefines(a), ...(hdr ? { HDR_TARGET: 1 } : {}) },
        });
        const mesh = new Mesh(geo, mat);
        mesh.frustumCulled = false;
        mesh.matrixAutoUpdate = false;
        mesh.visible = false;
        return { mesh, uniforms };
      };
      // An inverted hull makes the outline; a slightly lifted, brighter copy sits inside it.
      const shell = mk({ uScale: { value: 1.32 }, uLift: { value: -0.002 }, uFlat: { value: [1, 1, 1, 1] } }, BackSide);
      const glow = mk({ uScale: { value: 1.06 }, uLift: { value: 0.004 }, uGlow: { value: 0.35 } }, a.material.side as typeof FrontSide);
      shell.mesh.renderOrder = 3;
      glow.mesh.renderOrder = 4;
      this.group.add(shell.mesh, glow.mesh);
      const one: Shell = { mesh: shell.mesh, glow: glow.mesh, geo, attr, uniformsShell: shell.uniforms, uniformsGlow: glow.uniforms };
      this.made.set(a, one);
      return one;
    });
  }

  /** Show the outline on these sprinkles (all drawn with one model: a topping, or popping candy), or hide it when n is 0. */
  set(topping: number, ids: ArrayLike<number>, n: number, pulse: number, highContrast: boolean): void {
    if (this.current >= 0 && (this.current !== topping || n === 0)) {
      this.shells[this.current].mesh.visible = false;
      this.shells[this.current].glow.visible = false;
      this.current = -1;
    }
    if (n === 0) return;
    const s = this.shells[topping];
    const data = s.attr.array as Uint32Array;
    let changed = s.geo.instanceCount !== n;
    for (let i = 0; i < n && i < 8; i++) {
      if (data[i] !== ids[i]) {
        data[i] = ids[i];
        changed = true;
      }
    }
    if (changed) {
      s.geo.instanceCount = Math.min(n, 8);
      s.attr.needsUpdate = true;
    }
    s.uniformsShell.uScale.value = 1.3 + pulse * 0.25;
    const flat = s.uniformsShell.uFlat.value as number[];
    flat[0] = 1;
    flat[1] = highContrast ? 1 : 0.97;
    flat[2] = highContrast ? 0 : 0.86;
    s.uniformsGlow.uGlow.value = 0.3 + pulse * 0.5;
    s.mesh.visible = true;
    s.glow.visible = true;
    this.current = topping;
  }
}
