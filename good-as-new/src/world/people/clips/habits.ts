/**
 * What the three do when nobody asks them for anything, and what anybody does. A habit has a reason,
 * a middle and an end: it goes somewhere, finds something out, and leaves him a little different.
 * Which one comes when is decided in `waiting.ts`.
 */
import { Vector3 } from 'three';
import { ease, flat, yawOf } from '../puppet-moves.ts';
import { POSES } from '../puppet-poses.ts';
import type { Side } from '../puppet-rig.ts';
import { ALL, clip } from './actor.ts';
import type { Actor, Clip, Script } from './actor.ts';
import { ACROSS, besides, breath, fetches_tea, other, seatOf, sip, stands_tea, to } from './basics.ts';
import type { Nudge } from './frame.ts';
import { puts_on, takes_off } from './hat.ts';
import { raps_on_it } from './signs.ts';
import { FOLDED } from './spots.ts';

const HANDS = ['hands', 'eyes', 'face'] as const;
const still: Nudge = [0, 0, 0, 0, 0, 0];

/** Goes somewhere, does something there and comes back to where he was waiting. */
function* there_and_back(a: Actor, at: Vector3, yaw: number, what: Script): Script {
  const { root, yaw: before } = a.puppet.moves;
  const home = root.clone();
  // Nobody holds himself the same way twice, on the way there or back.
  const goes = () => a.bend({ waist: [a.between(-4, 2), 0, a.between(-3, 3)], chest: [a.between(-6, 3), a.between(-5, 5), 0], shoulders: [a.between(-0.5, 1.5), a.between(-0.5, 1.5), a.between(-1, 1)] }, { over: 7 });
  a.look(at.clone().setY(1.2));
  goes();
  yield a.between(2, 5);
  yield* a.walk(at, yaw);
  yield* what;
  a.calm(8);
  goes();
  a.look(a.pick(['ahead', 'floor', 'street']));
  yield a.between(3, 7);
  yield* a.walk(home, before);
}

// ---- Hayri

/** Lifted a little, so that he can see what he is doing. */
const AT_THE_HAT = { r: { ...POSES.brim.r, at: [15.2, 16, 10] }, l: { ...POSES.brim.l, at: [15.2, 16, 10] } } as const;

/**
 * The hat goes round through his hands, a hand's breadth at a time: the left one lets go, feels its
 * way up the brim and pulls it down through the right one. Until he notices that you are looking.
 */
const hat_brim: Clip = clip(HANDS, function* (a, { times }) {
  if (a.has('hat') !== 'r') return;
  for (const side of ['r', 'l'] as const) a.hand(side, AT_THE_HAT[side], { over: 8 });
  a.look('hat');
  a.bend({ neck: [-3, 0, 0], head: [-4, 0, 2] }, { over: 9 });
  yield 9;
  const most = times ?? a.pick([3, 4]);
  for (let i = 0; i < most; i++) {
    const last = i === most - 1;
    if (i === 1 && !last) a.look('car.bonnet');
    if (last) a.look('hat');
    yield* feeds(a, i === 0 ? 38 : a.between(46, 64), last);
    yield a.between(2, 7);
  }
  a.bend({ neck: [0, 0, 0], head: [0, 0, 0] }, { over: 8 });
  yield 4;
});

/** One hand's breadth of it. `caught`: in the middle of it he looks up at you, and the hat stands still. */
function* feeds(a: Actor, wide: number, caught: boolean): Script {
  const { things, palms, puppet } = a.stage;
  const hat = things.round('hat');
  if (hat === null) return;
  // Where the left hand has it, as an angle on the brim: nought is here, and up is more.
  const reach = puppet.localToWorld(palms.l.now()).sub(hat.middle);
  const deep = reach.dot(hat.axis);
  reach.projectOnPlane(hat.axis);
  const [long, sign] = [reach.length(), Math.sign(reach.clone().cross(new Vector3(0, 1, 0)).dot(hat.axis))];
  let [up, off] = [wide, 0.075];
  const on = (): Vector3 => {
    const now = things.round('hat') ?? hat;
    const from = reach.clone().projectOnPlane(now.axis).setLength(long);
    return from.applyAxisAngle(now.axis, (sign * up * Math.PI) / 180).setLength(long + off).addScaledVector(now.axis, deep).add(now.middle);
  };
  a.hand('l', { on, fingers: [-0.7, -0.35, 0.5], palm: [-0.8, -0.5, -0.25], elbow: [0.8, -0.5, -0.6], grip: 'open' }, { over: 4, arc: 0.06 });
  a.hit({ shoulders: [0, 1.4, 0.4] }, { long: 1.6 });
  yield 4;
  off = 0;
  a.grip('l', 'brim', { over: 1.5 });
  yield 2;
  const steps = Math.round(wide / 8);
  for (let i = 1; i <= steps; i++) {
    if (caught && i === Math.ceil(steps / 2)) {
      a.look('you');
      a.mien({ brows: [0.7, 0.8], lids: [0.15, 0.15] }, { over: 3 });
      a.bend({ neck: [1, 0, 0], head: [5, 0, 3] }, { over: 4, lead: 'head' });
      yield 17;
      a.mien({ brows: [0.2, 0.3], lids: [-0.3, -0.3] }, { over: 5 });
      a.look('floor');
      a.bend({ neck: [-3, 0, 0], head: [-5, 0, 0] }, { over: 7 });
      yield 6;
    }
    const s = ease(i / steps) - ease((i - 1) / steps);
    up -= wide * s;
    things.spin('hat', -sign * wide * s);
    a.nudge('r', [0, 1.6 * Math.sin((Math.PI * i) / steps), 0, 9 * Math.sin((Math.PI * i) / steps), 0, 0], { over: 1 });
    yield 1;
  }
  a.nudge('r', still, { over: 2 });
  a.hand('l', AT_THE_HAT.l, { over: 3, arc: 0 });
}

/** There is dust on it. There is always dust on it here. */
const hat_dust: Clip = clip(HANDS, function* (a) {
  a.hand('r', a.at('lifted', { by: [2, 3, 3], fingers: [-0.5, 0.35, 0.8], palm: [-0.6, 0.7, -0.4], grip: 'hold' }), { over: 9 });
  a.look('hand r');
  a.mien({ knit: [0.4, 0.4], lids: [-0.35, -0.35] }, { over: 5 });
  yield 11;
  a.mouth('round');
  a.bend({ neck: [-4, 0, 0], head: [-5, 0, 0], chest: [3, 0, 0] }, { over: 4 });
  yield 4;
  a.mien({ cheeks: [0.7, 0.7] }, { over: 2 });
  a.hit({ head: [-5, 0, 0], chest: [-3, 0, 0] }, { long: 2 });
  yield 5;
  a.mouth(null);
  a.mien({ cheeks: [0, 0] });
  // What doesn't go by breath goes by hand: three strokes, always the same way.
  a.hand('l', { on: () => a.where('hat').add(new Vector3(0, 0.03, 0)), fingers: [-0.8, 0, 0.6], palm: [0, -1, 0], elbow: [0.8, -0.8, 0], grip: 'flat' }, { over: 7 });
  yield 7;
  for (let i = 0; i < 3; i++) {
    a.nudge('l', [6, 1, -3, 0, 0, -14], { over: 3, how: 'quick' });
    yield 3;
    a.nudge('l', [-3, 4, 2, 0, 0, 8], { over: 3 });
    yield 3.4;
  }
  a.nudge('l', still);
  a.nudge('r', [0, 0, 0, 26, 0, 0], { over: 5 });
  a.hand('l', null, { over: 8 });
  yield* a.hold(10);
  a.mien({ knit: [0, 0], lids: [0, 0], brows: [0.3, 0.3] }, { over: 5 });
  yield 5;
});

