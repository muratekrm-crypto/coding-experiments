/** Everybody walks: to shelves, tills and doors, round each other, and out of the way. How, is in src/sim/nav. */
import * as exact from '../../shared/exact';
import type { Point } from '../../shared/grid';
import { turnBetween } from '../../shared/heading';
import { besideThem, goRound, isStraight } from '../nav/around';
import { fileAside, giveRoom, goAside, isPast, makeRoom, takeAside, wayAside, type Step } from '../nav/aside';
import { crossLine } from '../nav/crossing';
import { useDoors } from '../nav/doors';
import { footOf, layFloor, roomNear, waysFor, type Floor } from '../nav/floor';
import { buildGrid } from '../nav/grid';
import { CLOSE_UP, SHUFFLE, SQUEEZE, shuffle, walk as takeStep } from '../nav/legs';
import { DT, face, introduce, load, PLAYER, takeMover, tipUp, wear, type Mover } from '../nav/mover';
import { isAtGoal } from '../nav/places';
import { choosePost, isBarred, isRouteFree, onRoute, planWay } from '../nav/plan';
import { endOfQueue, joinQueue, keepQueues, openLine, queueGoal, reachPlace, tipInLine } from '../nav/queues';
import { comeOut, keepComingOut, rescue } from '../nav/rescue';
import { freeTowards } from '../nav/route';
import type { Scene } from '../nav/scene';
import { METRE } from '../nav/search';
import { steer } from '../nav/steer';
import { takeTurns } from '../nav/turns';
import { arrives, givesUp, keepWatch, newWatch } from '../nav/watch';
import type { FailReason, Goal, Help, Post, Walk, WalkingState } from '../state/walking';
import { DONE, refuse, type SimContext, type SimSystem } from '../types';

declare module '../types' {
  interface WorldState {
    walking: WalkingState;
  }
  interface CommandMap {
    /** Sends somebody somewhere, at their usual pace unless given. */
    'body.walk': { id: number; goal: Goal; pace?: number };
    /** Stays where it is. */
    'body.stop': { id: number };
    /** Turns somebody who stands: to a heading. */
    'body.turn': { id: number; heading: number };
  }
  interface EventMap {
    /** Stands at its goal and looks the right way; at a till: stands in front. */
    'walk.arrived': { id: number; goal: Goal };
    /** Has not got on for 3 s. It keeps trying. `by` is who stands in the way, 0 the player, null nobody. */
    'walk.blocked': { id: number; goal: Goal; reason: BlockReason; by: number | null };
    /** Gave the goal up and stays where it is. */
    'walk.failed': { id: number; goal: Goal; reason: FailReason };
    /** Says excuse me to somebody who stands in the way; 0 is the player. */
    'walk.excused': { id: number; to: number };
    /** Stands where a piece of furniture arrived, or is shut in, and begins to come out. */
    'walk.rescued': { id: number; from: Point };
    /** The watch had to help somebody who did not get on and had no reason for it: src/sim/nav/watch.ts. Never in a healthy shop. */
    'walk.helped': { id: number; goal: Goal; how: Help; at: Point };
    /** Stands in line now; place 0 is in front. */
    'queue.joined': { id: number; piece: number; place: number };
    /** Stands where the till begins: 0 is its point `customer`, 1 its point `queue`. */
    'queue.reached': { id: number; piece: number; place: number };
    /** Has other plans, or was the first one and is done. */
    'queue.left': { id: number; piece: number };
    /** A closed door begins to open for somebody. */
    'door.opened': { id: number; door: string };
    /** Went through: `in` is into the shop, or into the first room the door joins. */
    'door.passed': { id: number; door: string; way: 'in' | 'out' };
  }
}

/** Somebody is in the way; or all places at the goal are taken. */
export type BlockReason = 'people' | 'taken';

