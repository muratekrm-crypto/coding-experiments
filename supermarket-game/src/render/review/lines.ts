/**
 * A look for the review page only: light in three steps, a shade ink for every ink, lines around things, a soft shine. It
 * is there to prove that a look can change all of this while the game runs; `?stage=furniture`, key L.
 */
import { palette } from '../../data/index';
import type { Ink } from '../../data/types';
import { base } from '../look/base/base';
import type { Look } from '../look/look';

/** Every ink on its way to navy. */
const shades = Object.fromEntries(Object.entries(palette).map(([name, hex]) => {
  const part = (code: string, at: number) => Number.parseInt(code.slice(at, at + 2), 16);
  const mixed = [1, 3, 5].map((at) => Math.round(part(hex, at) * 0.5 + part(palette.navy, at) * 0.34));
  return [name, `#${mixed.map((value) => value.toString(16).padStart(2, '0')).join('')}`];
})) as Record<Ink, string>;

const shade = /* glsl */ `
uniform float uOwnSteps;

vec3 shade(Surface s, Light l) {
  float sun = max(dot(s.normal, l.sunward), 0.0) * l.sunny;
  float ambient = dot(l.ambient, vec3(0.2126, 0.7152, 0.0722)) * mix(0.5, 1.0, s.openness);
  float light = clamp(sun * 0.8 + ambient * 0.9, 0.0, 1.0);
  float stepped = light * uOwnSteps;
  float edge = max(fwidth(stepped), 1e-4);
  float flatLight = (floor(stepped) + smoothstep(1.0 - edge, 1.0, fract(stepped))) / uOwnSteps;
  vec3 colour = mix(s.shadeInk, s.ink, clamp(flatLight + 0.12, 0.0, 1.0)) * mix(vec3(1.0), l.sun / 1.7, 0.4 * step(0.5, l.sunny));
  // No two pieces have quite the same ink, and polished ones show one hard step of the room.
  colour *= 0.95 + 0.1 * s.piece;
  colour += step(0.55, dot(l.mirror, vec3(0.3333))) * 0.12 * max(s.coat, s.metal);
  return colour + s.ink * s.glow;
}

vec4 shadeGlass(Surface s, Light l) {
  float shine = pow(1.0 - clamp(abs(dot(s.normal, s.view)), 0.0, 1.0), 4.0);
  return vec4(s.ink * s.opacity * 0.8 + vec3(shine * 0.5) + s.ink * s.glow, clamp(s.opacity + shine * 0.5, 0.0, 1.0));
}
`;

/** Only the direction and the distance, and that it is printed: labels need no lines inside. */
const shape = /* glsl */ `
vec4 shape(Surface s, float distance) {
  return vec4(normalize(s.face).xy, s.label, distance);
}
`;

const finish = /* glsl */ `
vec3 finish(vec2 at) {
  vec2 pixel = 1.0 / uSize;
  vec4 here = shapeAt(at);
  float line = 0.0;
  for (int i = 0; i < 4; i++) {
    vec2 way = i == 0 ? vec2(pixel.x, 0.0) : i == 1 ? vec2(-pixel.x, 0.0) : i == 2 ? vec2(0.0, pixel.y) : vec2(0.0, -pixel.y);
    vec4 there = shapeAt(at + way);
    line = max(line, smoothstep(0.04, 0.09, (there.w - here.w) / max(here.w, 0.3)));
    line = max(line, smoothstep(0.5, 0.9, distance(there.xy, here.xy)) * step(here.w, 60.0) * (1.0 - here.z * there.z));
  }
  vec3 colour = sceneAt(at).rgb * mix(1.0, uExposure, 0.35);
  colour += max(softAt(at, 4.0).rgb - 1.0, 0.0) * 0.4;
  return mix(colour, vec3(0.018, 0.015, 0.012), line * smoothstep(40.0, 4.0, here.w) * 0.85);
}
`;

export const lines: Look = {
  id: 'review_lines', shade, shape, finish, sky: base.sky, shades, silhouettes: true, softened: true, steps: 12,
  uniforms: { uOwnSteps: { value: 3 } },
  hours: { keys: base.hours.keys.map((key) => ({ ...key, height: key.height * 0.8 })) },
  material: (spec) => ({ ...spec, grainStrength: spec.second ? spec.grainStrength : 0 }),
};
