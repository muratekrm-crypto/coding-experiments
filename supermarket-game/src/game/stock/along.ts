/** Which places of a shelf an aim has passed on its way from one point to another, however fast it went. */
import { furniture } from '../../data/index';
import { headingOfTurn } from '../../shared/heading';
import type { SlotPlace, SlotPlaces } from '../../sim/state/displays';
import type { ShopState } from '../../sim/state/shop';
import type { Spot3 } from '../interact/things';

export interface Passed {
  place: Readonly<SlotPlace>;
  /** Where the aim came in: metres to the right of the middle of the slot, for whoever stands in front of it. */
  x: number;
  /** Metres it had gone by then. */
  after: number;
}

/** Metres between two fronts that are still one shelf. */
const ONE_FRONT = 0.12;

/** Metres to the right of the middle of a slot. */
export function beside({ front, w }: Readonly<SlotPlace>, { x, z }: { x: number; z: number }): number {
  const heading = headingOfTurn(front.rot);
  const right = (x - front.x) * Math.cos(heading) - (z - front.z) * Math.sin(heading);
  return Math.max(-w / 2, Math.min(w / 2, right));
}

/** In the order in which they were passed. Around a corner nobody has passed anything. */
export function passed({ furniture: pieces }: ShopState, places: SlotPlaces, last: Readonly<SlotPlace>, from: Spot3, to: Spot3): Passed[] {
  const { front, piece } = last;
  const heading = headingOfTurn(front.rot);
  const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
  /** To the right along the shelf, and up. */
  const along = (at: Spot3 | SlotPlace['front']) => [(at.x - front.x) * cos - (at.z - front.z) * sin, at.y] as const;
  const ahead = (at: Spot3 | SlotPlace['front']) => (at.x - front.x) * sin + (at.z - front.z) * cos;
  const [a, b] = [along(from), along(to)];
  if (Math.abs(ahead(to)) > ONE_FRONT) return [];
  const far = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const found: Passed[] = [];
  for (const place of places.values()) {
    if (place.front.rot !== front.rot || Math.abs(ahead(place.front)) > ONE_FRONT) continue;
    const kind = place.piece === piece ? pieces[piece]?.kind : pieces[place.piece]?.kind;
    const h = kind && furniture.get(kind).levels?.[place.level]?.h;
    if (!h) continue;
    const [x, y] = along(place.front);
    const share = entered(a, b, [x - place.w / 2, y], [x + place.w / 2, y + h]);
    if (share !== null) found.push({ place, x: a[0] + (b[0] - a[0]) * share - x, after: far * share });
  }
  return found.toSorted((one, other) => one.after - other.after);
}

/** The share of the way from a to b at which it comes into the rectangle, or null. */
function entered(a: readonly [number, number], b: readonly [number, number], low: readonly [number, number], high: readonly [number, number]): number | null {
  let [first, last] = [0, 1];
  for (const i of [0, 1] as const) {
    const way = b[i] - a[i];
    if (Math.abs(way) < 1e-9) {
      if (a[i] < low[i] || a[i] > high[i]) return null;
      continue;
    }
    const [t, u] = [(low[i] - a[i]) / way, (high[i] - a[i]) / way];
    first = Math.max(first, Math.min(t, u));
    last = Math.min(last, Math.max(t, u));
  }
  return first <= last ? first : null;
}