/** Date, time, weather. The time comes from the wall, the weather from the door. */
const notebook: Clip = clip(ALL, function* (a) {
  yield* puts_on(a);
  a.look('hand r');
  a.hand('r', 'breast_pocket', { over: 8 });
  yield 9;
  a.nudge('r', [0, -2, 0, 0, 0, 0], { over: 2 });
  yield 3;
  a.take('notebook', 'r');
  a.nudge('r', still);
  a.hand('r', a.at('book', { by: [2, 4, 1], grip: 'hold' }), { over: 7 });
  yield 6;
  a.take('notebook', 'l');
  a.hand('l', 'book', { over: 6 });
  a.hand('r', 'behind_ear', { over: 6 });
  yield 7;
  a.take('pencil', 'r');
  // The point is licked, as it was done when this was an ink pencil.
  a.hand('r', a.at('mouth', { by: [1.5, 0.5, 1.5] }), { over: 5 });
  a.mouth('small');
  yield 6;
  a.hit({ head: [-3, 0, 0] });
  yield 3;
  a.mouth(null);
  a.hand('r', 'pencil', { over: 5 });
  a.look(a.knows('clock') ? 'clock' : 'street');
  a.bend({ head: [2, 0, 3] }, { over: 5 });
  yield 11;
  for (let line = 0; line < 3; line++) {
    a.look('hand l');
    a.bend({ neck: [-6, 0, 0], head: [-6, 0, 3] }, { over: 5 });
    a.mien({ lids: [-0.25, -0.25], knit: [0.25, 0.25] }, { over: 4 });
    yield 4;
    for (let i = 0; i < 7; i++) {
      a.nudge('r', [-2.4 + i * 0.75, i % 2 === 0 ? 0.6 : -0.4, -line * 0.5, 0, i % 2 === 0 ? 3 : -3, 0], { over: 1.4, how: 'quick' });
      yield 1.6;
    }
    a.look((['street', 'car.bonnet', 'hand l'] as const)[line] ?? 'hand l');
    a.bend({ neck: [0, 0, 0], head: [2, 0, -4] }, { over: 6 });
    a.mien({ lids: [0, 0], knit: [0, 0] }, { over: 4 });
    yield 9 + a.between(0, 6);
  }
  // One full stop. It matters.
  a.nudge('r', [2, -1.2, 0, 0, 4, 0], { over: 1, how: 'quick' });
  a.hit({ head: [-4, 0, 0] });
  yield 4;
  a.nudge('r', still);
  a.hand('r', 'behind_ear', { over: 6 });
  yield 7;
  a.put('pencil');
  a.hand('r', a.at('book', { by: [2, 4, 1], grip: 'hold' }), { over: 6 });
  yield 6;
  a.take('notebook', 'r');
  a.hand('r', 'breast_pocket', { over: 6 });
  yield 7;
  a.wear('notebook');
  a.nudge('r', [0, 1.4, 0, 0, 0, 0], { over: 2 });
  yield 2;
  a.nudge('r', [0, -0.6, 0, 0, 0, 0], { over: 2 });
  yield 4;
  yield* takes_off(a);
});

/** New laces in old shoes. They hold. He looks all the same. */
const laces: Clip = clip(ALL, function* (a) {
  yield* puts_on(a);
  a.look('feet');
  a.bend({ neck: [-6, 0, 0], head: [-6, 0, 0] }, { over: 5 });
  a.foot('r', { front: 7, heel: -4 }, { over: 6 });
  yield 13;
  a.foot('r', { front: 7, yaw: 14 }, { over: 4, high: 1 });
  yield 8;
  a.mien({ knit: [0.4, 0.2], brows: [-0.2, 0.3] }, { over: 4 });
  yield 5;
  a.foot('l', { front: -22, heel: 36 }, { over: 7 });
  yield 8;
  a.weight('r', { over: 4 });
  a.bend({ shift: [2, -44, 4], hips: [-26, 0, 0], waist: [-22, 0, a.between(-7, 1)], chest: [-16, a.between(-4, 4), a.between(-7, 0)], neck: [-4, 0, 0], head: [-4, 0, a.between(-6, 6)], heels: [6, 14] }, { over: 13, how: 'heavy', exact: true });
  const shoe = (by: number) => () => {
    const { feet, yaw } = a.puppet.moves;
    return feet.r.at.clone().add(flat(yaw, by, -0.05)).setY(feet.r.at.y + 0.1);
  };
  a.hand('r', { on: shoe(0.05), fingers: [-0.5, -0.6, 0.6], palm: [-0.8, -0.3, 0], elbow: [0.9, 0, -0.2], grip: 'pinch' }, { over: 12 });
  a.hand('l', { on: shoe(-0.05), fingers: [-0.5, -0.6, 0.6], palm: [-0.8, -0.3, 0], elbow: [0.9, 0, -0.2], grip: 'pinch' }, { over: 13 });
  yield 15;
  for (const [out, up] of [[3, 3], [-4, 1], [6, 6], [0, 0]] as const) {
    a.nudge('r', [out + a.between(-1, 1), up + a.between(0, 2), 0, 0, 0, 0], { over: 3, how: 'quick' });
    a.nudge('l', [out + a.between(-1, 1), up + a.between(0, 2), 0, 0, 0, 0], { over: 3, how: 'quick' });
    yield a.between(3.6, 5.6);
  }
  a.hit({ shoulders: [1, 1, 0], head: [-3, 0, 0] });
  yield 4;
  a.nudge('r', still);
  a.look('left');
  a.hand('r', 'knee', { over: 7 });
  yield 8;
  a.mouth('pressed');
  a.mien({ brows: [-0.4, -0.4], knit: [0.4, 0.4] }, { over: 4 });
  a.bend({ shift: [0, 0, 0], hips: [-4, 0, 0], waist: [-10, 0, 0], chest: [-8, 0, 0], heels: [0, 0] }, { over: 15, how: 'heavy', exact: true });
  yield 13;
  a.foot('l', {}, { over: 7 });
  a.mouth(null);
  a.look('feet');
  yield 10;
  a.foot('r', {}, { over: 6, high: 3 });
  a.bend({ hips: [0, 0, 0], waist: [2, 0, 0], chest: [3, 0, 0] }, { over: 8 });
  a.mien({ brows: [0.3, 0.3], knit: [-0.2, -0.2] }, { over: 5 });
  yield 10;
  yield* takes_off(a);
});

/** The leaf is of yesterday. Somebody has to do it. He looks round first whether anybody sees that he does. */
const calendar: Clip = clip(ALL, function* (a) {
  const leaf = a.where('calendar');
  const at = leaf.clone().setY(0).add(new Vector3(-0.22, 0, 0.52));
  yield* there_and_back(a, at, yawOf(leaf.clone().sub(at).setY(0)), reads(a, leaf));
});
function* reads(a: Actor, leaf: Vector3): Script {
  const side = a.right;
  a.look(() => leaf);
  a.bend({ waist: [-3, 0, 0], chest: [-3, 0, 0], neck: [-5, 0, 0], head: [4, 0, 5] }, { over: 8 });
  a.mien({ knit: [0.3, 0.3], lids: [-0.3, -0.3] }, { over: 5 });
  yield* a.hold(20);
  // That can't be right. Not yesterday: Wednesday.
  a.hit({ head: [5, 0, 0], brows: [0.8, 0.8], lids: [0.5, 0.5] }, { long: 2.4 });
  yield 8;
  a.hand(side, { on: leaf.clone().add(new Vector3(0, 0.03, 0.03)), fingers: [-0.1, 0.8, 0.5], palm: [0, -0.2, 1], elbow: [0.7, -1, 0], grip: 'point' }, { over: 8 });
  yield 9;
  a.nudge(side, [3, -3, 0, 0, 0, 0], { over: 5 });
  yield 8;
  a.nudge(side, still);
  a.look('right');
  a.bend({ chest: [0, -10, 0], head: [2, -8, 0] }, { over: 7, lead: 'head' });
  yield 11;
  a.look('you');
  a.bend({ chest: [0, 6, 0], head: [2, 4, 0] }, { over: 7, lead: 'head' });
  yield 10;
  a.bend({ chest: [-3, 0, 0], head: [0, 0, 3] }, { over: 6 });
  a.look(() => leaf);
  a.grip(side, 'pinch', { over: 3 });
  yield 6;
  // Off, along the edge, so that it doesn't make a noise.
  a.nudge(side, [2, -4, -1, 0, 10, 12], { over: 5, how: 'drift' });
  yield 6;
  a.nudge(side, [5, -9, -5, 0, 0, 20], { over: 3, how: 'quick' });
  a.take('notes', side);
  a.tell('leaf', 1);
  yield 5;
  a.nudge(side, still, { over: 5 });
  a.hand(side, 'before_belly', { over: 7 });
  a.look(`hand ${side}`);
  yield 9;
  a.look(() => leaf);
  a.bend({ waist: [2, 0, 0], chest: [3, 0, 0], neck: [0, 0, 0], head: [3, 0, 0] }, { over: 8 });
  a.mien({ knit: [-0.2, -0.2], brows: [0.5, 0.5], lids: [0, 0], cheeks: [0.3, 0.3] }, { over: 6 });
  yield 12;
  a.hit({ head: [-7, 0, 0] }, { long: 1.8 });
  // One doesn't throw away a day. It goes into the pocket.
  a.hand(side, 'pocket', { over: 8 });
  yield 9;
  a.put('notes');
  yield 3;
}

/** The clock on the wall, the watch on his wrist. One of them is wrong, and it has never been his. */
const compares: Clip = clip(HANDS, function* (a) {
  a.look(a.knows('clock') ? 'clock' : 'sky');
  a.bend({ neck: [3, 0, 0], head: [4, 0, 4] }, { over: 7, lead: 'head' });
  a.mien({ lids: [-0.3, -0.3], knit: [0.2, 0.2] }, { over: 5 });
  yield* a.hold(14);
  const side: Side = 'l';
  a.hand(side, 'watch', { over: 7 });
  a.look(`hand ${side}`);
  a.bend({ neck: [-5, 0, 0], head: [-6, 0, 0] }, { over: 7, lead: 'head' });
  yield 10;
  a.nudge(side, [0, 1, -1, 14, 0, 0], { over: 3 });
  yield* a.hold(10);
  a.look(a.knows('clock') ? 'clock' : 'sky');
  a.bend({ neck: [3, 0, 0], head: [4, 0, -4] }, { over: 7, lead: 'head' });
  yield* a.hold(9);
  a.mouth('pressed');
  for (const turn of [9, -9, 6]) {
    a.bend({ head: [2, turn, 0] }, { over: 3, lead: 'all' });
    yield 3.6;
  }
  a.mouth(null);
  a.bend({ head: [0, 0, 0] }, { over: 5 });
  yield 4;
});

