/**
 * The same look for small machines: one path through all kinds of surface, and nothing mirrored but the light from there.
 * Shade is violet here too, mint stays mint, and print can be read in every light; what is missing is what one only sees
 * when both stand side by side. GLSL: `vec3 solid(Surface s, Light l, Room room, float kind)`, like the one in solid.ts.
 */
export const plain = /* glsl */ `
/** From 0 to 1 while x goes on from \`from\`, in a straight line. */
float ramp(float from, float perUnit, float x) { return clamp((x - from) * perUnit, 0.0, 1.0); }

vec3 solid(Surface s, Light l, Room room, float kind) {
  vec3 ink = s.ink * (1.0 + 0.22 * s.edge);
  float cool = ramp(-0.02, 7.5, (max(ink.b, 0.75 * ink.g) - ink.r) / max(max(ink.r, ink.g), max(ink.b, 0.02)));
#ifdef LABELS
  float known = max(mix(0.4, uKnown, s.label), 0.8 * cool);
#else
  float known = max(kind == HAIR ? 0.7 : kind == MATT || kind == FLOOR ? 0.2 : 0.4, 0.8 * cool);
#endif

  vec3 side = lightFrom(l.volume, s.normal);
  vec3 ambient = side * (room.bright * (0.72 + 0.28 * brightness(side) * room.under));
#ifdef SHELVED
  ambient *= uShelf * inversesqrt(clamp(room.bright, 0.25, 1.0));
#endif
  float much = brightness(ambient);
  float dim = 1.0 - ramp(0.3, 1.8, much * s.openness * uDim);
  // The film, see developed() in room.ts.
  float lamp = max(ramp(0.0625, 5.6, room.here), uLantern);
  ambient = max((ambient * (uPlainTint + lamp * uLampInk) + much * uPlainGrey) * (1.0 - known) + (much * known) * (vec3(1.05, 1.0, 0.9) + cool * vec3(-0.1, 0.0, 0.18)), 0.0);
#ifndef SHELVED
  // No pools with an edge, but where the lamps are it is brighter than between them.
  ambient = ambient * (1.0 + uNight * (0.4 * ramp(0.08, 4.0, room.here) - 0.24)) + l.lamps;
  ONLY_IF(outdoors >= 0.5) {
    ambient = inStreet(l, room, s.normal, cool);
    dim = 0.0;
  }
#endif

  float sun = max(dot(s.normal, l.sunward), 0.0) * l.sunny;
#ifdef LABELS
  float strength = sun * uSunBright;
  float all = strength + much;
  float over = max(all - 0.8, 0.0);
  float held = min((0.8 + over / (1.0 + 2.4 * over)) / max(all, 0.01), 1.0);
  vec3 sunlight = mix(l.sun * sun, strength * vec3(1.045, 1.0, 0.9), 0.7) * held;
  ambient *= held;
  ink = mix(ink, 1.2 * ink * ink, s.label * (0.12 + 0.55 * over / (0.6 + over) + 0.25 * dim));
#else
  vec3 sunlight = l.sun * (sun * (1.0 - 0.38 * cool));
#endif
  // A golden sun would turn a green jumper into a lime: see solid.ts.
  vec3 light = mix(ink, vec3(brightness(ink)), 0.35 * cool) * sunlight + ink * ambient * inCorner(s.openness, ink) * (1.0 + dim * (uPlainShade - 1.0));

#ifdef SHELVED
  // A tin is a grey sheen, brighter where it looks up.
  light = light * (1.0 - s.metal) + sqrt(ink) * (s.metal * s.sheen * room.here * room.bright * (0.35 + 0.65 * s.openness) * clamp(0.62 + 0.5 * s.normal.y, 0.3, 0.9));
#else
  ONLY_IF(kind == FLOOR || s.coat > 0.5 || s.metal > 0.25) {
    // Wax, enamel and brass: the light from there, more of it at a shallow angle, and the sun as one bright spot.
    float away = 1.0 - clamp(dot(s.normal, s.view), 0.0, 1.0);
    vec3 atRight = mix(vec3(0.03), sqrt(ink), s.metal);
    vec3 soft = max(lightFrom(l.volume, reflect(-s.view, s.normal)) + l.gleam, 0.4 * s.metal * room.here) * room.bright;
    light = light * (1.0 - s.metal) + soft * (atRight + 0.5 * away * away * away * away) * s.sheen * mix(s.openness, 1.0, 0.4 * s.metal);
    light += l.sun * sun * atRight * min(spot(s.normal, s.view, l.sunward, s.roughness), 12.0);
  }
#endif
  return light + ink * s.glow;
}
`;
