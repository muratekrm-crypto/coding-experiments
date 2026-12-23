/**
 * The 32 craft materials (docs/style.md, section 2) as numbers. A vertex carries the index; what the
 * index means is only decided here, and a look may change any number of it (see look.ts).
 */
import type { ColourName, Rgb } from './palette.ts';

export const CRAFT_NAMES = [
  'paint', 'enamel', 'cast', 'steel', 'chrome', 'brass', 'sheet', 'rust',
  'rubber', 'bakelite', 'vinyl', 'felt', 'knit', 'weave', 'clay', 'hair',
  'wood', 'wood_painted', 'cardboard', 'paper', 'plaster', 'concrete', 'tile', 'sponge',
  'resin', 'lens', 'rope', 'asphalt', 'foil', 'gasket', 'porcelain', 'glow',
] as const;

export type CraftName = (typeof CRAFT_NAMES)[number];

/** `mat.w` of a vertex. */
export const GLOWS = 1;
export const STAYS_CLEAN = 2;
export const STROKES = 4;

/** `mat.z` of a vertex: 128 is as made, 255 a good deal shinier, 1 a good deal duller. */
export const SHINE_NEUTRAL = 128;

export function craftIndex(name: CraftName): number {
  const index = CRAFT_NAMES.indexOf(name);
  if (index < 0) throw new Error(`There is no craft material "${name}"`);
  return index;
}

export interface Craft {
  /** File name of the picture, without its ending. Several crafts may share one. */
  picture: string;
  /** Relief: 1 is as steep as the picture was made, 0 is flat. */
  bump: number;
  /** Roughness where the picture is smoothest and where it is dullest, 0..1. */
  rough: readonly [number, number];
  /** 1 for bare metal: no colour of its own body, coloured reflections. */
  metal: number;
  /** The palette colour is multiplied with these where the picture is dark and where it is light. */
  low: Rgb;
  high: Rgb;
  /** How far slow, cloudy unevenness moves the colour, 0..1. Hides that pictures repeat. */
  clouds: number;
  /** How much the deep places of the picture keep light out, 0..1. */
  hollow: number;
  /** A clear layer on top: how much of one, and its own roughness. */
  coat: number;
  coatRough: number;
  /** Fine fibres that catch light at the edge. */
  fuzz: number;
  /** Light that enters, turns red and comes out next to where it went in. */
  bleed: number;
  /** Highlights stretched across the grain, 0..0.9. */
  streak: number;
  /** How much darker it gets when wet. */
  soak: number;
  /** Thick clear stuff: light from behind shows in it, 0..1. */
  deep: number;
  /** Places of the picture darker than this are holes that show what lies under it. 0 for none. */
  flakes: number;
  /** What shows where it is rubbed bare. Null: the same stuff, smoother and paler. */
  under: readonly [CraftName, ColourName] | null;
}

export type CraftTable = Readonly<Record<CraftName, Craft>>;

const base: Craft = {
  picture: 'gloss', bump: 1, rough: [0.4, 0.6], metal: 0, low: [0.8, 0.8, 0.8], high: [1.1, 1.1, 1.1], clouds: 0.15, hollow: 0,
  coat: 0, coatRough: 0.1, fuzz: 0, bleed: 0, streak: 0, soak: 0.35, deep: 0, flakes: 0, under: null,
};
const craft = (numbers: Partial<Craft>): Craft => ({ ...base, ...numbers });

