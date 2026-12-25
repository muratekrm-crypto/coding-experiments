// The frosting's colour across a zone boundary (docs/SPEC.md, "Zones": "warp which tiles belong to which
// zone with noise so that the outlines look organic, and soften the colour boundary in the shader"; M6-7).
//
// A zone is a set of whole tiles, so its edge on the glaze is a staircase of tile edges. The rules keep it so:
// every tile has one zone. The frosting's colour does not have to: it is read from a field that blends the
// zones smoothly, warped with noise, so that the line where one colour gives way to the next runs free of the
// tiles.
//
//   - The field. Each tile's zone number, blurred on the CPU once per world with a Gaussian (ZONE_BLEND.sigma,
//     in texels of a quarter tile), is a continuous "zone coordinate" zeta from 1 to 10: zeta = 2.3 is zone 2's
//     frosting 30% of the way to zone 3's. Only zones next in order ever touch (the zones are laid out by
//     distance from the Pass), so one number says it all. It is stored as bytes, ZONE_BLEND.levels a zone, so a
//     zone's own number is exact; a texture with mipmaps (worldtex.ts) carries it to the shader.
//   - The warp. The shader reads the field through a smooth two-octave displacement (pnoise2, periodic round the
//     ring so the seam at the Pass does not show), in metres, so the blend wanders as a hand-poured glaze would.
//   - The colour. The frosting is its zone's colour mixed toward the next by zeta's fraction, in sRGB (gamma)
//     values, then decoded: so the colour on the way between two zones keeps the brightness the eye expects,
//     and the cleaned glaze's tint, mixed the same way, stays its own shade all the way across (look.test.ts).
//   - Pieces stay readable. Every piece belongs to its tile's zone, and where it lies the frosting must let it
//     stand out (ART-010's margins, as lit). So under an unfinished tile the blend reaches toward a neighbour
//     only as far as that zone's `blendCap` (src/content/zones.ts); a finished tile holds no pieces and blends
//     all the way. The cleaned ground, where the frosting shows bare, is where the boundary is softest.
//
// zoneFieldBytes() and the TypeScript side of the colour (blendZeta, blendFrosting, blendTint) are the GLSL's
// mirror for the tests (tests/rules/zoneblend.test.ts, tests/rules/look.test.ts). No three.js here.

import { ZONES, type ZoneDef } from '../content/zones.ts';
import { GU, TU, TV } from '../sim/geom.ts';

export const ZONE_BLEND = {
  /** Field texels per tile, each way (a texel is two cells: 0.35 to 0.7 m round the ring, 0.43 m across). */
  perTile: 4,
  /** The blur's standard deviation in texels: half a tile, 0.85 m across the tube, 0.7 to 1.4 m round it. */
  sigma: 2,
  /** Where the blur's kernel stops, texels (2.5 sigma). Beyond this from another zone, a zone is its own colour. */
  radius: 5,
  /** Byte steps a zone in the field: zeta = 1 + byte / levels (10 zones in 252). */
  levels: 28,
  /**
   * The warp, two octaves: the lattice's count round the ring (so it repeats exactly at the seam), and the most
   * it moves the reading point, metres. The lattice is 4096 / count cells: 16 cells (2.8 to 5.6 m) and 6.4 cells.
   */
  warp: [
    { count: 256, metres: 1.0 },
    { count: 640, metres: 0.3 },
  ],
} as const;

export const FIELD_W = TU * ZONE_BLEND.perTile;
export const FIELD_H = TV * ZONE_BLEND.perTile;

/** The Gaussian's weights from -radius to radius, summing to 1. */
export function blurKernel(): Float64Array {
  const { sigma, radius } = ZONE_BLEND;
  const k = new Float64Array(2 * radius + 1);
  let s = 0;
  for (let i = -radius; i <= radius; i++) {
    k[i + radius] = Math.exp(-(i * i) / (2 * sigma * sigma));
    s += k[i + radius];
  }
  for (let i = 0; i < k.length; i++) k[i] /= s;
  return k;
}

/**
 * The field for a world: FIELD_W x FIELD_H bytes, row by row (row 0 at the hole side's edge, as the cells), each
 * (zeta - 1) * levels rounded. Blurred round the ring with wrapping, across it with the edge rows repeated.
 */
export function zoneFieldBytes(tileZone: Uint8Array): Uint8Array {
  const { perTile, radius, levels } = ZONE_BLEND;
  const W = FIELD_W;
  const H = FIELD_H;
  const k = blurKernel();
  // the blur round the ring, a row of tiles at a time (the four texel rows of a tile row are the same)
  const rowBlur = new Float64Array(TV * W);
  const src = new Float64Array(W);
  for (let tj = 0; tj < TV; tj++) {
    for (let x = 0; x < W; x++) src[x] = tileZone[tj * TU + ((x / perTile) | 0)];
    const out = tj * W;
    for (let x = 0; x < W; x++) {
      let s = 0;
      for (let i = -radius; i <= radius; i++) s += k[i + radius] * src[(x + i + W) % W];
      rowBlur[out + x] = s;
    }
  }
  // across the tube
  const bytes = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let s = 0;
      for (let i = -radius; i <= radius; i++) {
        const yy = Math.min(H - 1, Math.max(0, y + i));
        s += k[i + radius] * rowBlur[((yy / perTile) | 0) * W + x];
      }
      bytes[y * W + x] = Math.round((s - 1) * levels);
    }
  }
  return bytes;
}

/** Zeta from a field byte. */
export function zetaOf(byte: number): number {
  return 1 + byte / ZONE_BLEND.levels;
}

