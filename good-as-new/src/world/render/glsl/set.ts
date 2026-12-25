/** The programs of the set material and of the small ones beside it. */
import { LIGHT } from './light.ts';
import { PLACED, SCENE, VOLUME_VERTEX } from './scene.ts';
import { SURFACE, TINT } from './surface.ts';

const VARYINGS = /* glsl */ `
varying vec3 vPos;
varying vec4 vNormalIn;     // normal, and how far inside the room
varying vec2 vUv;
varying vec4 vTint;         // colour, shine
varying vec4 vMask;         // open, bare, dirt, oil
#ifdef LIGHTMAP
  varying vec2 vLightUv;
#endif
#ifdef GRIME_MAP
  varying vec2 vGrimeUv;
#endif
flat varying ivec2 vCraft;  // index, flags
`;

export const SET_VERTEX = /* glsl */ `
${SCENE}
${TINT}
${VOLUME_VERTEX}
${PLACED}
attribute vec4 mat;
attribute vec4 mask;
#if defined(LIGHTMAP) || defined(GRIME_MAP)
  attribute vec2 uv1;
#endif
#ifdef USE_INSTANCING
  attribute float scheme;
#else
  uniform float uScheme;
#endif
${VARYINGS}
varying vec4 vRed;
varying vec4 vGreen;
varying vec4 vBlue;

void main() {
  vec3 n;
  placed(vPos, n);
  // Asked a step ahead of the surface: the two faces of a wall belong to different places.
  float inside = insideRoom(vPos + n * uFade * 0.5);
  vNormalIn = vec4(n, inside);
  vUv = uv;
  #ifdef LIGHTMAP
    vLightUv = uv1;
  #endif
  #ifdef GRIME_MAP
    vGrimeUv = uv1;
  #endif
  #ifdef USE_INSTANCING
    float own = scheme;
  #else
    float own = uScheme;
  #endif
  vTint = vec4(tintOf(mat.y, own), (mat.z - 128.0) / 127.0);
  vMask = mask;
  vCraft = ivec2(int(mat.x + 0.5), int(mat.w + 0.5));
  // A step away from the surface, or things against a wall would read the inside of the wall.
  gatherLight(vPos + n * 0.07, inside, vRed, vGreen, vBlue);
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
}
`;

/** Pieces of a look, ready to paste. */
export interface LookCode {
  surface: string;
  shade: string;
}

export const DEFAULT_SURFACE = 'void lookSurface(inout Surface s) {}';
export const DEFAULT_SHADE = 'vec3 lookShade(Surface s) { return photographed(s); }';

const OUTPUT = /* glsl */ `
uniform float uExposure;
uniform float uSqueeze;
layout(location = 0) out vec4 oColour;
#ifdef OUTLINES
  layout(location = 1) out vec4 oShape;   // normal as seen by the camera, palette number of a line
#endif

/**
 * Bright values are squeezed before the samples of a pixel are averaged, otherwise the edge of a
 * dark thing before the bright door would be a staircase. The lens undoes it.
 */
vec3 squeezed(vec3 light) {
  // In this order a value that is no number becomes black. One such pixel would fill a whole circle
  // of the out-of-focus background.
  vec3 c = min(max(vec3(0.0), light * uExposure), vec3(3e4));
  return c / (1.0 + most(c) * uSqueeze);
}
`;

const HEAD = /* glsl */ `
precision highp sampler2DArray;
${SCENE}
${VARYINGS}
${TINT}
${SURFACE}
${LIGHT}
${OUTPUT}

#ifdef GRIME_MAP
  uniform mediump sampler2D uGrimeMap;
#endif

vec4 grimeHere() {
  #ifdef GRIME_MAP
    return clamp(uGrime + texture(uGrimeMap, vGrimeUv), 0.0, 1.0);
  #else
    return uGrime;
  #endif
}

vec3 plainNormal() {
  vec3 n = normalize(vNormalIn.xyz);
  return gl_FrontFacing ? n : -n;
}

void writeShape(vec3 n, float number) {
  #ifdef OUTLINES
    oShape = vec4(normalize(mat3(viewMatrix) * n) * 0.5 + 0.5, number / 255.0);
  #endif
}
`;

