// The tone curve (docs/SPEC.md, "Look.": filmic tone mapping), written for the
// shaders and for the tests side by side, so that they stay one curve:
// glsl.ts puts TONE_GLSL into OUTPUT, which every material's finalize() (Low)
// and the post pass's composite (Medium and High, post.ts) use; toneMap() is
// the same curve in TypeScript, for the tests that judge colours as they come
// out on the screen (tests/rules/look.test.ts). A change to one is a change to
// the other. No three.js here.

/**
 * Where the toe ends and where the shoulder starts (linear light, after the exposure), and how much the
 * shoulder takes out of a colour as it rolls it toward white.
 */
export const TONE = { toe: 0.1, start: 0.86, desaturation: 0.12 } as const;

const glslFloat = (x: number): string => {
  const s = String(x);
  return /[.e]/.test(s) ? s : s + '.0';
};

/** The curve in GLSL (ES 3.00): `vec3 toneMap(vec3 c)`, linear light in and out. */
export const TONE_GLSL = /* glsl */ `// The tone curve: filmic, with a toe and a shoulder, and the hue kept.
//   - Toe: below TOE each channel bends down smoothly (slope 1 where it meets the straight part), so the
//     shade under a sprinkle and the gaps between pieces have depth instead of a grey lift.
//   - Straight part: colours up to the shoulder come out as they went in, so a glaze lit by plain light
//     shows the palette's own colour.
//   - Shoulder (Khronos PBR Neutral): the brightest channel rolls off toward white and the colour with it
//     desaturates a little, as film does; candy stays candy until it is a highlight.
const float TOE = ${glslFloat(TONE.toe)};
vec3 toneMap(vec3 c) {
  c = max(c, vec3(0.0));
  vec3 t = min(c / TOE, vec3(1.0));
  c = mix(TOE * (0.5 * t + 0.5 * t * t * (2.0 - t)), c, step(vec3(TOE), c));
  const float start = ${glslFloat(TONE.start)};
  const float desaturation = ${glslFloat(TONE.desaturation)};
  float peak = max(c.r, max(c.g, c.b));
  if (peak < start) return c;
  float d = 1.0 - start;
  float newPeak = 1.0 - d * d / (peak + d - start);
  c *= newPeak / peak;
  float g = 1.0 - 1.0 / (desaturation * (peak - newPeak) + 1.0);
  return mix(c, vec3(newPeak), g);
}`;

/** The same curve for a linear RGB colour after the exposure: what the screen shows of it, in linear light. */
export function toneMap(rgb: readonly number[]): [number, number, number] {
  const { toe, start, desaturation } = TONE;
  const c: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    const x = Math.max(rgb[i], 0);
    const t = Math.min(x / toe, 1);
    c[i] = x < toe ? toe * (0.5 * t + 0.5 * t * t * (2 - t)) : x;
  }
  const peak = Math.max(c[0], c[1], c[2]);
  if (peak < start) return c;
  const d = 1 - start;
  const newPeak = 1 - (d * d) / (peak + d - start);
  const g = 1 - 1 / (desaturation * (peak - newPeak) + 1);
  for (let i = 0; i < 3; i++) c[i] = ((c[i] * newPeak) / peak) * (1 - g) + newPeak * g;
  return c;
}
