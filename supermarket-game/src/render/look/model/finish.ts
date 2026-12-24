/** From light to colours: deep, warm shade, a soft shoulder towards paper white, and corners that fall off a little. */
export const finish = /* glsl */ `
vec3 finish(vec2 at) {
  vec3 light = max(sceneAt(at).rgb, 0.0) * uExposure;

  const float knee = 0.42;
  const float white = 0.96;
  float peak = max(max(light.r, light.g), max(light.b, 1e-5));
  float printed = 1.07 * pow(peak, 1.13);
  if (printed > knee) printed = knee + (white - knee) * (1.0 - exp(-(printed - knee) / (white - knee)));
  vec3 colour = light * (printed / peak);
  float over = max(peak - printed, 0.0);
  colour = mix(colour, vec3(printed) * vec3(1.0, 0.965, 0.89), 1.0 - 1.0 / (0.12 * over + 1.0));

  float tone = dot(colour, vec3(0.2126, 0.7152, 0.0722));
  colour = max(mix(vec3(tone), colour, 1.07), 0.0);
  vec2 aside = (at - 0.5) * vec2(1.0, 0.75);
  colour *= 1.0 - 0.6 * dot(aside, aside);
  return colour * 0.99 + vec3(0.0085, 0.0062, 0.0048);
}
`;