/** One wing, one finger, one spot. Then the sleeve. */
const spot: Clip = clip(ALL, function* (a) {
  const wing = a.nearest(['car.edge l', 'car.edge r']);
  const at = beside_car(a, wing, 0.52);
  yield* there_and_back(a, at, yawOf(wing.clone().sub(at).setY(0)), (function* (): Script {
    a.look(() => wing);
    a.bend({ hips: [-8, 0, 0], waist: [-10, 0, 0], chest: [-8, 0, 0], neck: [-4, 0, 0], head: [0, 0, 7] }, { over: 9 });
    a.mien({ lids: [-0.3, -0.3], knit: [0.4, 0.4] }, { over: 5 });
    yield 12;
      const side = a.right;
    a.hand(side, { on: wing, fingers: [-0.2, -0.08, 1], palm: [-0.2, -1, 0], elbow: [0.9, -0.3, 0], grip: 'point' }, { over: 8 });
    yield 9;
    a.nudge(side, [3, 0, 0, 0, 0, 0], { over: 5, how: 'drift' });
    yield 6;
    a.nudge(side, still);
    a.hand(side, a.at('lifted', { grip: 'pinch' }), { over: 6 });
    a.look(`hand ${side}`);
    yield 9;
    a.curl(side, [8, 6, -8, -6, 0, 0, 0, 0, 0], { over: 2 });
    yield 3;
    a.curl(side, [0, 0, 0, 0, 0, 0, 0, 0, 0], { over: 2 });
    yield 3;
    a.hand(side, { on: wing, fingers: [-0.6, -0.1, 0.8], palm: [0, -1, 0], elbow: [0.9, 0, 0], grip: 'fist' }, { over: 6 });
    a.look(() => wing);
    yield 7;
    // No two spots are as big, or come off as willingly.
    const [round, wide, long] = [a.pick([1, -1]), a.between(2, 4), a.between(1.3, 3.4)];
    for (let i = 0, times = a.pick([7, 9, 12, 14]); i < times; i++) {
      const t = (i / 4.5) * Math.PI * 2 * round;
      a.nudge(side, [Math.cos(t) * wide, 0, Math.sin(t) * long, 0, 0, 0], { over: 1.5, how: 'drift' });
      yield 1.6;
    }
    a.nudge(side, still);
    a.bend({ hips: [2, 0, 0], waist: [0, 0, 0], chest: [2, 0, 0], neck: [0, 0, 0], head: [-2, 0, -9] }, { over: 9 });
    a.hand(side, null, { over: 8 });
    yield 14;
    a.glance('you', 9);
    yield 6;
    })());
});

/** It sits a little crooked. It doesn't, but it might. */
const bow_tie: Clip = clip(HANDS, function* (a) {
  const side = a.right;
  a.hand(side, a.at('throat', { by: [0.5, -2.5, 0.5], grip: 'pinch' }), { over: 7 });
  a.bend({ neck: [4, 0, 0], head: [7, 0, 0], chest: [3, 0, 0] }, { over: 7 });
  a.look('nothing');
  yield 9;
  a.nudge(side, [0.8, 0, 0, 16, 0, 0], { over: 2 });
  yield 4;
  a.nudge(side, [-0.5, 0, 0, -12, 0, 0], { over: 2 });
  yield 4;
  a.nudge(side, [0, 0, 0, 3, 0, 0], { over: 2 });
  yield 5;
  // Thirty-one years in front of a class: one clears one's throat, and then one says nothing after all.
  a.mouth('pressed');
  a.hit({ head: [-4, 0, 0], jaw: [2], chest: [-2, 0, 0] }, { long: 1.2 });
  yield 5;
  a.mouth(null);
  a.look('you');
  a.mien({ brows: [0.5, 0.5] }, { over: 4 });
  yield 9;
  a.look('floor');
  a.mien({ brows: [0, 0] }, { over: 5 });
});

/** Up on his toes, down on his heels: break duty in the school yard. */
const heels: Clip = clip(['body', 'eyes'], function* (a) {
  a.weight('both', { over: 6 });
  a.look(a.pick(['street', 'roof', 'car.bonnet']));
  yield 5;
  for (let i = 0; i < a.pick([2, 3]); i++) {
    a.bend({ heels: [25, 25], shift: [0, 5, 2.5], chest: [4, 0, 0], neck: [2, 0, 0], head: [2, 0, 0] }, { over: 6, exact: true });
    a.mien({ brows: [0.4, 0.4] }, { over: 5 });
    yield 7 + a.between(0, 5);
    a.bend({ heels: [0, 0], shift: [0, 0, 0], chest: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0] }, { over: 3, how: 'drop' });
    a.mien({ brows: [0, 0] }, { over: 3 });
    a.hit({ head: [-2, 0, 0], cheeks: [0.2, 0.2] }, { at: 3 });
    yield 7 + a.between(0, 9);
  }
});

/** Water has drawn a coast on the ceiling. He knows it. */
const map: Clip = clip(HANDS, function* (a) {
  const side = a.right;
  const stain = besides(a, 1.7, 0.4).setY(3.7);
  const along = (x: number, z: number) => () => stain.clone().add(new Vector3(x, 0, z));
  a.look(along(0, 0));
  a.bend({ waist: [3, 0, 0], chest: [5, 0, 0], neck: [6, 0, 0], head: [5, 0, 5] }, { over: 10, lead: 'head' });
  a.mien({ brows: [0.4, 0.5], lids: [-0.1, -0.1] }, { over: 6 });
  a.mouth('small');
  yield* a.hold(18);
  // Out past the shoulder and then up, at arm's length: a finger that goes by his lips would only be wet.
  a.hand(side, { from: 'chest', at: [34, 8, 20], fingers: [0.5, 0.6, 0.6], palm: [-0.5, -0.4, 0.7], elbow: [0.8, -1, 0], grip: 'point' }, { over: 5, arc: 0.02 });
  yield 5;
  a.hand(side, { from: 'chest', at: [30, 52, 16], fingers: [0.05, 0.95, 0.3], palm: [-0.4, -0.2, 0.9], elbow: [1, -0.3, 0], grip: 'point' }, { over: 6, arc: 0.02 });
  a.bend({ shoulders: side === 'r' ? [4, 0, 0] : [0, 4, 0] }, { over: 6 });
  yield 7;
  for (const [x, z, out, up] of [[-0.3, 0.1, -6, 2], [-0.1, 0.35, -3, -4], [0.25, 0.2, 5, -5], [0.4, -0.2, 9, 1]] as const) {
    a.look(along(x, z));
    a.nudge(side, [out, up, 0, 0, 0, 0], { over: 6, how: 'drift' });
    a.mouth(a.pick(['small', 'closed', 'round']));
    yield 7;
  }
  a.nudge(side, [9, 1, 5, 0, 6, 0], { over: 2, how: 'quick' });
  a.hit({ head: [-4, 0, 0], brows: [0.5, 0.5] }, { long: 1.6 });
  yield 5;
  a.mouth('half');
  a.mien({ cheeks: [0.3, 0.4] }, { over: 5 });
  yield 9;
  a.mouth(null);
});

// ---- Fikret

