/** On the pavement before the door: who goes in when, and where the others stand meanwhile. */
import { arrivals, seconds } from '../../data/minds';
import * as exact from '../../shared/exact';
import { canGetTo } from '../nav/ask';
import { isWide } from '../nav/floor';
import { nodeAt, type Door } from '../nav/grid';
import type { Body } from '../state/people';
import { openNeeds, type Shopper } from '../state/shoppers';
import { stopWalking, walkTo } from '../systems/movement';
import type { SimContext } from '../types';
import { gesture, ticks, turnToDoing } from './buy';
import { doorNamed, isPacked, metresTo, nearestDoor, quickestDoor, type Place } from './doors';
import { finish } from './plan';
import { mark } from './say';
import { goAway } from './visit';

const { letsOut, full } = arrivals;

/** Who stands in the way, if it is the player. */
const PLAYER = 0;

/** Ticks after which people in line look again whether they can close up, or whether it is shorter at the other door. */
const LOOKS = 30;

type Waiting = { shopper: Shopper; body: Body };

/** Goes in: is on the way, and has not to wait any more. */
const isLetIn = ({ state }: SimContext, { id, until }: Shopper) => until > 0 && state.walking.walks[id]?.goal?.to === 'door';

const sideOf = (door: Door, { x, z }: Body) => (door.alongZ ? x - door.x : z - door.z) < 0 ? -1 : 1;

/** Those who have been inside before go first: somebody in there is waiting to be paid. After them whoever has stood there longest. */
function isBefore(one: Shopper, other: Shopper): boolean {
  const [again, otherAgain] = [one.record.entered > 0, other.record.entered > 0];
  return again === otherAgain ? one.until < other.until || (one.until === other.until && one.id < other.id) : again;
}

/** What somebody sees who comes up to a door. `isTaken`: the last one who was let in is not in the door yet. */
function crowdAt(c: SimContext, door: Door, me: Shopper, far: number) {
  const { shoppers, bodies } = c.state;
  const line: Waiting[] = [];
  let comingOut = 0;
  let goingIn = 0;
  let isTaken = false;
  for (const shopper of Object.values(shoppers)) {
    const body = bodies[shopper.id];
    if (!body || shopper.id === me.id || (shopper.doing !== 'comes' && shopper.doing !== 'leaves')) continue;
    const metres = metresTo(door, body);
    if (shopper.doing === 'leaves') {
      if (metres < letsOut.inside) comingOut++;
    } else if (shopper.until > 0 && !isLetIn(c, shopper)) {
      if (nearestDoor(c, body)?.id === door.id) line.push({ shopper, body });
    } else {
      const isAhead = shopper.until > 0 || metres < far;
      if (isAhead) goingIn++;
      const goal = c.state.walking.walks[shopper.id]?.goal;
      isTaken ||= shopper.until > 0 && metres > letsOut.near && goal?.to === 'door' && goal.door === door.id;
    }
  }
  return { line, comingOut, goingIn, isTaken };
}

/**
 * Against how many who are coming out somebody goes in: against one after a while, and against one more much later, or
 * nobody would get into a busy shop. Beside a pram there is no room in a door.
 */
function dares({ state }: SimContext, { until }: Shopper, { radius }: Body): number {
  if (until === 0 || state.tick < until) return 0;
  return 1 + Math.floor((state.tick - until) / ticks(letsOut.more)) - (isWide(radius) ? 1 : 0);
}

/**
 * On the way in. First let the others out: whoever pushes into a small shop against them stands in the door until evening.
 * But whoever has waited a while goes in between two of them, or a busy shop has a line outside all day. And nobody goes
 * into a shop that is packed.
 */
export function comeUp(c: SimContext, shopper: Shopper, body: Body): void {
  const { state } = c;
  const goal = state.walking.walks[shopper.id]?.goal;
  const isComing = goal?.to === 'door';
  const door = (isComing ? doorNamed(c, goal.door) : null) ?? nearestDoor(c, body);
  if (!door || isLetIn(c, shopper)) return;
  const goIn = () => walkTo(c, shopper.id, { to: 'door', door: door.id, side: 'in' });
  const metres = metresTo(door, body);
  if (isComing && metres > letsOut.minds) return;

  const { line, comingOut, goingIn, isTaken } = crowdAt(c, door, shopper, metres);
  const side = sideOf(door, body);
  const beside = line.filter((other) => sideOf(door, other.body) === side);
  const isNew = shopper.until === 0;
  const ahead = goingIn + line.filter((other) => isNew || isBefore(other.shopper, shopper)).length;
  const isFull = shopper.record.entered === 0 && isPacked(c, ahead);
  if (isNew) {
    const hasToWait = metres > letsOut.near && metres < letsOut.far + beside.length * letsOut.next && (isFull || comingOut > 0 || line.length > 0);
    if (!hasToWait) {
      if (!isComing) goIn();
      return;
    }
  }
  const looks = isNew || (state.tick + shopper.id) % LOOKS < 3;
  if (looks) {
    const other = quickestDoor(c, body, { keeps: door.id });
    if (other && other.id !== door.id) {
      shopper.until = 0;
      walkTo(c, shopper.id, { to: 'door', door: other.id, side: 'in' });
      return;
    }
  }
  if (isNew) shopper.until = state.tick + ticks(letsOut.waits);
  const late = state.tick - shopper.until;
  if (shopper.record.entered === 0 && late >= ticks((isFull ? full.waits : letsOut.most) - letsOut.waits)) return turnAway(c, shopper);
  // One after the other, and of those who would go in now the first.
  const isFirst = !isTaken && !line.some((other) => isBefore(other.shopper, shopper) && comingOut <= dares(c, other.shopper, other.body));
  if (!isFull && isFirst && comingOut <= dares(c, shopper, body)) {
    goIn();
    return;
  }
  if (!looks) return;
  const place = placeInLine(c, body, door, side, beside.filter((other) => isBefore(other.shopper, shopper)));
  if (place && metresTo(place, body) > letsOut.line.near) stepTo(c, shopper, door, place);
  else if (isComing) stopWalking(c, shopper.id);
}

