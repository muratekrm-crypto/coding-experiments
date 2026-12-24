/**
 * Fragment shader of everything solid: collects the surface and the light at one point and leaves the rest to the look,
 * which brings `vec3 shade(Surface s, Light l)` and `vec4 shadeGlass(Surface s, Light l)`.
 */
import { lightShader } from './light';
import { shelfShader } from './shelf';

/** What a look can read. */
const structs = /* glsl */ `
struct Surface {
  vec3 position;
  vec3 view;         // towards the eye
  vec3 normal;       // with its grain
  vec3 face;         // without
  vec3 ink;
  float roughness;   // 0 mirror, 1 chalk
  float metal;
  float coat;        // clear varnish on top
  float glow;        // light of its own
  float openness;    // 1 open, 0 fully shaded corner
  float edge;        // how convex, 0 to 1
  float opacity;     // of glass; on everything else it is free: what the look's \`material\` puts there, 1 unless given
  float near;        // 1 close to the eye, 0 where fine grain is no longer seen
  float bend;        // how much the surface turns within this pixel, for calm()
  vec2 uv;           // detail coordinates in tiles of the grain; on labels 0 to 1
  vec3 shadeInk;     // what the ink turns into in the shade, see Look.shades
  float skin;        // 1 on skin
  float label;       // 1 on what is printed
  float sheen;       // share of its gloss that it keeps: less than 1 only on what is printed
  float piece;       // 0 to 1, another for every thing: a shelf, a person, a tin
#ifdef OWN
  vec3 own;          // metres in the thing's own space, before joints bend it: see Look.rides
#endif
};

struct Light {
  vec3 sunward;      // direction towards the sun
  vec3 sun;          // its colour and strength
  float sunny;       // share of it that arrives here: 0 in shadow. Not yet multiplied with the angle
  vec3 ambient;      // from all sides
  vec3 around;       // the same without a direction, the mean of all sides
  vec3 from;         // towards where most of it comes from; its length is how much brighter it is there than on the mean
  vec3 mirror;       // from the mirror direction, sharp
  vec3 soft;         // from the mirror direction, blurred
  mat3x4 volume;     // where all that comes from: lightFrom(l.volume, direction) for any other direction
  vec4 most;         // towards where most of the light comes from; w: how much of it does, 0 none to 1 all
};

/** Round things that are only a few pixels wide would glitter: the more a surface bends within a pixel, the duller its gloss. */
float calm(float roughness, Surface s) {
  return clamp(sqrt(sqrt(pow(roughness, 4.0) + s.bend)), 0.05, 1.0);
}
`;

/** For the pictures of the sun: black where something stops it, on the side of the windows that counts. */
export const depthShader = /* glsl */ `
precision highp float;
in float vAhead;
uniform vec2 uSunSide;
layout(location = 0) out vec4 oLight;
void main() {
  if (vAhead < uSunSide.x || vAhead > uSunSide.y) discard;
  oLight = vec4(0.0, 0.0, 0.0, 1.0);
}
`;

/** Only the mark for the outline. */
export const markShader = /* glsl */ `
precision highp float;
in vec4 vTone;
layout(location = 0) out vec4 oLight;
#ifdef SHAPES
layout(location = 1) out vec4 oShape;
#endif
void main() {
  oLight = vec4(0.0, 0.0, 0.0, vTone.w);
#ifdef SHAPES
  oShape = vec4(0.0);
#endif
}
`;

const plainShape = /* glsl */ `
vec4 shape(Surface s, float distance) {
  return vec4(s.face * 0.5 + 0.5, distance);
}
`;