/** A handful out of the pocket into the other palm. One is chosen, cracked, and the shell goes where shells go. */
const seeds: Clip = clip(HANDS, function* (a) {
  const [side, cup] = [a.right, a.left];
  a.look(a.pick(['street', 'car.bonnet', 'you']));
  a.hand(side, 'pocket', { over: 6 });
  yield 8;
  a.nudge(side, [0, -1.5, 0, 12, 0, 0], { over: 2 });
  yield 3;
  a.nudge(side, still);
  a.hand(cup, { from: 'chest', at: [2, -19, 23], fingers: [-0.8, 0.05, 0.6], palm: [-0.05, 1, 0.1], elbow: [0.7, -1, -0.5], grip: 'cup' }, { over: 8 });
  const heap = (up: number) => (): Vector3 => a.where(`hand ${cup}`).add(new Vector3(0, up, 0));
  const over_it = (up: number, grip: 'fist' | 'pinch') => ({ on: heap(up), fingers: [-0.75, -0.6, 0.3], palm: [-0.45, -0.6, -0.65], elbow: [1, -0.1, -0.2], grip } as const);
  a.hand(side, over_it(0.13, 'fist'), { over: 8, at: 1, how: 'wind' });
  a.look(`hand ${cup}`);
  a.bend({ neck: [-4, 0, 0], head: [-6, 0, 0] }, { over: 7 });
  yield 11;
  a.grip(side, 'soft', { over: 2 });
  a.nudge(side, [0, -1.5, 0, 20, 0, 0], { over: 2 });
  yield 1;
  a.take('seeds', cup);
  yield 3;
  a.nudge(side, still);
  const most = a.pick([2, 3]);
  for (let i = 0; i < most; i++) {
    // Not that one. That one.
    a.look(`hand ${cup}`);
    a.hand(side, over_it(0.075, 'pinch'), { over: 5 });
    a.bend({ neck: [-4, 0, 0], head: [-7, to(cup) * 5, 0] }, { over: 5 });
    yield 6;
    for (const out of i === 0 ? [2.2, -1.6] : [1.6]) {
      a.nudge(side, [out, 1, 0, 0, 0, 0], { over: 2 });
      a.nudge(side, [out, -1, 0, 0, 0, 0], { over: 1.5, at: 2 });
      yield 4;
    }
    a.take('seed', side);
    a.nudge(side, still);
    a.hand(side, 'mouth', { over: 5, how: 'wind' });
    a.mouth('open');
    a.bend({ neck: [0, 0, 0], head: [5, 0, to(side) * -4] }, { over: 5 });
    a.look(a.pick(['street', 'car.bonnet', 'you']));
    yield 6;
    // Crack: the whole head bites, and one eye with it.
    a.mouth('teeth');
    a.hit({ jaw: [-4], cheeks: [0.8, 0.3], lids: [-0.8, -0.3], head: [-9, 0, to(side) * -9], shoulders: [1.2, 1.2, 0] }, { long: 1.2 });
    a.nudge(side, [3, -9, 4, 0, 0, 0], { over: 2, how: 'quick' });
    a.tell('crack', 1);
    yield 5;
    a.nudge(side, still, { over: 4 });
    const spits = i === most - 1;
    if (spits) a.put('seed');
    a.hand(side, a.at('held', { by: [8, 4, 4], grip: spits ? 'soft' : 'pinch' }), { over: 4, how: 'quick' });
    a.mouth('closed');
    yield 4;
    if (spits) yield* spits_out(a);
    else {
      // The shell flies over his shoulder. The shop has a floor, hasn't it?
      a.hand(side, { from: 'chest', at: [34, 2, 6], fingers: [0.8, 0.5, 0.3], palm: [0.2, -0.3, 0.9], elbow: [0.6, -1, -0.4], grip: 'pinch' }, { over: 3.5, how: 'wind' });
      a.grip(side, 'burst', { over: 1, at: 3 });
      a.bend({ head: [2, 0, to(side) * 5] }, { over: 4 });
      yield 4;
      a.put('seed');
      a.tell('shell', to(side));
      yield 2;
      a.hand(side, a.at('held', { by: [6, 3, 3] }), { over: 7 });
    }
    for (let k = 0; k < 4; k++) {
      a.hit({ jaw: [4], cheeks: [0.4, 0.15] }, { long: 1.2 });
      if (k === 2 && !spits) a.look(`hand ${cup}`);
      yield 3;
    }
    yield a.between(0, 6);
  }
  a.put('seed');
  // What is left goes back: a man like him doesn't throw anything away.
  a.look('street');
  a.mouth(null);
  a.hand(cup, 'pocket', { over: 8 });
  a.grip(cup, 'fist', { over: 3 });
  a.bend({ neck: [0, 0, 0], head: [2, 0, 0] }, { over: 7 });
  yield 8;
  a.put('seeds');
  yield 3;
});

function* spits_out(a: Actor): Script {
  // The tongue does the rest. It is quick, he has had practice.
  for (let k = 0; k < 2; k++) {
    a.hit({ jaw: [3], cheeks: [0.3 * k, 0.3 * (1 - k)] }, { long: 0.9 });
    yield 2.4;
  }
  const aside = a.pick([1, -1]);
  a.bend({ head: [4, aside * 34, 0], neck: [0, aside * 12, 0] }, { over: 3.5, how: 'wind', lead: 'all' });
  a.look(null);
  yield 4;
  a.mouth('small');
  a.hit({ head: [-13, 0, 0], jaw: [2], cheeks: [1, 1] }, { long: 1.1 });
  a.tell('shell', aside);
  yield 3;
  a.mouth('closed');
  a.look(a.pick(['street', 'car.bonnet', 'you']));
  a.bend({ head: [0, 0, 0], neck: [0, 0, 0] }, { over: 5 });
}

/** Out of the collar, through the fingers, back onto the chest where everybody can see it. */
const chain: Clip = clip(HANDS, function* (a) {
  const side = a.right;
  a.hand(side, a.at('throat', { by: [1, -3, 1], grip: 'pinch' }), { over: 6, how: 'wind' });
  a.bend({ neck: [2, 0, 0], head: [6, to(side) * 10, to(side) * -6] }, { over: 7 });
  a.look('street');
  yield 8;
  for (const [out, up] of [[4, 1], [-3, -2], [4, -3]] as const) {
    a.nudge(side, [out, up, 1.2, 0, 0, 0], { over: 5, how: 'drift' });
    yield 6;
  }
  a.nudge(side, [1, -5, 5, 0, 0, 0], { over: 4 });
  yield 5;
  a.grip(side, 'open', { over: 1 });
  a.hit({ chest: [4, 0, 0] }, { long: 1.6 });
  yield 3;
  a.nudge(side, [0, -4, -1, 0, 20, 0], { over: 3 });
  a.hand(side, a.at('heart', { by: [0, -1, 0] }), { over: 3 });
  yield 3;
  a.nudge(side, still);
  a.hit({ hand_r: side === 'r' ? [0, 0, 3, 0, 0, 0] : [...still], hand_l: side === 'l' ? [0, 0, 3, 0, 0, 0] : [...still] });
  yield 6;
});

/** What time is it? There is no watch. There hasn't been one since a game of cards in March. */
const no_watch: Clip = clip(HANDS, function* (a) {
  // Watches are worn on the left, whichever hand somebody works with. The other wrist has the bracelet.
  const [wrist, rubs] = ['l', 'r'] as const;
  a.hand(wrist, a.at('watch', { by: [-9, 3, 4] }), { over: 5, how: 'wind' });
  a.look(`hand ${wrist}`);
  a.bend({ shoulders: [0, 2, 0], neck: [-4, 0, 0], head: [-4, 0, 0] }, { over: 5 });
  yield 9;
  a.nudge(wrist, [0, 1, 0, 24, 0, 0], { over: 3 });
  yield 6;
  a.mien({ brows: [0.6, 0.2], lids: [0.1, 0.1] }, { over: 3 });
  yield 5;
  // One finger on the bare place, twice: here it was.
  a.hand(rubs, { on: () => a.where(`hand ${wrist}`).add(flat(a.puppet.moves.yaw, to(rubs) * -0.025, -0.02)).add(new Vector3(0, 0.1, 0)), fingers: [-0.75, -0.55, 0.35], palm: [-0.5, -0.8, 0], elbow: [0.7, -1, -0.3], grip: 'point' }, { over: 6, arc: 0.03 });
  yield 7;
  for (let i = 0; i < 2; i++) {
    a.nudge(rubs, [0, 3, 0, 0, -14, 0], { over: 2 });
    yield 2;
    a.nudge(rubs, [0, 0, 0, 0, 6, 0], { over: 1, how: 'quick' });
    a.hit({ hand_l: [0, -1, 0, 0, 0, 0], head: [-3, 0, 0] });
    yield 3;
  }
  a.nudge(rubs, still);
  a.hand(rubs, null, { over: 8 });
  a.look('sky');
  a.mouth('pressed');
  a.bend({ neck: [2, 0, 0], head: [4, 0, to(rubs) * 7] }, { over: 6 });
  yield 10;
  // So it's late. Whose fault is that? The arm has nothing to do up there any more, and falls.
  a.look('you');
  a.mouth(null);
  a.hand(wrist, null, { over: 5, how: 'drop' });
  a.mien({ brows: [0.1, 0.9] }, { over: 4 });
  yield 4;
  a.hit({ shoulders: [3, 3, 0], head: [4, 0, to(rubs) * 6] }, { long: 2 });
  a.bend({ shoulders: [0, 0, 0], neck: [0, 0, 0], head: [2, 0, to(rubs) * 4] }, { over: 5 });
  yield* a.hold(10);
});

/** The left one hangs out of the window all summer. He holds them side by side to see how the year is going. */
const two_arms: Clip = clip(HANDS, function* (a) {
  yield* puts_on(a);
  const out = { from: 'waist', at: [4, 13, 29], fingers: [-0.08, 0.12, 1], palm: [0, -1, 0], elbow: [0.5, -1, -0.3], grip: 'flat' } as const;
  a.hand('both', out, { over: 8, how: 'wind' });
  a.look('hands');
  a.bend({ neck: [-5, 0, 0], head: [-5, 0, 0] }, { over: 8 });
  yield 11;
  a.look('hand l');
  a.nudge('l', [0, 1.5, 0, 0, 0, 0], { over: 4 });
  a.bend({ head: [-4, 0, 8] }, { over: 5 });
  yield 8;
  a.look('hand r');
  a.nudge('l', still, { over: 4 });
  a.nudge('r', [0, 1.5, 0, 0, 0, 0], { over: 4 });
  a.bend({ head: [-4, 0, -8] }, { over: 5 });
  yield 9;
  a.nudge('r', [0, 0, 0, 85, 0, 0], { over: 5 });
  a.nudge('l', [0, 0, 0, 85, 0, 0], { over: 5.6 });
  yield 9;
  a.look('hands');
  a.mouth('half');
  a.mien({ cheeks: [0.2, 0.8], brows: [0.4, 0.6] }, { over: 4 });
  yield* a.hold(8);
  a.nudge('r', still, { over: 4 });
  a.nudge('l', still, { over: 4 });
  a.glance('you', 8);
  yield 6;
  a.mouth(null);
});