export const setFragment = (look: LookCode): string => /* glsl */ `
${HEAD}
${look.surface}
${look.shade}
void main() {
  vec3 eye = normalize(cameraPosition - vPos);
  Surface s = readSurface(vPos, eye, plainNormal(), vUv, vTint.rgb, vTint.a, vMask, grimeHere(), vCraft.x, vCraft.y, vNormalIn.w);
  lookSurface(s);
  oColour = vec4(squeezed(throughAir(lookShade(s), vPos, s.inside)), 1.0);
  writeShape(s.normal, float(vCraft.x) + 1.0);
}
`;

/** Tulle: a net of threads, so fine that from two steps away one only sees that something is white. Bound where `bare` is. */
export const netFragment = (look: LookCode): string => /* glsl */ `
${HEAD}
uniform float uNet;        // how much of it is thread, seen straight on
${look.surface}
${look.shade}
void main() {
  vec3 eye = normalize(cameraPosition - vPos), plain = plainNormal();
  Surface s = readSurface(vPos, eye, plain, vUv, vTint.rgb, vTint.a, vec4(vMask.x, 0.0, vMask.zw), uGrime, vCraft.x, vCraft.y, vNormalIn.w);
  lookSurface(s);
  // Two sets of threads that cross, every 3.6 mm. Where a pixel holds several of them it holds their mean.
  vec2 at = vec2(vUv.x + vUv.y, vUv.x - vUv.y) / 0.0036, wide = max(fwidth(at), 1e-4);
  vec2 thread = smoothstep(0.5 - uNet * 0.5 - wide * 0.7, vec2(0.5), abs(fract(at) - 0.5));
  float cover = mix(max(thread.x, thread.y) * 0.9 + uNet * 0.12, uNet, smoothstep(0.25, 0.7, max(wide.x, wide.y)));
  // Seen along the cloth there is more of it in the way.
  cover = 1.0 - pow(1.0 - min(cover, 0.95), 1.0 / max(abs(dot(plain, eye)), 0.22));
  cover = max(cover, smoothstep(0.5, 0.9, vMask.y) * 0.93);
  oColour = vec4(squeezed(throughAir(lookShade(s), vPos, s.inside)) * cover, cover);
  writeShape(s.normal, 252.0);
}
`;

/** Glass is drawn over what is behind it: `ONE, ONE_MINUS_SRC_ALPHA`. */
export const glassFragment = (look: LookCode): string => /* glsl */ `
${HEAD}
uniform float uGlass;      // how much its colour dyes what is behind
uniform float uClean;      // 0 a film of dust and rag marks, 1 clean
${look.surface}
void main() {
  vec3 eye = normalize(cameraPosition - vPos);
  vec3 plain = plainNormal();
  Surface s = readSurface(vPos, eye, plain, vUv, vTint.rgb, vTint.a, vMask, uGrime, vCraft.x, vCraft.y, vNormalIn.w);
  lookSurface(s);
  vec3 n = s.coatNormal;
  float f = 0.04 + 0.96 * s.graze * fresnel(max(dot(n, eye), 0.0));
  f = min(1.0, f * 1.9);   // front and back of the pane
  vec3 light = surroundings(vPos, reflect(-eye, n), 0.02, s.inside) * f;
  float freely;
  vec3 baked = bakedLight(s, freely);
  vec4 marks = texture(uCraft, vec3(vUv * 1.4, uGrimeLayer));
  float film = (1.0 - uClean) * clamp(0.12 + marks.r * 0.35 + marks.b * 0.5 * smoothstep(0.35, 0.8, marks.a), 0.0, 1.0);
  film = max(film, vMask.z * (0.4 + 0.6 * marks.a));
  Lit sum = Lit(baked, vec3(0.0));
  s.rough = 0.9;
  s.coat = 1.0;
  addLight(sum, s, uSunTo, uSunColour, sunlit(vPos, plain, s.inside));
  vec3 to;
  float distance;
  vec3 lamp = lampLight(vPos, to, distance);
  if (most(lamp) > 0.0005) addLight(sum, s, to, lamp, lamplit(vPos, plain, to, distance));
  light += sum.shine;
  light += sum.body * uDust * film * 0.7;
  float body = clamp(max(film * 0.55, uGlass * (1.0 - lum(vTint.rgb) * 0.6)), 0.0, 1.0);
  light += sum.body * vTint.rgb * uGlass * 0.12;
  float cover = clamp(f + body * (1.0 - f), 0.0, 1.0);
  oColour = vec4(squeezed(light), cover);
  writeShape(n, 250.0);
}
`;

