/**
 * Dust and scraps. Each is one square with numbers that are written once, when it comes into being; where it is, how large
 * and how it lies follows from the time alone. Dust and motes turn towards the eye, scraps tumble until they lie flat.
 */
import { squeezeShader } from '../look/squeeze';
import { lightShader, volumeShader } from '../material/shaders/light';

export const vertexShader = /* glsl */ `
precision highp float;
precision highp int;
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
uniform float uNow;
uniform vec3 uFxInks[INKS];
${volumeShader}
${lightShader}

in vec2 position;
in vec4 iFrom;     // x, y, z, when it begins
in vec4 iWay;      // metres per second, seconds it lasts
in vec4 iLook;     // metres at first and in the end, number of the ink, how thick
in vec4 iFall;     // drag per second, metres per second at which it falls in the end, when it comes to lie, turns until then; below 0 a mote, turns a second

out vec2 vAt;
flat out vec4 vLook; // colour, how thick
flat out vec3 vKind; // seed, 1 for scraps and 2 for motes, age from 0 to 1

float dice(float number) {
  return fract(sin(number * 78.233) * 43758.5453);
}

void main() {
  float seconds = uNow - iFrom.w;
  float age = seconds / max(iWay.w, 1e-3);
  if (age < 0.0 || age >= 1.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  float seed = fract(iFrom.w * 7.31 + iFrom.x * 13.7 + iWay.x * 31.1 + iWay.z * 17.9) * 91.7;
  bool isScrap = iFall.w > 0.0;
  bool isMote = iFall.w < 0.0;
  float t = min(seconds, iFall.z);
  float slowed = (1.0 - exp(-iFall.x * t)) / iFall.x;
  vec3 at = iFrom.xyz + iWay.xyz * slowed;
  at.y -= iFall.y * (t - slowed);

  vec3 normal = vec3(0.0, 1.0, 0.0);
  float rest = 1.0 - age;
  float size = mix(iLook.x, iLook.y, 1.0 - rest * rest * rest);
  vec2 corner = position;
  if (isScrap) {
    // Torn, so no corner is quite a right one.
    corner *= 1.0 - 0.45 * vec2(dice(seed + position.x + 2.0 * position.y), dice(seed + 5.0 + position.x - 3.0 * position.y));
    corner.y *= 0.45 + 0.4 * dice(seed + 9.0);
    float yaw = 6.2832 * dice(seed + 1.0);
    float turned = 6.2832 * iFall.w * (1.0 - t / iFall.z);
    // Paper sails from side to side on its way.
    float sails = (1.0 - t / iFall.z) * 0.05 / iFall.y;
    vec2 along = vec2(cos(yaw), sin(yaw));
    at.xz += along * sin(seconds * 7.0 + seed) * sails * min(seconds * 4.0, 1.0);
    vec3 a = vec3(along.x, 0.0, along.y);
    vec3 b = vec3(-along.y * cos(turned), sin(turned), along.x * cos(turned));
    normal = normalize(cross(b, a));
    if (normal.y < 0.0) normal = -normal;
    at += (a * corner.x + b * corner.y) * size * 0.5 + vec3(0.0, 0.0015, 0.0);
    vLook.a = min(1.0, 6.0 * (1.0 - age));
  } else {
    float roll = (dice(seed) - 0.5) * (2.0 + 1.5 * age);
    vec2 turned = mat2(cos(roll), sin(roll), -sin(roll), cos(roll)) * corner * size * 0.62;
    at += vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * turned.x + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * turned.y;
    // It stands in the air before it goes, and goes softly.
    vLook.a = iLook.w * smoothstep(0.0, 0.06, age) * (1.0 - smoothstep(0.35, 1.0, age));
  }
  float glint = 0.0;
  if (isMote) {
    glint = 0.5 + 0.5 * sin(6.2832 * -iFall.w * seconds + seed);
    vLook.a = iLook.w * (0.35 + 0.65 * glint) * smoothstep(0.0, 0.1, age) * (1.0 - smoothstep(0.45, 1.0, age));
  }
  vec4 seen = viewMatrix * vec4(at, 1.0);
  // Right before the eye it would be a curtain.
  vLook.a *= smoothstep(0.12, 0.3, -seen.z);
  vec3 ink = uFxInks[int(iLook.z + 0.5)];
  mat3x4 volume = volumeAt(at, vec3(0.0, 0.3, 0.0));
  // Dust is seen because it catches the light from above, more of it than the ground below.
  vec3 light = lightFrom(volume, normal) * (isScrap ? 1.0 : 1.25);
  float sun = sunAt(at, vec3(0.0));
  light += uSunColour * sun * (isScrap ? max(dot(normal, uSun), 0.0) : isMote ? 0.7 + 1.2 * glint * glint : 0.7);
  if (isMote) vLook.a = min(1.0, vLook.a * (1.0 + 1.2 * sun));
  if (uLampCount > 0 && outdoors > 0.0) {
    vec3 diffuse;
    vec3 gloss;
    outdoorLamps(at, normal, normal, 1.0, diffuse, gloss);
    light += outdoors * diffuse;
  }
  // Half of the colour of the light is known and left out, as on everything small: see known in look/room.ts.
  light = mix(light, vec3(dot(light, vec3(0.2126, 0.7152, 0.0722))), 0.5);
  vLook.rgb = ink * light;
  vAt = corner;
  if (!isScrap) vAt = position;
  vKind = vec3(seed, isScrap ? 1.0 : isMote ? 2.0 : 0.0, age);
  gl_Position = projectionMatrix * seen;
}
`;

export const fragmentShader = /* glsl */ `
precision highp float;
in vec2 vAt;
flat in vec4 vLook;
flat in vec3 vKind;
layout(location = 0) out vec4 oLight;
${squeezeShader}

float dice(float number) {
  return fract(sin(number * 78.233) * 43758.5453);
}

/** Below 0 inside: a few round lobes that hang together, as one draws a cloud. */
float cloud(vec2 at, float seed, float away) {
  float near = length(at) - 0.42;
  for (int i = 0; i < 5; i++) {
    float turn = 1.2566 * (float(i) + 0.55 * dice(seed + float(i)));
    vec2 middle = vec2(cos(turn), 0.82 * sin(turn)) * (0.3 + 0.16 * away);
    float lobe = length(at - middle) - (0.2 + 0.17 * dice(seed + 7.0 + float(i)));
    // Joined softly.
    float mixed = clamp(0.5 + 0.5 * (near - lobe) / 0.12, 0.0, 1.0);
    near = mix(near, lobe, mixed) - 0.12 * mixed * (1.0 - mixed);
  }
  return near;
}

void main() {
  float cover = vLook.a;
  vec3 colour = vLook.rgb;
  if (vKind.y < 0.5) {
    float edge = cloud(vAt, vKind.x, vKind.z);
    // The edge gets softer while it goes.
    cover *= 1.0 - smoothstep(-0.14 - 0.3 * vKind.z, 0.02, edge);
    // Two inks, not a gradient: the light lies on its upper side.
    float shade = smoothstep(-0.05, 0.05, cloud(vAt + vec2(0.06, 0.2), vKind.x, vKind.z));
    colour *= mix(0.78, 1.08, shade);
  }
  if (vKind.y > 1.5) cover *= 1.0 - smoothstep(0.45, 1.0, length(vAt));
  if (cover < 0.004) discard;
  oLight = vec4(squeezed(colour) * cover, cover);
}
`;
