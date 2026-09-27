// Facade styles + colour palette shared by the geometry builder (worker) and the facade shader.
// The builder picks a style/palette entry per building and bakes "window cells" into the geometry
// (each wall spans a whole number of cells, so windows never straddle a corner); the shader turns
// cells + storey height into windows, mullions, spandrels and lit night windows.

/** Style ids (aStyle.x in the shader). */
export const STYLE = Object.freeze({
  VICTORIAN: 0, // SF row houses: pastel stucco/wood, tall punched windows, white trim
  RES_MID: 1, // 4–12 storey apartments: stucco/brick, punched windows
  OFFICE: 2, // older downtown mid/high-rise: stone, big punched windows
  GLASS: 3, // curtain-wall towers: glass + mullion grid + spandrel bands (reflective)
  BANDED: 4, // 60s/70s ribbon windows: concrete bands + dark glass
  INDUSTRIAL: 5, // warehouses / big boxes: plain walls, few high windows, roll-up doors
  PLAIN: 6, // rooftop boxes, penthouses, sheds: no windows
});

/**
 * Per style: `cell` = horizontal window module (m), `floor` = storey height (m).
 * `win` = [x0, x1, y0, y1] window rectangle inside a cell (fractions), `lit` = base night lit fraction.
 */
export const STYLES = [
  { id: STYLE.VICTORIAN, cell: 2.6, floor: 3.35, win: [0.24, 0.76, 0.26, 0.84] },
  { id: STYLE.RES_MID, cell: 2.4, floor: 3.0, win: [0.2, 0.8, 0.25, 0.8] },
  { id: STYLE.OFFICE, cell: 2.0, floor: 3.9, win: [0.14, 0.86, 0.22, 0.86] },
  { id: STYLE.GLASS, cell: 1.55, floor: 4.0, win: [0.04, 0.96, 0.2, 0.97] },
  { id: STYLE.BANDED, cell: 3.2, floor: 3.7, win: [0.0, 1.0, 0.4, 0.92] },
  { id: STYLE.INDUSTRIAL, cell: 7.0, floor: 6.0, win: [0.3, 0.7, 0.62, 0.86] },
  { id: STYLE.PLAIN, cell: 50.0, floor: 50.0, win: [0.5, 0.5, 0.5, 0.5] },
];

const hex = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];

/**
 * Facade base colours (sRGB), grouped per style. The SF palette: whites, creams, soft blues,
 * pinks, yellows, sage greens and greys for the houses; stucco/brick for apartments; stone for
 * downtown; aluminium/dark frames for curtain walls; concrete for industrial.
 */
const PALETTE_GROUPS = {
  [STYLE.VICTORIAN]: [
    // whites & creams (still the majority, as in SF)
    0xf5f4ef, 0xf1eee6, 0xf8f8f5, 0xe9e6de, 0xf7f3ea, 0xe4e8ea, 0xebe4d3,
    // soft pastels
    0xf3e8cc, 0xefdcaa, 0xd6e4ec, 0xc0d3e0, 0xebd0cc, 0xf3e0d9, 0xdde8d6, 0xebdcc2, 0xdacbd9,
    0xe8dfb0, 0xcfd8dc,
    // stronger "painted lady" colours
    0xa9c4de, 0x8fb0cf, 0xb8d0a8, 0x9fbf9a, 0xf2d08a, 0xf0c2a8, 0xe3a9b4, 0xc7b3dd, 0x9fb8b0,
    0xd98f7a, 0x7fa3a8, 0xe6c86e, 0xbcc9b3, 0xa4b8ca, 0xd3d4d1, 0xc9bcab,
  ],
  [STYLE.RES_MID]: [0xe2dcd0, 0xd3c4ae, 0xbd9883, 0xa3765f, 0xecebe6, 0xd6d0c2, 0xc8c3b8, 0xe6ddc8, 0xbba99a, 0xdcdddb, 0xc9ced2],
  [STYLE.OFFICE]: [0xe0dbcf, 0xcfc6b3, 0xbdb6ab, 0xe8e4da, 0xafa89f, 0x938f8b, 0xcdbda5, 0xdad6ce, 0xc5c9cc],
  [STYLE.GLASS]: [0xa3acb3, 0x7a838c, 0x464e56, 0xcfd3d6, 0x8d969c, 0x5d656d],
  [STYLE.BANDED]: [0xd1cdc4, 0xb8b4ab, 0xc9c2b3, 0xa7a49d],
  [STYLE.INDUSTRIAL]: [0xc4bfb3, 0xaea99f, 0xd9d4c8, 0x938f88, 0xc6b99f, 0xb7bcc0, 0xe0ddd4],
  [STYLE.PLAIN]: [0xcfd1d2, 0xb8bbbd, 0xe0dfda, 0x9fa3a6],
};

