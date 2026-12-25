/** Standing in line: who comes last stands last, and when the first one leaves the others close up one by one. */
import * as exact from '../../shared/exact';
import type { Point } from '../../shared/grid';
import { turnBetween } from '../../shared/heading';
import { range } from '../../shared/rng';
import { inHandsOfCustomer } from '../state/tills';
import type { Goal, Post, Queue } from '../state/walking';
import { isWide, type Floor } from './floor';
import { lengthOf, lineAt, onLine, type Line } from './line';
import { tipUp, type Mover } from './mover';
import { settle } from './places';
import type { Scene } from './scene';

/** Metres between the circles of two people in line. */
const GAP: [number, number] = [0.06, 0.2];
/** Metres from the end of the line at which one belongs to it. */
const JOINS = 0.8;
/** Metres and ticks somebody in line steps back for those who want to cross it. */
const PASSAGE = 0.65;
const OPENS = 35;
/** Ticks in which the first one does not step back again: people who want past one after the other would keep it from the till. */
const ONCE = 400;
/** Metres from the next one at which somebody has left the front, and ticks after which nobody waits for that any more. */
const LEAVES = { slim: 0.05, wide: 0.25 };
const GOES_ANYWAY = 60;
/** Metres per second at which somebody on foot is leaving, and one can follow them; so one can as soon as they have turned their back to the counter. */
const WALKS = 0.2;
/** Metres per second at which somebody stands, and metres from its place at which a pram in line has not got there. */
const STANDS = 0.03;
const AWAY = 0.1;
/** Somebody in line closes up when so many metres are free: while the others move, and when all stand. */
const MOVES = { going: 0.3, standing: 0.1 };

export function queueGoal(goal: Goal | null | undefined): number | null {
  return goal?.to === 'queue' ? goal.piece : null;
}

/** Puts everybody in line where they belong now, and lets go of those who have other plans. */
export function keepQueues(scene: Scene): void {
  const { walking, byId, state, floor, c } = scene;
  for (const key in walking.queues) {
    const piece = Number(key);
    const queue = walking.queues[piece] as Queue;
    const line = state.shop.furniture[piece] ? lineAt(state, floor, piece) : null;
    for (let place = 0; place < queue.line.length; place++) {
      const { id } = queue.line[place] as Queue['line'][number];
      const mover = byId.get(id);
      if (line && mover && queueGoal(mover.walk?.goal) === piece) continue;
      queue.line.splice(place--, 1);
      // The till is gone, and with it the place of whoever stood in front.
      if (!line && mover?.walk && queueGoal(mover.walk.goal) === piece) Object.assign(mover.walk, { there: false, look: scene.tick });
      c.emit('queue.left', { id, piece });
    }
    if (line) closeUp(scene, piece, queue, line);
    // A shelf that was moved may have made the line shorter.
    const room = line ? lengthOf(line) + 0.1 : Infinity;
    while ((queue.line.at(-1)?.far ?? 0) > room) {
      const { id } = queue.line.pop() as Queue['line'][number];
      const last = byId.get(id) as Mover;
      last.inLine = -1;
      if (last.walk) last.walk.look = scene.tick;
      c.emit('queue.left', { id, piece });
    }
    if (queue.line.length === 0) delete walking.queues[piece];
  }
}

function closeUp(scene: Scene, piece: number, { line: waiting }: Queue, line: Line): void {
  const { byId, tick, floor } = scene;
  let before: Mover | null = null;
  let far = 0;
  waiting.forEach((one, place) => {
    const me = byId.get(one.id) as Mover;
    me.inLine = place;
    const { walk } = me;
    if (!walk) return;
    // Whoever has begun to unpack finishes where the basket stands, and steps up after that.
    const isUnpacking = scene.state.tills[piece]?.visits.some(({ customer }) => customer === me.id) && inHandsOfCustomer(scene.state, me.id).length > 0;
    if (walk.post && isUnpacking && one.opens < tick) {
      far = one.far;
      before = me;
      return;
    }
    // Behind the place of the one before, as long as that one is still on the way there.
    const wanted = before ? behind(line, far, before, me, one.gap + (tick < one.opens ? PASSAGE : 0)) : one.far < 0.1 || isFrontFree(scene, me, line) ? 0 : one.far;
    const isMoving = before !== null && before.speed > 0.05;
    const free = one.far - wanted;
    if (free > (place === 0 ? 0.01 : isMoving ? MOVES.going : MOVES.standing) || free < -0.05 || !walk.post || scene.isNew) {
      one.far = wanted;
      walk.post = placeInLine(floor, me, line, wanted, place);
      // It was on a longer way to the place it had before.
      if (walk.route.length > 0 && !walk.aside) {
        walk.route = [];
        walk.look = tick;
        me.going = false;
      }
    }
    far = one.far;
    before = me;
  });
}

/**
 * Whether the front is free for `me`. Whoever has just paid would be shut in at the till by the next one, and most of
 * all where one of the two has a pram.
 */