/** Ways looked for in one tick. The others wait for the next one. */
const WAYS_PER_TICK = 4;
/** Ticks without getting on after which one asks to be let by, says so, tries another way, gives up. */
const ASKS = 5;
const EXCUSES = 8;
const TELLS = 30;
const OTHER_WAY = 24;
const GIVES_UP = 150;
/** Every so many ticks one looks whether the way ahead is still free. */
const LOOKS_AHEAD = 6;
/** Metres from its place from which on one walks back there instead of taking small steps. */
const SHIFTED = 0.7;
/** Metres beside its route from which on one looks whether it can still be reached. */
const STRAYS = 0.35;
/** Metres one has to get on to count as moving. */
const PROGRESS = 0.12;
/** Metres to the place one looks at while walking, at least. */
const CLOSEST = 0.35;
/** Metres before the end of a way from which on small steps do the rest. */
const LAST_STEPS = 0.35;
/** Metres one steps aside sideways or backwards instead of turning round for it. */
const STEPS_BACK = 1.1;
/** Metres of way back for the others that are better than sending back somebody who was let go first. */
const LET_GO = 5;
/** Metres from its end at which one sees that no more people fit into a line. */
const SEES_LINE = 4;
/** Metres per second squared to come to rest at the goal. */
const SETTLE = 1.3;

/* ------------------------------------------------------------------ for minds, staff and story */

/**
 * Sends a body to a goal. It goes on from where it is, without stopping first. `walk.arrived` or `walk.failed` says
 * how it ended; a further call replaces the goal.
 */
export function walkTo(c: SimContext, id: number, goal: Goal, options: { pace?: number } = {}): boolean {
  const body = c.state.bodies[id];
  if (!body) return false;
  const { walks } = c.state.walking;
  const { tick } = c.state;
  const walk = (walks[id] ??= createWalk());
  // Plain data without empty fields, and nobody else's object.
  walk.goal = JSON.parse(JSON.stringify(goal)) as Goal;
  walk.pace = options.pace ?? body.pace;
  walk.there = false;
  walk.second = false;
  walk.route = [];
  walk.at = 0;
  walk.look = tick;
  walk.again = false;
  walk.aside = null;
  walk.trouble = { left: 1e6, since: tick, begin: tick, x: body.x, z: body.z, tries: 0, told: false, excused: walk.trouble.excused };
  return true;
}

/** Stays where it is, or the step further on that legs need to stop. */
export function stopWalking(c: SimContext, id: number): void {
  const walk = c.state.walking.walks[id];
  const body = c.state.bodies[id];
  if (!walk || !body) return;
  const rest = (body.speed * body.speed) / (2 * SETTLE);
  const post = { x: body.x + exact.sin(body.course) * rest, z: body.z + exact.cos(body.course) * rest, heading: null };
  Object.assign(walk, { goal: null, route: [], at: 0, there: true, second: false, aside: null, post });
}

/** Turns somebody who stands. */
export function turnTo(c: SimContext, id: number, heading: number): void {
  const body = c.state.bodies[id];
  if (!body) return;
  const walk = (c.state.walking.walks[id] ??= createWalk());
  walk.post = { x: walk.post?.x ?? body.x, z: walk.post?.z ?? body.z, heading };
}

function createWalk(): Walk {
  return {
    goal: null, pace: 0, post: null, there: true, second: false, route: [], at: 0, look: 0, again: false, spin: 0, twist: 0,
    trouble: { left: 1e6, since: 0, begin: 0, x: 0, z: 0, tries: 0, told: false, excused: -1000 }, aside: null, out: null, lets: null, watch: newWatch(),
  };
}

/* ------------------------------------------------------------------ one tick */

