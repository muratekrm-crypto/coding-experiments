/** A painted sky: a clean gradient, a few flat-bottomed clouds that the sun lights from one side, stars and a thin moon. */
export const sky = /* glsl */ `
float dice(vec2 p) {
  vec3 q = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float hills(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = p - cell;
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(dice(cell), dice(cell + vec2(1.0, 0.0)), f.x), mix(dice(cell + vec2(0.0, 1.0)), dice(cell + vec2(1.0)), f.x), f.y);
}

float billow(vec2 p) {
  float sum = 0.0;
  float share = 0.5;
  for (int i = 0; i < 5; i++) {
    sum += share * hills(p);
    p = p * 2.03 + vec2(17.1, 9.2);
    share *= 0.5;
  }
  return sum;
}

vec3 sky(vec3 direction) {
  float up = max(direction.y, 0.0);
  vec3 light = mix(uHorizon, uZenith, 1.0 - exp(-4.2 * up));
  float toSun = max(dot(direction, uSun), 0.0);
  vec3 warm = uSunColour / 3.0;
  light += warm * (0.28 * pow(toSun, 6.0) * exp(-3.0 * up) + 0.35 * pow(toSun, 90.0));
  light += warm * 14.0 * smoothstep(0.99965, 0.99985, toSun);

  if (uStars > 0.0 && direction.y > 0.02) {
    vec2 place = vec2(atan(direction.x, direction.z) * 95.0, asin(direction.y) * 95.0);
    vec2 cell = floor(place);
    float bright = dice(cell + 3.7);
    vec2 middle = vec2(dice(cell + 11.3), dice(cell + 27.9)) * 0.7 + 0.15;
    light += vec3(0.85, 0.9, 1.0) * uStars * smoothstep(0.1, 0.02, distance(place - cell, middle)) * step(0.93, bright) * (0.25 + 6.0 * (bright - 0.93));
    vec3 moon = normalize(vec3(-0.33, 0.36, 0.87));
    float disc = smoothstep(0.99935, 0.9995, dot(direction, moon));
    float bite = smoothstep(0.9993, 0.99955, dot(direction, normalize(moon + vec3(0.012, 0.008, 0.0))));
    light += vec3(1.0, 0.93, 0.78) * uStars * (disc * (1.0 - bite) + 0.012 * pow(max(dot(direction, moon), 0.0), 60.0));
  }

  // Clouds lie on a flat sheet high above the harbour, so that they grow smaller towards the horizon.
  if (direction.y > 0.012) {
    vec2 place = direction.xz / (direction.y + 0.09) * 0.85 + vec2(uTime * 0.0012, 3.1);
    float thick = billow(place) - 0.5;
    float cover = smoothstep(0.0, 0.16, thick);
    float lit = clamp((thick - (billow(place + normalize(uSun.xz + 1e-4) * 0.16) - 0.5)) * 3.2 + 0.55, 0.0, 1.0);
    vec3 cloud = mix(uHorizon * 0.62 + uZenith * 0.3, uHorizon * 0.8 + warm * 0.55, lit);
    light = mix(light, cloud, cover * smoothstep(0.012, 0.14, direction.y) * 0.86);
  }
  return light;
}
`;