/** Everything goes up, the shirt too, and it lasts as long as it lasts. */
const stretches: Clip = clip(ALL, function* (a) {
  yield* puts_on(a);
  a.bend({ waist: [-4, 0, 0], chest: [-6, 0, 0], shoulders: [-1, -1, 1] }, { over: 6 });
  a.look('sky');
  yield 5;
  a.hand('both', { from: 'head', at: [13, 21, -4], fingers: [-0.5, 0.8, -0.2], palm: [-0.3, 0.1, 0.9], elbow: [1, 0.5, 0.1], grip: 'fist' }, { over: 12, how: 'soft', arc: 0.2 });
  a.bend({ hips: [5, 0, 0], waist: [7, 0, 3], chest: [10, 0, 3], neck: [3, 0, 0], head: [9, 0, 5], shoulders: [5, 5, -1], heels: [9, 9] }, { over: 14 });
  a.mouth('round');
  a.mien({ lids: [-0.95, -0.95], brows: [0.7, 0.7], cheeks: [0.4, 0.4], jaw: [6] }, { over: 10 });
  yield 15;
  for (let i = 0; i < 4; i++) {
    a.hit({ chest: [1.5, i % 2 === 0 ? 2 : -2, i % 2 === 0 ? 3 : -3], hand_r: [1, 2, 0, 0, 0, 0], hand_l: [1, 2, 0, 0, 0, 0] });
    yield 2;
  }
  a.hand('both', { from: 'side', at: [9, -2, 4], fingers: [0.2, -1, 0.1], palm: [-1, 0, 0], elbow: [0.7, 0, -1], grip: 'open' }, { over: 5, how: 'drop', arc: 0.3 });
  a.bend({ hips: [0, 0, 0], waist: [-3, 0, 0], chest: [-6, 0, 0], neck: [-2, 0, 0], head: [-4, 0, 0], shoulders: [-2, -2, 0.6], heels: [0, 0] }, { over: 6, how: 'drop' });
  yield 6;
  a.mouth('small');
  a.mien({ jaw: [0], lids: [-0.4, -0.4], brows: [0, 0], cheeks: [0, 0] }, { over: 6 });
  for (let i = 0; i < 3; i++) {
    a.hit({ jaw: [3], cheeks: [0.2, 0.2] });
    yield 3;
  }
  a.mouth(null);
});

const WHEELS = ['car.wheel fl', 'car.wheel fr', 'car.wheel rl', 'car.wheel rr'] as const;

/** A kick against a front wheel, and another one that stays there: a foot on the tyre, and a look that says how much air is in it. It tells nobody anything, but it has to be done. */
const tyre: Clip = clip(ALL, function* (a) {
  const wheel = a.nearest(WHEELS);
  const at = beside_car(a, wheel, 0.42);
  const goes = wheel.clone().sub(at).setY(0).normalize();
  const yaw = yawOf(goes);
  yield* there_and_back(a, at, yaw, (function* (): Script {
    const foot = a.right;
    // The leg that kicks isn't in the middle of him.
    const beside = new Vector3().crossVectors(goes, new Vector3(0, 1, 0)).multiplyScalar(-to(foot) * 0.07);
    /** So many metres before the rubber, and so high. */
    const before = (far: number, high: number): Vector3 => wheel.clone().addScaledVector(goes, -far).add(beside).setY(high);
    const back = (over: number): void => {
      a.plant(foot, before(0.74, 0.07), { over, high: 5, yaw, heel: 42 });
      a.bend({ hips: [2, to(foot) * -9, 0], waist: [-7, 0, 0], chest: [-3, to(foot) * 6, 0], shift: [0, -2, 3] }, { over });
    };
    a.look(() => wheel);
    a.pose('akimbo', { over: 7 });
    a.weight(other(foot), { over: 7 });
    yield 7;
    back(5);
    yield 7;
    a.plant(foot, before(0.225, 0.1), { over: 2, high: 3, yaw, heel: -16 });
    a.bend({ hips: [5, to(foot) * 9, 0], waist: [5, 0, 0], chest: [3, to(foot) * -5, 0], shift: [0, 1, -3] }, { over: 2, how: 'quick' });
    yield 2;
    a.hit({ shift: [0, 1.5, -3], head: [-6, 0, 0], chest: [-3, 0, 0], shoulders: [2, 2, 0], lids: [-0.6, -0.6] });
    a.tell('kick', 1);
    yield 1;
    // Rubber gives it back.
    a.plant(foot, before(0.34, 0.08), { over: 1.6, high: 2, yaw, heel: -6 });
    yield 3;
    a.bend({ head: [2, 0, to(foot) * -9] }, { over: 5 });
    back(4);
    yield 6;
    a.plant(foot, before(0.205, 0.13), { over: 2, high: 3, yaw, heel: -38 });
    a.bend({ hips: [6, to(foot) * 6, 0], waist: [6, 0, 0], chest: [4, 0, 0], shift: [0, 0, -4] }, { over: 2.4, how: 'quick' });
    yield 2;
    a.hit({ shift: [0, 1, 3], head: [-5, 0, 0], chest: [-2, 0, 0] });
    a.tell('kick', 1);
    yield 5;
    // He leans on it twice, listens to that, and knows.
    for (let i = 0; i < 2; i++) {
      a.hit({ shift: [0, 1, 5], waist: [-4, 0, 0], head: [-3, 0, to(foot) * 3] }, { long: 1.8 });
      yield 5;
    }
    a.look('you');
    a.mien({ brows: [-0.1, 0.9], cheeks: [0.2, 0.4] }, { over: 4 });
    a.mouth('pressed');
    yield* a.hold(6);
    a.hit({ head: [-8, 0, 0] }, { long: 1.8 });
    yield* a.hold(12);
    a.mouth(null);
    a.plant(foot, null, { over: 6, high: 3 });
    a.weight('both', { over: 8, at: 3 });
    a.calm(8);
    yield 7;
  })());
});

/** Somebody goes by out there. He knows everybody, and everybody is to know that. */
const greets: Clip = clip(HANDS, function* (a) {
  a.look('street');
  yield 4;
  a.hit({ head: [9, 0, 0], brows: [0.8, 0.8] }, { long: 1.6 });
  yield 4;
  const side = a.right;
  a.hand(side, { from: 'chest', at: [22, 22, 14], fingers: [0.15, 1, 0.15], palm: [-0.1, 0, 1], elbow: [0.9, -0.6, 0], grip: 'open' }, { over: 5, how: 'wind', arc: 0.2 });
  a.bend({ chest: [4, to(side) * 5, to(side) * -4], shoulders: side === 'r' ? [3, 0, 0] : [0, 3, 0], waist: [2, 0, 0] }, { over: 6, how: 'wind' });
  a.mouth('open');
  a.mien({ cheeks: [0.6, 0.7] }, { over: 3 });
  yield 6;
  for (const out of [4, -3, 4, -2]) {
    a.nudge(side, [out, 0, 0, 0, 0, out * 3], { over: 2.4 });
    if (out > 0) a.mouth(a.pick(['wide', 'open']));
    yield 3;
  }
  a.nudge(side, still);
  a.mouth('half');
  a.hand(side, null, { over: 7, how: 'heavy' });
  yield 7;
  // As soon as the other one is past, the face is switched off.
  a.mouth(null);
  a.mien({ cheeks: [0, 0], lids: [-0.3, -0.3] }, { over: 5 });
  a.glance('you', 8);
  yield 8;
});

/** A palm over the hair, from the front to the back, with the glasses in it. */
const hair: Clip = clip(HANDS, function* (a) {
  const side = a.right;
  a.look(a.pick(['car.window', 'car.bonnet', 'left']));
  a.hand(side, a.at('crown', { by: [0, 1, 8] }), { over: 7, how: 'wind' });
  a.bend({ neck: [-3, 0, 0], head: [-5, 0, to(side) * -9] }, { over: 6 });
  yield 8;
  a.hand(side, 'nape', { over: 8 });
  a.bend({ neck: [4, 0, 0], head: [7, 0, to(side) * -4] }, { over: 8 });
  a.mien({ lids: [-0.4, -0.4] }, { over: 5 });
  yield 12;
  for (const x of [1, -1]) {
    a.bend({ head: [6, 0, x * 12], neck: [3, 0, x * 5] }, { over: 6 });
    yield 7;
  }
  a.bend({ head: [0, 0, 0], neck: [0, 0, 0] }, { over: 6 });
});

