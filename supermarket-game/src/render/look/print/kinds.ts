/** Every material takes gloss in one drawn shape, always the same one, so that a tin is a tin in black and white. */
import type { MaterialSpec } from '../../../data/types';

/** What a surface is to a printer. The shader reads the number, sent in place of the share of metal, which no ink has. */
export const KIND = { matt: 0, plane: 1, ground: 2, wood: 3, cloth: 4, enamel: 5, metal: 6, tin: 7, varnish: 8, hair: 9, eye: 10, glow: 11 } as const;

const BY_GRAIN: Readonly<Record<string, number>> = {
  plaster: KIND.plane, roller: KIND.plane, wallpaper: KIND.plane,
  boards: KIND.ground, checker: KIND.ground, lino: KIND.ground, slabs: KIND.ground, cobble: KIND.ground, asphalt: KIND.ground, tiles: KIND.ground,
  wood: KIND.wood, plywood: KIND.wood, brushwork: KIND.wood, cork: KIND.wood,
  weave: KIND.cloth, knit: KIND.cloth, denim: KIND.cloth, felt: KIND.cloth, rib: KIND.cloth, cord: KIND.cloth, stripe: KIND.cloth, band: KIND.cloth,
  pin: KIND.cloth, awning: KIND.cloth, check: KIND.cloth, dot: KIND.cloth, window: KIND.cloth, tartan: KIND.cloth, flower: KIND.cloth,
  enamel: KIND.enamel, glaze: KIND.enamel, hair: KIND.hair,
};

const QUIET: Readonly<Record<string, number>> = { terrazzo: 0.25, plaster: 0.6, boards: 0.8, asphalt: 0.5, bricks: 0.8, ashlar: 0.8 };

export function kindOf({ id, grain, metal, coat }: MaterialSpec): number {
  if (id === 'eye') return KIND.eye;
  if (id === 'lamp_glass' || id === 'glow_amber') return KIND.glow;
  if (id.startsWith('label_')) return metal > 0.3 ? KIND.tin : metal > 0.1 ? KIND.varnish : KIND.matt;
  if (metal > 0.25) return KIND.metal;
  return BY_GRAIN[grain] ?? (coat > 0.3 ? KIND.enamel : KIND.matt);
}

export function material(spec: MaterialSpec): MaterialSpec {
  const { grain, grainStrength } = spec;
  // Speckles and nails are noise next to flat shapes: a printer leaves most of them out.
  return { ...spec, metal: kindOf(spec) / 16, ...(QUIET[grain] && { grainStrength: grainStrength * QUIET[grain] }), ...(grain === 'terrazzo' && { second: 'paper' as const }) };
}
