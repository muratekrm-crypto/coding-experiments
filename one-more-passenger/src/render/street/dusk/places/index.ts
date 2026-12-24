import type { PlaceId } from '../light.ts';
import type { Place } from '../place.ts';
import { last } from './last.ts';
import { bathhouse, pier } from './shore.ts';
import { bazaar, campus, wedding } from './town.ts';
import { airport, factoryPlace, highRise, ministryPlace, stadium } from './works.ts';

/** The ten districts, and the stop after them. */
export const PLACES: Readonly<Record<PlaceId, Place>> = {
  pier, bazaar, 'wedding-street': wedding, campus, bathhouse, stadium, factory: factoryPlace, ministry: ministryPlace, airport, 'high-rise': highRise, last,
};
