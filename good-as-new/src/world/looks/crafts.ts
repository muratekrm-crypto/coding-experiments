/**
 * The 32 crafts as numbers. The pictures come from assets-src/textures/crafts.py; how they are used
 * is said in docs/style.md. `low` and `high` say what thin and thick paint, or the valleys and
 * hills of a cloth, do to a colour; on average a surface is as bright as the palette says.
 *
 * Two families: what one touches shows how it was made (`far` keeps it quiet across the room), what
 * stands round it is plain.
 */
import type { Craft, CraftTable } from '../render/craft.ts';

const usual: Craft = {
  picture: 'gloss', bump: 1, rough: [0.4, 0.6], metal: 0, low: [0.85, 0.85, 0.85], high: [1.1, 1.1, 1.1], far: 0.5, close: 1, clouds: 0.12, hollow: 0,
  coat: 0, coatRough: 0.1, fuzz: 0, bleed: 0, streak: 0, soak: 0.35, deep: 0, flakes: 0, under: null,
};
const craft = (numbers: Partial<Craft>): Craft => ({ ...usual, ...numbers });

export const CRAFTS: CraftTable = {
  // Paint. On tools one sees the brush; a car is enamel, and there only the gloss knows of it.
  paint: craft({ picture: 'gouache', bump: 0.8, rough: [0.42, 0.58], low: [0.72, 0.7, 0.69], high: [1.12, 1.12, 1.12], far: 0.3, clouds: 0.12, hollow: 0.08, coat: 0.3, coatRough: 0.3, soak: 0.12, under: ['steel', 'steel'] }),
  enamel: craft({ picture: 'enamel', bump: 1, rough: [0.5, 0.62], low: [0.9, 0.9, 0.9], high: [1.06, 1.06, 1.06], clouds: 0.02, coat: 1, coatRough: 0.07, soak: 0.03, under: ['sheet', 'iron'] }),
  wood_painted: craft({ picture: 'flaking', bump: 1, rough: [0.46, 0.72], low: [0.5, 0.46, 0.44], high: [1.14, 1.14, 1.14], clouds: 0.15, soak: 0.15, flakes: 0.2, under: ['wood', 'pine'] }),

  // What stands still and keeps quiet.
  plaster: craft({ picture: 'wall', bump: 0.7, rough: [0.86, 1], low: [0.72, 0.69, 0.66], high: [1.14, 1.15, 1.16], far: 0.6, clouds: 0.12, hollow: 0.06, soak: 0.4, under: ['concrete', 'brick'] }),
  concrete: craft({ picture: 'floor', bump: 0.7, rough: [0.62, 0.92], low: [0.66, 0.65, 0.64], high: [1.18, 1.18, 1.18], far: 0.6, clouds: 0.14, hollow: 0.05, soak: 0.5 }),
  tile: craft({ picture: 'glaze', bump: 0.5, rough: [0.45, 0.55], low: [0.62, 0.64, 0.66], high: [1.18, 1.17, 1.15], far: 0.8, clouds: 0.10, coat: 1, coatRough: 0.12, soak: 0, under: ['plaster', 'brick'] }),
  asphalt: craft({ picture: 'asphalt', bump: 0.5, rough: [0.66, 0.95], low: [0.6, 0.59, 0.59], high: [1.9, 1.86, 1.78], far: 0.45, clouds: 0.25, hollow: 0.3, soak: 0.68 }),

  // Metal.
  cast: craft({ picture: 'sand_cast', bump: 0.42, rough: [0.36, 0.72], metal: 0.9, low: [0.5, 0.49, 0.48], high: [1.4, 1.41, 1.44], clouds: 0.2, hollow: 0.35, soak: 0.3, under: ['steel', 'aluminium'] }),
  steel: craft({ picture: 'filed', bump: 1.1, rough: [0.24, 0.46], metal: 1, low: [0.65, 0.64, 0.63], high: [1.22, 1.22, 1.22], far: 0.6, clouds: 0.12, hollow: 0.08, streak: 0.7, soak: 0.1 }),
  chrome: craft({ picture: 'plated', bump: 1, rough: [0.03, 0.24], metal: 1, low: [0.5, 0.48, 0.46], high: [1.1, 1.1, 1.1], clouds: 0.03, soak: 0 }),
  brass: craft({ picture: 'polish', bump: 1.1, rough: [0.18, 0.44], metal: 1, low: [0.5, 0.40, 0.30], high: [1.3, 1.28, 1.22], clouds: 0.2, hollow: 0.05, soak: 0.1 }),
  sheet: craft({ picture: 'tin', bump: 1.1, rough: [0.34, 0.62], metal: 0.95, low: [0.65, 0.65, 0.66], high: [1.24, 1.24, 1.24], clouds: 0.2, soak: 0.1 }),
  foil: craft({ picture: 'foil', bump: 0.9, rough: [0.1, 0.34], metal: 1, low: [0.6, 0.6, 0.6], high: [1.1, 1.1, 1.1], clouds: 0.05, soak: 0 }),
  rust: craft({ picture: 'rust', bump: 0.6, rough: [0.84, 1], low: [0.32, 0.22, 0.2], high: [1.8, 1.45, 1.1], clouds: 0.35, hollow: 0.5, soak: 0.45, under: ['cast', 'iron'] }),

  // Moulded, dipped and poured.
  rubber: craft({ picture: 'rubber', bump: 0.8, rough: [0.5, 0.8], low: [0.62, 0.62, 0.63], high: [1.5, 1.49, 1.47], far: 0.7, clouds: 0.22, hollow: 0.12, soak: 0.3, under: ['rubber', 'grey_dark'] }),
  bakelite: craft({ picture: 'gloss', bump: 1, rough: [0.34, 0.5], low: [0.7, 0.66, 0.62], high: [1.25, 1.22, 1.18], clouds: 0.18, coat: 0.55, coatRough: 0.16, soak: 0 }),
  vinyl: craft({ picture: 'leather', bump: 0.6, rough: [0.3, 0.46], low: [0.74, 0.72, 0.71], high: [1.08, 1.08, 1.08], far: 0.3, clouds: 0.08, hollow: 0.12, coat: 0.6, coatRough: 0.2, soak: 0.05, under: ['weave', 'rag_grey'] }),
  resin: craft({ picture: 'gloss', bump: 1.1, rough: [0.3, 0.5], low: [0.65, 0.6, 0.56], high: [1.25, 1.22, 1.18], clouds: 0.2, coat: 1, coatRough: 0.03, soak: 0, deep: 0.25 }),
  lens: craft({ picture: 'gloss', bump: 0.8, rough: [0.3, 0.5], low: [0.9, 0.9, 0.9], high: [1.08, 1.08, 1.08], clouds: 0.05, coat: 1, coatRough: 0.03, soak: 0, deep: 0.9 }),
  porcelain: craft({ picture: 'gloss', bump: 0.8, rough: [0.4, 0.55], low: [0.92, 0.91, 0.89], high: [1.04, 1.04, 1.05], clouds: 0.04, coat: 1, coatRough: 0.05, bleed: 0.12, soak: 0, under: ['plaster', 'chalk'] }),
  glow: craft({ picture: 'gloss', bump: 0, rough: [0.5, 0.5], low: [1, 1, 1], high: [1, 1, 1], clouds: 0, soak: 0 }),

  // Cloth and wool with threads as thick as matches, and skin.
  felt: craft({ picture: 'felt', bump: 0.45, rough: [0.94, 1], low: [0.8, 0.79, 0.78], high: [1.2, 1.2, 1.2], far: 0.6, clouds: 0.07, hollow: 0.15, fuzz: 1, soak: 0.45, under: ['weave', 'felt_brown'] }),
  knit: craft({ picture: 'knit', bump: 0.7, rough: [0.94, 1], low: [0.34, 0.31, 0.3], high: [1.45, 1.45, 1.45], far: 0.8, clouds: 0.12, hollow: 0.55, fuzz: 1, soak: 0.45 }),
  weave: craft({ picture: 'weave', bump: 0.55, rough: [0.84, 0.98], low: [0.55, 0.55, 0.57], high: [1.3, 1.3, 1.27], far: 0.6, clouds: 0.18, hollow: 0.4, fuzz: 0.4, soak: 0.45, under: ['weave', 'rag_grey'] }),
  hair: craft({ picture: 'yarn', bump: 0.6, rough: [0.72, 0.92], low: [0.42, 0.39, 0.38], high: [1.4, 1.39, 1.36], far: 0.8, close: 0, clouds: 0.12, hollow: 0.5, fuzz: 0.9, streak: 0.3, soak: 0.4 }),
  rope: craft({ picture: 'rope', bump: 0.5, rough: [0.88, 1], low: [0.32, 0.29, 0.26], high: [1.45, 1.45, 1.43], far: 0.8, clouds: 0.18, hollow: 0.6, fuzz: 0.45, soak: 0.45 }),
  clay: craft({ picture: 'clay', bump: 1, rough: [0.46, 0.64], low: [0.8, 0.68, 0.64], high: [1.12, 1.13, 1.13], far: 0.6, close: 0, clouds: 0.16, hollow: 0.1, bleed: 1, soak: 0.1 }),

  // Things that are what they are, only far too coarse for their size.
  wood: craft({ picture: 'wood', bump: 0.9, rough: [0.55, 0.84], low: [0.42, 0.32, 0.24], high: [1.28, 1.3, 1.33], far: 0.6, clouds: 0.18, hollow: 0.1, streak: 0.15, soak: 0.4 }),
  cardboard: craft({ picture: 'card', bump: 1, rough: [0.86, 0.98], low: [0.6, 0.56, 0.52], high: [1.25, 1.27, 1.29], clouds: 0.16, hollow: 0.12, soak: 0.5, under: ['paper', 'card'] }),
  paper: craft({ picture: 'paper', bump: 1.1, rough: [0.82, 0.95], low: [0.78, 0.75, 0.68], high: [1.06, 1.06, 1.07], clouds: 0.1, hollow: 0.08, bleed: 0.12, soak: 0.4 }),
  sponge: craft({ picture: 'sponge', bump: 0.45, rough: [0.95, 1], low: [0.26, 0.26, 0.24], high: [1.45, 1.45, 1.38], far: 0.7, clouds: 0.3, hollow: 0.75, fuzz: 0.35, soak: 0.4 }),
  gasket: craft({ picture: 'cork', bump: 0.55, rough: [0.86, 0.98], low: [0.46, 0.42, 0.38], high: [1.4, 1.38, 1.34], clouds: 0.12, hollow: 0.35, soak: 0.4 }),
};
