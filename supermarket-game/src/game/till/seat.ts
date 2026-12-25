/**
 * Where the head of the player is while they serve: a little back from the counter, so that belt, glass, tray and customer
 * are in the picture together. When there is change to be counted the look goes a little way over to the drawer by itself,
 * unless the mouse is on its way somewhere else: whoever moves it always has it. From somebody tall one stands back a
 * little, or their face would be over the edge of the picture, and further in a narrow window: framing.ts.
 */
import type { Ctx } from '../../app';
import { headingOfTurn, turnBetween } from '../../shared/heading';
import type { Piece } from '../../sim/state/shop';
import { standAt } from '../../sim/state/tills';
import { headFor, type Head, type Work } from './framing';

export type { Work } from './framing';

export interface Seat {
  /** The height of the eyes of everybody who stands opposite. */
  face(eyes: readonly number[]): void;
  /** Up to the counter and into place. */
  sit(counter: Piece): void;
  /** The work is over there now. */
  turnTo(work: Work): void;
  /** Once per picture; without a counter the head goes back over the feet. */
  frame(dt: number, counter: Piece | null): void;
}

/** Seconds: from E until everything is in its place, and a turn between two kinds of work. */
const SITS = 0.33;
const TURNS = 0.3;
/** How far the feet may be from their post for the head to lean, and where that ends. */
const NEAR = { from: 0.25, to: 0.6 };
/** Always with the face opposite, and with everything one needs for it. */
const HEADS: Readonly<Record<Work, Head>> = {
  goods: { left: 0, back: 0.17, up: 0.06, turn: 0.02, down: 0.46 },
  scale: { left: -0.2, back: 0.22, up: 0.08, turn: -0.06, down: 0.48 },
  keys: { left: 0.05, back: 0.17, up: 0.06, turn: 0.18, down: 0.4 },
  money: { left: 0.1, back: 0.15, up: 0.05, turn: 0.07, down: 0.45 },
};
/** The same on top of that before somebody as tall as can be, and the heights of eyes between which that begins and is all there. */
const BEFORE_TALL = { back: 0.06, up: 0.03, down: -0.05 };
const TALL = { from: 1.5, to: 1.74 };
/** Seconds without the mouse until the head may turn by itself, and how far down one looks who is at work and not in a talk. */
const RESTS = 0.2;
const AT_WORK = -0.2;
/** Radians from where the head was put within which nobody has moved it. */
const SAME = 0.02;

const soft = (part: number) => part * part * (3 - 2 * part);
const within = (value: number, from: number, to: number) => Math.min(1, Math.max(0, (value - from) / (to - from)));
const LEANS = ['left', 'back', 'up'] as const;

export function createSeat(ctx: Ctx): Seat {
  /** Radians: where the front of the counter looks, towards the customers. */
  const headingOf = ({ rot }: Piece) => headingOfTurn(rot);
  let now: Piece | null = null;
  let work: Work = 'goods';
  /** 0 to 1: leaning at all. */
  let share = 0;
  /** Where the head goes, and where it is on its way there. */
  let goal: Head = HEADS.goods;
  const at = { left: 0, back: 0, up: 0 };
  const from = { left: 0, back: 0, up: 0 };
  let passed = 1;
  /** 0 to 1: how tall whoever is opposite is. */
  let tall = 0;
  /** The window that `goal` is for. */
  const pane = { field: 0, aspect: 0 };
  /** Where the head was put last. */
  const put = { heading: 0, pitch: 0 };

  function findGoal(): void {
    Object.assign(pane, ctx.player.pane);
    const usual = { ...HEADS[work] };
    for (const way of ['back', 'up', 'down'] as const) usual[way] += BEFORE_TALL[way] * tall;
    goal = headFor(work, usual, TALL.from + (TALL.to - TALL.from) * tall, pane);
    Object.assign(from, at);
    // Whoever only comes up to the counter leans to where it is from the beginning.
    passed = share > 0 ? 0 : 1;
  }

  function look(counter: Piece, seconds: number): void {
    Object.assign(put, { heading: headingOf(counter) + goal.turn, pitch: -goal.down });
    ctx.player.lookTo(put.heading, put.pitch, ctx.settings.get('lessMotion') ? 0 : seconds);
  }

  /** Nobody has turned the head since it was put there. */
  function isAsPut(): boolean {
    const { heading, pitch } = ctx.player.pose;
    return Math.abs(turnBetween(put.heading, heading)) + Math.abs(pitch - put.pitch) < SAME;
  }

  /** The same work, but seen by somebody else or in another window. */
  function findAgain(): void {
    const isMine = isAsPut();
    findGoal();
    if (now && isMine) look(now, TURNS);
  }

  return {
    face(eyes) {
      const before = tall;
      if (eyes.length > 0) tall = within(Math.max(...eyes), TALL.from, TALL.to);
      if (now && tall !== before) findAgain();
    },
    sit(counter) {
      now = counter;
      work = 'goods';
      ctx.player.glideTo(standAt(counter, 'operator'), SITS);
      findGoal();
      look(counter, SITS);
    },
    turnTo(next) {
      const { pose, stillFor } = ctx.player;
      work = next;
      findGoal();
      if (!now || stillFor < RESTS || pose.pitch > AT_WORK || Math.abs(turnBetween(headingOf(now), pose.heading)) > 1.1) return;
      look(now, TURNS);
    },
    frame(dt, counter) {
      if (counter) now = counter;
      if (!now || (!counter && share <= 0)) return;
      const { field, aspect } = ctx.player.pane;
      if (counter && (field !== pane.field || aspect !== pane.aspect)) findAgain();
      const post = standAt(now, 'operator');
      const { pose, isDown } = ctx.player;
      const isWalking = isDown('walk_ahead') || isDown('walk_back') || isDown('walk_left') || isDown('walk_right');
      const wanted = !counter || isWalking || pose.crouched ? 0 : 1 - within(Math.hypot(pose.x - post.x, pose.z - post.z), NEAR.from, NEAR.to);
      const step = ctx.settings.get('lessMotion') ? 1 : dt / SITS;
      share += Math.min(step, Math.max(-step, wanted - share));
      passed = Math.min(1, passed + step);
      const [part, way] = [soft(share), soft(passed)];
      for (const lean of LEANS) at[lean] = from[lean] + (goal[lean] - from[lean]) * way;
      const front = headingOf(now);
      const [left, back] = [at.left * part, at.back * part];
      ctx.player.lean({ x: -Math.sin(front) * back + Math.cos(front) * left, y: at.up * part, z: -Math.cos(front) * back - Math.sin(front) * left });
    },
  };
}
