/**
 * What an old man says with one hand to somebody who can't hear over an engine, or whom he can't
 * hear himself. Everybody can do it, but he has had three years of practice. `how` is what it means.
 */
import type { Side } from '../puppet-rig.ts';
import { clip } from './actor.ts';
import type { Actor, Clip, Script } from './actor.ts';
import { raps, to } from './basics.ts';

type Sign = (a: Actor, side: Side, times: number) => Script;

/** First where it is about, then you: whoever only looks at the car is talking to the car. */
function* from(a: Actor, at: string, poses = 9): Script {
  a.look(at);
  a.bend({ chest: [0, 4 * -to(a.right), 0] }, { over: 5, lead: 'head' });
  yield poses;
  a.look('you');
  a.mien({ brows: [0.3, 0.5] }, { over: 5 });
}

/** Two knuckles on the wing. Whoever is too far away does it in the air. */
export function* raps_on_it(a: Actor, side: Side): Script {
  const wing = a.nearest(['car.edge r', 'car.edge l']);
  a.look(() => wing);
  if (wing.distanceTo(a.puppet.position.setY(0.9)) < 1.1) {
    a.hand(side, { on: wing.clone().setY(wing.y + 0.02), fingers: [-0.1, -0.02, 1], palm: [-0.2, -1, 0], elbow: [0.9, 0, -0.2], grip: 'two' }, { over: 8 });
    yield 9;
    yield* raps(a, side, 2, 1.3);
    return;
  }
  a.hand(side, a.at('point', { by: [0, -2, 0], grip: 'two' }), { over: 8 });
  yield 9;
  for (let i = 0; i < 2; i++) {
    a.hit(side === 'r' ? { hand_r: [0, -3, 5, 0, 14, 0], head: [-4, 0, 0] } : { hand_l: [0, -3, 5, 0, 14, 0], head: [-4, 0, 0] });
    yield 5;
  }
}