/** `shading` is Look.shade, `shape` is Look.shape. */
export function fragmentShader(shading: string, shape = plainShape): string {
  return /* glsl */ `
precision highp float;
precision highp int;
precision highp sampler2DArray;

in vec3 vPosition;
in vec3 vNormal;
in vec2 vUv;
in vec3 vInk;
in vec3 vSecond;
#ifdef SHADES
in vec3 vShade;
in vec3 vSecondShade;
#endif
in vec4 vSurface;
in vec4 vGrain;
in vec4 vTone;
flat in float vPiece;
#ifdef OWN
in vec3 vOwn;
#endif
#ifdef SHELVED
in vec4 vShelf;
in vec4 vFacing;
flat in vec4 vBeside;
flat in vec2 vFront;
#endif

layout(location = 0) out vec4 oLight;
#ifdef SHAPES
layout(location = 1) out vec4 oShape;
#endif

uniform vec3 uEye;
uniform float uTime;
#ifdef LABELS
uniform sampler2DArray uLabels;
#else
uniform sampler2DArray uGrain;
#endif

${structs}
${lightShader}
#ifdef SHELVED
${shelfShader}
#endif
${shading}
#ifdef SHAPES
${shape}
#endif

/** Tilts the normal by the slope of the grain. The directions of u and v on the surface come from its neighbours on the screen. */
vec3 relief(vec3 normal, vec2 slope) {
  vec3 dx = dFdx(vPosition);
  vec3 dy = dFdy(vPosition);
  vec2 ux = dFdx(vUv);
  vec2 uy = dFdy(vUv);
  vec3 a = cross(dy, normal);
  vec3 b = cross(normal, dx);
  vec3 alongU = a * ux.x + b * uy.x;
  vec3 alongV = a * ux.y + b * uy.y;
  float size = inversesqrt(max(max(dot(alongU, alongU), dot(alongV, alongV)), 1e-24));
  return normalize(normal - (alongU * slope.x + alongV * slope.y) * size);
}

/** A mouth on skin. Red: its line and the dark inside. Green: teeth. Blue: lips and, inside, the tongue. */
vec3 drawnOn(vec3 skin, vec3 warm, vec3 teeth, vec3 drawing) {
  vec3 red = warm * vec3(0.6, 0.3, 0.55);
  vec3 lips = mix(skin, red, drawing.b * 0.22);
  vec3 inside = mix(min(red * 0.28, skin * 0.3), red, drawing.b);
  return mix(mix(lips, inside, drawing.r), teeth, drawing.g);
}

#ifndef LABELS
/**
 * Where paint has come off, moss grows and rust runs down, if \`share\` of the surface is gone. The picture lies over the world,
 * not over the piece, so it runs on from one to the next; its greys are equally frequent, so a share is an area.
 */
float weathered(float share, vec3 face, vec3 dx, vec3 dy, float distance) {
  if (share < 0.004) return 0.0;
  bool isFloor = abs(face.y) > 0.7;
  bool isFront = abs(face.z) > abs(face.x);
  vec2 at = isFloor ? vPosition.xz : isFront ? vPosition.xy : vPosition.zy;
  vec2 atX = isFloor ? dx.xz : isFront ? dx.xy : dx.zy;
  vec2 atY = isFloor ? dy.xz : isFront ? dy.xy : dy.zy;
  vec3 wear = textureGrad(uGrain, vec3(at / 1.6, float(WEAR)), atX / 1.6, atY / 1.6).rgb;
  // Paint comes off in chips, and only paint has a thin coat. Dirt on floors and walls has softer borders.
  bool isPaint = vSurface.z > 0.05 && vSurface.z < 0.5;
  float first = isPaint ? wear.b : isFloor ? wear.r : wear.g;
  float away = mix(1.1, -0.1, share);
  float sharp = (isPaint ? 0.9 : isFloor ? 0.5 : 0.33) * (1.0 - smoothstep(7.0, 30.0, distance));
  return mix(share, smoothstep(away - 0.1, away + 0.1, first), sharp);
}
#endif

void main() {
  Surface s;
  s.position = vPosition;
  s.view = uEye - vPosition;
  float distance = length(s.view);
  s.view /= distance;
  s.face = normalize(vNormal);
#ifdef TWO_SIDED
  if (!gl_FrontFacing) s.face = -s.face;
#endif
  s.normal = s.face;
#ifdef LABELS
  s.near = 1.0 - smoothstep(1.2, 5.0, distance);
#else
  s.near = 1.0 - smoothstep(0.24, 1.0, distance * vGrain.w);
#endif
  s.uv = vUv;
  s.piece = vPiece;
#ifdef OWN
  s.own = vOwn;
#endif
  s.ink = vInk;
  s.roughness = vSurface.x;

  s.skin = 0.0;
  s.label = 0.0;
  s.sheen = 1.0;
#ifdef SHADES
  s.shadeInk = vShade;
#endif

#ifdef LABELS
  s.label = step(0.5, vGrain.w);
  s.sheen = mix(1.0, vGrain.w - 1.0, s.label);
  s.ink = mix(s.ink, texture(uLabels, vec3(vUv, floor(vGrain.x + 0.5))).rgb, s.label);
#ifndef SHELVED
  // Water climbs up in the card and leaves an uneven line. What is wet is darker and stronger in colour.
  float along = s.position.x + s.position.z;
  float line = vGrain.y * 0.42 - 0.02 + 0.012 * sin(along * 31.0) + 0.007 * sin(along * 83.0 + 1.0) - vGrain.z;
  float wet = vGrain.y > 0.0 ? max(smoothstep(-0.004, 0.012, line) * (0.85 + 0.15 * vGrain.y), 0.4 * vGrain.y) : 0.0;
  s.ink *= mix(vec3(1.0), 0.1 + 0.3 * s.ink / max(max(s.ink.r, s.ink.g), max(s.ink.b, 0.01)), wet);
  s.roughness -= 0.25 * wet;
#endif
#ifdef SHADES
  s.shadeInk = mix(s.shadeInk, s.ink, s.label);
#endif
#else
  // Red: tone, or the mask between two inks. Green: roughness, or the tone of a pattern. Blue and alpha: slope along u and v.
  vec4 grain = texture(uGrain, vec3(vUv, floor(vGrain.x + 0.5)));
  float isPattern = step(0.5, vGrain.z);
  float isWarmth = step(1.5, vGrain.z);
  bool isDrawing = vGrain.z > 2.5;
  float fine = vGrain.y * s.near * (1.0 - isWarmth);
  // Under a drawing lies skin. There the coordinates are taken, so what is an edge elsewhere says how warm it is.
  float warmth = isDrawing ? vTone.y : vUv.x;
  float blend = isPattern * mix(grain.r, clamp(warmth, 0.0, 1.0) * vGrain.y, isWarmth);
  bool isWeathered = vGrain.z < -0.5;
  float gone = isWeathered ? weathered(clamp(vTone.y, 0.0, 1.0), s.face, dFdx(vPosition), dFdy(vPosition), distance) : 0.0;
  blend += gone;
  float tone = 1.0 + (mix(grain.r, grain.g, isPattern) - 0.5) * 2.0 * mix(fine, vGrain.y * (1.0 - isWarmth), isPattern);
  s.skin = isWarmth;
  s.ink = mix(s.ink, vSecond, blend) * tone;
#ifdef SHADES
  s.shadeInk = mix(s.shadeInk, vSecondShade, blend) * tone;
#endif
  if (isDrawing) {
    s.ink = drawnOn(s.ink, vSecond, vec3(0.82, 0.78, 0.7), grain.rgb);
#ifdef SHADES
    s.shadeInk = drawnOn(s.shadeInk, vSecondShade, vec3(0.6, 0.55, 0.52), grain.rgb);
#endif
    s.skin -= max(grain.r, grain.g);
  }
  s.roughness += (grain.g - 0.5) * fine;
  s.roughness = mix(s.roughness, max(s.roughness, 0.8), gone);
  s.normal = relief(s.face, (grain.ba - 0.5) * fine * 1.6);
#endif

#ifndef SHADES
  s.shadeInk = s.ink;
#endif
  vec3 bendX = dFdx(s.face);
  vec3 bendY = dFdy(s.face);
  s.bend = min(0.5 * (dot(bendX, bendX) + dot(bendY, bendY)), 0.25);
  s.roughness = calm(s.roughness, s);
  s.metal = vSurface.y;
#ifdef LABELS
  s.coat = vSurface.z;
#else
  s.coat = vSurface.z * (1.0 - gone);
#endif
  s.opacity = vSurface.w;
#if defined(GLASS) && !defined(SHELVED)
  // All the light of the street falls on the dust of our panes. Whoever stands out there is to see the room and not the dust.
  if (s.position.z > 0.0 && s.view.z > 0.0 && s.opacity < 0.2) s.opacity *= 0.2;
#endif
  // The middle of a pixel may lie beside a thin triangle: then what its corners say is carried too far.
  s.openness = clamp(vTone.x, 0.0, 1.0);
#ifdef LABELS
  s.edge = clamp(vTone.y, 0.0, 1.0);
#else
  s.edge = isDrawing || isWeathered ? 0.0 : clamp(vTone.y, 0.0, 1.0);
#endif
  s.glow = max(vTone.z, 0.0);
#ifdef SHELVED
  float shelf = packageLight(normalize(vFacing.xyz), vShelf, vBeside, vFacing.w);
  s.openness *= shelf;
#endif

  mat3x4 volume = volumeAt(s.position, s.face);
  // Wet stone is darker and shines.
  float soaked = uWet * outdoors * smoothstep(0.5, 0.9, s.face.y);
  s.ink *= 1.0 - 0.42 * soaked;
  s.roughness = mix(s.roughness, min(s.roughness, 0.3), soaked);
  s.coat = max(s.coat, 0.8 * soaked);

  Light l;
  l.volume = volume;
  l.sunward = SUNWARD;
  l.sun = uSunColour;
  l.sunny = dot(s.face, l.sunward) > 0.0 ? sunAt(s.position, s.face) : 0.0;
  vec3 mirrored = reflect(-s.view, s.normal);
  // A little light goes round through skin: a face with the window behind it is dim, but not dead.
  vec3 around = mix(lightFrom(volume, s.normal), vec3(volume[0].w, volume[1].w, volume[2].w), 0.35 * s.skin);
  l.ambient = forInk(around, s.ink);
  l.around = vec3(volume[0].w, volume[1].w, volume[2].w);
  l.from = (volume * vec3(0.2126, 0.7152, 0.0722)).xyz;
  l.soft = lightFrom(volume, mirrored);
  l.most = mostFrom(volume);
  l.mirror = mirrorAt(s.position, mirrored, s.coat > 0.01 ? calm(0.12, s) : s.roughness, l.soft);
  if (uLampCount > 0 && outdoors > 0.0) {
    vec3 diffuse;
    vec3 gloss;
    outdoorLamps(s.position, s.normal, mirrored, s.roughness, diffuse, gloss);
    // On wet stones lamps draw long streaks.
    gloss *= 1.0 + 5.0 * soaked;
    // Under a single lamp in the dark, grey stone does look golden: only half of what holds indoors.
    l.ambient += outdoors * mix(diffuse, forInk(diffuse, s.ink), 0.45);
    l.soft += outdoors * gloss;
    l.mirror += outdoors * gloss;
  }
#ifdef SHELVED
  // The map of the sun knows the shelf and not the goods, which stand in each other's way.
  l.sunny *= smoothstep(0.04, 0.4, shelf);
  l.mirror *= mirrorLight(mirrored, vFront, vShelf);
#ifdef GLASS
  l.ambient *= shelf;
#endif
#endif

#ifdef GLASS
  oLight = shadeGlass(s, l);
  oLight.rgb = clamp(oLight.rgb, 0.0, 12.0);
#ifdef SHAPES
  // Blended like the light: zero leaves everything as it is.
  oShape = vec4(0.0);
#endif
#else
  // Alpha marks what the outline goes around.
  oLight = vec4(throughAir(clamp(shade(s, l), 0.0, 12.0), s.view, distance), vTone.w);
#ifdef SHAPES
  oShape = shape(s, distance);
#endif
#endif
}
`;
}
