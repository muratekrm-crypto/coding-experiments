/**
 * Before the sign is turned. For the feet a shop that is not open yet is the same as one that is packed: one waits outside.
 * Whoever comes early looks into the window of the shop next door, comes up to ours, and looks in. Until the sign is turned
 * they want nothing: what there is to be had they decide on when they come in, or they would come for empty shelves.
 */
import { arrivals } from '../../data/minds';
import { kinds, type KindId } from '../../data/kinds';
import * as exact from '../../shared/exact';
import type { Point } from '../../shared/grid';
import { createRng, int, range, weighted, type Rng } from '../../shared/rng';
import { hasArrived, walkingTime } from '../nav/ask';
import { needOf, roomAt } from '../nav/floor';
import type { Body } from '../state/people';
import type { Shopper } from '../state/shoppers';
import { walkTo } from '../systems/movement';
import type { SimContext } from '../types';
import { gesture, ticks } from './buy';
import { nearestDoor } from './doors';
import { luckOf } from './luck';
import { wayOf } from './pay';
import { bringPerson, decideWhatFor } from './person';

const { early } = arrivals;

/** The way one looks who looks into a window of our side of the street. */
const TO_THE_GLASS = Math.PI;

/** Those who stand outside and wait for the shop to open. */
export const earlyOnes = ({ state }: SimContext): Shopper[] => Object.values(state.shoppers).filter(({ doing }) => doing === 'comes');

/**
 * The first people of the day are about already. They are there from the first moment on, out of sight of whoever is just
 * coming down the stairs: nobody sees them come out of nothing, and whoever turns the sign at once does not wait for them.
 */
export function bringEarlyOnes(c: SimContext): void {
  const { seed, clock, town } = c.state;
  // Dice of their own, from the day alone: they are the same if one asks again.
  const dice = createRng(seed, `early ${clock.day}`);
  const isFirst = clock.day === 1;
  const many = !isFirst && town.reputation >= early.two ? 2 : 1;
  const comeOver = isFirst || town.reputation >= early.one;
  for (let i = 0; i < many; i++) {
    const who = isFirst ? whoPays(dice, 'exact') : someone(dice);
    const [least, most] = isFirst ? early.comesFirst : (early.comes[i] as readonly [number, number]);
    const place = freePlace(c, early.beside.map(([x, z]) => ({ x, z }))) ?? { x: 10.4, z: 2.6 };
    const shopper = bringPerson(c, { ...who, from: 'right', needs: [], at: { ...place, heading: TO_THE_GLASS } });
    // The tick at which they come over to our window. 0: they stay where they are until the sign is turned.
    const wait = ticks(range(dice, least, most));
    if (comeOver) shopper.until = c.state.tick + wait;
  }
}

function someone(dice: Rng): { kind: KindId; luck: number } {
  const kind = weighted(dice, early.kinds, (id) => kinds.get(id).share * (kinds.get(id).hours[0] as number));
  return { kind, luck: int(dice, 1, 2_147_483_647) };
}

/** Somebody who pays like this. */
export function whoPays(dice: Rng, way: 'exact' | 'round', kind: KindId = 'pensioner'): { kind: KindId; luck: number } {
  let luck = int(dice, 1, 2_147_483_647);
  for (let tries = 0; tries < 200 && wayOf({ kind, luck }) !== way; tries++) luck = int(dice, 1, 2_147_483_647);
  return { kind, luck };
}

/** The first of these places where nothing and nobody stands. */
function freePlace({ state, derived }: SimContext, places: readonly Point[], me?: Body): Point | null {
  const others = [state.player, ...Object.values(state.bodies).filter((body) => body !== me)];
  // Somebody else is on the way there.
  const posts = Object.entries(state.walking.walks).flatMap(([id, { post, goal }]) => (post && goal && Number(id) !== me?.id ? [post] : []));
  const isFree = ({ x, z }: Point) =>
    roomAt(derived.walkFloor, x, z) >= needOf(me?.radius ?? 0.28) && ![...others, ...posts].some((other) => exact.length(other.x - x, other.z - z) < early.apart);
  return places.find(isFree) ?? null;
}

/** The sign is turned: now they know what they want, and go in. */
export function letIn(c: SimContext, shopper: Shopper): void {
  shopper.until = 0;
  const body = c.state.bodies[shopper.id];
  if (!body) return;
  body.gesture = null;
  // Somebody of the story brings a list of their own.
  if (shopper.needs.length === 0) decideWhatFor(c, shopper);
  const door = nearestDoor(c, body);
  if (!door) return;
  // They have stood there long enough: whoever has a longer way to the door does not dawdle.
  const goal = { to: 'door', door: door.id, side: 'in' } as const;
  const seconds = walkingTime(c, shopper.id, goal);
  walkTo(c, shopper.id, goal, { pace: Math.min(early.hurries.most, body.pace * Math.max(1, seconds / early.hurries.within)) });
}

export function waitForSign(c: SimContext, shopper: Shopper, body: Body): void {
  const { tick, walking } = c.state;
  const goal = walking.walks[shopper.id]?.goal;
  if (goal && !hasArrived(c, shopper.id)) return;
  const turn = Math.floor((tick + shopper.id) / ticks(early.turns));
  const isNew = (tick + shopper.id) % ticks(early.turns) === 0;
  if (!goal && shopper.until > 0 && tick >= shopper.until) {
    if (tick !== shopper.until && !isNew) return;
    const place = freePlace(c, early.window.x.map((x) => ({ x, z: early.window.z })), body);
    if (place) {
      body.gesture = null;
      walkTo(c, shopper.id, { to: 'point', ...place, heading: TO_THE_GLASS });
      return;
    }
  }
  if (isNew) passTime(c, shopper, body, turn, goal !== undefined && goal !== null);
}

/** What one does who waits: looks in, most of all at whoever is at work in there, and now and then at the watch. */
function passTime(c: SimContext, shopper: Shopper, body: Body, turn: number, isAtOurs: boolean): void {
  const { player } = c.state;
  const chance = luckOf(shopper, `waits ${turn}`);
  const isPlayerInside = isAtOurs && player.z < 0 && exact.length(player.x - body.x, player.z - body.z) < 6.5;
  if (chance < 0.45 && isPlayerInside) return gesture(c, body, 'look', 2.6, { x: player.x, y: 1.5, z: player.z });
  if (chance < 0.72) return gesture(c, body, 'look', 2.2, { x: body.x + 2.4 * (luckOf(shopper, `where ${turn}`) - 0.5), y: 1.1, z: body.z - 2.6 });
  if (chance < 0.84) return gesture(c, body, 'watch', 2.4, null);
  if (chance < 0.93) gesture(c, body, 'fold', early.turns, null);
}