function isFrontFree({ movers, tick }: Scene, me: Mover, { points, facing }: Line): boolean {
  const front = points[0] as Point;
  return movers.every((it) => {
    if (it === me || !it.walk || it.inLine >= 0 || it.walk.there || tick - it.walk.trouble.begin > GOES_ANYWAY) return true;
    const onWheels = it.wide || me.wide;
    if (!onWheels && (it.speed > WALKS || Math.abs(turnBetween(it.heading, facing)) > Math.PI / 2)) return true;
    return exact.length(it.x - front.x, it.z - front.z) > me.radius + it.radius + (onWheels ? LEAVES.wide : LEAVES.slim);
  });
}

/** Metres behind the front for somebody who stands behind another one in line. */
function behind(line: Line, far: number, before: Mover, me: Mover, gap: number): number {
  const post = before.walk?.post ?? before;
  const late = exact.length(post.x - before.x, post.z - before.z);
  const next = far + (late > 0.08 ? late : 0) + widthOf(before) + widthOf(me) + gap;
  // The second place is marked: nobody stands between it and the one who pays.
  return Math.max(next, line.far[1] as number);
}

/** Half as wide as somebody is once they stand there, although their pram may be tipped up just now. */
const widthOf = ({ body, radius }: Mover) => body?.radius ?? radius;

/** Wheels need more room than there is at the counter. */
function placeInLine(floor: Floor, me: Mover, line: Line, far: number, place: number): Post {
  const post = onLine(line, Math.min(far, lengthOf(line)), place);
  const radius = widthOf(me);
  return isWide(radius) ? { ...post, ...settle(floor, radius, post) } : post;
}

/** Where somebody has to go who wants to join, and whether there is room at all; null if there is no such queue. */
export function endOfQueue(scene: Scene, me: Mover, piece: number) {
  const { walking, byId, state, floor } = scene;
  const line = state.shop.furniture[piece] ? lineAt(state, floor, piece) : null;
  if (!line) return null;
  const waiting = walking.queues[piece]?.line ?? [];
  const last = waiting[waiting.length - 1];
  const before = last && byId.get(last.id);
  const far = last && before ? behind(line, last.far, before, me, (GAP[0] + GAP[1]) / 2) : isFrontFree(scene, me, line) ? 0 : (line.far[1] as number);
  return { far, post: placeInLine(floor, me, line, far, waiting.length), isFull: far > lengthOf(line) };
}

/** Has come to rest at one of the two places that belong to the till: in front, or next to be served. */
export function reachPlace({ walking, state, floor, c }: Scene, me: Mover): void {
  const { walk, id, inLine: place } = me;
  const piece = queueGoal(walk?.goal);
  const one = piece === null ? undefined : walking.queues[piece]?.line[place];
  if (!walk?.goal || piece === null || !one || place > 1 || place >= one.told) return;
  // Not yet, if it still stands where it stood before the others moved up.
  if (one.far > (lineAt(state, floor, piece)?.far[place] ?? 0) + 0.3) return;
  one.told = place;
  c.emit('queue.reached', { id, piece, place });
  if (place > 0) return;
  walk.there = true;
  c.emit('walk.arrived', { id, goal: walk.goal });
}

/**
 * Somebody does not get past `me`, who stands in line: it takes a step back, and so do all behind it. The first two
 * stay, their goods may lie on the belt; but who is not quite at the front yet lets the last one out.
 */
export function openLine({ walking, tick, state, floor }: Scene, me: Mover): void {
  const piece = queueGoal(me.walk?.goal);
  const one = piece === null ? undefined : walking.queues[piece]?.line[me.inLine];
  if (piece === null || !one || !me.walk) return;
  if (me.inLine > 1 && one.opens < tick) one.opens = tick + OPENS;
  const line = me.inLine === 0 && one.told > 0 ? lineAt(state, floor, piece) : null;
  if (!line || (one.opens > 0 && tick < one.opens + ONCE)) return;
  one.opens = tick;
  one.far = line.far[1] as number;
  me.walk.post = placeInLine(floor, me, line, one.far, 0);
}

/** A pram that stands in line and does not get to its place, for others in between, tips up: it takes no more room than its owner then. */
export function tipInLine({ movers }: Scene): void {
  for (const me of movers) {
    const post = me.inLine >= 0 && me.wide && !me.going && me.speed < STANDS ? me.walk?.post : null;
    if (post && exact.length(post.x - me.x, post.z - me.z) > AWAY) tipUp(me, Infinity);
  }
}

/** Joins the queue when close to its end. */
export function joinQueue(scene: Scene, me: Mover, piece: number): boolean {
  const end = endOfQueue(scene, me, piece);
  if (!end || end.isFull || exact.length(end.post.x - me.x, end.post.z - me.z) > JOINS) return false;
  const { c, walking } = scene;
  const queue = (walking.queues[piece] ??= { line: [] });
  queue.line.push({ id: me.id, far: end.far, gap: range(c.rng('queue'), ...GAP), opens: 0, told: 2 });
  me.inLine = queue.line.length - 1;
  if (me.walk) me.walk.post = end.post;
  c.emit('queue.joined', { id: me.id, piece, place: me.inLine });
  return true;
}
