/**
 * The sea: a plane without end, found by following the line of sight down to it. It is drawn with the sky, behind everything
 * that stands, so whatever stands in the water has to end at its surface.
 */

/** Height of the water in the harbour. The street before our door is 0. */
export const SEA = -4.1;

export const sea = /* glsl */ `
/** Slope of the water at a place: a long swell, and short waves that lose themselves in the distance. */
vec2 waves(vec2 at, float fine) {
  float t = uTime * (0.6 + 0.8 * uWind);
  vec2 slope = vec2(0.0);
  slope += vec2(0.9, 0.35) * cos(dot(at, vec2(0.21, 0.08)) + t * 0.7) * 0.035;
  slope += vec2(-0.3, 0.95) * cos(dot(at, vec2(-0.11, 0.37)) + t * 0.9) * 0.04;
  slope += vec2(0.7, -0.7) * cos(dot(at, vec2(0.83, -0.79)) + t * 1.5 + 1.3 * sin(at.x * 0.3)) * 0.05 * fine;
  slope += vec2(0.98, 0.2) * cos(dot(at, vec2(1.9, 0.6)) + t * 2.1 + 1.7 * sin(at.y * 0.41)) * 0.05 * fine;
  slope += vec2(-0.5, 0.86) * cos(dot(at, vec2(-1.7, 2.9)) + t * 2.6 + 1.1 * sin(at.x * 0.77)) * 0.045 * fine * fine;
  return slope;
}

float twinkle(vec2 cell) {
  vec3 q = fract(cell.xyx * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

vec3 sea(vec3 direction) {
  float far = min((uEye.y - uSea) / max(-direction.y, 1e-4), 4000.0);
  vec2 at = uEye.xz + direction.xz * far;
  float fine = 1.0 / (1.0 + far * 0.012);
  vec2 slope = waves(at, fine);
  vec3 up = normalize(vec3(-slope.x, 1.0, -slope.y));
  vec3 back = reflect(direction, up);
  back.y = abs(back.y) + 0.06;
  back = normalize(back);
  float share = 0.03 + 0.97 * pow(1.0 - clamp(-dot(direction, up), 0.0, 1.0), 5.0);
  // From far away one looks at the sides of the waves, and they mirror more of the high sky.
  share *= mix(0.62, 0.9, fine);
  vec3 deep = uZenith * vec3(0.12, 0.26, 0.24) + uHorizon * vec3(0.03, 0.06, 0.06) + uSunColour * max(uSun.y, 0.0) * vec3(0.01, 0.03, 0.028);
  vec3 light = mix(deep, sky(back), share);
  // The path of the sun, or of the moon: sparks on the waves that lean the right way.
  vec3 shining = uSun.y > 0.0 ? uSun : normalize(vec3(-0.9, 0.4, 0.24));
  vec3 colour = uSun.y > 0.0 ? uSunColour : vec3(0.05, 0.052, 0.05) * uStars;
  vec3 mirrored = normalize(reflect(direction, vec3(0.0, 1.0, 0.0)) + vec3(slope.x, 0.0, slope.y) * 1.6);
  float path = pow(max(dot(normalize(mirrored * vec3(1.0, 0.35, 1.0)), normalize(shining * vec3(1.0, 0.35, 1.0))), 0.0), 60.0);
  vec2 cell = floor(vec2(at.x / (0.35 + far * 0.012), at.y / (0.5 + far * 0.004)));
  float spark = twinkle(cell + floor(uTime * 2.4 + 5.0 * twinkle(cell)) * 7.0);
  light += colour * path * (0.35 + 5.0 * smoothstep(0.82, 1.0, spark));
  // On a clear day a few glints everywhere.
  light += uSunColour * 0.5 * smoothstep(0.988, 1.0, spark) * smoothstep(0.02, 0.2, uSun.y) * fine;
  float air = 1.0 - exp(-max(far - 14.0, 0.0) * uAir * 0.75);
  float toSun = max(dot(direction, uSun), 0.0);
  return mix(light, uHorizon + uSunColour * (0.093 * pow(toSun, 6.0)), air * 0.8);
}
`;
