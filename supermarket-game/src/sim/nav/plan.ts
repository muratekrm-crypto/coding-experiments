/** Finds the place somebody wants to go to and the way there, round the people who stand about. */
import * as exact from '../../shared/exact';
import type { Point } from '../../shared/grid';
import type { Body } from '../state/people';
import type { Goal, Post, Walk } from '../state/walking';
import { footOf, roomNear, waysBetween, type Floor, type Ways } from './floor';
import { COLUMNS, ROWS, STEP, TOWN, columnOf, rowOf } from './grid';
import { abreast, fitTogether, goesAcross, type Mover, type Stand } from './mover';
import { findPlace, type NoPlace, type Place, type Taken } from './places';
import { drawRoute, freeTowards } from './route';
import type { Scene } from './scene';
import { METRE, findWay, priceOfLine, type Crowd } from './search';

/** Metres of detour somebody is worth who stands in the way: for people on foot, for wheels, in a queue, and after getting stuck. */
const DETOUR = { slim: 4.5, wide: 7, line: 7, stuck: 14 };
/** Metres of air round somebody who stands that a way would rather leave free. */
const AROUND = 0.2;
/** Metres of the way one looks ahead for people who stand on it. */
const LOOKS = 3;
/** Metres from which on one sees that all places are taken. */
const NOTICES = 2.5;
/** Metres to a better place to wait at for which one does not move. */
const STAYS = 1.6;
/** A new way has to be so much better than the one somebody is on. */
const KEEPS = 1.25;
/** People further away will have moved by the time one gets there. */
const SEES = 9;

/** Somebody else stands there, or is on the way there. If it is not `loose`, elbows and baskets have room as well, and nobody has to reach past anybody. */
export function takenFor({ movers }: Scene, { id, radius, laden }: Mover, isLoose = false): Taken {
  return (x, z, heading, reaches) => {
    const mine = { x, z, heading, radius, laden };
    const isInTheWay = (other: Stand) => (isLoose ? isClose(mine, other) : !fitTogether(mine, other) || (reaches !== undefined && goesAcross(mine, reaches, other)));
    return movers.some((it) => {
      if (it.id === id) return false;
      if (!it.going && isInTheWay(it)) return true;
      const post = it.walk?.post;
      return post ? isInTheWay({ x: post.x, z: post.z, heading: post.heading, radius: it.radius, laden: it.laden }) : false;
    });
  };
}

/** Metres by which arms and coats give way where it is crowded. */
const GIVES = 0.03;
const isClose = (a: Stand, b: Stand) => exact.square(a.x - b.x) + exact.square(a.z - b.z) < exact.square(a.radius + b.radius - GIVES);

/** The best place for this goal that has room for all somebody has with them, or else any that is free. */
function findRoomy(scene: Scene, me: Mover, body: Body, goal: Goal): Place | NoPlace {
  const place = findPlace(scene.state, scene.floor, body, me, goal, takenFor(scene, me));
  if (typeof place === 'object' ? !place.second : place !== 'taken') return place;
  const closer = findPlace(scene.state, scene.floor, body, me, goal, takenFor(scene, me, true));
  return typeof closer === 'object' && (typeof place !== 'object' || !closer.second) ? closer : place;
}

/** Chooses the place for the goal of this mover. Null if that worked, or else why not. */
export function choosePost(scene: Scene, me: Mover): NoPlace | null {
  const { walk, body } = me;
  if (!walk?.goal || !body) return 'gone';
  let place = findRoomy(scene, me, body, walk.goal);
  if (place === 'taken') {
    // From far away one cannot know: goes there and sees.
    const there = findPlace(scene.state, scene.floor, body, me, walk.goal, () => false);
    if (typeof there === 'object' && exact.length(there.post.x - me.x, there.post.z - me.z) > NOTICES) place = { ...there, second: true };
  }
  if (typeof place === 'string') return place;
  // Whoever waits near by stays there until the place itself is free, and does not go from one corner to the next.
  const isWaiting = walk.second && walk.route.length === 0 && walk.post !== null;
  if (isWaiting && place.second && exact.length(place.post.x - me.x, place.post.z - me.z) < STAYS) {
    walk.post = { x: me.x, z: me.z, heading: place.post.heading };
    return null;
  }
  // Has waited long enough, and starts anew.
  if (isWaiting && !place.second) Object.assign(walk.trouble, { begin: scene.tick, since: scene.tick, told: false });
  walk.post = place.post;
  walk.second = place.second;
  return null;
}

