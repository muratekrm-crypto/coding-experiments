/** The sky as a printer rolls it: two inks that run into each other, clouds cut out of paper, a disc for the sun. */
import { glsl, PAPER } from './inks';

export const sky = /* glsl */ `
uniform float uOwnExposure;
uniform vec3 uOwnHigh;
uniform vec3 uOwnLow;
uniform vec3 uOwnSunInk;

float dice(vec2 p) {
  vec3 q = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float cutAt(float edge, float v) {
  float w = clamp(fwidth(v) * 0.75, 1e-5, 0.2);
  return smoothstep(edge - w, edge + w, v);
}

/** Banks of cloud: domes side by side on a flat base, large in the middle and small at the ends. How far a point lies inside. */
float bank(vec2 p, float seed) {
  float cell = floor(p.x);
  float inside = -1.0;
  for (int i = -2; i <= 2; i++) {
    float at = cell + float(i);
    float along = fract((at + 0.5) / 7.0) * 2.0 - 1.0;
    float all = 0.45 + 0.55 * dice(vec2(floor((at + 0.5) / 7.0), seed + 9.0));
    float size = all * (1.0 - 1.15 * along * along) * (0.75 + 0.75 * dice(vec2(at, seed)));
    inside = max(inside, size - length(vec2(p.x - at - 0.2 - 0.6 * dice(vec2(at, seed + 5.0)), p.y)));
  }
  return min(inside, p.y);
}

vec3 sky(vec3 direction) {
  float up = max(direction.y, 0.0);
  vec3 colour = mix(uOwnLow, uOwnHigh, smoothstep(0.0, 0.62, up));
  float round = atan(direction.x, direction.z);

  if (uStars > 0.0 && direction.y > 0.05) {
    vec2 place = vec2(round * 26.0, asin(direction.y) * 26.0);
    vec2 cell = floor(place);
    vec2 middle = vec2(dice(cell + 11.3), dice(cell + 27.9)) * 0.7 + 0.15;
    float size = 0.03 + 0.05 * dice(cell + 3.7);
    float star = step(0.62, dice(cell + 41.0)) * (1.0 - cutAt(size, distance(place - cell, middle)));
    vec3 moon = normalize(vec3(-0.33, 0.36, 0.87));
    float disc = cutAt(0.9992, dot(direction, moon)) * (1.0 - cutAt(0.99915, dot(direction, normalize(moon + vec3(0.017, 0.011, 0.0)))));
    colour = mix(colour, ${glsl(PAPER)}, max(star * 0.8, disc) * min(uStars * 1.4, 1.0));
  }
  float toSun = dot(direction, uSun);
  vec3 sunny = mix(uOwnSunInk, vec3(1.0), 0.35);
  if (uSun.y > -0.05) {
    colour = mix(colour, mix(colour, sunny, 0.35), cutAt(0.985, toSun));
    colour = mix(colour, sunny * 1.05, cutAt(0.9965, toSun));
  }

  // Two rows of clouds, the far one smaller and paler.
  for (int i = 0; i < 2; i++) {
    float far = float(1 - i);
    float scale = mix(5.0, 10.0, far);
    vec2 place = vec2(round * scale + uTime * mix(0.004, 0.0015, far) + 7.3 * far, (direction.y - mix(0.27, 0.13, far)) * scale * mix(1.4, 1.7, far));
    float v = bank(place, 30.5 + 17.0 * far) - 0.05;
    // Light comes from above and from the side of the sun, the base lies in the shade.
    float lit = cutAt(0.0, bank(place + vec2(0.1, -0.16), 30.5 + 17.0 * far) - 0.05);
    vec3 cloud = mix(mix(uOwnHigh, uOwnLow, 0.55), mix(uOwnLow, sunny, 0.65 * max(1.0 - 2.0 * uStars, 0.0)), lit);
    colour = mix(colour, cloud, cutAt(0.0, v) * mix(0.95, 0.7, far));
  }
  return colour / uOwnExposure;
}
`;
