// The aim marks: what the tool in the hand will take, shown on the glaze (the tweezers' and the brush's ring, the scraper's and the
// deck's strip, the vac's cone, the fan's swath and reach, the ring of what is being placed, the lane guide). One family: a rim pressed
// into the glaze, as the edge of a cutter leaves it, with a soft dark side within its line and a lit lip without. One of the two stands
// out from any frosting at any time of day (tests/rules/look.test.ts): the dark side on the pale ones, the lit lip on the deep ones; and
// what lies inside keeps its colours. The line itself is where the rules clear, to the millimetre: it runs between the two.

/** The lit lip's light, linear (the pale glazes are lit past 1). */
export const MARK_LIT: readonly [number, number, number] = [1.35, 1.27, 1.12];
/** At their strongest: how much of the lip is that light, and how much light is left in the dark side, where it has been through the glaze
 * more than once and is deeper in colour for it, not grey. */
export const MARK_LIP = 0.72;
export const MARK_DEEP = 0.22;
/** Half the width of either side, metres, close by (farther off it is a pixel or so), and with the high-contrast reticle. */
export const MARK_WIDTH = 0.0075;
export const MARK_WIDTH_HC = 0.013;
/** How strong the marks are drawn, and with the high-contrast reticle. */
export const MARK_K = 1;
export const MARK_K_HC = 1.28;

/** How strong each of the family is drawn: the brush's ring, the tweezers' with nothing in reach and with a piece under it, the
 * scraper's strip, the deck's, the vac's cone at rest and pulling, the lane guide, the fan's swath (cooling: a call spent), its landing
 * and its reach. */
export const MARK_OF = { brush: 0.95, tweezers: 0.85, piece: 0.76, strip: 0.9, deck: 0.8, cone: 0.8, pull: 0.9, guide: 0.76, cooling: 0.76, ready: 0.95, landing: 0.9, reach: 0.8 } as const;

/**
 * The two sides of a mark drawn at strength `k` over a colour as lit (linear), at their middles: [dark side, lit lip]. `turned`: how far
 * the way out from its line points at the lamp, -1 to 1.
 */
export function markSides(glaze: readonly number[], k: number, turned = 0): [number[], number[]] {
  const deep = Math.min(1, k) * (0.95 + 0.05 * turned);
  const most = Math.max(glaze[0], glaze[1], glaze[2], 1e-3);
  const lip = Math.min(1, MARK_LIP * k) * (0.95 - 0.05 * turned);
  return [glaze.map((c) => c + ((c * c * MARK_DEEP) / most - c) * deep), glaze.map((c, i) => c + (MARK_LIT[i] - c) * lip)];
}

/** GLSL: the rim. */
export const MARKS = /* glsl */ `
uniform vec2 uMark;            // the aim marks: how strong, and half the width of either side of a rim (metres)
// The rim of a mark laid over col. sd: metres outside its line (less than nothing: inside); way: straight out from the line, along u and
// v; lampAt: the way to the lamp, likewise; fw: what a pixel takes in across the line (metres); k: how strong.
vec3 rim(vec3 col, float sd, vec2 way, vec2 lampAt, float fw, float k) {
  float w = max(uMark.y, fw * 1.05);
  if (abs(sd) > 4.5 * w) return col;
  // (the dark side is broad and soft, the lip narrow, as the light lies in a dent)
  float a = sd / (w * 1.3) + 0.85;
  float b = sd / (w * 0.8) - 1.0;
  // (the side of a dent that is nearer the lamp lies in its own shade, the far lip is turned to it)
  float turned = clamp(dot(way, lampAt), -1.0, 1.0);
  float deep = exp(-1.6 * a * a) * (0.95 + 0.05 * turned);
  float lip = exp(-1.6 * b * b) * (0.95 - 0.05 * turned);
  k *= uMark.x;
  col = mix(col, col * col * (${MARK_DEEP.toFixed(3)} / max(max(col.r, max(col.g, col.b)), 1e-3)), min(k, 1.0) * deep);
  return mix(col, vec3(${MARK_LIT.map((c) => c.toFixed(3)).join(', ')}), min(${MARK_LIP.toFixed(3)} * k, 1.0) * lip);
}
`;
