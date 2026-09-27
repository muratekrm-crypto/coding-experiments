// Shared GLSL for the airport shaders: anti-aliased (box-filtered) coverage helpers, value noise and
// the FAA-style runway designator glyphs (stroke font evaluated as distance to line segments).

/** Box-filtered coverage helpers: exact area coverage of a pixel footprint `fw` (same units as x). */
export const COVERAGE_GLSL = /* glsl */ `
float boxCov(float x, float a, float b, float fw) {
  float h = max(fw, 1e-4) * 0.5;
  return clamp((min(x + h, b) - max(x - h, a)) / (2.0 * h), 0.0, 1.0);
}
// integral of a periodic indicator (on for [0, D) of every period P)
float pInt(float x, float P, float D) { return floor(x / P) * D + min(fract(x / P) * P, D); }
float periodicCov(float x, float P, float D, float fw) {
  float h = max(fw, 1e-4) * 0.5;
  return clamp((pInt(x + h, P, D) - pInt(x - h, P, D)) / (2.0 * h), 0.0, 1.0);
}
// distance from p to segment ab
float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}
`;

/** Hash-based value noise + fbm (no textures). */
export const NOISE_GLSL = /* glsl */ `
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash12(i), b = hash12(i + vec2(1.0, 0.0)), c = hash12(i + vec2(0.0, 1.0)), d = hash12(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float fbm3(vec2 p) {
  return vnoise(p) * 0.5 + vnoise(p * 2.03 + 17.1) * 0.3 + vnoise(p * 4.11 + 41.7) * 0.2;
}
`;

// Stroke glyphs in a unit box (x right, y up = away from the threshold). Straight segments with
// round caps approximate the FAA runway numeral shapes (AC 150/5340-1, fig. A-4).
const GLYPH_POLYLINES = {
  0: [[[0.22, 0], [0.78, 0], [1, 0.1], [1, 0.9], [0.78, 1], [0.22, 1], [0, 0.9], [0, 0.1], [0.22, 0]]],
  1: [[[0.55, 0], [0.55, 1], [0.15, 0.82]]],
  2: [[[0, 0.84], [0.2, 1], [0.8, 1], [1, 0.84], [1, 0.62], [0, 0.1], [0, 0], [1, 0]]],
  3: [[[0, 1], [1, 1], [0.35, 0.58], [0.78, 0.58], [1, 0.44], [1, 0.14], [0.8, 0], [0.2, 0], [0, 0.14]]],
  4: [[[0.78, 0], [0.78, 1], [0, 0.32], [0, 0.26], [1, 0.26]]],
  5: [[[1, 1], [0.02, 1], [0, 0.56], [0.8, 0.58], [1, 0.44], [1, 0.14], [0.8, 0], [0.2, 0], [0, 0.14]]],
  6: [[[1, 0.9], [0.8, 1], [0.2, 1], [0, 0.86], [0, 0.14], [0.2, 0], [0.8, 0], [1, 0.14], [1, 0.44], [0.8, 0.58], [0.2, 0.58], [0, 0.46]]],
  7: [[[0, 1], [1, 1], [1, 0.86], [0.38, 0]]],
  8: [
    [[0.2, 0.56], [0, 0.7], [0, 0.88], [0.2, 1], [0.8, 1], [1, 0.88], [1, 0.7], [0.8, 0.56], [0.2, 0.56]],
    [[0.2, 0.56], [0, 0.42], [0, 0.13], [0.2, 0], [0.8, 0], [1, 0.13], [1, 0.42], [0.8, 0.56]],
  ],
  9: [[[0, 0.1], [0.2, 0], [0.8, 0], [1, 0.14], [1, 0.86], [0.8, 1], [0.2, 1], [0, 0.86], [0, 0.56], [0.2, 0.42], [0.8, 0.42], [1, 0.54]]],
  L: [[[0, 1], [0, 0], [1, 0]]],
  R: [[[0, 0], [0, 1], [0.78, 1], [1, 0.86], [1, 0.64], [0.78, 0.5], [0, 0.5]], [[0.42, 0.5], [1, 0]]],
  C: [[[1, 0.86], [0.8, 1], [0.2, 1], [0, 0.86], [0, 0.14], [0.2, 0], [0.8, 0], [1, 0.14]]],
};

/** Glyph order in the uniform tables. */
export const GLYPH_CHARS = '0123456789LRC';

/** FAA designation character size (m) and stroke radius. */
export const GLYPH_W = 6.1; // 20 ft
export const GLYPH_H = 18.3; // 60 ft
export const GLYPH_R = 0.76;

/**
 * Segment table for the shader: segs = Float32Array(n * 4) of [x0, y0, x1, y1] in meters inside the
 * glyph box, ranges = Float32Array(13 * 2) of [start, count].
 */
export function buildGlyphTable() {
  const segs = [];
  const ranges = [];
  for (const ch of GLYPH_CHARS) {
    const start = segs.length / 4;
    for (const line of GLYPH_POLYLINES[ch]) {
      for (let i = 0; i + 1 < line.length; i++) {
        const [x0, y0] = line[i];
        const [x1, y1] = line[i + 1];
        segs.push(
          GLYPH_R + x0 * (GLYPH_W - 2 * GLYPH_R),
          GLYPH_R + y0 * (GLYPH_H - 2 * GLYPH_R),
          GLYPH_R + x1 * (GLYPH_W - 2 * GLYPH_R),
          GLYPH_R + y1 * (GLYPH_H - 2 * GLYPH_R),
        );
      }
    }
    ranges.push(start, segs.length / 4 - start);
  }
  return { segs: new Float32Array(segs), ranges: new Float32Array(ranges), count: segs.length / 4 };
}

/**
 * Designator characters of a runway end id ('28R' -> digits [2, 8], letter 'R'), as glyph indices.
 * Returns [digit0, digit1 | -1, letter | -1].
 */
export function designatorGlyphs(id) {
  const m = /^0?(\d{1,2})([LRC]?)$/.exec(id);
  if (!m) return [-1, -1, -1];
  const digits = m[1].split('').map((d) => GLYPH_CHARS.indexOf(d));
  const letter = m[2] ? GLYPH_CHARS.indexOf(m[2]) : -1;
  return [digits[0], digits.length > 1 ? digits[1] : -1, letter];
}