/** Four fingers on whatever is there: the bonnet, or his belly. */
const drums: Clip = clip(HANDS, function* (a) {
  const side = a.right;
  a.hand(side, a.at('belly', { by: [0, 1, 1], grip: 'soft' }), { over: 7 });
  a.look(a.pick(['street', 'roof', 'car.bonnet']));
  yield 8;
  for (let bar = 0; bar < a.pick([3, 4]); bar++) {
    for (let i = 0; i < 4; i++) {
      a.curl(side, [i === 0 ? -14 : 6, 0, i === 1 ? -14 : 6, 0, i === 2 ? -14 : 6, 0, i === 3 ? -14 : 6, 0, 0], { over: 1, how: 'quick' });
      yield 1.2;
    }
    a.hit({ head: [-4, 0, bar % 2 === 0 ? 5 : -5], waist: [0, 0, bar % 2 === 0 ? 2 : -2] });
    yield 2;
  }
  a.curl(side, [0, 0, 0, 0, 0, 0, 0, 0, 0]);
});

// ---- Sabri

/** He doesn't need a glass for the tea. He needs it for the ring that a bad engine draws in it. */
const tea_watched: Clip = clip(['hands', 'eyes', 'face', 'body'], function* (a) {
  const side = a.right;
  const stood = yield* fetches_tea(a, side);
  a.hand(side, a.at('lifted', { by: [0, 1, 4], grip: 'glass' }), { over: 10 });
  a.look(`hand ${side}`);
  a.bend({ neck: [-4, 0, 0], head: [-4, 0, 3] }, { over: 9 });
  a.mien({ lids: [-0.35, -0.35], brows: [-0.1, 0.2] }, { over: 6 });
  yield* a.hold(26);
  a.glance('car.engine', 10);
  yield 9;
  yield* sip(a, side, false);
  a.look('car.engine');
  yield* a.hold(16);
  yield* stands_tea(a, side, stood);
});

/** His palm on the metal. The eyes close, because they only disturb. */
const palm: Clip = clip(ALL, function* (a) {
  const wing = a.nearest(['car.edge r', 'car.edge l']);
  const at = beside_car(a, wing, 0.5);
  if (a.sits) {
    a.puppet.stand();
    yield* a.still();
  }
  yield* there_and_back(a, at, yawOf(wing.clone().sub(at).setY(0)), feels_metal(a, wing));
});
export function* feels_metal(a: Actor, wing: Vector3): Script {
  const side = a.right;
  a.look(() => wing);
  yield 3;
  a.hand(side, { on: wing.clone().add(new Vector3(0, 0.05, 0)), fingers: [-0.15, 0, 1], palm: [0, -1, 0], elbow: [1, -0.1, -0.2], grip: 'open' }, { over: 12, how: 'heavy' });
  a.bend({ hips: [-5, 0, 0], waist: [-7, 0, 0], chest: [-5, 0, 0], neck: [-4, 0, 0], head: [-3, 0, to(side) * -8] }, { over: 13 });
  yield 14;
  // It hovers for a moment, like over the head of a child, and then it lies there.
  a.nudge(side, [0, -4.5, 0, 0, 0, 0], { over: 6 });
  a.grip(side, 'flat', { over: 6 });
  yield 7;
  a.look('nothing');
  a.mien({ lids: [-0.96, -0.96], knit: [0.2, 0.2], brows: [0.2, 0.2] }, { over: 8 });
  yield* a.hold(30);
  a.bend({ head: [-4, to(side) * -6, to(side) * 6] }, { over: 12 });
  yield* a.hold(22);
  a.mien({ lids: [-0.2, -0.2], knit: [0, 0] }, { over: 6 });
  a.look('you');
  yield* a.hold(14);
  a.hit({ head: [-7, 0, 0] }, { long: 2 });
  yield 6;
}

/** On the floor, beside his chair: what he would say if he could hear himself. */
const chalk: Clip = clip(ALL, function* (a) {
  const side = a.right;
  a.look('hand r');
  a.hand(side, 'pocket', { over: 9 });
  yield 11;
  a.take('chalk', side);
  const [low, spotAt] = [a.sits, besides(a, 0.55, -to(side) * 0.22)];
  a.look(() => spotAt);
  if (!low) {
    a.foot(side, { front: -14, heel: 26 }, { over: 7 });
    yield 7;
  }
  a.bend(low ? { hips: [-12, 0, 0], waist: [-22, 0, -to(side) * 8], chest: [-18, 0, -to(side) * 8], neck: [-4, 0, 0] } : { shift: [0, -38, 0], hips: [-24, 0, 0], waist: [-22, 0, 0], chest: [-16, 0, 0], heels: [8, 8] }, { over: 14, how: 'heavy', exact: true });
  a.hand(side, { on: () => spotAt.clone().setY(0.045), fingers: [-0.25, -0.75, 0.6], palm: [-0.7, -0.4, -0.5], elbow: [0.9, 0, 0], grip: 'pinch' }, { over: 14 });
  a.hand(other(side), low ? ACROSS : 'knee', { over: 9 });
  yield 16;
  for (const [out, front] of [[-3, 5], [-3, -4], [0, 5], [4, 5], [4, -4], [2, 0]] as const) {
    a.nudge(side, [out, 0, front, 0, 0, 0], { over: 3, how: 'heavy' });
    a.tell('chalk', 1);
    yield 5;
  }
  yield 3;
  a.nudge(side, [2, 3, 2, 0, 0, 0], { over: 2 });
  yield 3;
  a.nudge(side, [2, 0, 2, 0, 0, 0], { over: 1, how: 'quick' });
  a.tell('rap', 0.5);
  a.look('you');
  a.mien({ brows: [0.3, 0.5] }, { over: 5 });
  yield* a.hold(14);
  a.nudge(side, still);
  a.look('ahead');
  a.bend({ shift: [0, 0, 0], hips: [0, 0, 0], waist: [0, 0, 0], chest: [0, 0, 0], neck: [0, 0, 0], heels: [0, 0] }, { over: 16, how: 'heavy', exact: true });
  a.hand(side, 'pocket', { over: 12 });
  yield 15;
  a.put('chalk');
  if (!low) a.foot(side, {}, { over: 7 });
  yield 7;
});

/** The moustache, first one side, then the yellow one. */
const moustache: Clip = clip(HANDS, function* (a) {
  const side = a.right;
  a.hand(side, a.at('mouth', { by: [1, 2.5, 0.5], grip: 'pinch' }), { over: 9 });
  a.look(a.pick(['car.engine', 'floor']));
  a.mien({ lids: [-0.25, -0.25] }, { over: 6 });
  yield 11;
  for (const out of [3, 0, 3.4]) {
    a.nudge(side, [out, -1.6, -0.6, 0, 0, out * 4], { over: 6, how: 'drift' });
    yield 7;
  }
  a.nudge(side, still);
  a.hand(side, 'chin', { over: 6 });
  yield* a.hold(20);
});

/** The chin sinks. He wasn't asleep. */
const nods_off: Clip = clip(ALL, function* (a) {
  a.look('floor');
  a.hand('l', FOLDED.l, { over: 11 });
  a.hand('r', FOLDED.r, { over: 12, at: 3 });
  a.mien({ lids: [-0.55, -0.55], brows: [0.2, 0.2] }, { over: 16 });
  a.bend({ waist: [-4, 0, 0], chest: [-6, 0, 0], neck: [-6, 0, 0], head: [-8, 0, 4] }, { over: 26, how: 'drift' });
  yield 26;
  a.mien({ lids: [-1, -1] }, { over: 12 });
  yield 14;
  for (let i = 0; i < a.pick([2, 3, 4]); i++) {
    a.bend({ chest: [-7, 0, 0], neck: [-11 - i, 0, 0], head: [-15 - i * 2, 0, 5 + i] }, { over: 14, how: 'drift' });
    a.mouth('small');
    yield 16;
    a.bend({ chest: [-10, 0, 0] }, { over: 12, how: 'drift' });
    yield 12;
  }
  a.mouth(null);
  a.mien({ lids: [0.25, 0.25], brows: [0.7, 0.7] }, { over: 1.5 });
  a.bend({ chest: [4, 0, 0], neck: [2, 0, 0], head: [6, 0, 0], shoulders: [2, 2, 0] }, { over: 2.5, how: 'flick' });
  a.look('ahead');
  yield 7;
  // Has anybody seen that?
  a.glance('you', 8);
  yield 8;
  a.look('car.engine');
  a.mien({ lids: [-0.2, -0.2], brows: [-0.2, -0.2], knit: [0.3, 0.3] }, { over: 6 });
  a.bend({ chest: [2, 0, 0], neck: [0, 0, 0], head: [2, 0, 0], shoulders: [0, 0, 0] }, { over: 8 });
  yield* a.hold(14);
});

/** Thumb over fingertips: what was that, on the last one? Then he looks at them, all ten. */
const fingers: Clip = clip(HANDS, function* (a) {
  const side = a.right;
  a.hand(side, a.at('before_belly', { by: [0, 3, 2], palm: [-0.2, 0.9, -0.3], fingers: [-0.4, 0.3, 0.85], grip: 'bunch' }), { over: 10 });
  a.look(`hand ${side}`);
  a.bend({ neck: [-5, 0, 0], head: [-5, 0, 4] }, { over: 9 });
  yield 12;
  for (let i = 0; i < 6; i++) {
    a.curl(side, i % 2 === 0 ? [8, 5, 10, 6, 8, 4, 0, 0, 0] : [-8, -4, -4, -4, 2, 0, 0, 0, 0], { over: 3 });
    yield 4;
  }
  a.curl(side, [0, 0, 0, 0, 0, 0, 0, 0, 0]);
  a.grip(side, 'open', { over: 5 });
  yield* a.hold(16);
  a.hand(side, null, { over: 9 });
  a.look('car.engine');
  yield 8;
});

