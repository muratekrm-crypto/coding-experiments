// The colour-blind patterns (docs/SPEC.md, "Eyes": "A colour-blind option gives every topping variant a
// safe palette and its own pattern"), written for the shaders and for the tests side by side, as tone.ts
// is: the instanced pieces (field.ts) and the painted field (donut.ts) draw PATTERN_GLSL, and
// tests/rules/look.test.ts judges the palette with the marks patternMark() gives and the share of a piece
// PATTERNS says each one darkens (or lightens). No three.js here.
//
// A pattern is a mark laid on part of a piece, in a colour of its own: a dark mark on a light piece, a
// light one on a dark piece (patternMark). The marks are bands across the piece's length (x, from -0.5 at
// one end to 0.5 at the other), and one runs along it (s, across the piece's width): coarse enough to
// read on a piece a few pixels long, out where the field is painted, and different from one another
// however a piece lies (on a round piece, a half seen from any side is still a half). The variants of a
// topping each have their own (content/toppings.ts, `pattern`); the one along the length is only for
// long pieces (jimmies), since on a round one it is a half again (tests/content/tables.test.ts).

export interface PatternDef {
  key: string;
  /** Bands across the length: [from, to] in x, -0.5..0.5. */
  across: readonly (readonly [number, number])[];
  /** A mark along the length, on one side of the piece (s >= 0). */
  along: boolean;
  /** Reads the same on a round piece as on a long one (any band across it); `along` does not. */
  round: boolean;
}

/** Three narrow stripes, a seventh of the length each, with gaps as wide between them. */
const S = 1 / 14;

export const PATTERNS: readonly PatternDef[] = [
  { key: 'plain', across: [], along: false, round: true },
  { key: 'half', across: [[0, 0.5]], along: false, round: true },
  { key: 'band', across: [[-1 / 6, 1 / 6]], along: false, round: true },
  { key: 'ends', across: [[-0.5, -0.25], [0.25, 0.5]], along: false, round: true },
  { key: 'stripes', across: [[-5 * S, -3 * S], [-S, S], [3 * S, 5 * S]], along: false, round: true },
  { key: 'side', across: [], along: true, round: false },
];

/** The painted field reads a variant's pattern from the palette's alpha, in steps of this (worldtex.ts; patternOf in the shaders). */
export const PATTERN_STEP = 40;

/** Share of a piece's top a pattern marks (a band over x, the side over half the width). */
export function patternCover(id: number): number {
  const p = PATTERNS[id];
  if (p.along) return 0.5;
  return p.across.reduce((s, [a, b]) => s + Math.min(b, 0.5) - Math.max(a, -0.5), 0);
}

/**
 * The mark's colour (linear RGB) on a piece of colour `c`: a fifth of the light, or less, on a piece of
 * any brightness from a mid-grey up; on a dark piece (chocolate, toasted, hazelnut) a pale mark instead,
 * which a darker one could not be seen on.
 */
export const MARK = { split: 0.1, dark: 0.12, lightK: 0.3, lightAdd: 0.5 } as const;

export function patternMark(c: readonly number[]): [number, number, number] {
  const y = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  if (y > MARK.split) return [c[0] * MARK.dark, c[1] * MARK.dark, c[2] * MARK.dark];
  return [c[0] * MARK.lightK + MARK.lightAdd, c[1] * MARK.lightK + MARK.lightAdd, c[2] * MARK.lightK + MARK.lightAdd];
}

const f = (x: number): string => {
  const s = String(Math.round(x * 1e6) / 1e6);
  return /[.e]/.test(s) ? s : s + '.0';
};

/**
 * How much of what a pixel takes in of a piece lies between a and b: its footprint is w wide about x (all of them shares of the piece's
 * length, from -0.5 at one end to 0.5 at the other), and only what lies on the piece counts. A pixel that takes in the whole of a piece, and
 * more, so gets the band's share of it: counted with what lies past the ends, a band in the middle faded away far off and marked ends
 * grew. (The shaders' bandCover, for the tests.)
 */
export function bandCover(x: number, w: number, a: number, b: number): number {
  const at = Math.max(-0.5, Math.min(0.5, x));
  const lo = Math.max(at - 0.5 * w, -0.5);
  const hi = Math.min(at + 0.5 * w, 0.5);
  return Math.max(0, Math.min(1, (Math.min(b, hi) - Math.max(a, lo)) / (hi - lo)));
}

/**
 * GLSL (ES 3.00): `float patternMask(float id, float x, float s, float wx, float ws)`, how much of a pixel the
 * mark covers, filtered over the pixel's footprint (wx along x, ws along s: what fwidth gives, or the painted
 * field's footprint), so that a stripe too thin for the pixel turns into its share of grey and never
 * shimmers; `vec3 patternMark(vec3 c)`, the mark's colour; and `float patternOf(float a)`, which pattern the
 * palette's alpha names.
 */
export const PATTERN_GLSL = /* glsl */ `// Colour-blind patterns (src/render/pattern.ts): a mark on part of each piece.
float bandCover(float x, float w, float a, float b) {
  x = clamp(x, -0.5, 0.5);
  float lo = max(x - 0.5 * w, -0.5);
  float hi = min(x + 0.5 * w, 0.5);
  return clamp((min(b, hi) - max(a, lo)) / (hi - lo), 0.0, 1.0);
}
float patternOf(float a) {
  return floor(a * ${f(255 / PATTERN_STEP)} + 0.5);
}
float patternMask(float id, float x, float s, float wx, float ws) {
  wx = max(wx, 1e-4);
  ws = max(ws, 1e-4);
${PATTERNS.map((p, i) => {
  if (i === 0) return '  if (id < 0.5) return 0.0;';
  const terms = p.along ? ['bandCover(s, ws, 0.0, 0.5)'] : p.across.map(([a, b]) => `bandCover(x, wx, ${f(a)}, ${f(b)})`);
  return `  if (id < ${f(i + 0.5)}) return ${terms.join(' + ')};`;
}).join('\n')}
  return 0.0;
}
vec3 patternMark(vec3 c) {
  float y = dot(c, vec3(0.2126, 0.7152, 0.0722));
  return y > ${f(MARK.split)} ? c * ${f(MARK.dark)} : c * ${f(MARK.lightK)} + ${f(MARK.lightAdd)};
}`;