function enter(c: SimContext): Scene {
  const { state } = c;
  const { walking, player, bodies } = state;
  const floor = c.derived.walkFloor;
  // Shops that were saved before there was a watch.
  walking.helped ??= 0;
  const movers: Mover[] = [];
  const byId = new Map<number, Mover>();
  if (!player.bot) {
    const me = takeMover(0, 0, player.x, player.z, PLAYER);
    const [vx, vz] = [(player.x - walking.player.x) / DT, (player.z - walking.player.z) / DT];
    // Further than anybody runs: the player was put there.
    if (vx * vx + vz * vz < 25) [me.vx, me.vz] = [vx, vz];
    face(me, player.heading);
    me.speed = exact.length(me.vx, me.vz);
    movers.push(me);
    byId.set(0, me);
  }
  walking.player = { x: player.x, z: player.z };
  for (const body of Object.values(bodies)) {
    const walk = (walking.walks[body.id] ??= createWalk());
    walk.watch ??= newWatch();
    const me = takeMover(movers.length, body.id, body.x, body.z, body.radius);
    me.body = body;
    me.walk = walk;
    me.ways = waysFor(floor, body);
    me.foot = footOf(floor, me.ways, me, me.wall);
    face(me, body.heading);
    me.course = body.course;
    me.speed = body.speed;
    me.vx = exact.sin(body.course) * body.speed;
    me.vz = exact.cos(body.course) * body.speed;
    me.going = walk.route.length > 0;
    load(me, body.hands.left?.kind === 'basket', floor.grid.doors);
    if (me.going) wear(me, state.tick - walk.trouble.since, state.tick - walk.trouble.begin);
    const { gesture } = body;
    me.still = walk.out !== null || (gesture !== null && gesture.duration !== null && ['reach', 'put', 'pay', 'kneel'].includes(gesture.kind));
    walk.post ??= { x: body.x, z: body.z, heading: null };
    movers.push(me);
    byId.set(body.id, me);
  }
  introduce(movers);
  for (const me of movers) if (me.wide && me.walk && me.going) tipUp(me, state.tick - me.walk.trouble.begin);
  for (const id in walking.walks) if (!byId.has(Number(id))) delete walking.walks[id];
  return { c, state, walking, floor, isNew: walking.floor !== floor.key, movers, byId, tick: state.tick };
}

/** Looks for a place and a way for those who need one, those who wait longest first. */
function lookForWays(scene: Scene): void {
  const { movers, tick } = scene;
  const asking = movers.filter((me) => {
    const { walk } = me;
    if (!walk || walk.out || walk.look > tick || walk.aside) return false;
    if (walk.route.length > 0 && !walk.again) return false;
    return (walk.there || me.inLine >= 0) ? isAway(scene, me, walk) : true;
  });
  if (asking.length > WAYS_PER_TICK) asking.sort((a, b) => (a.walk as Walk).look - (b.walk as Walk).look || a.id - b.id);
  for (const me of asking.slice(0, WAYS_PER_TICK)) {
    look(scene, me, me.walk as Walk);
    me.going = (me.walk as Walk).route.length > 0;
  }
}

/** Was moved from its place, or the place was moved, so far that a step or two do not bring it back. In line only if there is something in between. */
function isAway({ floor }: Scene, me: Mover, { post }: Walk): boolean {
  if (!post) return false;
  const far = exact.length(post.x - me.x, post.z - me.z);
  return far > SHIFTED && (me.inLine < 0 || !isStraight(floor, me, post, far));
}

function look(scene: Scene, me: Mover, walk: Walk): void {
  const { goal } = walk;
  walk.look = scene.tick + (!walk.again ? 5 : goal?.to === 'body' ? 8 : 25);
  if (goal && !walk.there && me.inLine < 0) {
    const piece = queueGoal(goal);
    if (piece !== null) {
      const end = endOfQueue(scene, me, piece);
      if (!end) return fail(scene.c, me, goal, 'gone');
      if (end.isFull && exact.length(end.post.x - me.x, end.post.z - me.z) < SEES_LINE) return fail(scene.c, me, goal, 'taken');
      walk.post = end.post;
    } else {
      const problem = choosePost(scene, me);
      if (problem) return fail(scene.c, me, goal, problem);
    }
  }
  if (!walk.post) return;
  walk.again = false;
  if (planWay(scene, me, walk.post)) return;
  if (goal && !walk.there) fail(scene.c, me, goal, 'unreachable');
  // There is no way back to where it stood, so it stands here now.
  else walk.post = { x: me.x, z: me.z, heading: walk.post.heading };
}