/**
 * The zone coordinate the frosting is drawn at, on a tile of `zone`: the field's zeta, held under an unfinished
 * tile to the zone's blendCap each way (it may hold pieces), free on a finished one.
 */
export function blendZeta(zeta: number, zone: number, finished: boolean, zones: readonly ZoneDef[] = ZONES): number {
  let d = zeta - zone;
  if (!finished) {
    const [down, up] = zones[zone - 1].blendCap;
    d = Math.min(up, Math.max(-down, d));
  }
  return Math.min(ZONES.length, Math.max(1, zone + d));
}

const decode = (x: number): number => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
const hexSrgb = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

/** A zone colour table's value at zeta, mixed in sRGB values and decoded to linear light, as the shader does. */
function blendOf(zb: number, hexOf: (z: number) => string): [number, number, number] {
  const zl = Math.min(Math.floor(zb), ZONES.length - 1);
  const f = zb - zl;
  const a = hexSrgb(hexOf(zl));
  const b = hexSrgb(hexOf(zl + 1));
  return [0, 1, 2].map((i) => decode(a[i] + (b[i] - a[i]) * f)) as [number, number, number];
}

/** The frosting's linear colour at zone coordinate zb (1 to 10). */
export function blendFrosting(zb: number, zones: readonly ZoneDef[] = ZONES): [number, number, number] {
  return blendOf(zb, (z) => zones[z - 1].frosting);
}

/** The cleaned glaze's tint, linear, at zone coordinate zb. */
export function blendTint(zb: number, zones: readonly ZoneDef[] = ZONES): [number, number, number] {
  return blendOf(zb, (z) => zones[z - 1].glazeTint);
}

/** sRGB values (0..1) of a hex colour: the uniforms the shader mixes in. */
export function srgbOf(hex: string): [number, number, number] {
  return hexSrgb(hex);
}

/** The warp's lattice size in cells and its period in lattice steps, per octave. */
export const WARP_OCTAVES = ZONE_BLEND.warp.map((o) => ({ cells: GU / o.count, period: o.count, metres: o.metres }));

const f = (x: number): string => (Number.isInteger(x) ? x.toFixed(1) : String(x));

/**
 * GLSL (ES 3.00), after HASH: `vec2 zoneWarp(vec2 cc)` is the warp at cell coordinates cc, metres;
 * `float zoneZeta(vec2 at, vec2 gx, vec2 gy)` reads the field (`uZoneField`) at the warped place, cells (gx and gy: the
 * pixel's footprint in cells), and
 * `zoneBlend(float zb, out vec3 frost, out vec3 tint)` turns a zone coordinate into the frosting and the tint
 * (uZoneFrost, uZoneTint: sRGB values by zone).
 */
export const ZONE_BLEND_GLSL = /* glsl */ `
// Value noise on a lattice that repeats every \`period\` steps in x, two values from one hash a corner.
vec2 pnoise2(vec2 p, float period) {
  vec2 i = floor(p);
  vec2 t = fract(p);
  t = t * t * (3.0 - 2.0 * t);
  // (wrapped by comparing, not mod(): a card whose division falls short gives mod(period, period) as period)
  uint x0 = uint(i.x < 0.0 ? i.x + period : i.x >= period ? i.x - period : i.x);
  uint x1 = uint(i.x + 1.0 >= period ? i.x + 1.0 - period : i.x + 1.0);
  uint y0 = uint(i.y) + 0x7f4a7c15u;
  uint y1 = y0 + 1u;
  uint ha = hash32(x0 * 0x9e3779b1u ^ y0);
  uint hb = hash32(x1 * 0x9e3779b1u ^ y0);
  uint hc = hash32(x0 * 0x9e3779b1u ^ y1);
  uint hd = hash32(x1 * 0x9e3779b1u ^ y1);
  vec2 a = vec2(float(ha >> 16u), float(ha & 65535u));
  vec2 b = vec2(float(hb >> 16u), float(hb & 65535u));
  vec2 c = vec2(float(hc >> 16u), float(hc & 65535u));
  vec2 d = vec2(float(hd >> 16u), float(hd & 65535u));
  return mix(mix(a, b, t.x), mix(c, d, t.x), t.y) / 65535.0;
}

vec2 zoneWarp(vec2 cc) {
  return (pnoise2(cc / ${f(WARP_OCTAVES[0].cells)}, ${f(WARP_OCTAVES[0].period)}) - 0.5) * ${f(2 * WARP_OCTAVES[0].metres)}
         + (pnoise2(cc / ${f(WARP_OCTAVES[1].cells)} + vec2(0.0, 31.0), ${f(WARP_OCTAVES[1].period)}) - 0.5) * ${f(2 * WARP_OCTAVES[1].metres)};
}

float zoneZeta(vec2 at, vec2 gx, vec2 gy) {
  vec2 inv = 1.0 / vec2(GU, GV);
  return 1.0 + textureGrad(uZoneField, at * inv, gx * inv, gy * inv).r * ${f(255 / ZONE_BLEND.levels)};
}

vec3 srgbDecode(vec3 c) {
  return mix(c / 12.92, power((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c));
}

void zoneBlend(float zb, out vec3 frost, out vec3 tint) {
  float zl = min(floor(zb), ${f(ZONES.length - 1)});
  float k = zb - zl;
  int i = int(zl);
  frost = srgbDecode(mix(uZoneFrost[i], uZoneFrost[i + 1], k));
  tint = srgbDecode(mix(uZoneTint[i].rgb, uZoneTint[i + 1].rgb, k));
}
`;
