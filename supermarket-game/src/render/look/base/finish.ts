/**
 * From light to a colour on the screen, like a good print: straight in the shade, then ever softer towards white, never
 * quite black. White paper in the shade of the shop (0.45) comes out as it is, in the full sun (2) it still has its colour.
 */
export const finish = /* glsl */ `
float lowNoise(vec2 p) {
  vec3 q = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

vec3 finish(vec2 at) {
  vec3 light = max(sceneAt(at).rgb, 0.0) * uExposure;

  // The brightest channel follows the curve and takes the others along: printed colours keep their hue in the sun.
  const float knee = 0.3;
  const float white = 0.95;
  float peak = max(max(light.r, light.g), max(light.b, 1e-5));
  float printed = pow(peak, 1.06);
  if (printed > knee) printed = knee + (white - knee) * (1.0 - exp(-(printed - knee) / (white - knee)));
  vec3 colour = light * (printed / peak);
  float over = max(peak - printed, 0.0);
  colour = mix(colour, vec3(printed) * vec3(1.0, 0.985, 0.955), 1.0 - 1.0 / (0.1 * over + 1.0));

  // Shade keeps a little ink.
  colour = colour * 0.995 + vec3(0.0052, 0.0046, 0.005);

  // Fine film grain, strongest in the middle tones.
  float tone = dot(colour, vec3(0.2126, 0.7152, 0.0722));
  float grain = lowNoise(floor(at * uSize) + floor(uTime * 24.0) * vec2(37.0, 17.0)) - 0.5;
  return colour * (1.0 + grain * 0.045 * (1.0 - tone));
}
`;
