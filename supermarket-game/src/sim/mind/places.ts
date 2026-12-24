/**
 * What people mind about a place. They rather look at another shelf first, say something when they stand there, stay
 * shorter, and remember it. Dirt, smells and puddles get a line of their own here.
 */
import { doorway, lightWords } from '../../data/attention';
import { searching } from '../../data/minds';
import * as exact from '../../shared/exact';
import type { Point } from '../../shared/grid';
import { lightAt } from '../look/light';
import type { World } from '../look/heights';
import type { Body } from '../state/people';
import type { Shopper } from '../state/shoppers';
import type { SimContext } from '../types';
import { isStreetDoor } from './doors';
import { mark } from './say';

interface Nuisance {
  /** What they say, and what it costs in the score of the visit: see `flaws` in data/minds.ts. */
  key: 'dark' | 'dirty';
  /** Metres of way they go to look elsewhere first. */
  metres: number;
  isAt(world: World, place: Point): boolean;
}

const nuisances: Nuisance[] = [{ key: 'dark', metres: searching.dark, isAt: (world, place) => lightAt(world, place) < lightWords.dark }];

/** Metres of way that everything unpleasant about a place is worth. */
export function dislikeOf(world: World, place: Point): number {
  const inTheDoor = world.derived.walkGrid.doors.some(({ id, x, z }) => isStreetDoor(id) && exact.length(x - place.x, z - place.z) < doorway.metres);
  return nuisances.reduce((sum, { metres, isAt }) => sum + (isAt(world, place) ? metres : 0), inTheDoor ? doorway.stops : 0);
}

/** Stands before a shelf, and does not like it here: nobody strolls on in a shop like that. */
export function feelPlace(c: SimContext, shopper: Shopper, body: Body, slot: string | null): void {
  for (const { key, isAt } of nuisances) {
    if (shopper.record.causes.includes(key) || !isAt(c, body)) continue;
    mark(c, shopper, key, { slot });
    shopper.strolls = 0;
  }
}