/**
 * You are at a nut, and he turns it with you, in the air before him: one hand holds against it, the
 * other one goes round and back. He doesn't know, until he looks down and sees two hands at work.
 */
const works_along: Clip = clip(HANDS, function* (a) {
  const [side, holds] = [a.right, a.left];
  a.look('car.engine');
  a.hand(holds, { from: 'chest', at: [6, -6, 31], fingers: [-0.45, 0.35, 0.8], palm: [-0.5, 0.75, -0.3], elbow: [0.8, -0.9, -0.3], grip: 'hold' }, { over: 12 });
  a.hand(side, { from: 'chest', at: [9, 5, 31], fingers: [-0.45, 0.2, 0.9], palm: [-0.8, -0.6, 0], elbow: [1, -0.4, -0.2], grip: 'fist' }, { over: 10, at: 2 });
  a.bend({ waist: [-3, 0, 0], neck: [-5, 0, 0], head: [2, 0, 6], chest: [-5, 0, 0] }, { over: 12 });
  a.mien({ lids: [-0.35, -0.35], knit: [0.4, 0.4] }, { over: 10 });
  yield 14;
  const turns = a.pick([3, 4]);
  for (let i = 0; i < turns; i++) {
    // Round as far as a wrist goes, and back for the next one. The last ones are harder.
    const hard = i / (turns - 1);
    const over = 4 + hard * 5;
    a.nudge(side, [-6, -5, 1, 58, 0, 8], { over, how: hard > 0.6 ? 'heavy' : 'soft' });
    a.nudge(holds, [0, 0.8, 0, -8 * hard, 0, 0], { over });
    a.bend({ shoulders: side === 'r' ? [1 + 2 * hard, 0.4, 0.6] : [0.4, 1 + 2 * hard, 0.6], head: [2 - 5 * hard, 0, 6 + 5 * hard] }, { over });
    if (hard === 1) {
      a.mouth('pressed');
      a.mien({ lids: [-0.7, -0.7], knit: [0.8, 0.8], cheeks: [0.5, 0.5] }, { over });
    }
    yield over + 1;
    if (hard === 1) break;
    a.nudge(side, [6, 5, 0, -34, 0, -5], { over: 3 });
    yield a.between(3.5, 5);
  }
  // It sits. He nods to that, and then he sees who has been working here.
  a.mien({ lids: [0, 0], knit: [0, 0], cheeks: [0, 0] }, { over: 3 });
  a.bend({ shoulders: [0, 0, 0], head: [1, 0, 3] }, { over: 4 });
  a.hit({ head: [-7, 0, 0] }, { long: 1.8 });
  yield 9;
  a.look(`hand ${side}`);
  a.bend({ neck: [-8, 0, 0], head: [-8, 0, 0] }, { over: 4, lead: 'head' });
  a.mien({ brows: [0.7, 0.7], lids: [0.3, 0.3] }, { over: 3 });
  a.mouth('small');
  yield 9;
  for (const each of [side, holds]) a.grip(each, 'open', { over: 4 });
  a.nudge(side, [5, -5, 0, 50, 0, 0], { over: 5 });
  a.nudge(holds, [4, 0, 0, -10, 0, 0], { over: 5 });
  yield 7;
  a.look('you');
  a.bend({ neck: [-2, 0, 0], head: [4, 0, 4] }, { over: 4, lead: 'head' });
  yield 8;
  a.mouth('pressed');
  a.nudge(side, still, { over: 4 });
  a.nudge(holds, still, { over: 4 });
  a.look('street');
  a.bend({ waist: [2, 0, 0], neck: [0, 0, 0], head: [3, 0, -3], chest: [2, 0, 0] }, { over: 7 });
  a.hand('both', a.sits ? 'knee' : null, { over: 6 });
  yield 8;
  if (a.sits) {
    for (const front of [5, -1, 4, 0]) {
      a.nudge(side, [0, 0, front, 0, 0, 0], { over: 3 });
      a.nudge(holds, [0, 0, front * 0.8, 0, 0, 0], { over: 3.4 });
      yield 3.6;
    }
  }
  a.mouth(null);
  a.hand('both', null, { over: 9 });
  yield 6;
});

/** Not a word about it. The chair just stands a little closer to the car afterwards. */
const nearer: Clip = clip(ALL, function* (a, { much = 0.14 }) {
  if (!a.sits) return;
  const seat = a.stage.seat ?? seatOf(a, 'stool');
  a.look('car.engine');
  a.hand('both', { on: seat.at, fingers: [0.1, -0.5, 0.8], palm: [-0.8, 0, -0.3], elbow: [1, 0.3, -0.5], grip: 'hold' }, { over: 9 });
  for (const side of ['r', 'l'] as const) a.hand(side, { on: () => (a.stage.seat ?? seat).at.clone().add(flat(seat.yaw, to(side) * 0.17, 0.02)), fingers: [0.1, -0.7, 0.6], palm: [-1, 0, 0], elbow: [1, 0.2, -0.6], grip: 'hold' }, { over: 9 });
  yield 10;
  a.bend({ hips: [-16, 0, 0], waist: [-14, 0, 0], chest: [-8, 0, 0], head: [6, 0, 0] }, { over: 7, exact: true });
  yield 7;
  a.mouth('pressed');
  const steps = 4;
  for (let i = 1; i <= steps; i++) {
    a.stage.seatAt({ at: seat.at.clone().add(flat(seat.yaw, 0, -(much * i) / steps)), yaw: seat.yaw });
    a.hit({ shift: [0, 2.5, 0], shoulders: [2, 2, 0] });
    yield 1;
  }
  a.tell('stool', much);
  a.mouth(null);
  yield 3;
  a.bend({ hips: [0, 0, 0], waist: [0, 0, 0], chest: [2, 0, 0], head: [0, 0, 0] }, { over: 10, how: 'heavy' });
  a.hand('both', null, { over: 9 });
  yield 12;
});

/** The compressor starts: the wall tells him. */
const feels_wall: Clip = clip(ALL, function* (a, { at = 'wall' }) {
  const wall = a.where(at);
  const [root, yaw] = [a.puppet.moves.root, a.puppet.moves.yaw];
  // Whichever hand is nearer to it.
  const right = flat(yaw, 1, 0).dot(wall.clone().sub(root)) > 0;
  const side: Side = right ? 'r' : 'l';
  a.look('nothing');
  a.mien({ brows: [0.3, 0.5], lids: [0.1, 0.1] }, { over: 3 });
  a.hit({ head: [3, 0, 0] }, { long: 1.6 });
  yield 8;
  a.look(() => wall);
  a.bend({ waist: [0, 0, to(side) * -9], chest: [-2, to(side) * -6, to(side) * -8], head: [0, 0, to(side) * 8] }, { over: 12, how: 'heavy' });
  a.hand(side, { on: wall, fingers: [0.5, 0.75, 0.35], palm: [1, 0, 0], elbow: [0.5, -0.9, -0.3], grip: 'flat' }, { over: 13, how: 'heavy' });
  yield 15;
  a.look('nothing');
  a.mien({ lids: [-0.92, -0.92], brows: [0.1, 0.1], knit: [0.1, 0.1] }, { over: 8 });
  yield* a.hold(28);
  // Three bars. It is running, and it isn't running well.
  for (let i = 0; i < 3; i++) {
    a.hit({ head: [-4, 0, 0] }, { long: 2 });
    yield 9;
  }
  a.mien({ lids: [-0.1, -0.1], brows: [0, 0] }, { over: 6 });
  a.look('you');
  yield* a.hold(12);
  a.hand(side, null, { over: 12, how: 'heavy' });
  a.ease(['waist', 'chest', 'head'], 11);
  yield 12;
});

/**
 * Half a minute of that, and nobody at work. He can't hear it, but he feels it, and he sees what it
 * does to everybody else: ears, the bonnet, you, the key.
 */
const minds: Clip = clip(ALL, function* (a) {
  yield* puts_on(a);
  a.look('car.engine');
  a.feel('doubting', 5);
  yield* a.hold(12);
  a.look('you');
  yield* a.hold(10);
  a.hand('both', 'ear', { over: 8 });
  a.bend({ neck: [-4, 0, 0], head: [-5, 0, 0], shoulders: [4, 4, 1.5], chest: [-4, 0, 0] }, { over: 8 });
  a.mien({ cheeks: [0.7, 0.7], lids: [-0.4, -0.4] }, { over: 5 });
  yield* a.hold(15);
  for (const turn of [12, -12, 9, 0]) {
    a.bend({ head: [-4, turn, 0] }, { over: 3.4, lead: 'all' });
    yield 4;
  }
  const side = a.right;
  a.hand(other(side), null, { over: 9 });
  a.bend({ shoulders: [0.5, 0.5, 0], chest: [-6, 0, 0], waist: [-8, 0, 0], neck: [0, 0, 0], head: [0, 0, 0] }, { over: 8 });
  yield* raps_on_it(a, side);
  a.look('you');
  yield* a.hold(9);
  // And now the key, so that there is no doubt.
  a.look('car.key');
  a.hand(side, 'key', { over: 8 });
  a.nudge(side, [0, 0, 0, 46, 0, 0], { over: 2, at: 4 });
  yield 11;
  a.look('you');
  a.nudge(side, [0, -1, 0, -40, 0, 0], { over: 3, how: 'quick' });
  a.hit({ head: [-6, 0, 0] }, { long: 1.6 });
  yield* a.hold(14);
  a.look('car.key');
  yield 8;
});

