/** Named situations, for tests, pictures and scripts, in the browser and in Node. */
import { day1, slice } from '../data/starts';
import { createSim, type SimOptions } from '../sim/kernel';
import type { NewGame, Sim } from '../sim/types';

export interface Preset {
  /** What one finds there. */
  about: string;
  game: Omit<NewGame, 'seed'>;
  /** Plays on from the start, for situations that need people or time. */
  play?(sim: Sim): void;
}

export const presets = {
  day1: { about: 'The first morning: the shop as Dot left it.', game: { shop: day1 } },
  slice: { about: 'One stocked aisle of low shelves, two wall shelves, the counter.', game: { shop: slice, day: 2 } },
} satisfies Record<string, Preset>;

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