const SIGNS = {
  /** Turn it on: a key that isn't there is turned twice. */
  *key(a, side, times = 2) {
    a.nudge(side, [0, 0, 0, -34, 0, 0], { over: 1 });
    a.hand(side, a.at('key', { by: [7, 5, 5] }), { over: 8, how: 'wind' });
    yield* from(a, 'car.key', 10);
    for (let i = 0; i < times; i++) {
      a.nudge(side, [0, 0.8, 0, 52, 0, 0], { over: 3.2, how: 'quick' });
      a.hit({ head: [-3, 0, 0] });
      yield 6;
      if (i === times - 1) break;
      a.nudge(side, [0, 0, 0, -34, 0, 0], { over: 3 });
      yield 5;
    }
    yield* a.hold(9);
  },
  /** And off: the other way round, once, and the hand falls open. */
  *off(a, side) {
    a.nudge(side, [0, 0, 0, 46, 0, 0], { over: 1 });
    a.hand(side, a.at('key', { by: [7, 5, 5] }), { over: 7, how: 'wind' });
    yield* from(a, 'car.key', 8);
    yield 3;
    a.nudge(side, [0, -1, 0, -40, 0, 0], { over: 3, how: 'quick' });
    a.hit({ head: [-6, 0, 0], lids: [-0.6, -0.6] }, { long: 1.6 });
    yield 7;
    a.hand(side, a.at('flat', { by: [4, 0, -4] }), { over: 5 });
    a.nudge(side, [6, 0, 0, 0, 0, 0], { over: 4, how: 'quick', at: 4 });
    yield 13;
  },
  /** That will do: a flat hand shuts a lid that isn't there. */
  *shut(a, side, times = 2) {
    a.hand(side, a.at('flat', { by: [0, 6, 0] }), { over: 7, how: 'wind' });
    yield* from(a, 'car.bonnet');
    for (let i = 0; i < times; i++) {
      a.nudge(side, [0, -15, 2, 0, 5, 0], { over: 3, how: 'heavy' });
      a.bend({ waist: [-4, 0, 0] }, { over: 3, lead: 'all' });
      yield 5;
      a.nudge(side, [0, i === times - 1 ? -13 : 0, 0, 0, 0, 0], { over: 4 });
      a.bend({ waist: [0, 0, 0] }, { over: 5 });
      yield 5;
    }
    a.hit({ head: [-7, 0, 0] }, { long: 1.5 });
    yield* a.hold(7);
  },
  /** Nearly: a flat hand tips from side to side, less and less. */
  *nearly(a, side) {
    a.hand(side, 'flat', { over: 7, how: 'wind' });
    yield* from(a, 'car.engine', 9);
    a.mouth('pressed');
    a.bend({ head: [0, 0, to(side) * -7] }, { over: 6 });
    for (const tip of [30, -30, 26, -24, 14, 0]) {
      a.nudge(side, [0, 0, 0, tip, 0, 0], { over: 3.4, how: 'soft' });
      a.hit({ head: [0, 0, tip * -0.12] }, { long: 1.5 });
      yield 4;
    }
    a.mouth(null);
    yield* a.hold(6);
  },
  /** No good: a hand on the ear, and the head says it. */
  *not(a, side) {
    a.look('car.engine');
    a.hand(side, 'ear', { over: 6, how: 'wind' });
    a.mien({ knit: [0.5, 0.5], lids: [-0.5, -0.5], cheeks: [0.4, 0.4] }, { over: 4 });
    a.bend({ neck: [-3, 0, 0], head: [-3, 0, to(side) * -10], shoulders: side === 'r' ? [3, 0, 0] : [0, 3, 0] }, { over: 6 });
    yield 10;
    a.look('you');
    a.mien({ lids: [0, 0] }, { over: 3 });
    for (const turn of [13, -13, 12, -9, 0]) {
      a.bend({ head: [-3, turn, to(side) * -8] }, { over: 3, lead: 'all' });
      yield 3.6;
    }
    a.look('car.engine');
    yield* a.hold(9);
  },
  /** Listen. Or: I can't hear you. */
  *ear(a, side) {
    a.look('you');
    a.hand(side, 'behind_ear', { over: 7, how: 'wind' });
    a.bend({ waist: [-6, 0, 0], chest: [-5, to(side) * 5, 0], head: [1, to(side) * 16, to(side) * 6] }, { over: 8, lead: 'head' });
    a.mien({ brows: [0.4, 0.8] }, { over: 5 });
    yield* a.hold(24);
  },
  /** Two of them. */
  *two(a, side) {
    a.hand(side, a.at('finger_up', { by: [1, 2, 0], grip: 'two' }), { over: 6, how: 'wind' });
    yield* from(a, 'car.engine', 5);
    a.nudge(side, [0, 0, 3, 0, 14, 0], { over: 2, how: 'quick' });
    a.hit({ head: [-5, 0, 0] });
    yield 5;
    a.nudge(side, [0, 0, 0, 0, 0, 0], { over: 3 });
    yield* a.hold(12);
  },
  /** Come here: the fingers do it, palm down. */
  *come(a, side, times = 2) {
    a.look('you');
    a.hand(side, a.at('flat', { by: [2, 4, 4] }), { over: 6, how: 'wind' });
    yield 7;
    for (let i = 0; i < times; i++) {
      a.nudge(side, [0, -1, -5, 0, 48, 0], { over: 3, how: 'quick' });
      a.hit({ head: [-4, 0, 0] });
      yield 4;
      a.nudge(side, [0, 1, 1, 0, -8, 0], { over: 3 });
      yield 4;
    }
  },
  /** Slowly. Leave it. Not yet. */
  *wait(a, side) {
    a.look('you');
    a.hand(side, { from: 'chest', at: [13, 0, 30], fingers: [0.05, 1, 0.1], palm: [-0.1, 0, 1], elbow: [0.8, -1, 0], grip: 'flat' }, { over: 5, how: 'quick' });
    a.bend({ chest: [2, 0, 0], head: [2, 0, 0] }, { over: 5 });
    yield 7;
    a.nudge(side, [0, 0, 4, 0, 0, 0], { over: 3, how: 'quick' });
    yield* a.hold(16);
  },
  /** What it costs. */
  *money(a, side) {
    a.look('you');
    a.hand(side, a.at('bunch', { by: [4, 2, 2], palm: [-0.2, 0.95, -0.1], grip: 'bunch' }), { over: 6, how: 'wind' });
    a.mien({ brows: [0.1, 0.9] }, { over: 4 });
    yield 7;
    for (let i = 0; i < 6; i++) {
      a.curl(side, i % 2 === 0 ? [10, 8, -12, -8, -10, -8, 0, 0, 0] : [-6, -6, 8, 8, 8, 8, 0, 0, 0], { over: 1.6 });
      yield 2;
    }
    a.curl(side, [0, 0, 0, 0, 0, 0, 0, 0, 0]);
    yield* a.hold(8);
  },
  /** Two raps on the wing: look here. */
  *rap(a, side) {
    a.look('you');
    yield 5;
    yield* raps_on_it(a, side);
    a.look('you');
    yield* a.hold(8);
  },
} as const satisfies Readonly<Record<string, Sign>>;
export type SignName = keyof typeof SIGNS;
export const SIGN_NAMES = Object.keys(SIGNS) as SignName[];

const signs: Clip = clip(['hands', 'eyes', 'body'], function* (a, { how = 'key', side = a.right, times }) {
  // Whoever needs his hands because nobody hears him makes it big, whatever he is like otherwise.
  a.grows(1.7);
  const sign = (SIGNS as Readonly<Record<string, Sign>>)[how] ?? SIGNS.key;
  yield* sign(a, side, times ?? 2);
  a.calm(8);
  yield 8;
});

export const SIGNING = { signs } as const satisfies Readonly<Record<string, Clip>>;
