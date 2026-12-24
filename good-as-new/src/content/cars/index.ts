/** All cars, and everything that can happen to them. This is what the game's car module is given. */
import type { CarContent } from '../../sim/car/types.ts';
import { causes } from '../causes.ts';
import { materials } from '../materials.ts';
import { loop } from '../places/loop.ts';
import { things } from '../things.ts';
import { describe } from './describe.ts';
import { drivers } from './drivers.ts';
import { keklik } from './keklik/index.ts';
import { kinds } from './kinds.ts';

/** Minutes of work, for a hand that knows what it is doing. */
const minutes = {
  'bolt.turn': 0.4, 'bolt.fit': 1,
  'part.off': 1, 'part.on': 1.5, 'part.fit': 3, 'part.swap': 1, 'part.clean': 4, 'part.adjust': 2,
  'patch.put': 5, 'patch.off': 1,
  'fluid.pour': 2, 'fluid.drain': 6, 'fluid.stir': 2,
  'car.wipe': 1, 'car.splash': 0.3,
  // A look, a hand, an ear. Then what needs a spanner, a warm engine or a night.
  'car.test': 0.5,
  'tool.lay': 0, 'tool.take': 0.2,
  'car.test.pull': 3, 'car.test.swap': 4, 'car.test.jump': 3, 'car.test.beltoff': 8, 'car.test.spin': 8, 'car.test.feeler': 12,
  'car.test.soap': 2, 'car.test.pinch': 1, 'car.test.finger': 1, 'car.test.dist': 3, 'car.test.drive': 6,
  'car.test.warm': 18, 'car.test.wipe': 25, 'car.test.overnight': 14 * 60,
};

export const cars: CarContent = {
  cars: { keklik }, kinds, materials, things, causes, drivers, loop, describe, minutes,
};
