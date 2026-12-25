/**
 * Two slaps on the roof: that is how one sends a car home. Whoever sits in it hears that, if there is
 * nothing left to do. As long as nobody has a face, this is the only goodbye there is.
 */
import { Box3, Vector3 } from 'three';
import type { Shop } from '../shop.ts';
import type { Part } from './parts.ts';

/** The roof of a car in the bay. */
const ROOF = new Box3(new Vector3(-0.62, 1.18, -0.35), new Vector3(0.62, 1.42, 1.3));
/** Seconds from one slap to the next. */
const AGAIN = 0.19;

export function farewell(shop: Shop): Part {
  const { things, cars, day, foley } = shop;
  let second = 0;
  const slap = (force: number): void => foley.knock('sheet', force, [0.3, 1.38, 0.3]);
  const takeDown = things.add({
    name: 'roof', box: ROOF,
    ready: () => cars.bay !== null && cars.bay.view.isOpen('bonnet') < 0.02,
    use() {
      slap(0.45);
      second = AGAIN;
      if (!day.give(cars.bay!.id)) shop.note('not yet');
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
