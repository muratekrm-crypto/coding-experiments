/**
 * Doors: one after the other. A door of a metre lets only one direction through at a time; that of the shop has a lane
 * for one person each way. Wheels go alone. Who has to wait stands clear of those who come out, and whoever goes
 * through holds the door for the next.
 */
import * as exact from '../../shared/exact';
import type { DoorState, Walk } from '../state/walking';
import { goAside } from './aside';
import type { Door } from './grid';
import type { Mover } from './mover';
import { onRoute } from './plan';
import type { Scene } from './scene';

/** Metres before the door at which one asks for it, and at which one sees that others are coming out. */
const ASKS = 1.7;
const SEES = 3.2;
/** Metres one stays away from an occupied door. */
const WAITS = 0.75;
/** Metres around a door that are left to whoever comes through; further away there is room to pass each other. */
const CLEAR = 2.3;
/** Wide enough for two on foot. */
const TWO_LANES = 1.12;
/** Metres behind one at which the next one is worth holding the door. */
const HOLDS = 1.9;
/** Ticks a door stays open behind the last one, and by which it opens and closes. */
const STAYS = 8;
const SWING = 0.2;
/** After so many in one direction somebody who waits on the other side has a turn. */
const IN_A_ROW = 3;

/** Finds out who is about to go through which door, lets them or stops them, and moves the leaves. */
export function useDoors(scene: Scene): void {
  const { walking, floor, movers, tick } = scene;
  for (const door of floor.grid.doors) {
    const near = movers.filter((me) => me.body && Math.abs(me.x - door.x) < 3 && Math.abs(me.z - door.z) < 3);
    const known = walking.doors[door.id];
    if (near.length === 0 && !known) continue;
    for (const me of near) if (me.going && !me.walk?.aside) comesTo(me, door);
    const state = (walking.doors[door.id] ??= { open: 0, users: [], heldBy: null, until: 0, row: 0 });
    letThrough(scene, door, state, near);
    const isUsed = state.users.length > 0;
    if (isUsed) state.until = tick + STAYS;
    const wanted = isUsed || tick < state.until ? 1 : 0;
    state.open = Math.round(Math.min(1, Math.max(0, state.open + (wanted > state.open ? SWING : wanted < state.open ? -SWING : 0))) * 100) / 100;
    if (!isUsed && state.open === 0) delete walking.doors[door.id];
  }
}

/** Notes the door if the route leads through it soon. */
function comesTo(me: Mover, door: Door): void {
  const { walk } = me;
  if (!walk) return;
  const across = (x: number, z: number) => (door.alongZ ? z - door.z : x - door.x);
  const beside = (x: number, z: number) => Math.abs(door.alongZ ? x - door.x : z - door.z);
  const here = across(me.x, me.z);
  let before = here;
  for (let ahead = 1; ahead <= 12; ahead++) {
    const point = onRoute(walk.route, walk.at + ahead);
    const now = across(point.x, point.z);
    if (before * now <= 0 && before !== now && beside(point.x, point.z) < door.width / 2) {
      me.door = door;
      me.doorWay = now > before ? 1 : -1;
      me.doorFar = Math.abs(here);
      return;
    }
    before = now;
  }
}

/** Metres until the way of `me` comes too close to that of the other one, near the door. */
function untilTheyMeet(door: Door, me: Mover, other: Mover): number {
  const [mine, its] = [me.walk as Walk, other.walk as Walk];
  const apart = exact.square(me.radius + other.radius + 0.08);
  for (let far = 0; far <= 14; far++) {
    const { x, z } = far === 0 ? me : onRoute(mine.route, mine.at + far);
    if (exact.square(x - door.x) + exact.square(z - door.z) > exact.square(door.depth + CLEAR)) continue;
    for (let ahead = 0; ahead <= 16; ahead++) {
      const point = onRoute(its.route, its.at + ahead);
      if (exact.square(point.x - x) + exact.square(point.z - z) < apart) return far * 0.25;
    }
  }
  return Infinity;
}

