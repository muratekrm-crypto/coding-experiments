/**
 * When people come, so that the day has waves and pauses, but no dead quarter of an hour. First on paper, when the sign is
 * turned; then all day long, because nobody knows in the morning how long a visit takes. What was planned is only ever
 * moved forward, and it is all in arrivals.plan: a shop that is loaded goes on in the same way.
 */
import { arrivals } from '../../data/minds';
import { HOUR } from '../../shared/calendar';
import { range, weighted, type Rng } from '../../shared/rng';
import type { Shopper } from '../state/shoppers';
import type { Exit } from '../state/walking';
import type { Arrival } from '../systems/arrivals';
import type { SimContext, WorldState } from '../types';
import { metresTo, nearestDoor } from './doors';
import { between } from './luck';
import { paceOf } from './person';

const { quiet, wave } = arrivals;

/** Somebody who will come: `door`, when they should stand in the door, in seconds since midnight. */
export type Planned = Omit<Arrival, 'time'> & { door: number };

/** Metres on foot from the ends of the street to our door. */
const METRES: Record<Exit, number> = { left: 31, right: 39, far_left: 45, far_right: 48, side: 45 };

/** Seconds of the clock in one of ours. */
const paceOfClock = ({ clock }: WorldState) => clock.pace * 10;

/** Seconds of ours from the end of the street to the door for the first of them. */
export const wayOf = ({ kind, luck, from }: Pick<Arrival, 'kind' | 'luck' | 'from'>): number => METRES[from] / paceOf({ kind, luck: luck[0] ?? 1 });

/* ------------------------------------------------------------------ on paper */

/** One party, or some that come at once and are moved together. Times in seconds since midnight. */
interface Unit {
  parties: Planned[];
  begins: number;
  /** Until the last of them is gone. */
  lasts: number;
}

/** `list` in the order of time, `weights` how many come in every hour from 8 on, `first` how many seconds of ours the first visit may take. */
export function withRhythm({ state }: SimContext, list: Planned[], dice: Rng, { hours, weights, first }: { hours: readonly [number, number]; weights: readonly number[]; first?: number }): Planned[] {
  const second = paceOfClock(state);
  const stay = ({ kind }: Planned) => quiet.stays[kind] * second;
  const alone = first === undefined ? 0 : (list[0]?.door ?? 0) + first * second;
  // Whoever learns the till has the first one for themselves, and then the second.
  for (const [i, party] of list.entries()) if (i > 0) party.door = Math.max(party.door, alone + (i > 1 ? stay(party) / 2 : 0));
  list.sort((a, b) => a.door - b.door);
  const wavy = withWave(list, dice, { hours, weights, second, alone: first === undefined ? 1 : 2 });
  const units: Unit[] = [];
  for (const party of list) {
    const last = units.at(-1);
    if (last && wavy.has(party) && wavy.has(last.parties[0] as Planned)) {
      last.parties.push(party);
      last.lasts = Math.max(last.lasts, party.door - last.begins + stay(party));
    } else units.push({ parties: [party], begins: party.door, lasts: stay(party) });
  }
  closeGaps(units, quiet.planned * second);
  return units.flatMap(({ parties, begins }) => {
    const moved = begins - (parties[0] as Planned).door;
    return parties.map((party) => ({ ...party, door: party.door + moved }));
  }).toSorted((a, b) => a.door - b.door);
}

/** Some parties close up to the one in their middle, in an hour in which most people are about. They are moved in the list. */
function withWave(list: Planned[], dice: Rng, { hours, weights, second, alone }: { hours: readonly [number, number]; weights: readonly number[]; second: number; alone: number }): ReadonlySet<Planned> {
  const { parties, apart } = wave;
  const middle = Math.floor(parties / 2);
  // Not the first ones, `alone`: they have the shop for themselves.
  const middles = list.flatMap(({ door }, i) => (i >= middle + alone && i + parties - 1 - middle < list.length ? [{ i, hour: door / HOUR }] : []));
  if (middles.length === 0) return new Set();
  const fitting = middles.filter(({ hour }) => hour >= hours[0] && hour <= hours[1]);
  const { i: at } = weighted(dice, fitting.length > 0 ? fitting : middles, ({ hour }) => 0.001 + (weights[Math.floor(hour) - 8] ?? 0));
  const together = list.slice(at - middle, at - middle + parties);
  const { door } = list[at] as Planned;
  let before = door;
  for (let i = middle - 1; i >= 0; i--) (together[i] as Planned).door = before = Math.max((together[i] as Planned).door, before - range(dice, ...apart) * second);
  let after = door;
  for (let i = middle + 1; i < parties; i++) (together[i] as Planned).door = after = Math.min((together[i] as Planned).door, after + range(dice, ...apart) * second);
  return new Set(together);
}