function fail(c: SimContext, me: Mover, goal: Goal, reason: FailReason): void {
  stopWalking(c, me.id);
  me.going = false;
  givesUp((me.walk as Walk).watch, goal, reason);
  c.emit('walk.failed', { id: me.id, goal, reason });
}

/** On the way to a point it does not have to stop at. */
function isPassing({ goal, aside, there }: Walk): boolean {
  return goal?.to === 'point' && goal.pass === true && !aside && !there;
}

/** Where to go now: a point on the route a little ahead, slower before corners and before the end. */
function follow(scene: Scene, me: Mover): void {
  const walk = me.walk as Walk;
  const { route } = walk;
  const last = route.length / 2 - 1;
  let nearest = Infinity;
  let found = walk.at;
  const from = Math.max(0, Math.floor(walk.at) - 1);
  for (let i = from; i < Math.min(last, from + 8); i++) {
    const ax = route[2 * i] as number;
    const az = route[2 * i + 1] as number;
    const dx = (route[2 * i + 2] as number) - ax;
    const dz = (route[2 * i + 3] as number) - az;
    const square = Math.max(1e-9, dx * dx + dz * dz);
    const part = Math.min(1, Math.max(0, ((me.x - ax) * dx + (me.z - az) * dz) / square));
    const distance = exact.square(ax + dx * part - me.x) + exact.square(az + dz * part - me.z) + 0.002 * (i - from);
    if (distance < nearest) {
      nearest = distance;
      found = i + part;
    }
  }
  walk.at = found;
  if (nearest > 1 && walk.look <= scene.tick) {
    walk.route = [];
    walk.look = scene.tick;
    me.going = false;
    return;
  }
  // Pushed off its way, and now the leaf of an open door is in between.
  if (nearest > STRAYS * STRAYS && walk.look <= scene.tick && (scene.tick + me.id) % LOOKS_AHEAD === 0) {
    const back = onRoute(route, found);
    walk.again ||= !isStraight(scene.floor, me, back, Math.sqrt(nearest));
  }
  const end = onRoute(route, last);
  me.ex = end.x - me.x;
  me.ez = end.z - me.z;
  const toEnd = Math.sqrt(me.ex * me.ex + me.ez * me.ez);
  me.rest = Math.max(toEnd, (last - found) * 0.25);

  const here = onRoute(route, Math.min(found, last - 2));
  const next = onRoute(route, found + 2);
  const step = exact.length(next.x - here.x, next.z - here.z);
  me.tx = step > 0.05 ? (next.x - here.x) / step : me.ex / Math.max(1e-6, toEnd);
  me.tz = step > 0.05 ? (next.z - here.z) / step : me.ez / Math.max(1e-6, toEnd);
  const most = crossLine(scene, me);
  if (most === null) goRound(me, scene.floor);

  let ahead = found + (0.4 + 0.45 * me.speed) / 0.25;
  let aim = besideThem(me, ahead, scene.floor);
  let length = exact.length(aim.x - me.x, aim.z - me.z);
  // Moved aside, a point ahead may be just where one stands, and gives no direction.
  while (length < CLOSEST && ahead < last) {
    aim = besideThem(me, ++ahead, scene.floor);
    length = exact.length(aim.x - me.x, aim.z - me.z);
  }
  // Not across the corner of a shelf: then only to where one still sees the route.
  for (let nearer = ahead - 0.4; nearer > found + 0.5 && !isStraight(scene.floor, me, aim, length); nearer -= 0.4) {
    aim = besideThem(me, nearer, scene.floor);
    length = exact.length(aim.x - me.x, aim.z - me.z);
  }
  length = Math.max(1e-6, length);
  me.dx = (aim.x - me.x) / length;
  me.dz = (aim.z - me.z) / length;

  const a = onRoute(route, ahead + 1);
  const b = onRoute(route, ahead + 3);
  const bend = ahead + 1 < last ? Math.abs(turnBetween(exact.atan2(me.dx, me.dz), exact.atan2(b.x - a.x, b.z - a.z))) : 0;
  let want = walk.pace * (1 - 0.28 * Math.min(1, Math.max(0, bend - 0.3) / 1.2));
  if (!isPassing(walk)) want = Math.min(want, Math.sqrt(0.16 + 2 * SETTLE * Math.max(0, me.rest - LAST_STEPS)));
  me.gap = isGap(scene.floor, me);
  if (me.gap) want = Math.min(want, me.wide ? 0.8 : SQUEEZE + 0.1);
  me.want = Math.min(want, most ?? Infinity);
}

