/**
 * What the opera glasses do to the finished picture. The lights in the house go down: everything becomes a print in ink on
 * dimmed paper. Only what somebody looks at keeps its light and its colour. How much it is looked at stands in the alpha
 * channel of the scene: 0 is the house, 1 the stage, below 0 a corner nobody has eyes for. Around it all lie the two
 * barrels, brass and out of focus. The finishing pass takes in both parts, src/render/finish.ts; with the glasses down it
 * asks one question per pixel.
 */
import { Vector2, Vector4, type IUniform } from 'three';
import { inkColour } from '../material/inks';

export interface GlassUniforms {
  /** How far the lights are down, how far the barrels are open, how much of the picture is seen with somebody else's eyes, and how dark a blink makes it: all 0 to 1. */
  uGlass: IUniform<Vector4>;
  /** Where the light catches the brass, in radians round the rim; and how much of the barrels is there at all, 0 to 1. */
  uGlint: IUniform<Vector2>;
}

/** One pair of glasses, one picture: whoever holds them writes, the finishing pass reads. */
export const glass: GlassUniforms = {
  uGlass: { value: new Vector4() },
  uGlint: { value: new Vector2() },
};

const vec3 = (rgb: readonly number[]) => `vec3(${rgb.map((part) => part.toFixed(4)).join(', ')})`;
const [ink, paper, lamp, brass] = [inkColour('ink'), inkColour('paper'), inkColour('lamp'), inkColour('brass')];

/** GLSL: `vec3 theatre(vec3 colour, vec2 at)`. `colour` is the finished picture there, 0 to 1 and linear. */
export const glassShader = /* glsl */ `
uniform vec4 uGlass;
uniform vec2 uGlint;

/** How far inside the two barrels, in heights of the picture: x to the nearer rim, below 0 outside; y the same without a crease where they meet. */
vec2 barrels(vec2 p, float wide, float open) {
  // They open out of the dark, a little below the middle, where the eyepieces have been.
  float apart = max(0.42, wide * 0.236);
  float radius = mix(0.02, length(vec2(apart, 0.395)), open);
  apart *= mix(0.48, 1.0, open);
  p.y += 0.14 * (1.0 - open);
  // Somebody else's eyes have no barrels: the two become one, wide and without a rim.
  apart = mix(apart, wide * 0.2, uGlass.z);
  radius = mix(radius, wide * 0.44, uGlass.z);
  p.y *= mix(1.0, 1.16, uGlass.z);
  float left = radius - length(p + vec2(apart, 0.0));
  float right = radius - length(p - vec2(apart, 0.0));
  // Where they meet they flow into each other, as two pictures do that are nearly one.
  vec2 k = vec2(0.035 + 0.1 * uGlass.z, 0.5);
  vec2 h = clamp(0.5 + 0.5 * (left - right) / k, 0.0, 1.0);
  return mix(vec2(right), vec2(left), h) + k * h * (1.0 - h);
}

vec3 theatre(vec3 colour, vec2 at) {
  float down = uGlass.x;
  float seen = clamp(texture(uScene, at).a, -9.0, 1.4);
  float up = uGlint.y;
  // The player's own hands: no light falls between the eyes and the glass.
  bool isHand = seen < -4.0;
  if (isHand) seen = 0.5;

  float light = dot(colour, vec3(0.2126, 0.7152, 0.0722));
  float tone = light / (light + 0.34) * 1.34;
  vec3 house = mix(${vec3(ink)} * 0.3, ${vec3(paper)} * vec3(0.225, 0.196, 0.164), tone);
  house *= max(1.0 + 0.64 * min(seen, 0.0), 0.0);
  // Whoever looks for sugar sees nothing of the room.
  house *= 1.0 - 0.5 * uGlass.z;
  float share = clamp(seen, 0.0, 1.0);
  share = share * (2.0 - share);
  vec3 stage = colour * mix(vec3(0.62, 0.6, 0.58), vec3(1.1, 1.03, 0.9), share);
  stage += ${vec3(lamp)} * 0.05 * max(seen - 0.9, 0.0);
  vec3 shown = mix(colour, mix(house, stage, share), down);
  if (isHand) shown *= 1.0 - up;

  float wide = uSize.x / uSize.y;
  vec2 p = (at - 0.5) * vec2(wide, 1.0);
  vec2 far = barrels(p, wide, uGlass.y);
  float inside = far.x;
  float rims = up * (1.0 - uGlass.z);
  // Towards the rim the glass takes light.
  shown *= mix(1.0, 0.4 + 0.6 * smoothstep(0.0, mix(0.24, 0.38, uGlass.z), min(far.x + 0.06, far.y)), up);
  // Brass, too near to be sharp: a dark ring with light running round it.
  float turn = atan(p.y, abs(p.x) + 0.02) + uGlint.x * clamp(p.x * 5.0, -1.0, 1.0);
  float shine = 0.30 + 0.70 * pow(0.5 + 0.5 * cos(2.0 * turn - 1.9), 3.0);
  float ring = smoothstep(-0.052, -0.022, inside) * (1.0 - smoothstep(-0.012, 0.012, inside));
  float edge = exp(-pow((inside + 0.004) / 0.006, 2.0));
  float outer = 1.0 - smoothstep(-0.02, 0.014, inside);
  shown = mix(shown, ${vec3(ink)} * 0.16, outer * up);
  shown += ${vec3(brass)} * (ring * shine * 0.34 + edge * shine * 0.5) * rims;
  return shown * (1.0 - uGlass.w);
}
`;
