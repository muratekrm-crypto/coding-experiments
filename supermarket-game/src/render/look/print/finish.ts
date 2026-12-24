/**
 * Two plates that do not quite meet: on the light side of a person or a thing a hairline of bare paper shows, on the other
 * the inks lie over each other. Only near by, and only where something stands well before something else.
 */
import { glsl, PAPER } from './inks';

/** Only the last number counts: one over distance, because that changes evenly along every plane. */
export const shape = /* glsl */ `
vec4 shape(Surface s, float distance) { return vec4(0.0, 0.0, 0.0, 1.0 / distance); }
`;

export const finish = /* glsl */ `
vec3 finish(vec2 at) {
  vec3 colour = max(sceneAt(at).rgb, 0.0) * uExposure;
  float here = shapeAt(at).w;
  vec2 aside = vec2(-0.72, 0.7) * max(1.0, uSize.y / 620.0) / uSize;
  float reach = 1.0 / max(here, 0.01);
  // How far away it is one hair and two hairs aside. The second one says how deep the step is, the first one how much of
  // this pixel lies before it: so the line has the soft edge of everything else and does not crawl.
  vec2 light = here - vec2(shapeAt(at + aside).w, shapeAt(at + 2.0 * aside).w);
  vec2 shady = here - vec2(shapeAt(at - aside).w, shapeAt(at - 2.0 * aside).w);
  // In metres. What is thin has something behind it on both sides, and gets no line.
  float before = reach * reach * light.y;
  float after = reach * reach * shady.y;
  // Wires and threads: something else already begins on the other side.
  vec2 thin = reach * reach * vec2(max(abs(light.x), abs(light.y)), max(abs(shady.x), abs(shady.y)));
  float near = 1.0 - smoothstep(1.3, 2.4, reach);
  float gap = clamp(light.x / max(light.y, 1e-4), 0.0, 1.0) * smoothstep(0.1, 0.3, before - 3.0 * thin.y) * near;
  float lap = clamp(shady.x / max(shady.y, 1e-4), 0.0, 1.0) * smoothstep(0.1, 0.3, after - 3.0 * thin.x) * near;
  colour = mix(colour, ${glsl(PAPER)}, 0.7 * gap);
  colour = mix(colour, colour * vec3(0.32, 0.28, 0.44), lap);
  return colour;
}
`;