/** There is hardly more room ahead than it needs, on both sides. */
function isGap(floor: Floor, me: Mover): boolean {
  const ahead = { x: me.x + me.dx * 0.25, z: me.z + me.dz * 0.25 };
  if (roomNear(floor, ahead.x, ahead.z) > me.need + 0.05) return false;
  const across = { x: -me.dz, z: me.dx };
  return freeTowards(floor, ahead, across, 1, 1) + freeTowards(floor, ahead, across, -1, 1) < 2 * me.need + 0.15;
}

/** Reached the end of its route: small steps to the exact place, and then? */
function settleDown(scene: Scene, me: Mover): void {
  const walk = me.walk as Walk;
  const body = me.body as NonNullable<Mover['body']>;
  const { c, floor, tick } = scene;
  const goal = walk.goal;
  if (walk.aside) {
    const end = onRoute(walk.route, Infinity);
    if (walk.route.length > 0 && shuffle(me, end.x, end.z, null, floor)) walk.route = [];
    return;
  }
  const post = walk.post as Post;
  const stands = shuffle(me, post.x, post.z, post.heading, floor);
  // Others may stand so that the exact place cannot be reached.
  const isClose = me.speed < 0.05 && exact.length(post.x - me.x, post.z - me.z) < 0.3 && tick - walk.trouble.since > 8;
  if (!stands && !isClose) return;
  walk.route = [];
  walk.look = Math.max(walk.look, tick);
  // In line it goes on from here like the others.
  if (me.inLine >= 0) return;
  if (isClose && !stands) walk.post = { x: me.x, z: me.z, heading: post.heading };
  if (walk.there || !goal) return;
  // Whoever it wants to talk to has walked on.
  if (goal.to === 'body' && hasGoalMoved(scene, walk, me)) return;
  // Waits for a better place, and looks again now and then. So does whoever came to where a line ended a moment ago: only in line one has arrived.
  if (walk.second || queueGoal(goal) !== null) {
    walk.look = tick + 10;
    return;
  }
  walk.there = true;
  body.waitsFor = null;
  arrives(walk.watch);
  c.emit('walk.arrived', { id: me.id, goal });
}

function stand(scene: Scene, me: Mover): void {
  const walk = me.walk as Walk;
  const post = walk.post as Post;
  if (walk.aside || (walk.goal && !walk.there && !walk.second && me.inLine < 0)) {
    // Comes to a stop, and waits for others or for a way.
    shuffle(me, me.x + me.vx * 0.2, me.z + me.vz * 0.2, null, scene.floor);
    return;
  }
  const push = me.inLine >= 0 ? { x: 0, z: 0 } : makeRoom(me, post, scene.floor);
  if (me.inLine < 0 && push.x === 0 && push.z === 0) Object.assign(push, giveRoom(me, post, scene.floor));
  const isPushed = push.x !== 0 || push.z !== 0;
  const stands = shuffle(me, post.x + push.x, post.z + push.z, post.heading, scene.floor, isPushed ? 0.015 : 0.05, me.inLine >= 0 && !me.wide ? CLOSE_UP : SHUFFLE);
  if (stands && me.inLine >= 0) reachPlace(scene, me);
  // Something keeps it from standing exactly there: then here is good enough.
  const far = exact.length(post.x - me.x, post.z - me.z);
  if (!isPushed && me.inLine < 0 && me.speed < 0.02 && far > 0.05 && far < 0.4) walk.post = { x: me.x, z: me.z, heading: post.heading };
}

