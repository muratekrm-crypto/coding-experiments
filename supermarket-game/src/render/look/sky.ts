/** The sky as somebody paints it who has looked at it: a clean gradient, heaped clouds in a few flat tones, stars and a thin moon. */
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

/**
 * A row of heaped clouds, painted one puff over the other: large ones in the middle of a bank, small ones at its ends and in
 * front. x: how much of the cloud covers, y: how much light the puff on top gets here, z: height above the base.
 */
vec3 heaps(vec2 p, float seed, vec2 sunward) {
  vec3 made = vec3(0.0);
  float cell = floor(p.x);
  for (int i = 0; i < 6; i++) {
    // From behind to the front, which is the same as from large to small.
    float at = cell + float(i % 3) - 1.0;
    bool isFront = i > 2;
    float nth = floor((at + 0.5) / 5.0);
    float along = fract((at + 0.5) / 5.0) * 2.0 - 1.0;
    float bulk = max(dice(vec2(nth, seed)) * 1.5 - 0.25, 0.0) * (1.0 - along * along);
    if (bulk < 0.05) continue;
    vec2 shake = vec2(dice(vec2(at, seed + (isFront ? 3.0 : 5.0))), dice(vec2(at, seed + (isFront ? 7.0 : 11.0))));
    float size = bulk * (isFront ? 0.42 + 0.25 * shake.y : 0.75 + 0.45 * shake.y);
    vec2 q = (p - vec2(at + 0.5 + (shake.x - 0.5) * 0.7, isFront ? 0.1 * size : 0.35 * size)) / size;
    // No puff is a circle.
    float round = length(q * vec2(0.82, 1.0)) + 0.05 * sin(5.0 * atan(q.y, q.x) + 6.0 * shake.x);
    float inside = smoothstep(1.0, 0.93, round);
    float light = smoothstep(-0.05, 0.45, dot(q, sunward) + 0.12 * sin(q.x * 6.0 + 9.0 * shake.y));
    made.y = mix(made.y, light, inside);
    made.x = max(made.x, inside);
  }
  made.z = p.y;
  return made;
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
  vec3 clear = light;
  float round = atan(direction.x, direction.z);
  vec3 shaded = mix(uHorizon, uZenith, 0.45) * vec3(1.02, 0.95, 1.05);
  vec3 lit = uHorizon * 0.7 + warm * 0.55 + 0.1 * uZenith;
  // High up a few dry strokes of a broad brush.
  vec2 high = vec2(round * 2.2 + direction.y * 1.5 + uTime * 0.0008, direction.y * 13.0 - round * 1.3);
  float stroke = smoothstep(0.56, 0.78, hills(high) * 0.75 + 0.25 * hills(high * vec2(5.0, 3.1) + 4.7)) * smoothstep(0.3, 0.5, direction.y);
  light = mix(light, mix(lit, clear, 0.4), 0.55 * stroke);
  // Below them two rows of heaps, the far one paler. They move with the wind, the near one faster.
  vec2 sunward = normalize(vec2(clamp(sin(atan(uSun.x, uSun.z) - round) * 1.5, -1.0, 1.0), 0.75));
  for (int i = 0; i < 2; i++) {
    float far = float(1 - i);
    float scale = mix(5.0, 11.0, far);
    vec2 place = vec2(round * scale + uTime * mix(0.004, 0.0015, far) + 7.3 * far, (direction.y - mix(0.27, 0.1, far)) * scale * mix(1.25, 1.5, far));
    if (place.y < -0.05 || place.y > 1.9) continue;
    vec3 heap = heaps(place, 30.5 + 17.0 * far, sunward);
    vec3 cloud = mix(shaded, lit, heap.y * (0.55 + 0.45 * smoothstep(0.0, 0.6, heap.z)));
    cloud = mix(cloud, clear, 0.35 * far);
    light = mix(light, cloud, heap.x * smoothstep(-0.02, 0.1, heap.z) * 0.95);
  }
  return light;
}
`;
