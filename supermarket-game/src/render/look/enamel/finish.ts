/**
 * The film: deep, clear colours, a long shoulder in which paper in the sun is nearly white and still paper, shade that is
 * dark without being black, and the finest grain.
 */
export const finish = /* glsl */ `
float lowNoise(vec2 p) {
  vec3 q = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

vec3 onFilm(vec3 light) {
  const float middle = 0.27;
  const float knee = 0.42;
  const float white = 0.98;
  vec3 y = middle * pow(max(light, 1e-5) / middle, vec3(1.2));
  vec3 above = max(y - knee, 0.0) / (white - knee);
  return mix(y, knee + (white - knee) * above * (1.0 + 0.012 * above) / (1.0 + 0.94 * above), step(knee, y));
}

/** Four times between the squares of a small picture, so that they are not seen. */
vec3 around(vec2 at, float level) {
  vec2 side = exp2(level) * 0.6 / uSize;
  return 0.25 * max(softAt(at + side, level).rgb + softAt(at - side, level).rgb + softAt(at + vec2(side.x, -side.y), level).rgb + softAt(at + vec2(-side.x, side.y), level).rgb, 0.0);
}

vec3 finish(vec2 at) {
  vec3 light = max(sceneAt(at).rgb, 0.0);
  // Halation: what is very bright goes through the film, comes back from behind it and leaves a red hem. So it is seen
  // around the glass of a lamp and nowhere else: a white coat below it stays under the limit.
  light += max(around(at, 4.2) - 0.9, 0.0) * vec3(0.06, 0.024, 0.009);
  light *= uExposure * 0.84;
  // A lens gives its corners a little less.
  vec2 off = (at - 0.5) * vec2(1.0, 0.8);
  light *= 1.0 - 0.2 * smoothstep(0.1, 0.55, dot(off, off) * 2.0);

  // Half as film does it, where every layer has its own way to white, and half as print does it, with the hue held.
  float peak = max(max(light.r, light.g), max(light.b, 1e-5));
  vec3 colour = mix(onFilm(light), light * (onFilm(vec3(peak)).x / peak), 0.5);
  float tone = dot(colour, vec3(0.2126, 0.7152, 0.0722));
  colour = max(mix(vec3(tone), colour, 1.1), 0.0);

  // Shade keeps a little ink, a blue one.
  colour = colour * 0.99 + vec3(0.004, 0.005, 0.007);
  float grain = lowNoise(floor(at * uSize) + floor(uTime * 24.0) * vec2(37.0, 17.0)) - 0.5;
  return colour * (1.0 + grain * 0.05 * (1.0 - tone));
}
`;
