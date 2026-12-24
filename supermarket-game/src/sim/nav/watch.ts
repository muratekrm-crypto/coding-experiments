/**
 * The net under everything: nobody stands about for ever, whatever the reason. Whoever wants to get somewhere and does
 * not get on, although the state shows no reason for it, is helped step by step: another way, another place, the goal is
 * given up so that the mind thinks of something else, and in the end they are led there, over whatever is in between.
 * It has nothing to do as long as the rest works, and it counts how often it had to: `walking.helped`.
 */
import * as exact from '../../shared/exact';
import type { FailReason, Goal, Help, Watch } from '../state/walking';
import type { WorldState } from '../types';
import { placeFor } from './ask';
import { footOf } from './floor';
import { GROUND, pointOf } from './grid';
import type { Mover } from './mover';
import { chooseOther } from './plan';
import { leadOut } from './rescue';
import type { Scene } from './scene';

/** Metres from where the watch began after which somebody has got on. */
const GETS_ON = 2;
/** Whoever has wanted nothing for so many ticks begins anew: they were busy, or stood where they wanted to be. */
const PAUSE = 30;
/** Ticks without a reason after which there is this help. */
const STEPS: readonly [Help, number][] = [['way', 120], ['place', 145], ['goal', 170], ['out', 190]];
/** Metres to the place it wanted to get to that are near enough. */
const NEAR = 0.6;
/** Metres from their place in line at which somebody still stands in line: the first one has to be served there. */
const IN_LINE = { first: 0.5, others: 1 };
/** With nobody, one or more others within so many metres everything takes so many times as long, except if one knows no way. */
const CLOSE = 0.6;
const SLOWER = [1, 4, 20] as const;

/** Stands in line, waits beside a place, makes way, has its hands full, or somebody is before it who has a reason, or none to move. */
export type Reason = 'line' | 'taken' | 'aside' | 'gesture' | 'people';

function slowerAmong({ near, x, z, radius }: Mover): number {
  let count = 0;
  for (const it of near) if (exact.square(it.x - x) + exact.square(it.z - z) < exact.square(radius + it.radius + CLOSE)) count++;
  return SLOWER[Math.min(count, 2) as 0 | 1 | 2];
}

export const newWatch = (): Watch => ({ x: 0, z: 0, last: -1000, ticks: 0, step: 0, failed: null });

/** Why somebody who is on the way does not get on, as far as anybody can see. Null if there is no reason. */
export function reasonOf({ walking, bodies, tick }: WorldState, id: number): Reason | null {
  const walk = walking.walks[id];
  const body = bodies[id];
  if (!walk || !body) return null;
  if (walk.aside) return 'aside';
  if (walk.second && walk.route.length === 0) return 'taken';
  const { gesture } = body;
  if (gesture && gesture.duration !== null && tick < gesture.start + gesture.duration) return 'gesture';
  const { goal, post } = walk;
  if (goal?.to === 'queue' && post) {
    const place = walking.queues[goal.piece]?.line.findIndex((one) => one.id === id) ?? -1;
    if (place >= 0 && exact.length(post.x - body.x, post.z - body.z) < (place === 0 ? IN_LINE.first : IN_LINE.others)) return 'line';
  }
  return waitsForNothing({ bodies }, id) ? null : 'people';
}

/** Waits for nobody, or for somebody who waits for them in the end. */
function waitsForNothing({ bodies }: Pick<WorldState, 'bodies'>, id: number): boolean {
  const chain = [id];
  for (let next = bodies[id]?.waitsFor ?? null; next !== null; next = bodies[next]?.waitsFor ?? null) {
    if (chain.includes(next)) return true;
    chain.push(next);
  }
  return chain.length === 1;
}

/** Has got where it wanted to be. */
export function arrives(watch: Watch): void {
  watch.last = -1000;
}

/** Has given up its goal. Where a place is taken or gone the mind thinks of something else. */
export function givesUp(watch: Watch, goal: Goal, reason: FailReason): void {
  if (reason === 'unreachable') watch.failed = goal;
  else if (reason !== 'stuck') watch.last = -1000;
}

/** Wants to get to where it knew no way a moment ago. */
const isHopeless = ({ failed }: Watch, goal: Goal) => failed !== null && JSON.stringify(failed) === JSON.stringify(goal);

/** Looks after everybody once in a tick. `giveUp` ends the way to a goal. */
export function keepWatch(scene: Scene, giveUp: (me: Mover) => void): void {
  const { state, movers, tick } = scene;
  for (const me of movers) {
    const { walk } = me;
    if (!walk?.goal || walk.there || walk.out) continue;
    const { watch } = walk;
    const since = tick - watch.last;
    watch.last = tick;
    const again = isHopeless(watch, walk.goal);
    if ((since > PAUSE && !again) || exact.square(me.x - watch.x) + exact.square(me.z - watch.z) > GETS_ON * GETS_ON) {
      Object.assign(watch, { x: me.x, z: me.z, ticks: 0, step: 0, failed: null });
      continue;
    }
    const slower = again ? 1 : slowerAmong(me);
    if (slower > 1 && (tick + me.id) % slower !== 0) continue;
    if (reasonOf(state, me.id)) watch.ticks = Math.max(0, watch.ticks - 1);
    // How long to wait between two attempts is for the mind to say.
    else watch.ticks += slower > 1 || since > PAUSE ? 1 : since;
    const next = STEPS[watch.step];
    if (!next || watch.ticks < next[1]) continue;
    // Whoever cannot even be led out is tried again.
    watch.step = Math.min(STEPS.length - 1, watch.step + 1);
    help(scene, me, next[0], giveUp);
  }
}

function help(scene: Scene, me: Mover, how: Help, giveUp: (me: Mover) => void): void {
  const { walk } = me;
  if (!walk?.goal) return;
  scene.walking.helped++;
  scene.c.emit('walk.helped', { id: me.id, goal: walk.goal, how, at: { x: me.x, z: me.z } });
  if (how === 'way') {
    walk.route = [];
    walk.look = scene.tick;
    walk.trouble.tries++;
    me.going = false;
  } else if (how === 'place') chooseOther(scene, me);
  else if (how === 'goal') giveUp(me);
  else leadThere(scene, me);
}

/** To the place it wants to get to, or out into the street if there is none. */
function leadThere(scene: Scene, me: Mover): void {
  const { walk, body, ways } = me;
  if (!walk?.goal || !body || !ways) return;
  const { floor, c } = scene;
  const place = placeFor(c, body, me, walk.goal);
  const isFree = (node: number) => ways.cost[node] !== 0;
  const goal = place && footOf(floor, ways, place, me.wall) >= 0 ? place : null;
  const suits = (node: number) => {
    const { x, z } = pointOf(node);
    return isFree(node) && (goal ? exact.length(goal.x - x, goal.z - z) < NEAR : floor.grid.ground[node] === GROUND.pavement);
  };
  walk.watch.ticks = 0;
  leadOut(scene, me, suits);
}
