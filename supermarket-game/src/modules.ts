/**
 * Everything that shows, sounds and steers the game, one line each. All hooks run in this order:
 * input first, then what moves, then what is drawn, then sound and interface.
 */
import type { Module } from './app';
import { createSound } from './audio/module';
import { createMusic } from './audio/music';
import { createVoicesOfPeople } from './audio/voice/module';
import { createDay } from './game/day/module';
import { createGlasses } from './game/glasses/module';
import { createFirstPerson } from './game/module';
import { createStocking } from './game/stock/module';
import { createSwitches } from './game/switches';
import { createCheckout } from './game/till/module';
import { createPetting } from './game/verbs/cat';
import { createCat } from './render/cat/module';
import { fx } from './render/fx/module';
import { goods } from './render/goods/module';
import { hands } from './render/hands/module';
import { overlay } from './render/overlay/module';
import { people } from './render/people/module';
import { picture, view } from './render/view';
import { createSaving } from './save/module';
import { createCaptionLines } from './ui/captions/module';
import { createGlassesSlips } from './ui/glasses/module';
import { createInterface } from './ui/module';
import { createRemarks } from './ui/remarks/module';

export const modules: Module[] = [
  // Input and first person: src/game
  createFirstPerson(),
  createGlasses(),
  createSwitches(),
  createStocking(),
  createPetting(),

  // Pictures: src/render
  view, // first: light, building, camera
  hands, // of the player
  people,
  createCat(), // after everybody it looks at
  createCheckout(), // what lies on counters with a till, and what one does behind them: after the hands it goes through
  goods, // everything for sale, after those who hold some of it
  fx, // dust and scraps that others stir up
  overlay, // what the opera glasses show, after everybody it is about
  picture, // last: draws what all the others have set up

  // Sound: src/audio
  createSound(),
  createMusic(),
  createVoicesOfPeople(),

  // Interface: src/ui
  createRemarks(), // what people say and how it hangs beside them, moved before the interface draws
  createInterface(),
  createGlassesSlips(),
  createCaptionLines(), // sounds in words, after everything that is heard

  // Title, morning, evening and night: src/game/day
  createDay(),

  // Saved shops: src/save. Last, so that everybody else has heard of the evening before it is written down.
  createSaving(),
];