/** Reached in passing: whoever sent it here can send it on without a stop. */
function passBy({ c }: Scene, me: Mover): void {
  const walk = me.walk as Walk;
  if (!isPassing(walk) || me.rest > 0.5 || !walk.goal) return;
  walk.there = true;
  walk.route = [];
  walk.post = { x: me.x + me.dx * 0.3, z: me.z + me.dz * 0.3, heading: null };
  arrives(walk.watch);
  c.emit('walk.arrived', { id: me.id, goal: walk.goal });
}

/** Stands beside its goal because the places there are taken. */
function mindTaken({ c, tick }: Scene, me: Mover): void {
  const { trouble, goal } = me.walk as Walk;
  if (!goal) return;
  const waits = tick - trouble.begin;
  if (waits >= TELLS && !trouble.told) {
    trouble.told = true;
    c.emit('walk.blocked', { id: me.id, goal, reason: 'taken', by: null });
  }
  if (waits >= GIVES_UP) fail(c, me, goal, 'taken');
}

/** Notices when somebody does not get on, and what to do about it. */
function mindTrouble(scene: Scene, me: Mover): void {
  const { c, tick, byId } = scene;
  const walk = me.walk as Walk;
  const body = me.body as NonNullable<Mover['body']>;
  const { trouble, goal } = walk;
  if ((tick + me.id) % LOOKS_AHEAD === 0 && walk.look <= tick && !walk.aside) {
    const isBarredHere = me.rest > 1.5 && isBarred(scene, me);
    if (isBarredHere) trouble.tries++;
    // Close to a shelf where all places were taken one looks whether that is still so.
    if (isBarredHere || (walk.second && me.rest < 2) || hasGoalMoved(scene, walk, me)) {
      walk.again = true;
      walk.look = tick + 1;
    }
  }
  if (walk.route.length === 0) {
    body.waitsFor = null;
    return;
  }
  if (me.rest < trouble.left - PROGRESS) {
    trouble.left = me.rest;
    trouble.since = tick;
  }
  if (exact.length(me.x - trouble.x, me.z - trouble.z) > 1) Object.assign(trouble, { x: me.x, z: me.z, begin: tick, tries: 0, told: false });
  const { waitsTurnOf } = me;
  if (waitsTurnOf && me.blocker < 0) me.blocker = waitsTurnOf.id;
  // Nobody looks for another way who sees that it is their turn in a moment.
  if (waitsTurnOf && waitsTurnOf.speed > 0.1) trouble.since = tick;
  const stuck = tick - trouble.since;
  const lost = tick - trouble.begin;
  if (me.speed >= 0.15 || lost < 3) body.waitsFor = null;
  else if (me.blocker >= 0) body.waitsFor = me.blocker;
  if (walk.aside && stuck > walk.aside.patience) endAside(walk, tick);
  if (stuck < ASKS || walk.aside) return;
  const other = me.blocker >= 0 ? byId.get(me.blocker) : undefined;
  if (other) {
    if (stuck >= EXCUSES && !other.going && tick - trouble.excused > 80) {
      trouble.excused = tick;
      c.emit('walk.excused', { id: me.id, to: other.id });
    }
    if (stuck % 5 === 3) sortOut(scene, me, stuck);
  }
  if (!goal) return;
  if (lost >= TELLS && !trouble.told) {
    trouble.told = true;
    c.emit('walk.blocked', { id: me.id, goal, reason: 'people', by: other ? other.id : null });
  }
  const comesOut = other?.walk?.aside?.for === me.id;
  if (stuck >= OTHER_WAY && !comesOut) {
    trouble.tries++;
    trouble.since = tick;
    walk.again = true;
    walk.look = tick;
  }
  if (lost >= GIVES_UP) fail(scene.c, me, goal, 'stuck');
}