/** Water, oil, tea, coolant: depth is in mask.x, 0 at the rim and 1 a hand deep. */
export const liquidFragment = (look: LookCode): string => /* glsl */ `
${HEAD}
uniform float uMurk;       // light lost per hand of depth
uniform float uStir;       // height of the ripples
uniform float uDye;        // how much of the light from all around its colour gives back
${look.surface}
${look.shade}
float skinOf(vec2 p) { return texture(uCraft, vec3(p, uGrimeLayer)).r; }
void main() {
  vec3 eye = normalize(cameraPosition - vPos);
  vec3 plain = plainNormal();
  vec2 p = vPos.xz * 7.0;
  vec4 a = texture(uCraft, vec3(p * 0.21 + vec2(uClock * 0.021, uClock * 0.013), uGrimeLayer));
  vec4 b = texture(uCraft, vec3(p.yx * 0.17 - vec2(uClock * 0.017, -uClock * 0.019), uGrimeLayer));
  vec2 wave = vec2(a.r - b.r, b.w - a.w) * uStir * plain.y;
  vec3 n = normalize(plain + vec3(wave.x, 0.0, wave.y));
  // Water on something upright runs. A leak is found because it glitters, so its skin is never
  // still: beads that slide down, a new picture twelve times a second like all that moves.
  float steep = 1.0 - smoothstep(0.35, 0.75, abs(plain.y)), sparks = 0.0;
  if (steep > 0.0) {
    vec3 side = normalize(cross(plain, vec3(0.0, 1.0, 0.0)) + vec3(1e-4, 0.0, 0.0)), up = cross(side, plain);
    // Along the wall, not along the skin: its normal turns with every bulge and would tear the picture.
    vec2 down = vec2(abs(plain.x) > abs(plain.z) ? vPos.z : vPos.x, vPos.y + floor(uClock * 12.0) / 12.0 * 0.11), q = down * vec2(5.0, 2.6);
    float h = skinOf(q);
    n = normalize(n + (side * (h - skinOf(q + vec2(0.012, 0.0))) + up * (h - skinOf(q + vec2(0.0, 0.012)))) * 1.6 * steep);
    // A bead in every third field of 7 by 13 mm.
    vec2 field = down / vec2(0.007, 0.013), of = floor(field);
    vec3 luck = fract(sin(vec3(dot(of, vec2(12.99, 78.23)), dot(of, vec2(39.35, 11.14)), dot(of, vec2(73.16, 52.24)))) * 43758.5);
    vec2 bead = (fract(field) - 0.25 - luck.xy * 0.5) * vec2(1.0, 1.86);
    sparks = steep * step(0.66, luck.z) * smoothstep(0.24, 0.10, length(bead)) * smoothstep(0.9, 0.4, fwidth(field.x));
  }
  Surface s = readSurface(vPos, eye, n, vUv, vTint.rgb, vTint.a, vec4(1.0, 0.0, 0.0, 0.0), vec4(0.0), vCraft.x, vCraft.y, vNormalIn.w);
  lookSurface(s);
  float nv = max(dot(n, eye), 0.05);
  float murk = 1.0 - exp(-uMurk * vMask.x / (0.35 + 0.65 * nv));
  float f = 0.04 + 0.96 * fresnel(nv);
  s.coat = 1.0;
  s.metal = 0.0;
  s.deep = 0.0;
  s.coatNormal = s.normal = n;
  s.coatRough = 0.03;
  s.colour = vTint.rgb * murk * (1.0 - f);
  // Coolant is dyed so that a leak is found: it collects light from all sides and shines with it,
  // also where the block behind it lies in shadow.
  vec3 level = vec3(vRed.w, vGreen.w, vBlue.w);
  vec3 dyed = vTint.rgb * murk * uDye * level + sparks * level * 2.2;
  oColour = vec4(squeezed(lookShade(s) + dyed), clamp(f + murk * (1.0 - f), 0.0, 1.0));
  writeShape(n, 251.0);
}
`;