/** Metres from the place somebody did not get to at which there is another one, and between the two. */
const BESIDE = 0.6;
const ELSEWHERE = 0.35;

/** Sends somebody to another place for the same goal than the one they did not get to: beside it, if there is only that one. */
export function chooseOther(scene: Scene, me: Mover): boolean {
  const { walk, body, ways } = me;
  if (!walk?.goal || !walk.post || !body || !ways) return false;
  const { goal, post: last } = walk;
  const usual = findPlace(scene.state, scene.floor, body, me, goal, () => false);
  if (typeof usual === 'string') return false;
  const { x, z, heading } = usual.post;
  const taken = takenFor(scene, me);
  const isElsewhere = (post: Point) => exact.length(post.x - last.x, post.z - last.z) > ELSEWHERE;
  const place = findPlace(scene.state, scene.floor, body, me, goal, (px, pz, facing, reaches) => !isElsewhere({ x: px, z: pz }) || taken(px, pz, facing, reaches));
  let post = typeof place === 'object' && isElsewhere(place.post) ? place.post : null;
  for (let turn = 0; turn < 8 && !post; turn++) {
    const angle = (turn * Math.PI) / 4;
    const beside = { x: x + exact.sin(angle) * BESIDE, z: z + exact.cos(angle) * BESIDE, heading };
    if (roomNear(scene.floor, beside.x, beside.z) >= me.need && footOf(scene.floor, ways, beside, me.wall) >= 0 && !taken(beside.x, beside.z, heading)) post = beside;
  }
  if (!post) return false;
  walk.route = [];
  walk.post = post;
  walk.second = false;
  me.going = planWay(scene, me, post);
  return me.going;
}

/** Finds the way to a place. False if there is none. */
export function planWay(scene: Scene, me: Mover, post: Post): boolean {
  const { walk, body, foot } = me;
  if (!walk || !body || !me.ways || foot < 0) return false;
  const { floor } = scene;
  const goal = footOf(floor, me.ways, post, me.wall);
  if (goal < 0) return false;
  const ways = waysBetween(floor, body, me.ways, foot, goal);
  const way = findWay(ways, foot, goal, crowdFor(scene.movers, me, walk.trouble.tries > 0));
  if (!way) return false;
  walk.again = false;
  // Nobody turns round for a way that is hardly better, or they would do so again and again.
  if (priceOfRest(ways, me, walk, post) < KEEPS * (way.paid.at(-1) as number)) return true;
  walk.route = drawRoute(floor, ways, me.radius, way, { x: me.x, z: me.z }, post);
  walk.at = 0;
  walk.trouble.left = 1e6;
  return true;
}

/** What the rest of the route would cost now, with the people of the last search; Infinity if it leads elsewhere. */
function priceOfRest(ways: Ways, me: Mover, { route, at }: Walk, post: Point): number {
  const last = route.length / 2 - 1;
  if (last < 1) return Infinity;
  const end = onRoute(route, last);
  if (exact.length(end.x - post.x, end.z - post.z) > 0.3) return Infinity;
  let price = 0;
  let from: Point = me;
  for (let i = Math.min(last, at + 3); ; i = Math.min(last, i + 3)) {
    const to = onRoute(route, i);
    price += priceOfLine(ways, from, to);
    if (i === last || price === Infinity) return price;
    from = to;
  }
}

