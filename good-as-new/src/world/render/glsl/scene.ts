/** What every shader of the scene shares: the book of numbers, places and their baked light. */

export const SCENE = /* glsl */ `
#define PI 3.14159265

uniform highp sampler2D uBook;

// Two places at a time: the one you are in, and the one around it (the street). Index 0 and 1.
// A place is a box; its weight falls to nothing over the last uFade metres inside its walls.
uniform vec3 uRoomLow;
uniform vec3 uRoomHigh;
uniform float uFade;
// The hole daylight comes in through: low x, low y, high x, high y, all 0 for none; and its Z.
uniform vec4 uOpening;
uniform float uOpeningAt;

// The four components of baked light, with the colour and strength they have right now.
uniform vec3 uGlowIn[4];
uniform vec3 uGlowOut[4];

float insideRoom(vec3 p) {
  vec3 d = min(p - uRoomLow, uRoomHigh - p);
  return smoothstep(0.0, uFade, min(d.x, min(d.y, d.z)));
}

float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float most(vec3 c) { return max(c.r, max(c.g, c.b)); }
`;

/**
 * Baked light at a point as one level and one lean per colour channel. The light falling on a
 * surface with normal n is about `level + dot(lean, n)`, bent a little so it never goes below zero.
 */
export const VOLUME_VERTEX = /* glsl */ `
uniform highp sampler3D uVolumeIn;
uniform highp sampler3D uVolumeOut;
uniform vec3 uVolumeLowIn;
uniform vec3 uVolumeSizeIn;
uniform vec4 uVolumeReachIn;
uniform vec3 uVolumeLowOut;
uniform vec3 uVolumeSizeOut;
uniform vec4 uVolumeReachOut;

void gather(highp sampler3D volume, vec3 low, vec3 size, vec4 reach, vec3 glow[4], vec3 p, float share,
            inout vec4 r, inout vec4 g, inout vec4 b) {
  // The four components lie behind each other in one texture, so depth is kept inside its quarter.
  vec3 cells = vec3(textureSize(volume, 0));
  cells.z *= 0.25;
  vec3 at = (clamp((p - low) / size, 0.0, 1.0) * (cells - 1.0) + 0.5) / cells;
  for (int i = 0; i < 4; i++) {
    vec4 texel = textureLod(volume, vec3(at.xy, (at.z + float(i)) * 0.25), 0.0);
    float level = texel.a * texel.a * reach[i] * share;
    vec4 light = vec4((texel.rgb * 2.0 - 1.0) * 2.0 * level, level);
    r += light * glow[i].r;
    g += light * glow[i].g;
    b += light * glow[i].b;
  }
}

void gatherLight(vec3 p, float inside, out vec4 r, out vec4 g, out vec4 b) {
  r = g = b = vec4(0.0);
  if (inside > 0.0) gather(uVolumeIn, uVolumeLowIn, uVolumeSizeIn, uVolumeReachIn, uGlowIn, p, inside, r, g, b);
  if (inside < 1.0) gather(uVolumeOut, uVolumeLowOut, uVolumeSizeOut, uVolumeReachOut, uGlowOut, p, 1.0 - inside, r, g, b);
}
`;

/** The shape of a vertex after bones and instances, in the world. Needs three's prefix. */
export const PLACED = /* glsl */ `
#include <skinning_pars_vertex>

void placed(out vec3 worldPosition, out vec3 worldNormal) {
  vec3 transformed = position;
  vec3 objectNormal = normal;
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  mat4 toWorld = modelMatrix;
  #ifdef USE_INSTANCING
    toWorld = toWorld * instanceMatrix;
  #endif
  worldPosition = (toWorld * vec4(transformed, 1.0)).xyz;
  // Dividing by the squared scale is what the inverse transpose does, as long as nothing is skewed.
  mat3 turn = mat3(toWorld);
  objectNormal /= vec3(dot(turn[0], turn[0]), dot(turn[1], turn[1]), dot(turn[2], turn[2]));
  worldNormal = normalize(turn * objectNormal);
}
`;
