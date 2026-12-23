/** Named situations, for tests, pictures and scripts, in the browser and in Node. */
import { lines } from '../data/index';
import { day1, slice, week2 } from '../data/starts';
import { createSim, type SimOptions } from '../sim/kernel';
import type { NewGame, Sim } from '../sim/types';
import { bareShop, buildFullShop } from './fullshop';

export interface Preset {
  /** What one finds there. */
  about: string;
  game: Omit<NewGame, 'seed'>;
  /** Plays on from the start, for situations that need people or time. */
  play?(sim: Sim): void;
}

/** Lines that can be had on the twelfth day. */
const linesOfWeek2 = ['garden_tins', 'cupboard', 'baking', 'soups_and_sauces', 'from_the_sea', 'breakfast', 'bars', 'crunch', 'biscuit_tin'];

export const presets = {
  day1: { about: 'The first morning: the shop as Dot left it.', game: { shop: day1 } },
  slice: { about: 'One stocked aisle of low shelves, two wall shelves, the counter.', game: { shop: slice, day: 2 } },
  week2: {
    about: 'The twelfth morning: nine lines of goods on fourteen shelves, a delivery on the pavement, prices by hand and by rule.',
    game: { shop: week2, day: 12, lines: linesOfWeek2, cash: 31_250 },
    play: priceWeek2,
  },
  full_shop: {
    about: 'All twelve rooms, as many shelves as leave room to walk, all of them stocked, two cartons of everything in the racks.',
    game: { shop: bareShop, day: 80, lines: lines.all.map(({ id }) => id), cash: 2_000_000 },
    play: buildFullShop,
  },
} satisfies Record<string, Preset>;

function priceWeek2(sim: Sim): void {
  sim.do({ type: 'price.rule', department: 'sweets', rule: { percent: 5, rounding: 5 } });
  sim.do({ type: 'price.set', product: 'osk_garden_peas', price: 60 });
  sim.do({ type: 'price.set', product: 'bramble_end_honey', price: 275 });
}

export type PresetName = keyof typeof presets;

export function getPreset(name: string): Preset {
  const preset = (presets as Record<string, Preset>)[name];
  if (!preset) throw new Error(`There is no preset "${name}", only ${Object.keys(presets).join(', ')}`);
  return preset;
}

/** For scripts in Node: a simulation in this situation. `game` replaces parts of the preset. */
export function startPreset(name: string, game: Partial<NewGame> = {}, options?: SimOptions): Sim {
  const preset = getPreset(name);
  const sim = createSim({ seed: 1, ...preset.game, ...game }, options);
  preset.play?.(sim);
  return sim;
}