function letThrough(scene: Scene, door: Door, state: DoorState, near: Mover[]): void {
  const { c, byId, tick } = scene;
  const isIn = (me: Mover) => {
    const far = Math.abs(door.alongZ ? me.z - door.z : me.x - door.x);
    return far < door.depth + 0.45 && Math.abs(door.alongZ ? me.x - door.x : me.z - door.z) < door.width / 2;
  };
  state.users = state.users.filter(({ id, way }) => {
    const me = byId.get(id);
    if (!me) return false;
    if (isIn(me)) return true;
    // Whoever does not get there leaves the door to others.
    const isStuck = tick - (me.walk as Walk).trouble.since > 12 && me.doorFar > door.depth + 0.5;
    if (me.door === door) return !isStuck;
    // Unless it has changed its mind.
    if ((door.alongZ ? me.z - door.z : me.x - door.x) * way > 0) c.emit('door.passed', { id, door: door.id, way: way === door.out ? 'out' : 'in' });
    return false;
  });

  const asking = near
    .filter((me) => me.door === door && me.doorFar < SEES + door.depth && !state.users.some(({ id }) => id === me.id))
    .toSorted((a, b) => a.doorFar - b.doorFar);
  const isWaiting = (me: Mover) => me.doorFar < ASKS + door.depth || me.speed < 0.3;
  for (const me of asking) {
    const against = state.users.filter(({ way }) => way !== me.doorWay);
    const othersWait = asking.some((it) => it.doorWay !== me.doorWay && isWaiting(it));
    const isAlone = against.length === 0 && (!othersWait || state.row * me.doorWay < IN_A_ROW);
    const isShared =
      against.length === 1 && state.users.length === 1 && door.width >= TWO_LANES && !me.wide && !byId.get((against[0] as { id: number }).id)?.wide;
    if (isAlone || isShared) {
      if (!isWaiting(me)) continue;
      if (state.users.length === 0 && state.open === 0) c.emit('door.opened', { id: me.id, door: door.id });
      state.users.push({ id: me.id, way: me.doorWay });
      state.row = othersWait ? (state.row * me.doorWay > 0 ? state.row + me.doorWay : me.doorWay) : 0;
      continue;
    }
    // Waits a step before the door, and where nobody who comes through wants to walk.
    let left = me.doorFar - door.depth - WAITS;
    for (const { id } of against) {
      const other = byId.get(id);
      if (!other?.walk || other.walk.route.length === 0) continue;
      const free = untilTheyMeet(door, me, other);
      if (free === 0 && goAside(scene, me, other)) break;
      left = Math.min(left, free - 0.25);
    }
    me.want = Math.min(me.want, left <= 0.02 ? 0 : Math.sqrt(2 * left));
    me.waits = left < 0.5;
    if (me.want < 0.9) me.waitsTurnOf = byId.get((against[0] ?? state.users[0])?.id ?? -1) ?? asking.find((it) => it.doorWay !== me.doorWay) ?? null;
  }
  holdFor(door, state, byId, tick);
}

/** The last one through looks back, and slows down for a moment if somebody follows closely. */
function holdFor(door: Door, state: DoorState, byId: Map<number, Mover>, tick: number): void {
  state.heldBy = null;
  for (const { id, way } of state.users) {
    const me = byId.get(id);
    if (!me) continue;
    const beyond = (door.alongZ ? me.z - door.z : me.x - door.x) * way;
    if (beyond < 0 || beyond > door.depth + 0.5) continue;
    const follows = state.users.some((next) => {
      const it = byId.get(next.id);
      if (!it || it === me || next.way !== way) return false;
      const behind = beyond - (door.alongZ ? it.z - door.z : it.x - door.x) * way;
      return behind > 0 && behind < HOLDS;
    });
    if (!follows) continue;
    state.heldBy = id;
    state.until = tick + STAYS;
    me.want *= 0.75;
  }
}