export const CRAFTS: CraftTable = {
  paint: craft({ picture: 'brushed', bump: 1.5, rough: [0.36, 0.6], low: [0.72, 0.7, 0.7], high: [1.16, 1.17, 1.18], clouds: 0.22, hollow: 0.15, soak: 0.12, under: ['steel', 'steel'] }),
  enamel: craft({ picture: 'enamel', bump: 1.3, rough: [0.42, 0.6], low: [0.9, 0.88, 0.88], high: [1.06, 1.07, 1.08], clouds: 0.1, coat: 1, coatRough: 0.075, soak: 0.05, under: ['sheet', 'iron'] }),
  cast: craft({ picture: 'cast', bump: 0.75, rough: [0.46, 0.74], metal: 0.9, low: [0.5, 0.48, 0.46], high: [1.25, 1.26, 1.28], clouds: 0.35, hollow: 0.45, soak: 0.3, under: ['steel', 'aluminium'] }),
  steel: craft({ picture: 'turned', bump: 1.6, rough: [0.24, 0.46], metal: 1, low: [0.7, 0.69, 0.68], high: [1.2, 1.2, 1.2], clouds: 0.2, hollow: 0.1, streak: 0.65, soak: 0.1 }),
  chrome: craft({ picture: 'polish', bump: 0.8, rough: [0.03, 0.2], metal: 1, low: [0.55, 0.52, 0.5], high: [1.12, 1.12, 1.12], clouds: 0.04, soak: 0 }),
  brass: craft({ picture: 'polish', bump: 2.2, rough: [0.16, 0.44], metal: 1, low: [0.5, 0.42, 0.34], high: [1.25, 1.25, 1.22], clouds: 0.4, hollow: 0.1, soak: 0.1 }),
  sheet: craft({ picture: 'sheet', bump: 1.2, rough: [0.3, 0.62], metal: 1, low: [0.62, 0.62, 0.64], high: [1.25, 1.25, 1.25], clouds: 0.3, soak: 0.1 }),
  rust: craft({ picture: 'rust', bump: 0.8, rough: [0.82, 1], low: [0.26, 0.2, 0.2], high: [1.75, 1.5, 1.2], clouds: 0.5, hollow: 0.55, soak: 0.45, under: ['cast', 'iron'] }),
  rubber: craft({ picture: 'rubber', bump: 0.8, rough: [0.52, 0.8], low: [0.75, 0.75, 0.75], high: [1.35, 1.34, 1.32], clouds: 0.3, hollow: 0.2, soak: 0.15 }),
  bakelite: craft({ picture: 'gloss', bump: 0.8, rough: [0.2, 0.42], low: [0.68, 0.62, 0.58], high: [1.3, 1.24, 1.2], clouds: 0.3, soak: 0 }),
  vinyl: craft({ picture: 'leather', bump: 0.7, rough: [0.32, 0.62], low: [0.55, 0.52, 0.5], high: [1.12, 1.12, 1.12], clouds: 0.18, hollow: 0.3, soak: 0.05, under: ['weave', 'rag_grey'] }),
  felt: craft({ picture: 'felt', bump: 0.75, rough: [0.92, 1], low: [0.6, 0.58, 0.57], high: [1.3, 1.3, 1.3], clouds: 0.2, hollow: 0.45, fuzz: 0.85, soak: 0.45, under: ['weave', 'felt_brown'] }),
  knit: craft({ picture: 'knit', bump: 0.62, rough: [0.92, 1], low: [0.3, 0.27, 0.26], high: [1.34, 1.35, 1.36], clouds: 0.15, hollow: 0.7, fuzz: 1, soak: 0.45 }),
  weave: craft({ picture: 'weave', bump: 0.55, rough: [0.82, 0.98], low: [0.45, 0.45, 0.48], high: [1.32, 1.31, 1.28], clouds: 0.2, hollow: 0.5, fuzz: 0.25, soak: 0.45, under: ['weave', 'rag_grey'] }),
  clay: craft({ picture: 'clay', bump: 1.5, rough: [0.42, 0.64], low: [0.8, 0.7, 0.66], high: [1.13, 1.12, 1.1], clouds: 0.2, hollow: 0.15, bleed: 1, soak: 0.1 }),
  hair: craft({ picture: 'hair', bump: 0.55, rough: [0.5, 0.72], low: [0.36, 0.33, 0.32], high: [1.5, 1.48, 1.45], clouds: 0.15, hollow: 0.7, fuzz: 0.5, streak: 0.8, soak: 0.4 }),
  wood: craft({ picture: 'wood', bump: 1.5, rough: [0.5, 0.78], low: [0.3, 0.22, 0.17], high: [1.34, 1.36, 1.4], clouds: 0.3, hollow: 0.2, streak: 0.2, soak: 0.4 }),
  wood_painted: craft({ picture: 'flaking', bump: 1.1, rough: [0.4, 0.74], low: [0.32, 0.27, 0.24], high: [1.2, 1.21, 1.22], clouds: 0.22, soak: 0.15, flakes: 0.36, under: ['wood', 'pine'] }),
  cardboard: craft({ picture: 'card', bump: 1.2, rough: [0.84, 0.98], low: [0.55, 0.5, 0.46], high: [1.28, 1.3, 1.32], clouds: 0.25, hollow: 0.15, soak: 0.5, under: ['paper', 'card'] }),
  paper: craft({ picture: 'paper', bump: 1.3, rough: [0.8, 0.95], low: [0.7, 0.66, 0.58], high: [1.08, 1.08, 1.09], clouds: 0.15, hollow: 0.1, bleed: 0.12, soak: 0.4 }),
  plaster: craft({ picture: 'plaster', bump: 1.15, rough: [0.86, 1], low: [0.66, 0.62, 0.57], high: [1.2, 1.21, 1.23], clouds: 0.22, hollow: 0.25, soak: 0.4, under: ['concrete', 'brick'] }),
  concrete: craft({ picture: 'concrete', bump: 1.3, rough: [0.7, 0.98], low: [0.5, 0.48, 0.455], high: [1.32, 1.32, 1.33], clouds: 0.27, hollow: 0.2, soak: 0.5 }),
  tile: craft({ picture: 'glaze', bump: 1.6, rough: [0.4, 0.55], low: [0.52, 0.5, 0.46], high: [1.14, 1.15, 1.15], clouds: 0.22, coat: 1, coatRough: 0.07, soak: 0, under: ['plaster', 'brick'] }),
  sponge: craft({ picture: 'sponge', bump: 0.4, rough: [0.95, 1], low: [0.22, 0.22, 0.2], high: [1.5, 1.5, 1.42], clouds: 0.4, hollow: 0.8, fuzz: 0.35, soak: 0.4 }),
  resin: craft({ picture: 'gloss', bump: 1.2, rough: [0.3, 0.5], low: [0.6, 0.55, 0.5], high: [1.3, 1.25, 1.2], clouds: 0.3, coat: 1, coatRough: 0.03, soak: 0, deep: 0.25 }),
  lens: craft({ picture: 'gloss', bump: 0.8, rough: [0.3, 0.5], low: [0.85, 0.85, 0.85], high: [1.1, 1.1, 1.1], clouds: 0.08, coat: 1, coatRough: 0.03, soak: 0, deep: 0.9 }),
  rope: craft({ picture: 'rope', bump: 0.55, rough: [0.88, 1], low: [0.28, 0.25, 0.22], high: [1.5, 1.5, 1.48], clouds: 0.2, hollow: 0.7, fuzz: 0.4, soak: 0.45 }),
  asphalt: craft({ picture: 'asphalt', bump: 0.6, rough: [0.62, 0.95], low: [0.5, 0.49, 0.49], high: [2.1, 2.05, 1.95], clouds: 0.35, hollow: 0.35, soak: 0.5 }),
  foil: craft({ picture: 'foil', bump: 1.1, rough: [0.1, 0.34], metal: 1, low: [0.6, 0.6, 0.6], high: [1.1, 1.1, 1.1], clouds: 0.05, soak: 0 }),
  gasket: craft({ picture: 'cork', bump: 0.5, rough: [0.84, 0.98], low: [0.42, 0.38, 0.34], high: [1.45, 1.42, 1.38], clouds: 0.15, hollow: 0.4, soak: 0.4 }),
  porcelain: craft({ picture: 'gloss', bump: 0.7, rough: [0.3, 0.45], low: [0.88, 0.86, 0.82], high: [1.05, 1.06, 1.07], clouds: 0.08, coat: 1, coatRough: 0.045, bleed: 0.15, soak: 0, under: ['plaster', 'chalk'] }),
  glow: craft({ picture: 'gloss', bump: 0, rough: [0.5, 0.5], low: [1, 1, 1], high: [1, 1, 1], clouds: 0, soak: 0 }),
};
