/**
 * Sounds one can see: bits of paper that spring out of whatever runs in the bay, and out of whoever waits outside
 * with a squeal. They go by what ears go by and know nothing else. How they fly is in `src/world/fx/paper.ts`.
 *
 * Nothing is made while somebody plays: there are two lots of paper from the start, and they change cars.
 */
import type { CarState } from '../../../sim/index.ts';
import { hullOf } from '../../fx/hull.ts';
import { PaperSounds } from '../../fx/paper.ts';
import type { Shop } from '../shop.ts';
import type { Car } from './cars.ts';
import type { Part } from './parts.ts';

/** Less than this and its bonnet hides what is under it. */
const SHUT = 0.3;
/** Metres away one still wants to know which of them it is. */
const FAR = 14;

class Lot {
  #on: CarState | null = null;
  readonly #shop: Shop;
  readonly #paper: PaperSounds;

  constructor(shop: Shop, hull: ReturnType<typeof hullOf>) {
    this.#shop = shop;
    this.#paper = new PaperSounds(shop.stage, null, hull);
  }

  /** The car it comes out of now. Another game has other cars, even when they are called the same. */
  step(dt: number, car: Car | null): void {
    const { cars, stage, sounds } = this.#shop;
    const run = car === null ? null : cars.run(car.id);
    if ((run?.car ?? null) !== this.#on) {
      this.#on = run?.car ?? null;
      this.#paper.meets(run);
    }
    if (car === null) return;
    this.#paper.how = sounds;
    this.#paper.step(dt, car.signals, car.view.root.matrixWorld, stage.camera.position, car.view.isOpen('bonnet') < SHUT);
  }

  stop(): void {
    this.#paper.dispose();
  }
}

export function seen(shop: Shop): Part {
  const { cars, stage } = shop;
  const hull = hullOf(cars.models);
  const [bay, outside] = [new Lot(shop, hull), new Lot(shop, hull)];
  /** Whoever else runs, and the same one until it is quiet or gone. */
  let other: string | null = null;
  const runs = (car: Car): boolean => car.signals.rpm > 0 && car.view.root.position.distanceTo(stage.camera.position) < FAR;
  return {
    step(dt) {
      const [here, rest] = [cars.bay, cars.all.filter((car) => car.spot !== 'bay' && runs(car))];
      const next = rest.find(({ id }) => id === other) ?? rest[0] ?? null;
      other = next?.id ?? null;
      bay.step(dt, here);
      outside.step(dt, next);
    },
    stop() {
      bay.stop();
      outside.stop();
    },
  };
}
