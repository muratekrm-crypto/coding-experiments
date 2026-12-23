/** Standing in line: who comes last stands last, and when the first one leaves the others close up one by one. */
import { range } from '../../shared/rng';
import type { Goal, Post, Queue } from '../state/walking';
import type { Floor } from './floor';
import { lengthOf, lineAt, onLine, type Line } from './line';
import type { Mover } from './mover';
import { settle } from './places';
import type { Scene } from './scene';

/** Metres between the circles of two people in line. */
const GAP: [number, number] = [0.06, 0.2];
/** Metres from the end of the line at which one belongs to it. */
const JOINS = 0.8;
/** Metres and ticks somebody in line steps back for those who want to cross it. */
const PASSAGE = 0.65;
const OPENS = 35;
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
      if (!line && mover?.walk && queueGoal(mover.walk.goal) === piece) mover.walk.there = false;
      c.emit('queue.left', { id, piece });
    }
    if (line) closeUp(scene, queue, line);
    // A shelf that was moved may have made the line shorter.
    const room = line ? lengthOf(line) + 0.1 : Infinity;
    while ((queue.line.at(-1)?.far ?? 0) > room) {
      const { id } = queue.line.pop() as Queue['line'][number];
      (byId.get(id) as Mover).inLine = -1;
      c.emit('queue.left', { id, piece });
    }
    if (queue.line.length === 0) delete walking.queues[piece];
  }
}

function closeUp({ byId, tick, floor }: Scene, { line: waiting }: Queue, line: Line): void {
  let before: Mover | null = null;
  let far = 0;
  waiting.forEach((one, place) => {
    const me = byId.get(one.id) as Mover;
    me.inLine = place;
    const { walk } = me;
    if (!walk) return;
    // Behind the place of the one before, as long as that one is still on the way there.
    const wanted = before ? behind(line, far, before, me, one.gap + (tick < one.opens ? PASSAGE : 0)) : 0;
    const isMoving = before !== null && before.speed > 0.05;
    const free = one.far - wanted;
    if (free > (place === 0 ? 0.01 : isMoving ? MOVES.going : MOVES.standing) || free < -0.05 || !walk.post) {
      one.far = wanted;
      walk.post = placeInLine(floor, me, line, wanted);
    }
    far = one.far;
    before = me;
  });
}

/** Metres behind the front for somebody who stands behind another one in line. */
function behind(line: Line, far: number, before: Mover, me: Mover, gap: number): number {
  const post = before.walk?.post ?? before;
  const late = Math.hypot(post.x - before.x, post.z - before.z);
  const next = far + (late > 0.08 ? late : 0) + before.radius + me.radius + gap;
  // The second place is marked: nobody stands between it and the one who pays.
  return Math.max(next, line.far[1] as number);
}

/** Wheels need more room than there is at the counter. */
function placeInLine(floor: Floor, me: Mover, line: Line, far: number): Post {
  const post = onLine(line, Math.min(far, lengthOf(line)));
  return me.wide ? { ...post, ...settle(floor, me.radius, post) } : post;
}

/** Where somebody has to go who wants to join, and whether there is room at all; null if there is no such queue. */
export function endOfQueue({ walking, byId, state, floor }: Scene, me: Mover, piece: number) {
  const line = state.shop.furniture[piece] ? lineAt(state, floor, piece) : null;
  if (!line) return null;
  const waiting = walking.queues[piece]?.line ?? [];
  const last = waiting[waiting.length - 1];
  const before = last && byId.get(last.id);
  const far = last && before ? behind(line, last.far, before, me, (GAP[0] + GAP[1]) / 2) : 0;
  return { far, post: placeInLine(floor, me, line, far), isFull: far > lengthOf(line) };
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
 * Somebody wants to cross the line where `me` stands: it takes a step back, and so do all behind it. The first two
 * stay, their goods may lie on the belt.
 */
export function openLine({ walking, tick }: Scene, me: Mover): void {
  const piece = queueGoal(me.walk?.goal);
  const one = piece === null ? undefined : walking.queues[piece]?.line[me.inLine];
  if (one && me.inLine > 1 && one.opens < tick) one.opens = tick + OPENS;
}

/** Joins the queue when close to its end. */
export function joinQueue(scene: Scene, me: Mover, piece: number): boolean {
  const end = endOfQueue(scene, me, piece);
  if (!end || end.isFull || Math.hypot(end.post.x - me.x, end.post.z - me.z) > JOINS) return false;
  const { c, walking } = scene;
  const queue = (walking.queues[piece] ??= { line: [] });
  queue.line.push({ id: me.id, far: end.far, gap: range(c.rng('queue'), ...GAP), opens: 0, told: 2 });
  me.inLine = queue.line.length - 1;
  if (me.walk) me.walk.post = end.post;
  c.emit('queue.joined', { id: me.id, piece, place: me.inLine });
  return true;
}