/** The end of the queue is somewhere else by now or has no room any more, or the person it wants to talk to has gone on. */
function hasGoalMoved(scene: Scene, { goal, post, there }: Walk, me: Mover): boolean {
  if (!goal || !post || there) return false;
  if (goal.to === 'body') {
    const other = scene.byId.get(goal.body);
    return !other || exact.length(other.x - post.x, other.z - post.z) > me.radius + other.radius + 0.7;
  }
  const piece = queueGoal(goal);
  if (piece === null || me.inLine >= 0) return false;
  const end = endOfQueue(scene, me, piece);
  if (!end) return false;
  return exact.length(end.post.x - post.x, end.post.z - post.z) > 0.4 || (end.isFull && exact.length(end.post.x - me.x, end.post.z - me.z) < SEES_LINE);
}

/** Goes on to where it wanted to go before it stepped aside. */
function endAside(walk: Walk, tick: number): void {
  walk.aside = null;
  walk.route = [];
  walk.look = tick;
  walk.trouble.left = 1e6;
  walk.trouble.since = tick;
}

/** Follows who waits for whom. Whoever stands is asked to step aside; if all wait for each other, one of them goes back. */
function sortOut(scene: Scene, me: Mover, stuck: number): void {
  const chain = [me];
  let last = me;
  while (chain.length < 12) {
    const next = last.blocker >= 0 ? scene.byId.get(last.blocker) : undefined;
    if (!next?.walk || next.walk.aside) return;
    if (next.waits) {
      if (last === me) goAside(scene, next, me);
      return;
    }
    if (!next.going) {
      // Stepping closer to the shelf was not enough.
      if (last !== me || stuck < EXCUSES) return;
      if (next.inLine >= 0) openLine(scene, next);
      else goAside(scene, next, me);
      return;
    }
    const first = chain.indexOf(next);
    if (first >= 0) {
      untie(scene, chain.slice(first));
      return;
    }
    chain.push(next);
    last = next;
  }
}

/**
 * Each waits for the next one. Whoever has the shortest way out of it goes back; wheels rather not. If others stand
 * behind all of them, one goes back with everybody behind.
 */
function untie(scene: Scene, ring: Mover[]): void {
  const cheapest = (stepsOf: (it: Mover, other: Mover) => Step[] | null) => {
    let least = Infinity;
    let best: { steps: Step[]; other: Mover } | null = null;
    for (const it of ring) {
      const other = ring.find(({ blocker }) => blocker === it.id);
      const steps = other ? stepsOf(it, other) : null;
      if (!other || !steps) continue;
      // Whoever was let go first just now does not have to go back in turn.
      const isLetGo = other.walk?.lets?.to === it.id && scene.tick < other.walk.lets.until;
      const price = steps.reduce((sum, { who, way }) => sum + (way.paid.at(-1) as number) + (who.wide ? 4 * METRE : 0), isLetGo ? LET_GO * METRE : 0);
      if (price < least) [least, best] = [price, { steps, other }];
    }
    return best;
  };
  const alone = cheapest((it, other) => {
    const way = wayAside(scene, it, other);
    return way && [{ who: it, way }];
  });
  const found = alone ?? cheapest((it, other) => fileAside(scene, it, other));
  for (const { who, way } of found?.steps ?? []) takeAside(scene, who, (found as NonNullable<typeof found>).other, way, !alone);
}

/** After furniture or cartons were moved: nobody stays inside a shelf or shut in, and all ways are checked. */
function floorChanged(scene: Scene): void {
  const { walking, movers, floor } = scene;
  walking.floor = floor.key;
  for (const me of movers) {
    const { walk } = me;
    if (!walk) continue;
    rescue(scene, me);
    if (walk.out) continue;
    if (walk.route.length > 0 && !isRouteFree(floor, me)) {
      walk.route = [];
      walk.aside = null;
      walk.look = scene.tick;
    }
    keepUp(scene, me);
  }
}

/** Whoever looked at a shelf follows it to its new place. */
function keepUp(scene: Scene, me: Mover): void {
  const { goal, post, there, trouble } = me.walk as Walk;
  if (!there || !goal || !post || !me.body || isAtGoal(scene.state, scene.floor, me.body, goal, post)) return;
  const problem = choosePost(scene, me);
  if (problem) return fail(scene.c, me, goal, problem);
  Object.assign(me.walk as Walk, { there: false, look: scene.tick });
  trouble.since = scene.tick;
}