/** What it costs to go where others stand. Who walks is no obstacle, unless one got stuck already. */
export function crowdFor(movers: Mover[], me: Mover, isStuck: boolean): Crowd {
  const crowd: Crowd = { nodes: [], prices: [] };
  for (const it of movers) {
    if (it === me) continue;
    const distance = exact.length(it.x - me.x, it.z - me.z);
    if (distance > SEES || (it.going && it.speed > 0.2 && !(isStuck && distance < 2))) continue;
    const worth = isStuck ? DETOUR.stuck : me.wide ? DETOUR.wide : it.inLine >= 0 ? DETOUR.line : DETOUR.slim;
    // In a line and in a door there is just room enough for one to go through.
    addPerson(crowd, it, me.radius + it.radius + (it.inLine >= 0 || it.air === 0 ? 0 : AROUND), (worth * METRE) / 4);
  }
  return crowd;
}

/** A person is about four points wide, so each costs a quarter. */
export function addPerson({ nodes, prices }: Crowd, { x, z }: Point, reach: number, price: number): void {
  const [i0, i1] = [Math.max(0, columnOf(x - reach)), Math.min(COLUMNS - 1, columnOf(x + reach))];
  const [j0, j1] = [Math.max(0, rowOf(z - reach)), Math.min(ROWS - 1, rowOf(z + reach))];
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const distance = exact.length(TOWN.x[0] + i * STEP - x, TOWN.z[0] + j * STEP - z);
      if (distance >= reach) continue;
      nodes.push(j * COLUMNS + i);
      prices.push(Math.round(price * (1 - (distance / reach) * 0.6)));
    }
  }
}

/** Somebody stands on the next metres of the route so that there is no way past, even with a step to the side. */
export function isBarred({ movers, floor }: Scene, me: Mover): boolean {
  if (!me.walk) return false;
  const { route, at } = me.walk;
  const last = route.length / 2 - 1;
  const [from, to] = [Math.ceil(at) + 1, Math.min(last - 3, Math.ceil(at) + LOOKS * 4)];
  if (to <= from) return false;
  return movers.some((it) => {
    if (it === me || it.going || it.walk?.aside || exact.square(it.x - me.x) + exact.square(it.z - me.z) > exact.square(LOOKS + 0.5)) return false;
    const near = me.radius + it.radius;
    for (let i = from; i <= to; i++) {
      const x = route[2 * i] as number;
      const z = route[2 * i + 1] as number;
      if (exact.square(it.x - x) + exact.square(it.z - z) >= near * near) continue;
      // Between two in line there is no way through, past the last one there is.
      if (it.inLine > 0) {
        if (me.crosses) continue;
        if (exact.square(it.x - x) + exact.square(it.z - z) < exact.square(near - 0.15)) return true;
        continue;
      }
      const a = onRoute(route, i - 1);
      const b = onRoute(route, i + 1);
      const length = Math.max(1e-6, exact.length(b.x - a.x, b.z - a.z));
      const right = { x: -(b.z - a.z) / length, z: (b.x - a.x) / length };
      return freeTowards(floor, it, right, 1) + freeTowards(floor, it, right, -1) < me.wall + abreast(me, it, right.z, -right.x) + it.wall;
    }
    return false;
  });
}

/** The place on the route after `at` points, between two of them if need be. */
export function onRoute(route: readonly number[], at: number): Point {
  const last = route.length / 2 - 1;
  const clamped = Math.min(last, Math.max(0, at));
  const i = Math.min(last - 1, Math.floor(clamped));
  if (i < 0) return { x: route[0] ?? 0, z: route[1] ?? 0 };
  const part = clamped - i;
  const ax = route[2 * i] as number;
  const az = route[2 * i + 1] as number;
  const bx = route[2 * i + 2] as number;
  const bz = route[2 * i + 3] as number;
  return { x: ax + (bx - ax) * part, z: az + (bz - az) * part };
}

/** True if nothing new stands on the rest of the route. */
export function isRouteFree(floor: Floor, me: Mover): boolean {
  if (!me.walk) return true;
  const { route, at } = me.walk;
  for (let i = 2 * Math.floor(at); i < route.length; i += 2) {
    if (roomNear(floor, route[i] as number, route[i + 1] as number) < me.wall) return false;
  }
  return true;
}
