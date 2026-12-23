/** The catalogue: one file per group, one line here. The files hold what model, simulation and pointer share. */
import counters from './specs/furniture/counters.json';
import display from './specs/furniture/display.json';
import light from './specs/furniture/light.json';
import shelving from './specs/furniture/shelving.json';
import storage from './specs/furniture/storage.json';

export const furnitureGroups = {
  shelving,
  display,
  counters,
  storage,
  light,
};

export type FurnitureGroups = typeof furnitureGroups;