const beforeDoor = (door: Door, along: number, away: number): Place =>
  door.alongZ ? { x: door.x + along, z: door.z + door.out * away } : { x: door.x + door.out * away, z: door.z + along };

/** Beside the door, along the house: the way out stays free. Null if something stands there. */
function placeInLine({ derived }: SimContext, body: Body, door: Door, side: 1 | -1, before: Waiting[]): Place | null {
  const { door: fromDoor, apart, wall } = letsOut.line;
  const along = door.width / 2 + fromDoor + before.reduce((sum, other) => sum + 2 * other.body.radius + apart, body.radius);
  const place = beforeDoor(door, side * along, door.depth + wall);
  return (derived.walkGrid.clear[nodeAt(place.x, place.z)] ?? 0) < body.radius ? null : place;
}

/** Stands there and looks at the door. */
function stepTo(c: SimContext, shopper: Shopper, door: Door, { x, z }: Place): void {
  walkTo(c, shopper.id, { to: 'point', x, z, heading: exact.atan2(door.x - x, door.z - z) });
}

/**
 * Stands in the door and does not get on. Those who come out have others behind them and cannot give way, so whoever wants in
 * takes a step back, lets them pass, and begins again. If neither did, they would stand there until evening. The player only
 * stands about there: nobody goes out again because of that. And nobody tries it for ever. `by` is who stands in the way.
 */
export function stepBack(c: SimContext, shopper: Shopper, body: Body, by: number | null): boolean {
  const door = nearestDoor(c, body);
  if (!door || metresTo(door, body) > letsOut.near) return false;
  const isComing = shopper.doing === 'comes';
  const times = isComing ? shopper.blocked + 1 : 1;
  if (times > letsOut.tries) {
    giveUp(c, shopper, body);
    return true;
  }
  if (isComing) shopper.blocked = times;
  if (by === PLAYER) return false;
  turnToDoing(c, shopper, 'comes');
  shopper.blocked = times;
  shopper.until = c.state.tick + ticks(letsOut.waits);
  const side = sideOf(door, body);
  const aside = placeInLine(c, body, door, side, []) ?? placeInLine(c, body, door, side === 1 ? -1 : 1, []);
  stepTo(c, shopper, door, aside ?? beforeDoor(door, 0, letsOut.far));
  return true;
}

/** Too many people in the door: walks on. Whoever has been inside pays for what they have, and goes without the rest. */
function giveUp(c: SimContext, shopper: Shopper, body: Body): void {
  if (shopper.record.entered === 0) {
    shopper.until ||= c.state.tick;
    turnAway(c, shopper);
    return;
  }
  for (const need of openNeeds(shopper)) need.end = 'crowded';
  mark(c, shopper, 'crowded');
  finish(c, shopper, body);
}

/**
 * No way leads in for them: it is too narrow for a pram, or cartons stand in the door. From the end of the street nobody
 * sees that, so they come up to it all the same. There they look for another door, or shrug and walk on.
 */
export function findNoWayIn(c: SimContext, shopper: Shopper, body: Body, id: string, side: 'in' | 'out'): void {
  const door = doorNamed(c, id);
  if (door && side === 'in' && metresTo(door, body) > letsOut.far) {
    walkTo(c, shopper.id, { to: 'door', door: id, side: 'out' });
    return;
  }
  const other = quickestDoor(c, body, { not: id });
  if (other && other.id !== id && canGetTo(c, shopper.id, { to: 'door', door: other.id, side: 'in' })) {
    walkTo(c, shopper.id, { to: 'door', door: other.id, side: 'in' });
    return;
  }
  mark(c, shopper, 'narrow');
  if (shopper.record.entered > 0) return finish(c, shopper, body);
  shopper.until ||= c.state.tick;
  countTurnedAway(c, shopper);
  gesture(c, body, 'shrug', seconds.shrug, null);
  turnToDoing(c, shopper, 'wonders', seconds.shrug);
}

/** Has gone out by one door to get round others, with a basket on the arm: in again. That is still the same visit. */
export function turnBack(c: SimContext, shopper: Shopper, body: Body): void {
  turnToDoing(c, shopper, 'comes');
  comeUp(c, shopper, body);
}

/** Has waited long enough to be let in, or stood in line when the shop closed. Whoever only came too late does not count. */
export function turnAway(c: SimContext, shopper: Shopper): void {
  if (shopper.until > 0) countTurnedAway(c, shopper);
  goAway(c, shopper);
}

function countTurnedAway(c: SimContext, { id, kind, party }: Shopper): void {
  c.state.looks.today.visits.turnedAway++;
  c.emit('shopper.turnedAway', { id, kind, party });
}
