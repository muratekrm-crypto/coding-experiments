/**
 * Everything that shows, sounds and steers the game, one line each. All hooks run in this order:
 * input first, then what moves, then what is drawn, then sound and interface.
 */
import type { Module } from './app';
import { createSound } from './audio/module';
import { createMusic } from './audio/music';
import { createFirstPerson } from './game/module';
import { createSwitches } from './game/switches';
import { people } from './render/people/module';
import { goods } from './render/goods/module';
import { picture, view } from './render/view';
import { createSaving } from './save/module';
import { createInterface } from './ui/module';

export const modules: Module[] = [
  // Input and first person: src/game
  createFirstPerson(),
  createSwitches(),

  // Pictures: src/render
  view, // first: light, building, camera
  people,
  goods, // everything for sale
  picture, // last: draws what all the others have set up

  // Sound: src/audio
  createSound(),
  createMusic(),

  // Interface: src/ui
  createInterface(),

  // Saved shops: src/save. Last, so that everybody else has heard of the evening before it is written down.
  createSaving(),
];
