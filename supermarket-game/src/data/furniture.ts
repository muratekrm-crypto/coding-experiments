/** The catalogue: one file per group, one line here. The files hold what model, simulation and pointer share. */
import cold from './specs/furniture/cold.json';
import comfort from './specs/furniture/comfort.json';
import counters from './specs/furniture/counters.json';
import display from './specs/furniture/display.json';
import light from './specs/furniture/light.json';
import shelving from './specs/furniture/shelving.json';
import signs from './specs/furniture/signs.json';
import storage from './specs/furniture/storage.json';

export const furnitureGroups = {
  shelving,
  display,
  counters,
  storage,
  light,
  signs,
  comfort,
  cold,
};

export type FurnitureGroups = typeof furnitureGroups;