/** Flat palette (sRGB bytes) + [first, count] range per style. */
export const PALETTE = [];
export const PALETTE_RANGE = [];
for (const s of STYLES) {
  const group = PALETTE_GROUPS[s.id];
  PALETTE_RANGE[s.id] = [PALETTE.length, group.length];
  for (const c of group) PALETTE.push(hex(c));
}

/** Curtain-wall glass tints (sRGB): blue-green, grey, bronze, blue, green, silver. */
export const GLASS_TINTS = [0x2b4656, 0x39434d, 0x4a4136, 0x25405f, 0x2d4a45, 0x5a6670].map(hex);

/**
 * Building kinds as used by this module. The data loader's own codes are mapped onto these by
 * index.js (see kindFromData); unknown kinds fall back to size-based guesses.
 */
export const KIND = Object.freeze({
  UNKNOWN: 0,
  RESIDENTIAL: 1,
  COMMERCIAL: 2,
  INDUSTRIAL: 3,
  CIVIC: 4, // civic, education, religious, medical, government
  TRANSPORT: 5, // stations, hangars, terminals, parking
  OUTBUILDING: 6, // sheds, garages, huts, roofs
});

/**
 * Chooses a facade style for a building.
 * @param {number} kind KIND.*
 * @param {number} height building height (m)
 * @param {number} area footprint area (m²)
 * @param {number} r deterministic random in [0, 1)
 */
export function chooseStyle(kind, height, area, r) {
  if (kind === KIND.OUTBUILDING) return height > 8 ? STYLE.INDUSTRIAL : STYLE.PLAIN;
  if (height >= 70) return r < 0.72 ? STYLE.GLASS : r < 0.86 ? STYLE.BANDED : STYLE.OFFICE;
  if (height >= 36) {
    if (kind === KIND.RESIDENTIAL) return r < 0.7 ? STYLE.RES_MID : STYLE.GLASS;
    return r < 0.4 ? STYLE.OFFICE : r < 0.75 ? STYLE.GLASS : STYLE.BANDED;
  }
  if (kind === KIND.INDUSTRIAL || kind === KIND.TRANSPORT) return height > 20 && r < 0.5 ? STYLE.OFFICE : STYLE.INDUSTRIAL;
  if (height >= 15) {
    if (kind === KIND.RESIDENTIAL) return STYLE.RES_MID;
    if (area > 6000 && height < 22) return STYLE.INDUSTRIAL;
    return r < 0.55 ? STYLE.OFFICE : r < 0.8 ? STYLE.RES_MID : STYLE.GLASS;
  }
  // low-rise
  if (area > 2500) return kind === KIND.RESIDENTIAL ? STYLE.RES_MID : STYLE.INDUSTRIAL;
  if (kind === KIND.COMMERCIAL || kind === KIND.CIVIC) return r < 0.55 ? STYLE.VICTORIAN : STYLE.OFFICE;
  if (area < 18 && height < 4) return STYLE.PLAIN;
  return STYLE.VICTORIAN;
}

/** GLSL constant tables generated from the JS tables (keeps shader + builder in sync). */
export function stylesGLSL() {
  const f = (v) => (Number.isInteger(v) ? `${v}.0` : `${v}`);
  const lin = (c) => {
    const t = c / 255;
    return t <= 0.04045 ? t / 12.92 : Math.pow((t + 0.055) / 1.055, 2.4);
  };
  const v3 = (c) => `vec3(${c.map((x) => lin(x).toFixed(4)).join(', ')})`;
  const n = STYLES.length;
  return /* glsl */ `
#define CITY_STYLE_COUNT ${n}
const float STYLE_CELL[${n}] = float[${n}](${STYLES.map((s) => f(s.cell)).join(', ')});
const float STYLE_FLOOR[${n}] = float[${n}](${STYLES.map((s) => f(s.floor)).join(', ')});
const vec4 STYLE_WIN[${n}] = vec4[${n}](${STYLES.map((s) => `vec4(${s.win.map(f).join(', ')})`).join(', ')});
const vec3 CITY_PALETTE[${PALETTE.length}] = vec3[${PALETTE.length}](${PALETTE.map(v3).join(', ')});
const vec3 GLASS_TINT[${GLASS_TINTS.length}] = vec3[${GLASS_TINTS.length}](${GLASS_TINTS.map(v3).join(', ')});
`;
}
