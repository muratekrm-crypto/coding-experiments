/** Looks to try on the bench room. `ink` is no proposal: it proves that every piece of a look can be swapped. */
import { CRAFTS } from '../../world/looks/crafts.ts';
import { PUPPET_FILM } from '../../world/looks/look.ts';
import type { Look } from '../../world/render/look.ts';

export const LOOKS: Readonly<Record<string, Look>> = {
  film: PUPPET_FILM,
  ink: {
    ...PUPPET_FILM,
    name: 'ink',
    palette: { tile_blue: '7FC4B8', plaster_old: 'E4D6B4' },
    crafts: { ...CRAFTS, plaster: { ...CRAFTS.plaster, bump: 0.3 }, concrete: { ...CRAFTS.concrete, bump: 0.3 } },
    outlines: true,
    surface: /* glsl */ `
void lookSurface(inout Surface s) {
  s.colour = mix(s.colour, vec3(lum(s.colour)), -0.15);
}`,
    shade: /* glsl */ `
vec3 lookShade(Surface s) {
  float freely;
  vec3 light = bakedLight(s, freely) * mix(0.35, 1.0, s.open);
  light += uSunColour * sunlit(s.pos, s.plain, s.inside) * max(dot(s.normal, uSunTo), 0.0);
  vec3 to;
  float distance;
  vec3 lamp = lampLight(s.pos, to, distance);
  if (most(lamp) > 0.0005) light += lamp * lamplit(s.pos, s.plain, to, distance) * max(dot(s.normal, to), 0.0);
  // Three tones and a little of the light itself.
  float level = log2(max(lum(light), 1e-4)) + s.tone * 0.5;
  float tone = exp2(floor(level) + smoothstep(0.4, 0.6, fract(level)));
  vec3 flatly = light / max(lum(light), 1e-4) * tone;
  vec3 mirror = surroundings(s.pos, reflect(-s.eye, s.coatNormal), 0.2, s.inside);
  return s.colour * mix(light, flatly, 0.75) + mirror * max(s.metal * 0.6, s.coat * 0.06) * mix(vec3(1.0), s.colour, s.metal) + s.glow;
}`,
    finish: /* glsl */ `
vec3 lookFinish(vec3 colour, vec2 uv) {
  vec2 px = 1.2 / uSize;
  vec4 a = textureLod(uShape, uv - px, 0.0), b = textureLod(uShape, uv + px, 0.0);
  vec4 c = textureLod(uShape, uv + vec2(px.x, -px.y), 0.0), d = textureLod(uShape, uv + vec2(-px.x, px.y), 0.0);
  float turn = length(a.rgb - b.rgb) + length(c.rgb - d.rgb);
  float other = abs(a.a - b.a) + abs(c.a - d.a);
  float line = smoothstep(0.35, 0.7, turn) * 0.8 + step(0.002, other) * 0.5;
  return mix(colour, vec3(0.07, 0.06, 0.09), min(line, 0.85));
}`,
    lens: { ...PUPPET_FILM.lens, bloom: 0.25, vignette: 0.15 },
    grade: (grade) => ({ ...grade, saturation: grade.saturation * 1.1 }),
  },
};
