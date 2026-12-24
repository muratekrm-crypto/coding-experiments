import { volumeShader } from './light';

/**
 * Vertex shader of everything solid. Where a point stands and which colours it has comes from one of three places:
 * BATCHED reads a texture per piece, INSTANCED reads attributes per instance, otherwise the points say so themselves.
 * SKINNED bends the points with the joints of a person first. DEPTH leaves everything out that the shadow map does not need.
 */
export const vertexShader = /* glsl */ `
#ifdef MULTI_DRAW
#extension GL_ANGLE_multi_draw : require
#endif
precision highp float;
precision highp int;

uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
uniform mat4 modelMatrix;

in vec3 position;
in vec4 normal;    // w: openness
in vec2 uv;
in vec4 mat;       // material number, colour slot, edge, flags

struct Piece {
  mat4x3 place;
  vec4 inks;       // of the colour slots 1 to 3, below 0: none chosen; a material whose pattern covers slot 1, below 0: how wet a print is
  vec4 look;       // highlight, glow, openness, layer of the label or row of the person
  float number;    // of the piece, so that no two of them have quite the same tone and grain. Of a person, or of a copy
};

/** 0 to 1, different for every number. */
float dice(float number) {
  return fract(sin(number * 78.233) * 43758.5453);
}

#if defined(BATCHED)

#ifndef MULTI_DRAW
uniform int _gl_DrawID;
#define gl_DrawID _gl_DrawID
#endif
uniform highp sampler2D batchingTexture;
uniform highp usampler2D batchingIdTexture;

vec4 batchTexel(ivec2 at, int column) {
  return texelFetch(batchingTexture, at + ivec2(column, 0), 0);
}

Piece pieceOf() {
  int idsPerRow = textureSize(batchingIdTexture, 0).x;
  int id = int(texelFetch(batchingIdTexture, ivec2(gl_DrawID % idsPerRow, gl_DrawID / idsPerRow), 0).r);
  int perRow = textureSize(batchingTexture, 0).x / 5;
  ivec2 at = ivec2((id % perRow) * 5, id / perRow);
  mat4x3 place = transpose(mat3x4(batchTexel(at, 0), batchTexel(at, 1), batchTexel(at, 2)));
#ifdef DEPTH
#ifdef SKINNED
  return Piece(place, vec4(0.0), batchTexel(at, 4), 0.0);
#else
  return Piece(place, vec4(0.0), vec4(0.0), 0.0);
#endif
#else
  vec4 look = batchTexel(at, 4);
#ifdef SKINNED
  return Piece(place, batchTexel(at, 3), look, look.w);
#else
  return Piece(place, batchTexel(at, 3), look, float(id));
#endif
#endif
}

#elif defined(INSTANCED)

in vec4 iPlace;    // x, y, z, size
in vec4 iTurn;     // quaternion
in vec4 iInks;
in vec4 iLook;
#ifdef SHELVED
in vec4 iShelf;    // see Rows in solids/copies.ts
in vec2 iBody;
#endif

Piece pieceOf() {
  vec3 q = iTurn.xyz;
  vec3 x = vec3(1.0, 0.0, 0.0) + 2.0 * cross(q, cross(q, vec3(1.0, 0.0, 0.0)) + iTurn.w * vec3(1.0, 0.0, 0.0));
  vec3 y = vec3(0.0, 1.0, 0.0) + 2.0 * cross(q, cross(q, vec3(0.0, 1.0, 0.0)) + iTurn.w * vec3(0.0, 1.0, 0.0));
  vec3 size = vec3(iPlace.w);
#ifdef SHELVED
  // Giving way: a little lower, and a little wider for it.
  size *= vec3(1.0 + 0.5 * iBody.y, 1.0 - iBody.y, 1.0 + 0.5 * iBody.y);
#endif
  return Piece(mat4x3(x * size.x, y * size.y, cross(x, y) * size.z, iPlace.xyz), iInks, iLook, float(gl_InstanceID));
}

#else

in vec4 iInks;
uniform vec4 uLook;

Piece pieceOf() {
  return Piece(mat4x3(modelMatrix), iInks, uLook, 0.0);
}

#endif

#ifdef SKINNED

in vec4 joints;
in vec4 weights;
uniform highp sampler2D uJoints;   // three texels per joint, one row per person
#ifndef DEPTH
uniform float uKept;               // through the opera glasses people in the shop keep so much of their colour: see render/overlay/glass.ts
#endif

mat3x4 joint(int row, float number) {
  int x = int(number + 0.5) * 3;
  return mat3x4(
    texelFetch(uJoints, ivec2(x, row), 0), texelFetch(uJoints, ivec2(x + 1, row), 0), texelFetch(uJoints, ivec2(x + 2, row), 0));
}

mat4x3 pose(int row) {
  return transpose(
    joint(row, joints.x) * weights.x + joint(row, joints.y) * weights.y + joint(row, joints.z) * weights.z + joint(row, joints.w) * weights.w);
}

#endif

#ifdef DEPTH

out float vAhead;

#else

uniform highp sampler2D uTable;
uniform vec3 uInks[INKS];

out vec3 vPosition;
out vec3 vNormal;
out vec2 vUv;
out vec3 vInk;
out vec3 vSecond;
out vec4 vSurface;                 // roughness, metal, coat, opacity
out vec4 vGrain;                   // layer, strength, kind, 1 / metres it reaches; with labels: layer, water, height, 1 + the gloss it keeps or 0
out vec4 vTone;                    // openness, edge, glow, highlight
flat out float vPiece;
#ifdef SHELVED
out vec4 vShelf;                   // metres: behind the front edge, up to the board, up to the top of what is before it, forward to that
out vec4 vFacing;                  // normal in its own frame, height above its foot
flat out vec4 vBeside;             // what stands left, right and on top; free corners: 1 left, 2 right
flat out vec2 vFront;              // where its front looks, along x and z of the world
// The light of the volume. Its cells are three times as wide as a tin, so the corners are enough, and thousands of pixels
// are spared three fetches each.
out vec4 vRed;
out vec4 vGreen;
out vec4 vBlue;
out float vOutdoors;
${volumeShader}
#endif

uniform float uTime;
uniform float uWind;               // 0 a still day, 1 a gale

/** How far the wind moves a thing here that hangs loosely: washing, wires, weeds. */
vec3 blown(vec3 at) {
  float gust = 0.55 + 0.45 * sin(uTime * 0.37 + at.x * 0.12) * sin(uTime * 0.23 + 1.7 + at.z * 0.1);
  float wave = sin(uTime * 2.3 + at.x * 2.1 + at.z * 1.3 + at.y * 1.1);
  float slow = sin(uTime * 1.1 + at.x * 0.7 + at.z * 0.9);
  return uWind * gust * vec3(0.25 * wave - 0.2, 0.08 * slow, 0.45 * slow + 0.3 * wave);
}

vec3 inkOf(float number) {
  return uInks[int(number + 0.5)];
}

#endif

void main() {
  Piece piece = pieceOf();
  vec3 point = position;
  vec3 away = normal.xyz;
#ifdef SKINNED
  mat4x3 bent = pose(int(piece.look.w + 0.5));
  point = bent * vec4(point, 1.0);
  away = mat3(bent) * away;
#endif
  vec3 world = piece.place * vec4(point, 1.0);
#ifndef DEPTH
  if ((int(mat.w + 0.5) & 64) != 0) world += blown(world) * mat.z / 255.0;
#endif
  gl_Position = projectionMatrix * (viewMatrix * vec4(world, 1.0));
#ifdef DEPTH
  // Roofs and upper floors stop the sun too, although the map measures only the heights below them.
  gl_Position.z = max(gl_Position.z, -gl_Position.w);
  vAhead = world.z;
#endif

#ifndef DEPTH
  vPiece = dice(piece.number);
  vPosition = world;
  vNormal = normalize(mat3(piece.place) * away);

  int number = int(mat.x + 0.5);
  int slot = int(mat.y + 0.5);
  int flags = int(mat.w + 0.5);
  vec4 first = texelFetch(uTable, ivec2(0, number), 0);
  vec4 second = texelFetch(uTable, ivec2(1, number), 0);
  vec4 third = texelFetch(uTable, ivec2(2, number), 0);

  // A pattern somebody chose for the whole piece takes the place of the grain of slot 1.
  if (slot == 1 && piece.inks.w > 0.5) {
    int pattern = int(piece.inks.w + 0.5);
    second.zw = texelFetch(uTable, ivec2(1, pattern), 0).zw;
    third = texelFetch(uTable, ivec2(2, pattern), 0);
    first.y = max(first.y, 0.0);
  }

  float ink = first.x;
  float other = first.y;
  if (slot > 0) {
    float chosen = slot == 1 ? piece.inks.x : slot == 2 ? piece.inks.y : piece.inks.z;
    float next = slot == 1 ? piece.inks.y : piece.inks.z;
    if (chosen > -0.5) ink = chosen;
    if (slot < 3 && next > -0.5 && second.w < 1.5) other = next;
  }
  vInk = inkOf(ink);
  vSecond = other > -0.5 ? inkOf(other) : vInk;

  vSurface = vec4(first.zw, second.x, third.z);
  // Worn: here the edge says how far the second ink shows through, polished by hands and feet.
  float edge = mat.z / 255.0;
  if ((flags & 16) != 0) {
    vInk = mix(vInk, vSecond, edge);
    vSurface.x *= 1.0 - 0.3 * edge;
    edge = 0.0;
  }
  if ((flags & 64) != 0) edge = 0.0;
  // Weathered: the edge says how much of the second ink shows, and the grain \`wear\` where.
  bool isWeathered = (flags & 128) != 0;
  // Skin keeps its coordinates: u is not a place but how warm it is.
  vUv = second.w > 1.5 ? uv : uv * third.x;
  // A mouth has sixteen fields to choose from, four in a row. The number of the third ink says which.
  float field = max(piece.inks.z, 0.0);
  if (second.w > 2.5) vUv = (uv + vec2(mod(field, 4.0), floor(field / 4.0))) * 0.25;
  vGrain = vec4(second.z, third.y, isWeathered ? -1.0 : second.w, third.w);
#if defined(BATCHED) && !defined(SKINNED)
  // Steps of a quarter: grains that are built of boards or tiles still fit. Clothes must meet at their seams, so not there.
  vUv += floor(4.0 * vec2(vPiece, dice(piece.number + 0.5))) * 0.25;
  float tone = 1.0 + 0.06 * (dice(piece.number + 0.25) - 0.5);
  vInk *= tone;
  vSecond *= tone;
#endif
#ifdef LABELS
  float label = float(flags & 1);
  vUv = uv;
  float sheen = texelFetch(uTable, ivec2(3, number), 0).x;
  vGrain = vec4(piece.look.w, max(-piece.inks.w, 0.0), point.y, label * (1.0 + sheen));
#endif
#ifdef SHELVED
  vShelf = vec4(iShelf.x - point.z, iShelf.y - point.y, iShelf.z - point.y, iBody.x - point.z);
  vFacing = vec4(away, point.y);
  int beside = int(iShelf.w + 0.5);
  vBeside = vec4(vec2(beside & 15, (beside >> 4) & 15) / 15.0, (beside >> 8) & 1, beside >> 9);
  vFront = normalize(piece.place[2].xz);
  mat3x4 volume = volumeAt(world, vNormal);
  vRed = volume[0];
  vGreen = volume[1];
  vBlue = volume[2];
  vOutdoors = outdoors;
#endif
  float glow = second.y * piece.look.y;
  if ((flags & 2) != 0) glow = max(glow, piece.look.y);
  // Painted light: lit by a lamp nearby while that is on, as strongly as the edge says.
  if ((flags & 32) != 0) {
    glow = piece.look.y * edge;
    edge = 0.0;
  }
  vTone = vec4(normal.w * piece.look.z, edge, glow, piece.look.x);
#ifdef SKINNED
  vTone.w += uKept * step(world.z, 0.0);
#endif
#endif
}
`;
