import { stretchShader } from './squeeze';

/**
 * The film: deep, clear colours, a long shoulder in which paper in the sun is nearly white and still paper, shade that is
 * dark without being black, and the finest grain. GLSL: `vec3 finish(vec2 at)`, the colour of a pixel on the screen from 0
 * to 1, still linear. `sceneAt(at)` gives the light of the scene.
 */
export const finish = /* glsl */ `${stretchShader}
float lowNoise(vec2 p) {
  vec3 q = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

/** Dark by a power of 1.2, then a shoulder that begins at 0.4 and ends at 1. */
vec4 onFilm(vec4 light) {
  return min(light * (1.093 * light + 0.119) / (light * (light + 0.308) + 0.237), 1.0);
}

#ifdef GLOSS
uniform float uDay;
#define ONLY_IF(is) for (bool isOnce = (is); isOnce; isOnce = false)

/** The scene out of focus, four times between the squares of a small picture, so that they are not seen. */
vec3 around(vec2 at, float level) {
  vec2 side = exp2(level) * 0.6 / uSize;
  vec3 sum = textureLod(uScene, at + side, level).rgb + textureLod(uScene, at - side, level).rgb;
  return 0.25 * max(sum + textureLod(uScene, at + vec2(side.x, -side.y), level).rgb + textureLod(uScene, at + vec2(-side.x, side.y), level).rgb, 0.0);
}
#endif

vec3 finish(vec2 at) {
  vec3 light = stretched(max(sceneAt(at).rgb, 0.0));
#ifdef GLOSS
  // Halation: what is very bright goes through the film, comes back from behind it and leaves a red hem. So it is seen around
  // the glass of a lamp and nowhere else: a white coat below it stays under the limit. By day it would be lost in the light.
  ONLY_IF(uDay < 1.0) light += max(around(at, 4.7) - 0.9, 0.0) * vec3(0.3, 0.17, 0.07) * (1.0 - uDay);
#endif
  // A lens gives its corners a little less.
  vec2 off = (at - 0.5) * vec2(1.0, 0.8);
  light *= uExposure * (0.84 - 0.168 * smoothstep(0.1, 0.55, dot(off, off) * 2.0));

  // Half as film does it, where every layer has its own way to white, and half as print does it, with the hue held.
  float peak = max(max(light.r, light.g), max(light.b, 1e-5));
  vec4 shown = onFilm(vec4(light, peak));
  vec3 colour = 0.5 * shown.rgb + light * (0.5 * shown.w / peak);
  float tone = dot(colour, vec3(0.2126, 0.7152, 0.0722));
  colour = max(mix(vec3(tone), colour, 1.1), 0.0);

  // Shade keeps a little ink, a blue one.
  colour = colour * 0.99 + vec3(0.003, 0.004, 0.007);
#ifdef GLOSS
  float grain = lowNoise(floor(at * uSize) + floor(uTime * 24.0) * vec2(37.0, 17.0)) - 0.5;
  colour *= 1.0 + grain * 0.05 * (1.0 - tone);
#endif
  return colour;
}
`;
