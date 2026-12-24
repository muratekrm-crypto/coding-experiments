/**
 * What the crafts of the game are made of on the table of a puppet film. The pictures come from
 * assets-src/looks/a/pictures.py; `low` and `high` say what thin and thick paint do to a colour.
 */
import type { Craft, CraftName } from '../../render/craft.ts';

export const CRAFTS: Record<CraftName, Partial<Craft> & { picture: string }> = {
  // Painted by hand, and one sees with what.
  paint: { picture: 'gouache', bump: 1, rough: [0.42, 0.6], low: [0.62, 0.6, 0.6], high: [1.2, 1.2, 1.2], clouds: 0.2, hollow: 0.1, coat: 0.25, coatRough: 0.3 },
  enamel: { picture: 'enamel', bump: 0.5, rough: [0.4, 0.5], low: [0.78, 0.78, 0.78], high: [1.12, 1.12, 1.12], clouds: 0.08, coat: 1, coatRough: 0.09 },
  wood_painted: { picture: 'flaking', bump: 1, rough: [0.5, 0.75], low: [0.5, 0.46, 0.44], high: [1.2, 1.2, 1.2], clouds: 0.2, flakes: 0.2 },
  plaster: { picture: 'wall', bump: 0.9, rough: [0.8, 1], low: [0.66, 0.62, 0.58], high: [1.16, 1.17, 1.18], clouds: 0.3, hollow: 0.15 },
  concrete: { picture: 'floor', bump: 1.1, rough: [0.62, 0.95], low: [0.62, 0.6, 0.6], high: [1.22, 1.22, 1.22], clouds: 0.35, hollow: 0.1 },
  tile: { picture: 'glaze', bump: 1.0, rough: [0.4, 0.55], low: [0.45, 0.46, 0.46], high: [1.24, 1.24, 1.22], clouds: 0.25, coat: 1, coatRough: 0.09 },

  // Metal: filler and graphite, a sanded dowel, kitchen foil, gold paint, tin.
  cast: { picture: 'filler', bump: 0.45, rough: [0.26, 0.58], metal: 0.95, low: [0.40, 0.40, 0.42], high: [1.5, 1.5, 1.54], clouds: 0.3, hollow: 0.35 },
  steel: { picture: 'filed', bump: 1.3, rough: [0.26, 0.5], low: [0.6, 0.59, 0.58], high: [1.25, 1.25, 1.25], clouds: 0.2, streak: 0.7 },
  chrome: { picture: 'leaf', bump: 1.0, rough: [0.05, 0.26], low: [0.42, 0.40, 0.38], high: [1.18, 1.18, 1.18], clouds: 0.08 },
  brass: { picture: 'polish', bump: 1.3, rough: [0.2, 0.46], low: [0.45, 0.34, 0.24], high: [1.35, 1.32, 1.25], clouds: 0.25 },
  sheet: { picture: 'tin', bump: 1.3, rough: [0.34, 0.62], metal: 0.85, low: [0.6, 0.59, 0.6], high: [1.3, 1.3, 1.3], clouds: 0.3 },
  rust: { picture: 'rust', bump: 0.7, low: [0.3, 0.2, 0.18], high: [1.9, 1.5, 1.1], clouds: 0.5, hollow: 0.55 },
  foil: { picture: 'foil', bump: 0.9 },

  // Wax, varnish, glass out of a tin.
  rubber: { picture: 'rubber', bump: 0.8, rough: [0.46, 0.74], low: [0.6, 0.6, 0.62], high: [1.7, 1.68, 1.66], clouds: 0.35, hollow: 0.15 },
  bakelite: { picture: 'gloss', bump: 1, rough: [0.22, 0.44], low: [0.6, 0.55, 0.52], high: [1.4, 1.32, 1.26], clouds: 0.3 },
  resin: { picture: 'gloss', bump: 1.1 },
  lens: { picture: 'gloss', bump: 0.8 },
  porcelain: { picture: 'gloss', bump: 0.8, coatRough: 0.07 },
  glow: { picture: 'gloss' },
  vinyl: { picture: 'leather', bump: 0.8 },

  // Cloth and wool with threads as thick as matches.
  felt: { picture: 'felt', bump: 0.8, low: [0.5, 0.48, 0.47], high: [1.4, 1.4, 1.4], hollow: 0.45, fuzz: 1 },
  knit: { picture: 'knit', bump: 0.75, low: [0.26, 0.23, 0.22], high: [1.5, 1.5, 1.5], hollow: 0.65, fuzz: 1 },
  weave: { picture: 'weave', bump: 0.6, low: [0.4, 0.4, 0.43], high: [1.45, 1.44, 1.4], hollow: 0.5, fuzz: 0.45 },
  hair: { picture: 'yarn', bump: 0.6, rough: [0.8, 0.95], low: [0.36, 0.33, 0.32], high: [1.5, 1.48, 1.45], hollow: 0.6, fuzz: 1, streak: 0.2 },
  rope: { picture: 'rope', bump: 0.55 },
  clay: { picture: 'clay', bump: 1.15, rough: [0.46, 0.66], low: [0.78, 0.66, 0.62], high: [1.16, 1.18, 1.18], clouds: 0.25, hollow: 0.12, bleed: 1 },

  // Things that are what they are, only far too big for their size.
  wood: { picture: 'wood', bump: 1, rough: [0.55, 0.85], low: [0.34, 0.24, 0.17], high: [1.32, 1.34, 1.38], clouds: 0.25, streak: 0.1 },
  cardboard: { picture: 'card', bump: 1.1 },
  paper: { picture: 'paper', bump: 1.2 },
  sponge: { picture: 'sponge', bump: 0.45 },
  asphalt: { picture: 'asphalt', bump: 0.6 },
  gasket: { picture: 'cork', bump: 0.6 },
};
