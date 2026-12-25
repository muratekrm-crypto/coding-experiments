/**
 * Two slaps on the roof: that is how one sends a car home. Whoever sits in it hears that, if there is
 * nothing left to do. As long as nobody has a face, this is the only goodbye there is. Otherwise it only begins one.
 */
import { Box3, Vector3 } from 'three';
import type { Shop } from '../shop.ts';
import type { Part } from './parts.ts';

/**
 * The roof of a car in the bay: the sheet, and not the room under it. Whoever stands beside it sees no more of it than
 * a strip, and right under that strip the doors begin.
 */
const ROOF = new Box3(new Vector3(-0.64, 1.425, -0.4), new Vector3(0.64, 1.505, 1.1));
/** Seconds from one slap to the next. */
const AGAIN = 0.19;

export function farewell(shop: Shop): Part {
  const { things, cars, day, foley } = shop;
  let second = 0;
  const slap = (force: number): void => foley.knock('sheet', force, [0.3, 1.48, 0.3]);
  const takeDown = things.add({
    name: 'roof', box: ROOF,
    ready: () => cars.bay !== null && cars.bay.view.isOpen('bonnet') < 0.02,
    use() {
      slap(0.45);
      second = AGAIN;
      if (shop.slaps != null) shop.slaps();
      else if (!day.give(cars.bay!.id)) shop.note('not yet');
      shop.done();
    },
  });
  return {
    step(dt) {
      if (second <= 0) return;
      second -= dt;
      if (second <= 0) slap(0.55);
    },
    stop: takeDown,
  };
}
