/** What one can point at and do from the first day on. Features with a life of their own bring theirs themselves. */
import type { Things } from './interact/things';
import type { Verbs } from './interact/verbs';
import type { Crowd } from './move/crowd';
import { cartons, places } from './things/cartons';
import { furniture, radio } from './things/furniture';
import { house } from './things/house';
import { createPeople } from './things/people';
import { slots, tags } from './things/slots';
import { cartonVerbs, floorVerbs, heldVerbs, placeVerbs, stackVerbs } from './verbs/cartons';
import { faceVerbs } from './stock/face';
import { pourVerbs } from './stock/pour';
import { trayVerbs } from './stock/tray';
import { doorVerbs, furnitureVerbs, radioVerbs } from './verbs/furniture';
import { priceVerbs } from './verbs/prices';
import { tillVerbs } from './verbs/till';

export function addStandard(things: Things, verbs: Verbs, crowd: Crowd): void {
  things.add(slots);
  things.add(tags);
  things.add(cartons);
  things.add(places);
  things.add(furniture);
  things.add(radio);
  things.add(house);
  things.add(createPeople(crowd));
  for (const verb of pourVerbs) verbs.add(verb);
  for (const verb of faceVerbs) verbs.add(verb);
  for (const verb of trayVerbs) verbs.add(verb);
  for (const verb of priceVerbs) verbs.add(verb);
  for (const verb of cartonVerbs) verbs.add(verb);
  for (const verb of stackVerbs) verbs.add(verb);
  for (const verb of placeVerbs) verbs.add(verb);
  for (const verb of floorVerbs) verbs.add(verb);
  for (const verb of tillVerbs) verbs.add(verb);
  for (const verb of furnitureVerbs) verbs.add(verb);
  for (const verb of radioVerbs) verbs.add(verb);
  for (const verb of doorVerbs) verbs.add(verb);
  for (const verb of heldVerbs) verbs.add(verb);
}