// ---- Anybody

const watch: Clip = clip(HANDS, function* (a) {
  a.hand('l', 'watch', { over: 7 });
  a.look('hand l');
  a.bend({ neck: [-5, 0, 0], head: [-5, 0, 0] }, { over: 7 });
  yield* a.hold(a.between(13, 24));
  a.hand('l', null, { over: 8 });
  a.look(a.pick(['street', 'you', 'car.bonnet']));
  if (a.odds(0.5)) yield* breath(a);
  yield 6;
});
const neck: Clip = clip(HANDS, function* (a) {
  const side = a.pick(['r', 'l'] as const);
  a.hand(side, 'nape', { over: 8 });
  a.bend({ neck: [-4, 0, 0], head: [-5, 0, to(side) * 8] }, { over: 8 });
  a.look('floor');
  yield 10;
  for (let i = 0; i < 4; i++) {
    a.nudge(side, [i % 2 === 0 ? 2 : -2, i % 2 === 0 ? 1.5 : -1.5, 0, 0, 0, 0], { over: 2.6 });
    yield 3;
  }
  a.nudge(side, still);
  yield* a.hold(6);
});
const nose: Clip = clip(HANDS, function* (a) {
  const side = a.right;
  a.hand(side, a.at('nose', { grip: 'point' }), { over: 6 });
  yield 7;
  for (const out of [1.2, -1.2, 1, 0]) {
    a.nudge(side, [out, 0, 0, 0, 0, 0], { over: 1.6 });
    a.hit({ cheeks: [0.4, 0.4], knit: [0.3, 0.3] });
    yield 2;
  }
  a.glance('you', 5);
  yield 3;
});
const kicks: Clip = clip(['body', 'eyes'], function* (a) {
  const side = a.pick(['r', 'l'] as const);
  a.look('feet');
  yield 4;
  a.foot(side, { front: 13, out: 2 }, { over: 5, high: 2 });
  a.bend({ waist: [-4, 0, 0], neck: [-5, 0, 0], head: [-5, 0, to(side) * -6] }, { over: 7 });
  yield 9;
  for (const out of [9, 0, 10]) {
    a.foot(side, { front: 12, out }, { over: 4, high: 1 });
    yield 6;
  }
  // Back for a swing, and away with it.
  a.foot(side, { front: -16, out: 2, heel: 38 }, { over: 4, high: 3 });
  a.bend({ hips: [-4, to(side) * -6, 0] }, { over: 4 });
  yield 7;
  a.foot(side, { front: 27, out: 3, heel: 12 }, { over: 2, high: 9 });
  a.bend({ hips: [5, to(side) * 9, 0], waist: [4, 0, 0], neck: [0, 0, 0], head: [3, 0, 0] }, { over: 2, how: 'quick' });
  yield 3;
  a.look('street');
  yield 7;
  a.foot(side, {}, { over: 7 });
  a.bend({ hips: [0, 0, 0], waist: [0, 0, 0], head: [0, 0, 0] }, { over: 8 });
  yield 10;
});
const rubs_hands: Clip = clip(HANDS, function* (a) {
  yield* puts_on(a);
  a.hand('r', a.at('before_belly', { by: [-3.4, 4, 2], fingers: [-0.35, 0.4, 0.85], palm: [-1, 0, 0] }), { over: 7 });
  a.hand('l', a.at('before_belly', { by: [-3.4, 4, 2], fingers: [-0.35, 0.4, 0.85], palm: [-1, 0, 0] }), { over: 7.5 });
  yield 9;
  for (let i = 0; i < 6; i++) {
    const s = i % 2 === 0 ? 2.6 : -2.6;
    a.nudge('r', [0, s, s, 0, 0, 0], { over: 2 });
    a.nudge('l', [0, -s, -s, 0, 0, 0], { over: 2 });
    yield 2.6;
  }
  a.look(a.pick(['car.bonnet', 'you']));
  yield 5;
});
const straightens: Clip = clip(HANDS, function* (a) {
  a.look('hands');
  // Whoever has his hat in one hand has one side of a coat to pull at.
  const hands = a.has('hat') === null ? (['r', 'l'] as const) : [a.right];
  for (const side of hands) a.hand(side, { from: 'side', at: [-3, 9, 7], fingers: [-0.3, -0.9, 0.1], palm: [-0.6, 0, -0.8], elbow: [1, 0, -0.4], grip: 'pinch' }, { over: 7 });
  a.bend({ neck: [-5, 0, 0], head: [-6, 0, 0] }, { over: 6 });
  yield 8;
  for (const side of hands) a.nudge(side, [0, -4, 0, 0, 0, 0], { over: side === 'r' ? 2 : 2.4, how: 'quick' });
  a.bend({ chest: [4, 0, 0], neck: [0, 0, 0], head: [2, 0, 0] }, { over: 5 });
  yield 8;
});
const peers: Clip = clip(['body', 'eyes', 'face'], function* (a) {
  a.look('car.engine');
  const side = a.pick([1, -1]);
  a.bend({ hips: [-6, 0, 0], waist: [-11, 0, side * 10], chest: [-8, 0, side * 10], neck: [-8, 0, side * 3], head: [9, 0, side * 9] }, { over: 9, lead: 'head' });
  a.foot(side > 0 ? 'r' : 'l', { heel: 16, out: 1 }, { over: 7, high: 1 });
  a.mien({ brows: [0.3, 0.5], lids: [0.1, 0.1] }, { over: 6 });
  yield* a.hold(a.between(18, 36));
  a.ease(['hips', 'waist', 'chest', 'neck', 'head'], 9);
  yield 6;
  a.look('you');
  a.mien({ brows: [0.7, 0.8] }, { over: 4 });
  yield 10;
});
const sighs: Clip = clip(['body', 'eyes', 'face'], function* (a) {
  a.look(a.pick(['street', 'roof', 'nothing']));
  a.mien({ lids: [-0.25, -0.25] }, { over: 6 });
  a.bend({ waist: [3, 0, 0], chest: [8, 0, 0], shoulders: [5, 5, -1], neck: [3, 0, 0], head: [9, 0, 0] }, { over: 10 });
  yield 11;
  a.mouth('small');
  a.mien({ cheeks: [0.4, 0.4] }, { over: 3 });
  a.bend({ waist: [-5, 0, 0], chest: [-9, 0, 0], shoulders: [-3, -3, 1.2], neck: [-7, 0, 0], head: [-9, 0, a.pick([-6, 6])] }, { over: 11, how: 'heavy' });
  yield 18;
  a.mouth(null);
  a.mien({ cheeks: [0, 0] }, { over: 5 });
  yield 8;
});

/** Something bangs, hisses or starts: everybody looks, and nobody has done it. */
const startled: Clip = clip(['body', 'eyes', 'face'], function* (a, { at = 'left' }) {
  a.hit({ shoulders: [3.5, 3.5, 0], head: [6, 0, 0], waist: [5, 0, 0], brows: [0.8, 0.8], lids: [0.6, 0.6] }, { long: 1.8 });
  yield 1;
  // The head has sunk between the shoulders and stays there until he knows what it was.
  a.bend({ shoulders: [6, 6, 0], chest: [6, 0, 0], neck: [-7, 0, 0], head: [4, 0, 0] }, { over: 2, lead: 'all', how: 'quick' });
  yield 1;
  a.look(at);
  yield* a.hold(a.between(12, 24));
  a.bend({ shoulders: [0, 0, 0], chest: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0] }, { over: 9 });
  a.look('you');
  yield* a.hold(8);
});

/** Where one stands to reach it: outside the car, straight across from it. */
function beside_car(a: Actor, at: Vector3, far: number): Vector3 {
  const middle = a.where('car.engine').setY(0);
  const across = a.where('car.edge r').sub(a.where('car.edge l')).setY(0).normalize();
  const side = Math.sign(across.dot(at.clone().setY(0).sub(middle))) || 1;
  // From the skin of the wing, not from the edge under the bonnet.
  return at.clone().setY(0).add(across.multiplyScalar(side * (far + 0.12)));
}

export const HABITS = {
  hat_brim, hat_dust, notebook, laces, calendar, compares, spot, bow_tie, heels, map,
  seeds, chain, no_watch, two_arms, stretches, tyre, greets, hair, drums,
  tea_watched, palm, chalk, moustache, nods_off, fingers, works_along, nearer, feels_wall, minds,
  watch, neck, nose, kicks, rubs_hands, straightens, peers, sighs, startled,
} as const satisfies Readonly<Record<string, Clip>>;