/** Whoever steps away from somebody to be able to turn, and back again, has not walked, however busy the legs were. */
function seeHowFar(me: Mover): void {
  const body = me.body as NonNullable<Mover['body']>;
  me.speed = Math.min(me.speed, exact.length(me.x - body.x, me.z - body.z) / DT);
  if (me.speed < 0.01 && (body.gait === 'walk' || body.gait === 'shuffle')) body.gait = 'stand';
}

function leave({ movers }: Scene): void {
  for (const { body, walk, x, z, course, heading, speed } of movers) {
    if (!body || !walk) continue;
    body.x = x;
    body.z = z;
    // The short way round, so that the numbers stay small.
    body.heading = turnBetween(0, heading);
    body.course = turnBetween(0, course);
    body.speed = speed;
  }
}

export const movement: SimSystem = {
  id: 'movement',
  part: 'movement',

  init(c) {
    const { x, z } = c.state.player;
    c.state.walking = { walks: {}, queues: {}, doors: {}, floor: '', player: { x, z }, helped: 0 };
  },

  tick(c) {
    const scene = enter(c);
    const { movers, floor } = scene;
    if (scene.isNew) floorChanged(scene);
    // However they came there: whoever is off the floor is led back to it at once.
    for (const me of movers) if (me.walk && !me.walk.out && me.foot < 0) rescue(scene, me);
    keepQueues(scene);
    tipInLine(scene);
    for (const me of movers) {
      const { walk } = me;
      if (!walk) continue;
      if (walk.aside && isPast(scene, me)) {
        endAside(walk, scene.tick);
        me.going = false;
      }
      const piece = queueGoal(walk.goal);
      if (piece !== null && me.inLine < 0 && !walk.there && !walk.aside && !walk.out && joinQueue(scene, me, piece)) {
        walk.route = [];
        me.going = false;
      }
    }
    keepWatch(scene, (me) => fail(c, me, me.walk?.goal as Goal, 'stuck'));
    lookForWays(scene);
    for (const me of movers) if (me.going) follow(scene, me);
    useDoors(scene);
    takeTurns(scene);
    for (const me of movers) if (me.going) steer(me, floor, scene.tick - (me.walk as Walk).trouble.since);
    for (const me of movers) {
      if (!me.walk) continue;
      if (me.walk.out) {
        keepComingOut(scene, me);
        if (comeOut(me, floor)) {
          me.walk.look = scene.tick;
          keepUp(scene, me);
        }
      } else if (!me.going) stand(scene, me);
      else if (me.rest < (me.walk.aside ? STEPS_BACK : LAST_STEPS) && !isPassing(me.walk)) settleDown(scene, me);
      // Nobody turns a pram round to make way: it is pulled back.
      else if (me.walk.aside && me.wide) shuffle(me, me.x + me.dx * 0.5, me.z + me.dz * 0.5, null, floor);
      else takeStep(me, floor);
      seeHowFar(me);
    }
    for (const me of movers) {
      if (!me.walk) continue;
      if (me.going) {
        mindTrouble(scene, me);
        passBy(scene, me);
      } else if (me.walk.second && !me.walk.there && !me.walk.aside && !me.walk.out) {
        mindTaken(scene, me);
      }
    }
    leave(scene);
  },

  deriveFixed: {
    walkGrid: buildGrid,
  },
  derive: {
    walkFloor: layFloor,
  },

  commands: {
    'body.walk': (c, { id, goal, pace }) => {
      if (pace !== undefined && !(pace > 0 && pace < 4)) return refuse('bad_value');
      return walkTo(c, id, goal, pace === undefined ? {} : { pace }) ? DONE : refuse('bad_value');
    },
    'body.stop'(c, { id }) {
      if (!c.state.bodies[id]) return refuse('bad_value');
      stopWalking(c, id);
      return DONE;
    },
    'body.turn'(c, { id, heading }) {
      if (!c.state.bodies[id] || !Number.isFinite(heading)) return refuse('bad_value');
      turnTo(c, id, heading);
      return DONE;
    },
  },
};
