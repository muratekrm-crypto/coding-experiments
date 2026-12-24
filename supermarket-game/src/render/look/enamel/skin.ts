/**
 * Skin and eyes, for every face from blush to cocoa. Skin is no paint: light goes in, travels, and comes out red. So the
 * border of a shadow is red, folds are red and never black, and the far side of a face is dim but alive. What lies on top
 * is a soft shine that does not depend on the colour of the skin; dark skin lives from it.
 */
export const skinShader = /* glsl */ `
vec3 skin(Surface s, Light l, Room room) {
  // A face right under a lamp is lit, not burnt.
  room.bright = min(room.bright, 1.05) / (1.0 + 0.8 * max(room.here - 0.7, 0.0) * (1.0 - room.day));
  float facing = clamp(dot(s.normal, s.view), 0.02, 1.0);
  vec3 round = normalize(mix(s.normal, s.face, 0.5));

  // Light from one side, as for a portrait: mostly from where it really comes from, a little from above.
  vec3 key = normalize(room.main + vec3(0.0, 0.15, 0.0));
  float turned = dot(round, key);
  float strong = 0.45 + 0.55 * room.share;
  vec3 plainly = max(lightFrom(l.volume, s.normal), 1e-4);
  vec3 ambient = l.ambient;
  if (outdoors < 0.5) ambient *= clamp(fromAround(l.volume, room.mean, round, vec3(0.6, 0.85, 1.0)) / plainly, 0.3, 2.2) * room.bright;
  vec3 lit = smoothstep(vec3(-1.0, -0.72, -0.62), vec3(0.85, 0.95, 1.0), vec3(turned));
  ambient *= mix(vec3(1.0), mix(vec3(0.64, 0.585, 0.6), vec3(1.3, 1.36, 1.38), lit), strong);
  ambient = developed(ambient, room, 0.35, 0.45 * room.day);
  // Under a lamp only the lit side is warm. What lies in the shade there belongs to the night.
  vec3 pale = mix(ambient, vec3(brightness(ambient)), 0.55);
  ambient = mix(pale * mix(vec3(0.74, 0.94, 1.3), vec3(1.1, 1.0, 0.86), lit), ambient, max(room.day, 0.5 * room.lantern));
  // Blood in the folds: between fingers, beside the nose, behind the ears.
  ambient *= pow(vec3(s.openness), vec3(0.4, 0.85, 1.05));

  // The sun: it reaches a little around, and red further than the rest.
  float at = dot(round, l.sunward);
  vec3 reach = smoothstep(vec3(-0.3, -0.1, -0.05), vec3(1.0), vec3(at));
  vec3 sunlight = l.sun * l.sunny * reach * (0.65 + 0.35 * reach);

  // Lit skin is creamier than its ink, shaded skin deeper.
  float tone = brightness(s.ink);
  vec3 cream = mix(s.ink, tone * vec3(1.16, 0.98, 0.84), 0.32);
  vec3 deep = s.ink * mix(vec3(1.0), s.ink / max(s.ink.r, 0.02), 0.06);
  vec3 ink = mix(deep, cream, smoothstep(0.2, 0.9, brightness(ambient + sunlight)));
  vec3 light = ink * (ambient + sunlight);

  // Shine: broad on brow and cheek, small on the tip of the nose, and down against the light.
  vec3 between = normalize(key + s.view);
  float nh = max(dot(s.normal, between), 0.0);
  float broad = pow(nh, 12.0) * 0.09 + pow(nh, 60.0) * 0.11;
  vec3 shine = mix(vec3(room.here), room.mean, 0.5) * room.bright;
  light += shine * vec3(1.0, 0.97, 0.93) * broad * (0.6 + 1.6 * room.share) * s.openness;
  // Not in the very last pixel, or the outline glitters.
  float rim = pow(1.0 - facing, 3.0) * smoothstep(0.0, 0.3, facing) * s.openness;
  light += min(max(l.soft, 0.4 * room.mean) * room.bright, vec3(1.0)) * vec3(1.0, 0.86, 0.76) * rim * 0.3;
  light += l.sun * l.sunny * max(at, 0.0) * (0.03 * spot(s.normal, s.view, l.sunward, 0.42) + rim * 0.12);
  return light + s.ink * s.glow;
}

/** Whoever looks at us has a window in the eye, with its bar, or a lamp. */
vec3 eye(Surface s, Light l, Room room) {
  float facing = clamp(dot(s.normal, s.view), 0.02, 1.0);
  vec3 to = normalize(room.main * (0.3 + room.share) + s.view * 0.75 + vec3(0.0, 0.45, 0.0));
  vec3 middle = normalize(to + s.view);
  vec3 aside = normalize(cross(vec3(0.0, 1.0, 0.0), middle));
  vec2 off = vec2(dot(s.normal, aside), dot(s.normal, cross(middle, aside)));
  float blur = max(0.05, 1.2 * sqrt(s.bend));
  vec2 inside = 1.0 - smoothstep(vec2(0.15, 0.2) - blur, vec2(0.15, 0.2) + blur, abs(off));
  float spark = inside.x * inside.y * step(0.0, dot(s.normal, middle));
  spark *= 1.0 - 0.6 * (1.0 - smoothstep(0.02, 0.05, abs(off.y - 0.05))) * (1.0 - smoothstep(0.05, 0.12, blur));
  // Light that has gone in there leaves on the other side, brown and warm.
  float glow = smoothstep(0.75, 1.0, dot(s.normal, normalize(s.view * 1.2 - to * 0.5)));
  vec3 light = s.ink * (0.45 * min(l.ambient, vec3(1.0)) + l.sun * l.sunny * max(dot(s.normal, l.sunward), 0.0));
  light += vec3(0.1, 0.055, 0.03) * glow * min(room.mean, vec3(1.0));
  light += spark * (0.5 + 1.1 * min(room.here, 1.0)) * mix(vec3(1.0), room.mean / room.here, 0.4);
  return light + l.mirror * (0.03 + 0.5 * pow(1.0 - facing, 4.0));
}
`;
