/** Panes, bottles and jars. Old glass was drawn, not poured: what it mirrors swims a little. */
export const glassShader = /* glsl */ `
vec4 shadeGlass(Surface s, Light l) {
  float facing = clamp(abs(dot(s.normal, s.view)), 0.02, 1.0);
  float away = 1.0 - facing;
  float share = 0.04 + 0.96 * away * away * away * away * away;
  float sun = abs(dot(s.normal, l.sunward)) * l.sunny;
  vec3 mirrored = reflect(-s.view, s.normal);
  vec3 soft = lightFrom(l.volume, mirrored);
  vec3 picture = mirrorAt(s.position, mirrored, s.coat > 0.01 ? calm(0.12, s) : s.roughness, soft) + l.gleam;
#ifdef SHELVED
  picture *= mirrorLight(mirrored, vFront, vShelf);
#endif
#ifdef GLOSS
  vec3 normal = normalize(s.normal + 0.02 * vec3(sin(s.position.y * 9.0 + 2.0 * sin(s.position.x * 5.0)), sin(s.position.x * 8.0 + 1.5 * sin(s.position.y * 6.0)), 0.0));
  mirrored = reflect(-s.view, dot(normal, s.view) < 0.0 ? -normal : normal);
  ONLY_IF(outdoors < 0.5) {
    float here = brightness(vec3(l.volume[0].w, l.volume[1].w, l.volume[2].w));
    picture += behindGlass(mirrored.y) * 4.6 * frontIn(s.position, mirrored, 0.12).x * smoothstep(0.4, 1.1, brightness(soft) / max(here, 1e-3));
  }
  ONLY_IF(outdoors >= 0.5 && s.view.z > 0.0) picture = streetIn(s.position, mirrored, 0.05) + lampsIn(s.position, mirrored, 0.2);
#endif
  vec3 ambient = lightFrom(l.volume, s.normal) + l.lamps;
#ifdef SHELVED
  ambient *= s.openness;
#endif
  vec3 body = s.ink * (ambient + l.sun * sun * 0.6) * s.opacity * (1.0 - share);
  vec3 gloss = picture * share + l.sun * l.sunny * spot(s.normal, s.view, l.sunward, calm(0.1, s)) * 0.04;
  return vec4(body + gloss + s.ink * s.glow, clamp(s.opacity + share, 0.0, 1.0));
}
`;
