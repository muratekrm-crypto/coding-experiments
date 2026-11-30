import type { MallPack, Place } from '@avm/core';
import { metres } from './pick';

/** How far away (straight line, metres) a landmark may be and still be called "near". */
const MAX_NEAR_M = 30;

/** The name a place is listed under: the mall's gate name, else its own name, else its facility type. */
function listedName(place: Place): string {
  return place.gate_label ?? place.name?.tr ?? place.facility ?? '';
}

/**
 * For places that share their name with another place on the same floor (two
 * ATMs, the toilets of two cores), a nearby place with a name of its own, so
 * that the rows of a list can be told apart: "WC (Kadın) · Büyük Mağaza Demo
 * yakınında".
 *
 * Computed from the positions in the data, nothing else. Each of the
 * namesakes gets the nearest uniquely named place that is closer to it than
 * to any of the others, so two namesakes never get the same landmark.
 */
export function landmarksForNamesakes(pack: MallPack): Map<string, Place> {
  const groups = new Map<string, Place[]>();
  for (const place of pack.places) {
    if (place.level === null) continue;
    const key = `${place.level}|${listedName(place)}`;
    const group = groups.get(key);
    if (group) group.push(place);
    else groups.set(key, [place]);
  }
  // Landmarks are things a visitor can find by their sign: stores, gates,
  // numbered lifts and stairs, parking zones — each with a name no other
  // place on that floor has.
  const signposted = (place: Place) =>
    place.kind !== 'facility' || ['elevator', 'stairs', 'escalator', 'travelator', 'parking'].includes(place.facility ?? '');
  const uniqueOnLevel = new Map<number, Place[]>();
  for (const group of groups.values()) {
    const only = group[0]!;
    if (group.length !== 1 || !(only.gate_label || only.name) || !signposted(only)) continue;
    const list = uniqueOnLevel.get(only.level!) ?? [];
    list.push(only);
    uniqueOnLevel.set(only.level!, list);
  }

  const out = new Map<string, Place>();
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const candidates = uniqueOnLevel.get(group[0]!.level!) ?? [];
    for (const member of group) {
      const byDistance = candidates
        .map((c) => ({ place: c, d: metres(member.point, c.point) }))
        .sort((a, b) => a.d - b.d);
      const own = byDistance.find(({ place, d }) => group.every((other) => other === member || metres(other.point, place.point) > d + 0.5));
      const pick = own ?? byDistance[0];
      // "Near" has to be true: beyond this distance no landmark is named.
      if (pick && pick.d <= MAX_NEAR_M) out.set(member.id, pick.place);
    }
  }
  return out;
}
