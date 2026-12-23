/** How surfaces answer to light in the plain look: matt body, soft gloss, a thin varnish on enamel and painted wood. */
export const shade = /* glsl */ `
/** Share of light a glossy surface sends back, for light from everywhere. Fitted curves instead of a table. */
vec3 glossShare(vec3 atRight, float roughness, float facing) {
  vec4 r = roughness * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04);
  float a = min(r.x * r.x, exp2(-9.28 * facing)) * r.x + r.y;
  vec2 share = vec2(-1.04, 1.04) * a + r.zw;
  return atRight * share.x + share.y;
}

/** The bright spot the sun leaves on it. */
float spot(vec3 normal, vec3 view, vec3 sunward, float roughness) {
  vec3 between = normalize(view + sunward);
  float a = roughness * roughness;
  float nh = max(dot(normal, between), 0.0);
  float d = nh * nh * (a * a - 1.0) + 1.0;
  float lh = max(dot(sunward, between), 0.1);
  return a * a / (d * d * lh * lh * (roughness * 4.0 + 2.0));
}

/** Light in a corner has met its walls before: it is darker, but takes on their colour. Half of it, or shade turns brown. */
vec3 inCorner(float openness, vec3 own) {
  vec3 ink = mix(vec3(dot(own, vec3(0.2126, 0.7152, 0.0722))), own, 0.5);
  vec3 a = 2.0404 * ink - 0.3324;
  vec3 b = -4.7951 * ink + 0.6417;
  vec3 c = 2.7552 * ink + 0.6903;
  return max(vec3(openness), ((openness * a + b) * openness + c) * openness);
}

vec3 shade(Surface s, Light l) {
  vec3 ink = s.ink * (1.0 + 0.22 * s.edge);
  vec3 body = ink * (1.0 - s.metal);
  // Under a varnish little is left to shine. The ink of a metal is how it looks in a room; the metal itself is brighter.
  vec3 atRight = mix(vec3(0.04 * (1.0 - 0.7 * s.coat)), sqrt(ink), s.metal);
  float facing = clamp(dot(s.normal, s.view), 0.02, 1.0);
  float sun = max(dot(s.normal, l.sunward), 0.0) * l.sunny;
  // Gloss needs a free way in the mirror direction, so it leaves corners sooner than matt light does.
  float open = clamp(pow(facing + s.openness, exp2(-16.0 * s.roughness - 1.0)) - 1.0 + s.openness, 0.0, 1.0);
  // What a metal mirrors in a corner is the corner, which is dim but not black.
  open = mix(open, 0.35 + 0.65 * open, s.metal);
  // Labels keep their colours: a sheen, but no veil.
  open *= 1.0 - 0.7 * s.label;

  vec3 sunlight = l.sun * sun;
  vec3 light = body * (sunlight + l.ambient * inCorner(s.openness, ink));
  bool isCoated = s.coat > 0.01;
  // In a warm room one still sees that steel is grey.
  vec3 mirrored = mix(l.mirror, vec3(dot(l.mirror, vec3(0.2126, 0.7152, 0.0722))), 0.55 * s.metal);
  light += (isCoated ? l.soft : mirrored) * glossShare(atRight, s.roughness, facing) * open;
  vec3 highlight = sunlight * atRight * spot(s.normal, s.view, l.sunward, s.roughness);
  if (isCoated) {
    float share = s.coat * (1.0 - 0.7 * s.label) * (0.04 + 0.96 * pow(1.0 - facing, 5.0));
    light = light * (1.0 - share) + l.mirror * share * open;
    highlight += sunlight * 0.04 * s.coat * spot(s.normal, s.view, l.sunward, calm(0.16, s));
  }
  // Brighter than this it would only make thin edges sparkle.
  return light + min(highlight, vec3(2.2)) + ink * s.glow;
}

vec4 shadeGlass(Surface s, Light l) {
  float facing = clamp(abs(dot(s.normal, s.view)), 0.02, 1.0);
  float share = 0.04 + 0.96 * pow(1.0 - facing, 5.0);
  float sun = abs(dot(s.normal, l.sunward)) * l.sunny;
  vec3 body = s.ink * (l.ambient + l.sun * sun * 0.6) * s.opacity * (1.0 - share);
  vec3 gloss = l.mirror * share + l.sun * l.sunny * spot(s.normal, s.view, l.sunward, calm(0.1, s)) * 0.04;
  return vec4(body + gloss + s.ink * s.glow, clamp(s.opacity + share, 0.0, 1.0));
}
`;
