/**
 * The board behind the table: a sky laid on with a brush as wide as a hand, clouds of cotton wool, and at night holes in
 * the board with a lamp behind them.
 */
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

/** Strokes beside each other, each with its own load of paint and the hairs of the brush in it. */
float strokes(vec2 p, float turn) {
  p = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * p;
  float row = floor(p.y);
  p.x += 7.0 * dice(vec2(row, 3.0));
  float load = hills(vec2(p.x * 0.5, row * 5.3));
  float hairs = hills(vec2(p.x * 0.7, p.y * 9.0));
  return (load - 0.5) + 0.45 * (hairs - 0.5) - 0.3 * smoothstep(0.36, 0.5, abs(fract(p.y) - 0.5));
}

vec3 sky(vec3 direction) {
  vec2 board = vec2(atan(direction.x, direction.z) * 7.0, direction.y * 16.0);
  float across = smoothstep(0.42, 0.58, hills(board * vec2(0.55, 0.3) + 5.1));
  float paint = mix(strokes(board, 0.12), strokes(board + 19.0, -0.42), across);
  float up = max(direction.y + 0.055 * paint * smoothstep(0.0, 0.1, direction.y), 0.0);
  vec3 light = mix(uHorizon, uZenith, 1.0 - exp(-4.2 * up));
  light *= 1.0 + 0.07 * paint;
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
    // Cotton wool is dense in the middle and has a border of loose hairs.
    float hairs = hills(place * vec2(34.0, 22.0) + 6.0 * hills(place * 7.0));
    float thick = billow(place) - 0.5;
    float cover = smoothstep(0.0, 0.1, thick - 0.05 * hairs + 0.012);
    float lit = clamp((thick - (billow(place + normalize(uSun.xz + 1e-4) * 0.16) - 0.5)) * 3.8 + 0.5 + 0.22 * (hairs - 0.5), 0.0, 1.0);
    vec3 cloud = mix(uHorizon * 0.62 + uZenith * 0.3, uHorizon * 0.8 + warm * 0.55, lit);
    light = mix(light, cloud, cover * smoothstep(0.012, 0.14, direction.y) * 0.94);
  }
  return light;
}
`;