/** Stains, letters, patches of paint: a grey picture says how thickly the craft lies there. */
export const decalFragment = (look: LookCode): string => /* glsl */ `
${HEAD}
uniform sampler2D uInk;
uniform vec4 uInkPart;     // offset and size of its place in the picture
uniform float uFading;     // 0 new, 1 nearly gone
varying vec2 vInkUv;
${look.surface}
${look.shade}
void main() {
  vec2 at = uInkPart.xy + clamp(vInkUv, 0.0, 1.0) * uInkPart.zw;
  float thick = texture(uInk, at).r;
  float worn = texture(uCraft, vec3(vUv * 2.3, uGrimeLayer)).b;
  float cover = thick * smoothstep(uFading - 0.35, uFading + 0.05, thick + (0.5 - worn) * 0.6 + 0.3 - uFading * 0.3);
  if (cover < 0.004) discard;
  vec3 eye = normalize(cameraPosition - vPos);
  Surface s = readSurface(vPos, eye, plainNormal(), vUv, vTint.rgb, vTint.a, vMask, uGrime, vCraft.x, vCraft.y, vNormalIn.w);
  lookSurface(s);
  oColour = vec4(squeezed(throughAir(lookShade(s), vPos, s.inside)) * cover, cover);
  #ifdef OUTLINES
    oShape = vec4(0.0);   // blended, so this keeps what lies below: a stain has no outline
  #endif
}
`;

/** The same vertex program, passing on where in the picture the decal lies. */
export const DECAL_VERTEX = SET_VERTEX
  .replace('void main() {', 'attribute vec2 ink;\nvarying vec2 vInkUv;\nvoid main() {\n  vInkUv = ink;');

/** Depth for shadow maps: hardware depth, and once more as a plain number for the search. */
export const DEPTH_VERTEX = /* glsl */ `
${PLACED}
void main() {
  vec3 p, n;
  placed(p, n);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;
export const DEPTH_FRAGMENT = /* glsl */ `
layout(location = 0) out vec4 oColour;
void main() { oColour = vec4(gl_FragCoord.z); }
`;

/** The sun's map at half the size. One texel of every four, as it is: the average of two depths is nobody's depth. */
export const THINNED_FRAGMENT = /* glsl */ `
layout(location = 0) out vec4 oColour;
uniform highp sampler2D uFrom;
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy);
  gl_FragDepth = texelFetch(uFrom, at * 2 + ivec2((at.x + at.y) & 1, at.y & 1), 0).r;
  oColour = vec4(0.0);
}
`;

/** The sky: a dome that is always out of reach. */
export const SKY_VERTEX = /* glsl */ `
varying vec3 vWay;
void main() {
  vWay = position;
  vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
  gl_Position = vec4(p.xy, p.w * 0.99999, p.w);
}
`;
export const SKY_FRAGMENT = /* glsl */ `
varying vec3 vWay;
uniform vec3 uSkyTop;
uniform vec3 uSkyRim;
uniform vec3 uSkyGround;
uniform vec3 uSunTo;
uniform vec3 uSunColour;
uniform float uSkyHaze;
uniform mediump sampler2DArray uCraft;
uniform float uGrimeLayer;
uniform float uClouds;
${SCENE}
${OUTPUT}
void main() {
  vec3 w = normalize(vWay);
  float up = max(w.y, 0.0);
  vec3 c = mix(uSkyRim, uSkyTop, pow(up, 0.55));
  // Clouds as brushed on a backdrop: a few broad patches, brighter towards the sun.
  vec2 at = w.xz / (0.28 + up) * 0.16;
  float puffs = texture(uCraft, vec3(at, uGrimeLayer)).r * 0.65 + texture(uCraft, vec3(at * 2.7 + 0.4, uGrimeLayer)).r * 0.35;
  float cloud = smoothstep(0.62 - uClouds * 0.5, 0.95 - uClouds * 0.35, puffs) * uClouds;
  float toSun = max(dot(w, uSunTo), 0.0);
  c = mix(c, uSkyRim * 1.15 + uSunColour * 0.05 * toSun, cloud);
  c += uSunColour * (pow(toSun, 9.0) * 0.05 * uSkyHaze + pow(toSun, 220.0) * 0.6 * uSkyHaze + smoothstep(0.99965, 0.9998, toSun) * 8.0 * (1.0 - cloud));
  c = mix(c, uSkyGround, smoothstep(0.0, -0.06, w.y));
  oColour = vec4(squeezed(c), 1.0);
  #ifdef OUTLINES
    oShape = vec4(0.5, 0.5, 1.0, 0.0);
  #endif
}
`;
