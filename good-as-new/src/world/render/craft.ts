/**
 * The 32 craft materials (docs/style.md, section 2). A vertex carries the index; what the index
 * means in numbers is up to the look (looks/crafts.ts).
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
  /**
   * The palette colour where the picture is dark and where it is light. Only their relation counts:
   * on average a surface always has the colour the palette says.
   */
  low: Rgb;
  high: Rgb;
  /** How much of that difference is left across the room, 0..1. Up close all of it shows. */
  far: number;
  /** How much finer relief of the same kind comes out at a hand's breadth, 0..1. Metal has scratches there; skin has nothing smaller to show. */
  close: number;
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
