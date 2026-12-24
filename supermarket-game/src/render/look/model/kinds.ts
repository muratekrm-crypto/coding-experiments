/**
 * What things are made of in the model town. The materials of the game say how they look in a real shop; here every one
 * of them is one of a dozen stuffs from the drawer under the table, and the shader treats each stuff in its own way.
 */
import type { MaterialSpec } from '../../../data/types';

/** Numbers below 16: they travel in the field for opacity, which only glass needs. */
export const KINDS = { paint: 1, wood: 2, foil: 3, cloth: 4, hair: 5, skin: 6, paper: 7, bead: 8, wall: 9, stone: 10, tin: 11, soft: 12, board: 13 } as const;
export type Kind = keyof typeof KINDS;

const BY_GRAIN: Record<string, Kind> = {
  skin: 'skin', mouth: 'skin', hair: 'hair',
  weave: 'cloth', knit: 'cloth', denim: 'cloth', felt: 'cloth', rib: 'cloth', cord: 'cloth', stripe: 'cloth', band: 'cloth', pin: 'cloth',
  awning: 'cloth', check: 'cloth', dot: 'cloth', window: 'cloth', tartan: 'cloth', flower: 'cloth',
  wood: 'wood', boards: 'wood', plywood: 'wood', cork: 'wood', straw: 'wood',
  paper: 'paper', print: 'paper', wallpaper: 'paper', card: 'board',
  roller: 'wall', plaster: 'wall',
  rubber: 'soft', leather: 'soft',
  stone: 'stone', bricks: 'stone', cobble: 'stone', slabs: 'stone', asphalt: 'stone', roof: 'stone', checker: 'stone',
};
/** Materials whose grain does not say what they are. */
const BY_NAME: Record<string, Kind> = {
  eye: 'bead', nail: 'skin', jam: 'bead', pearl: 'bead', pearl_rose: 'bead', pearl_sea: 'bead', watch_dial: 'paper',
  label_tin: 'tin', foil: 'tin', tinplate: 'tin', label_varnish: 'paper', label_matt: 'paper', label_film: 'paper', label_satin: 'paper', kraft: 'board',
};

export function kindOf({ id, grain, metal }: Pick<MaterialSpec, 'id' | 'grain' | 'metal'>): Kind {
  return BY_NAME[id] ?? (metal >= 0.4 ? 'foil' : (BY_GRAIN[grain] ?? 'paint'));
}

/** Drawn anew by art/textures/model; all others are those of every look. */
const layers = [
  'brushwork', 'enamel', 'roller', 'plaster', 'felt', 'paper', 'card', 'knit', 'rib', 'weave', 'denim', 'cord', 'stripe', 'band', 'pin', 'awning', 'check',
  'dot', 'window', 'tartan', 'flower', 'hair', 'tin', 'brushed', 'hammered', 'glaze', 'leather', 'rubber', 'wood', 'boards', 'terrazzo',
];
export const grain = { folder: 'tex/model', layers };

export function material(spec: MaterialSpec): MaterialSpec {
  // Panes stay glass: thin acetate, for which the shader needs to know how thick it is.
  if (spec.opacity !== undefined) return spec;
  const kind = kindOf(spec);
  const next = { ...spec, opacity: KINDS[kind] / 16 };
  const { roughness, grainStrength, grainSize, grainReach } = spec;
  switch (kind) {
    case 'paint':
      // The brush is as wide as a board, whatever it paints.
      return { ...next, coat: 0, roughness: Math.max(0.4, roughness), grainStrength: spec.second ? grainStrength : 1, grainSize: spec.grain === 'brushwork' ? 0.8 : grainSize, grainReach: Math.max(9, grainReach ?? 0) };
    case 'wood':
      return { ...next, coat: 0, roughness: Math.max(0.5, roughness), grainStrength: 1, grainSize: spec.grain === 'wood' ? grainSize * 1.3 : grainSize };
    case 'wall':
      return { ...next, grainStrength: 1, grainSize: 2, grainReach: Math.max(14, grainReach ?? 0) };
    case 'foil':
      return { ...next, coat: 0, metal: 0.8, roughness: Math.max(0.3, roughness) };
    case 'cloth':
      return { ...next, grainStrength: 1 };
    case 'stone':
      return spec.grain === 'terrazzo' ? { ...next, grainStrength: grainStrength * 0.7 } : next;
    case 'skin':
      // A head is painted once and blushes a little; the rest of its warmth is light that has gone in.
      return { ...next, grainStrength: grainStrength * 0.42 };
    default:
      return next;
  }
}
