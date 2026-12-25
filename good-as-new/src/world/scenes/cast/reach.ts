/**
 * What is within reach where somebody has been sent. The director says "at his bench", and a hand needs
 * to know how high a bench is. Metres of the shop; what begins with `car.` belongs to the car
 * (`people/clips/places.ts`) and goes where it goes.
 */
import type { SpotId } from '../../../content/story/places.ts';

export interface Reach {
  /** Where a hand goes that has something to do there. */
  readonly hand?: string;
  /** Something to sit on, or to lean against. */
  readonly seat?: string;
  readonly lean?: string;
  /** Whoever stands here stands before something, and turns to that. Elsewhere one turns to whom one means. */
  readonly fixed?: true;
}

export const REACH: Readonly<Partial<Record<SpotId, Reach>>> = {
  stool: { seat: 'stool', hand: 'tea' },
  chair: { seat: 'chair', hand: 'chair_edge' },
  tyres: { seat: 'tyres', hand: 'tyres_edge' },
  'his wing': { hand: 'car.edge r', lean: 'car.lean r' },
  'your side': { hand: 'car.edge l', lean: 'car.lean l' },
  roof: { hand: 'car.roof', lean: 'car.lean door' },
  passenger: { hand: 'car.roof r', lean: 'car.lean door r' },
  tail: { hand: 'car.boot', lean: 'car.lean tail' },
  seat: { seat: 'car.seat', hand: 'car.dash' },
  'his bench': { hand: 'bench_top', fixed: true },
  bench: { hand: 'bench_front', fixed: true },
  shelf: { hand: 'shelf', fixed: true },
  spanners: { hand: 'spanners', fixed: true },
  calendar: { hand: 'calendar', fixed: true },
  tarp: { hand: 'tarp', fixed: true },
  chain: { hand: 'chain', fixed: true },
  post: { hand: 'post' },
  floor: { hand: 'slate' },
  cat: { hand: 'saucer' },
  pay: { hand: 'pay' },
};

/** Where those are, if nothing in the packs has the name. */
export const PLACES: Readonly<Record<string, readonly [number, number, number]>> = {
  calendar: [1.43, 1.72, -7.38], clock: [2.898, 1.9, -6.13], tea: [2.443, 0.53, 0.75], compressor: [-3.3, 0.8, -1.86], wall: [2.86, 1.05, 0.35], street: [1.5, 1.3, 11],
  bench_top: [2.36, 0.88, -2.9], bench_front: [2.36, 0.88, -1.95], shelf: [2.62, 1.2, -4.4], spanners: [2.8, 1.5, -5.4], tarp: [-3.95, 1.12, 0.35],
  chain: [1.69, 1.35, 4.75], post: [-2.43, 1.2, 1.4], slate: [1.1, 0.02, 0.05], saucer: [1.75, 0.02, 2.6], pay: [1.0, 1.05, 3.45],
  chair_edge: [2.5, 0.46, 1.1], tyres_edge: [-2.05, 0.66, 3.2], radio: [-2.51, 1.59, -2.68], card: [2.8, 1.5, 3.75], shutter: [0, 2.2, 5.1],
};