/**
 * Where the shop would be empty for too long, those before come a little later and those after a little earlier, again and
 * again, so that the hours keep their weight as far as possible. If there are too few for so many hours, the last one
 * simply comes earlier.
 */
function closeGaps(units: Unit[], most: number): void {
  const excessBefore = (): number[] => {
    let busy = -Infinity;
    return units.map(({ begins, lasts }) => {
      const excess = busy === -Infinity ? 0 : begins - busy - most;
      busy = Math.max(busy, begins + lasts);
      return excess;
    });
  };
  for (let round = 0; round < 80; round++) {
    const excess = excessBefore();
    if (excess.every((one) => one < 1)) return;
    excess.forEach((one, i) => {
      if (one <= 0) return;
      // The first one is there when the sign is turned.
      const isEarly = i === 1;
      if (!isEarly) (units[i - 1] as Unit).begins += one / 2;
      (units[i] as Unit).begins -= isEarly ? one : one / 2;
    });
    units.sort((a, b) => a.begins - b.begins);
  }
  let busy = -Infinity;
  for (const unit of units) {
    if (busy > -Infinity) unit.begins = Math.min(unit.begins, busy + most);
    busy = Math.max(busy, unit.begins + unit.lasts);
  }
}

/* ------------------------------------------------------------------ all day long */

/** Ticks between two looks at it. */
const LOOKS = 5;
/** Seconds between two of a wave at most. Whoever is so close behind somebody comes earlier, too. */
const TOGETHER = wave.apart[1] + 0.5;

/** Whenever the shop is about to be empty, the next one sets out in time. */
export function keepGoing(c: SimContext): void {
  const { state } = c;
  const { clock, tick, arrivals: { plan } } = state;
  if (plan.length === 0 || tick % LOOKS !== 0 || plan[0]?.party !== undefined) return;
  const second = paceOfClock(state);
  const doorOf = (one: Arrival) => one.time + wayOf(one) * second;
  // Who would be in the door first: the others may have the longer way.
  const [next, ...others] = plan.toSorted((a, b) => doorOf(a) - doorOf(b)) as [Arrival, ...Arrival[]];
  const gap = between({ luck: next.luck[0] ?? 1 }, 'gap', quiet.gap);
  const due = clock.time + (busyFor(c) + gap - wayOf(next)) * second;
  if (due >= next.time) return;
  const sooner = next.time - Math.max(clock.time, due);
  // A wave comes as a whole, or it is none.
  const wavy = [next];
  let door = doorOf(next);
  for (const other of others) {
    if (wavy.length === wave.parties || doorOf(other) - door > TOGETHER * second) break;
    door = doorOf(other);
    wavy.push(other);
  }
  for (const one of wavy) one.time = Math.round(one.time - sooner);
  // It is too late to come all the way from there.
  if (due < clock.time) next.from = 'left';
  plan.sort((a, b) => a.time - b.time);
}

/** Seconds of ours until the last one who is in the street or in the shop will be gone, as far as one can tell. */
function busyFor(c: SimContext): number {
  return Object.values(c.state.shoppers).reduce((most, shopper) => Math.max(most, staysFor(c, shopper)), 0);
}

function staysFor(c: SimContext, { id, kind, doing, record }: Shopper): number {
  const { stays, left, least } = quiet;
  const body = c.state.bodies[id];
  if (!body || doing === 'away') return 0;
  if (doing === 'leaves') return left.leaves;
  if (doing === 'pays') return left.pays;
  if (doing === 'queues' || doing === 'lingers') return left.queues;
  if (record.entered === 0) {
    const door = nearestDoor(c, body);
    return stays[kind] + (door ? metresTo(door, body) / body.pace : 0);
  }
  const inside = (c.state.tick - record.entered) / 10;
  const { left: basket, right } = body.hands;
  const hasGoods = right?.kind === 'product' || (basket?.kind === 'basket' && basket.goods.length > 0);
  return hasGoods ? Math.max(left.goods, stays[kind] - inside) : Math.max(left.nothing, least - inside);
}
