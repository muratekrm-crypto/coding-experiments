/**
 * What the story asks for and nobody had made: a beat that is left out, a lid that is wiped twice, notes
 * that fall, somebody who is caught. `how` says which of them it is, or what small thing is in the hand.
 * Which act is which of these stands in `content/story/acts.ts`.
 */
import { Vector3 } from 'three';
import { ahead, flat } from '../puppet-moves.ts';
import type { Side } from '../puppet-rig.ts';
import { clip } from './actor.ts';
import type { Actor, Clip, Script } from './actor.ts';
import { besides, clutched, other, raps, to } from './basics.ts';
import { puts_on, takes_off } from './hat.ts';
import type { Out, Spot, Touch, Where } from './spots.ts';
import { GLASS_HIGH } from './things.ts';
import type { ThingName } from './things.ts';

const spot = (at: Out, fingers: Out, palm: Out, grip: Spot['grip'] = 'soft', elbow: Out = [0.8, -0.9, -0.2]): Spot => ({ from: 'chest', at, fingers, palm, elbow, ...(grip !== undefined && { grip }) });
const nudged = (a: Actor, side: Side, by: readonly [number, number, number, number, number, number]): void => a.follow(side === 'r' ? { hand_r: by } : { hand_l: by });
/** Before him, metres to his right and ahead of him, and so high. */
const before = (a: Actor, x: number, y: number, front: number): Vector3 => a.puppet.moves.root.clone().add(flat(a.puppet.moves.yaw, x, 0)).add(ahead(a.puppet.moves.yaw, front)).setY(y);
/** A roof is touched where it begins: nobody lays his face on it to get at the middle. */
const edge = (a: Actor, at: Vector3): Vector3 => {
  if (at.y < 1.2) return at;
  const me = a.puppet.position;
  const far = Math.hypot(me.x - at.x, me.z - at.z);
  return at.clone().add(new Vector3((me.x - at.x) / far, -0.15, (me.z - at.z) / far).multiplyScalar(Math.min(0.08, far)));
};
/** What he has in his hand already, or takes out of a pocket now. */
const has = (a: Actor, thing: ThingName, side: Side): void => {
  if (a.has(thing) !== side) a.take(thing, side);
};

// ---- Caught, and said behind a hand

/**
 * In the middle of the noise the shutter goes up. The mouth is still in it, and so are the two fingers; only the
 * eyes know already. Then he shuts it, slowly, as if one could do that without anybody seeing.
 */
const caught: Clip = clip(['body', 'hands', 'face', 'eyes'], function* (a) {
  a.strict = true;
  a.mouths = true;
  const side = a.right;
  a.look('ahead');
  a.mouth('ciyk');
  a.mien({ brows: [-0.6, -0.6], knit: [0.8, 0.8], lids: [-0.9, -0.9], cheeks: [1.1, 1.1], under: [0.8, 0.8] }, { over: 1 });
  a.bend({ waist: [2, 0, 0], chest: [4, 0, to(side) * -3], shoulders: [8, 8, 1], head: [-2, 0, to(side) * -8], heels: [22, 22], shift: [0, 4, 0] }, { over: 2, lead: 'all' });
  a.hand(side, spot([27, 1, 21], [-0.35, 0.55, 0.75], [-0.6, 0.1, -0.7], 'pinch'), { over: 3, how: 'quick' });
  if (a.has('hat') === other(side)) a.hand(other(side), spot([5, -15, 20], [-0.75, -0.1, 0.65], [-0.6, 0.2, -0.75], 'brim', [1, -0.5, -0.5]), { over: 3 });
  else a.hand(other(side), spot([7, -13, 23], [-0.6, 0.3, 0.75], [-0.7, 0.1, -0.7], 'pinch'), { over: 3, how: 'quick' });
  yield 7;
  // The eyes first, and nothing else of him.
  a.look('you');
  a.mien({ brows: [1.1, 1.1], knit: [-0.4, -0.4], lids: [0.7, 0.7], cheeks: [0.7, 0.7], under: [0, 0] }, { over: 2 });
  yield 5;
  a.mouth('open');
  a.follow({ jaw: [13] });
  // Three seconds too long.
  yield* a.hold(22);
  a.bend({ heels: [0, 0], shift: [0, -1, 0] }, { over: 7, how: 'drift' });
  a.follow({ jaw: [8] });
  yield 7;
  a.mouth('small');
  a.follow({ jaw: [3] });
  yield 5;
  a.mouth('pressed');
  a.follow({ jaw: [0] });
  a.mien({ brows: [0.6, 0.7], knit: [-0.8, -0.8], lids: [0.2, 0.2], cheeks: [0.3, 0.3] }, { over: 5 });
  a.hit({ head: [-3, 0, 0], neck: [-3, 0, 0] }, { long: 1.5 });
  yield 5;
  // The thread is still between his fingers. He looks at it, and puts it away with the hat.
  a.glance(`hand ${side}`, 7);
  yield 6;
  a.hand(side, a.has('hat') === other(side) ? { ...clutched(side), at: [17.5, -11, 5] } as Where : 'before_belly', { over: 9 });
  if (a.has('hat') !== other(side)) a.hand(other(side), 'side', { over: 10 });
  a.bend({ shoulders: [3, 3, 1], waist: [-3, 0, 0], chest: [-2, 0, 0], neck: [-3, 0, 0], head: [-3, 0, to(side) * 3] }, { over: 9 });
  yield* a.hold(14);
  a.mouth(null);
});

/** Beside his mouth, not before it: everybody on that side is not to hear it, and of course they do. */
const FUNNEL: Spot = { from: 'head', at: [14.5, -12, 11], fingers: [-0.12, 0.95, 0.3], palm: [-0.93, -0.05, -0.35], elbow: [0.7, -1, 0.1], grip: 'flat' };

/** What isn't meant for everybody. `whispers`: he looks round first, and it comes out of the corner of his mouth. */
const behind_hand: Clip = clip(['hands', 'body', 'eyes'], function* (a, { how = 'booms' }) {
  const side = a.right;
  const whispers = how === 'whispers';
  const { voice } = a.stage;
  if (whispers) {
    a.look('left');
    a.bend({ waist: [-4, 0, 0], shoulders: [2, 2, 1.5] }, { over: 6 });
    yield 8;
    a.look('right');
    yield 8;
  }
  a.look('you');
  a.bend({ hips: [-5, 0, 0], waist: [-9, 0, to(side) * -4], chest: [-6, 0, to(side) * -5], neck: [-3, 0, 0], head: [4, 0, to(side) * -9], shoulders: [2.5, 2.5, 2] }, { over: 8, lead: 'head' });
  a.hand(side, FUNNEL, { over: 7, how: 'wind' });
  a.mien({ brows: whispers ? [-0.2, 0.7] : [0.6, 0.8], lids: whispers ? [-0.45, -0.1] : [0.1, 0.1] }, { over: 5 });
  yield 8;
  yield* a.until(() => voice !== null && voice.now !== null, 26);
  if (voice === null || voice.now === null) yield* a.hold(30);
  while (a.on && voice !== null && voice.now !== null) {
    if (a.odds(0.25)) a.glance(a.pick(['left', 'right', 'car.bonnet']), 5);
    yield 9;
  }
  yield 3;
  // It is out. He takes his face out of yours, and looks from there how it was received.
  a.hand(side, null, { over: 8 });
  a.bend({ hips: [0, 0, 0], waist: [0, 0, 0], chest: [0, 0, 0], neck: [0, 0, 0], head: [-3, 0, 0], shoulders: [0, 0, 0] }, { over: 8 });
  yield 4;
  const { ways } = a.stage.around;
  // Straight back if there is room, and past the corner of the car if there isn't.
  const back = a.sits ? undefined : [0.62, 0.48, 0.34].flatMap((far) => [0, 0.3, -0.3, 0.55, -0.55].map((left) => besides(a, -far, left))).find(({ x, z }) => ways?.fits(x, z) !== false);
  if (back !== undefined) yield* a.walk(back, a.puppet.moves.yaw);
  yield* a.hold(9);
});

/** Inside, and before somebody: the hat comes off. */
const bares: Clip = clip(['hands', 'eyes', 'body'], function* (a) {
  yield* takes_off(a, a.manner.hand);
  yield 2;
});
/** On with it: he goes. It stays there. */
const wears: Clip = clip(['hands'], function* (a) {
  if (typeof a.has('hat') !== 'string' || a.has('hat') === 'worn') return;
  yield* puts_on(a);
  const { things } = a.stage;
  things.hide('hat');
  things.wear('hat');
  yield 6;
});

// ---- Time, beaten with a hand

/** Poses from one beat to the next, and which of four is missing. */
const EVERY = 5;
const GAP = 2;

/**
 * One, two, … four. Where nothing comes the hand stays up, and it is looked at. `hand`: open, as if somebody were to
 * put something in it. `four`: all four are there, and he doesn't believe it. `lost`: the gap doesn't come.
 * `both`: with both hands, and so softly that the roof is all that hears it.
 */
const counts: Clip = clip(['hands', 'eyes', 'body', 'face'], function* (a, { at, how = 'finger', times = 2 }) {
  a.strict = true;
  const side = at === undefined ? a.right : a.nearer(at);
  const place = at === undefined ? null : edge(a, a.where(at));
  const lies = place !== null && place.distanceTo(a.puppet.position.setY(place.y)) < 1.15;
  const finger = how === 'finger' || how === 'four';
  // On a roof nobody has to look where it is.
  const high = place !== null && place.y > 1.2;
  const grip = finger ? 'point' : 'laid';
  const on: Where = lies ? { on: place.clone().add(new Vector3(0, 0.015, 0)), fingers: [-0.15, -0.15, 1], palm: [-0.05, -1, 0], elbow: [0.9, -0.3, -0.2], grip }
    : spot([13, -9, 30], [-0.1, -0.1, 1], [-0.1, -1, 0], grip);
  a.look(high ? 'car.bonnet' : lies ? `hand ${side}` : 'nothing');
  a.hand(side, on, { over: 8 });
  a.nudge(side, [0, 7, 0, 0, 12, 0], { over: 6, at: 2 });
  if (how === 'both' && place !== null) a.hand(other(side), { on: place.clone().add(flat(a.puppet.moves.yaw, to(other(side)) * 0.24, 0)).add(new Vector3(0, 0.015, 0)), fingers: [-0.15, -0.15, 1], palm: [-0.05, -1, 0], elbow: [0.9, -0.3, -0.2], grip }, { over: 9 });
  a.bend({ waist: [high ? 0 : -5, 0, 0], chest: [high ? 0 : -3, to(side) * 4, 0], head: [-2, to(side) * 5, to(side) * 9] }, { over: 8 });
  a.mien({ lids: [-0.45, -0.45], brows: [0.2, 0.2] }, { over: 6 });
  yield 10;
  const beat = function* (hard: number): Script {
    a.nudge(side, [0, 0, 0, 0, -4, 0], { over: 1.2, how: 'quick' });
    yield 1;
    if (lies) a.tell('rap', (how === 'both' ? 0.12 : 0.22) * hard);
    a.hit({ head: [-3.5 * hard, 0, 0], chest: [-0.8, 0, 0] });
    if (how === 'both') a.hit({ [side === 'r' ? 'hand_l' : 'hand_r']: [0, 3, 0, 0, 6, 0] }, { at: 1.5 });
    yield 1;
    a.nudge(side, [0, 7, 0, 0, 12, 0], { over: 2 });
    yield EVERY - 2;
  };
  for (let round = 0; round < times && a.on; round++) {
    for (let i = 0; i < 4; i++) {
      if (i !== GAP || how === 'four') {
        yield* beat(i === 0 ? 1.2 : 0.8);
        continue;
      }
      // It ought to come down now. The hand is there, high and open, and nothing happens.
      a.nudge(side, [2, 15, 3, 0, 26, 0], { over: 2.5, how: 'quick' });
      a.grip(side, finger ? 'point' : 'open', { over: 3 });
      a.mien({ brows: [1, 1.1], lids: [0.3, 0.3] }, { over: 2 });
      a.bend({ head: [4, 0, to(side) * -6], shoulders: side === 'r' ? [2.5, 0, 0] : [0, 2.5, 0] }, { over: 3 });
      if (round > 0 || how === 'hand') a.look('car.engine');
      yield how === 'lost' ? 1 : EVERY + (round > 0 ? 6 : 2);
      a.mien({ brows: [0.2, 0.2], lids: [-0.45, -0.45] }, { over: 3 });
      a.bend({ head: [-2, 0, to(side) * 9], shoulders: [0, 0, 0] }, { over: 3 });
      a.grip(side, grip, { over: 2 });
    }
    yield 2;
    if (how === 'four' && round === 0) {
      // Four? He looks at the finger.
      a.nudge(side, [-4, 12, -2, 0, 40, 0], { over: 4 });
      a.look(`hand ${side}`);
      a.mien({ knit: [0.5, 0.5] }, { over: 3 });
      yield* a.hold(16);
      a.mien({ knit: [0, 0] }, { over: 3 });
      a.nudge(side, [0, 7, 0, 0, 12, 0], { over: 4 });
      yield 6;
    }
  }
  if (how === 'lost') {
    a.nudge(side, [0, 9, 0, 0, 16, 0], { over: 3 });
    a.mien({ brows: [0.9, 1], lids: [0.4, 0.4], knit: [-0.3, -0.3] }, { over: 3 });
    a.look('car.engine');
    yield* a.hold(30);
  }
  a.look('you');
  a.mien({ lids: [0, 0], brows: [0.3, 0.6] }, { over: 5 });
  yield* a.hold(12);
});

// ---- Hayri Bey's thermos

const LID: Spot = spot([4, -8, 21], [-0.6, 0.15, 0.8], [-0.7, 0.1, -0.7], 'hold', [0.8, -0.9, -0.1]);
const FLASK: Spot = spot([9, -13, 20], [-0.55, 0.1, 0.85], [-0.8, 0.15, -0.55], 'hold');

/** Round the lid with a cloth, inside and out. */
function* wiped(a: Actor, side: Side, rounds: number): Script {
  for (let i = 0; i < rounds * 8; i++) {
    const t = (i / 8) * Math.PI * 2;
    nudged(a, side, [Math.cos(t) * 2.4, Math.sin(t) * 1.6, Math.sin(t) * 1.8, Math.sin(t) * 24, 0, 0]);
    nudged(a, other(side), [0, 0, 0, Math.cos(t) * -16, 0, 0]);
    yield 1;
  }
}

/**
 * `lid`: unscrews it, wipes it, holds it against the light, and wipes it once more. `offers`: pours, and turns the
 * handle round to you. `again`: wipes what you have drunk from, and is a little taller. `empty`: not a drop.
 */
const thermos: Clip = clip(['hands', 'eyes', 'body', 'face'], function* (a, { how = 'lid', at }) {
  yield* puts_on(a);
  const [side, holds] = [a.right, a.left];
  if (how === 'empty') {
    has(a, 'thermos', side);
    a.look(`hand ${side}`);
    a.hand(side, { from: 'head', at: [17, -4, 1], fingers: [-0.3, 0.2, 0.9], palm: [-1, 0, 0], elbow: [0.9, -0.6, 0.1], grip: 'hold' }, { over: 9 });
    a.bend({ head: [0, 0, to(side) * -14] }, { over: 8 });
    yield 10;
    for (const x of [3, -3, 3, -2, 0]) {
      a.nudge(side, [x, 0, 0, 0, 0, 0], { over: 2, how: 'quick' });
      yield 3;
    }
    yield* a.hold(8);
    a.look(`hand ${holds}`);
    a.hand(holds, a.at('offer', { by: [-3, -4, -8], grip: 'cup' }), { over: 7 });
    a.hand(side, spot([1, 1, 24], [-0.7, 0, 0.7], [-0.6, -0.4, -0.7], 'hold'), { over: 8 });
    a.nudge(side, [0, 0, 0, 0, 0, 150], { over: 8 });
    a.bend({ neck: [-5, 0, 0], head: [-8, 0, 0] }, { over: 7 });
    yield 14;
    for (let i = 0; i < 2; i++) {
      a.hit(side === 'r' ? { hand_r: [0, -4, 0, 0, 0, 0] } : { hand_l: [0, -4, 0, 0, 0, 0] });
      yield 5;
    }
    yield* a.hold(18);
    return;
  }
  if (how === 'again') {
    has(a, 'lid', holds);
    a.hand(holds, LID, { over: 7 });
    a.look(`hand ${holds}`);
  } else {
    has(a, 'thermos', holds);
    a.look('hands');
    a.hand(holds, FLASK, { over: 9 });
    a.hand(side, spot([-3, 1, 21], [-0.75, -0.3, 0.55], [-0.3, -0.95, -0.1], 'cup'), { over: 10 });
    a.bend({ neck: [-5, 0, 0], head: [-6, 0, 3], shoulders: [1, 1, 0.5] }, { over: 8 });
    yield 11;
    for (let i = 0; i < 3; i++) {
      a.nudge(side, [0, i * 0.7, 0, -38, 0, 0], { over: 3 });
      yield 4;
      a.nudge(side, [0, i * 0.7, 0, 20, 0, 0], { over: 2 });
      yield 2.5;
    }
    a.take('lid', side);
    a.grip(side, 'hold');
    a.hand(side, LID, { over: 7 });
    yield 8;
  }
  const lid = how === 'again' ? holds : side;
  if (how === 'offers') {
    a.look('hands');
    // A hot drink from a height, because that is how it is done.
    a.hand(lid, spot([-1, -15, 23], [-0.6, 0.1, 0.8], [-0.75, 0.2, -0.6], 'hold'), { over: 7 });
    a.hand(holds, spot([9, 0, 21], [-0.6, -0.1, 0.8], [-0.8, 0, -0.5], 'hold'), { over: 8 });
    a.nudge(holds, [-5, 2, 1, 0, 0, -88], { over: 9 });
    yield 24;
    a.nudge(holds, [0, 0, 0, 0, 0, 0], { over: 6 });
    yield 5;
    a.put('thermos');
    a.hand(holds, a.at('before_belly'), { over: 8 });
    const place = at === undefined ? null : a.where(at);
    // And round with it: the handle looks at you.
    a.nudge(lid, [0, 0, 0, 100, 0, 0], { over: 8 });
    yield 10;
    a.hand(lid, a.at('offer', { grip: 'hold' }), { over: 9 });
    a.bend({ hips: [-3, 0, 0], waist: [-7, to(lid) * 8, 0], neck: [0, 0, 0], head: [-3, 0, to(lid) * -5] }, { over: 9 });
    yield 7;
    a.look('you');
    a.mien({ brows: [0.6, 0.7], knit: [-0.5, -0.5] }, { over: 5 });
    yield* a.hold(16);
    if (place !== null && place.distanceTo(a.puppet.position.setY(place.y)) < 1.2) {
      a.look(() => place);
      a.hand(lid, { on: place.clone().add(new Vector3(0, 0.03, 0)), fingers: [-0.1, -0.2, 1], palm: [-1, 0, 0], elbow: [0.8, -0.8, -0.3], grip: 'hold' }, { over: 9 });
      yield 10;
      a.put('lid', place.toArray(), a.puppet.moves.yaw + 180);
      a.tell('put', 1);
      a.grip(lid, 'open', { over: 2 });
      yield 4;
      a.hand(lid, null, { over: 8 });
    }
    // He isn't waiting. He has never seen this calendar before.
    a.look('calendar');
    a.bend({ hips: [0, 0, 0], waist: [2, 0, 0], neck: [2, 0, 0], head: [4, 0, 0] }, { over: 9 });
    yield* a.hold(20);
    return;
  }
  const cloth = other(lid);
  if (how !== 'again') {
    a.put('thermos');
    yield 1;
  }
  // The handkerchief is ironed. It comes out of the breast pocket, and one sees that it always does.
  a.hand(cloth, 'breast_pocket', { over: 7 });
  yield 8;
  a.take('hanky', cloth);
  a.grip(cloth, 'pinch', { over: 2 });
  a.hand(cloth, spot([1, -5, 22], [-0.8, -0.1, 0.55], [-0.4, -0.6, -0.7], 'hold'), { over: 7 });
  yield 8;
  yield* wiped(a, cloth, 2);
  if (how !== 'again') {
    // Against the light. No.
    a.nudge(cloth, [3, -5, -3, 0, 0, 0], { over: 5 });
    a.hand(lid, spot([7, 13, 27], [-0.5, 0.4, 0.75], [-0.75, 0.1, -0.6], 'hold'), { over: 8 });
    a.nudge(lid, [0, 0, 0, 40, 0, 0], { over: 9 });
    a.bend({ neck: [4, 0, 0], head: [6, 0, to(lid) * -10] }, { over: 7 });
    a.mien({ lids: [-0.4, -0.75], knit: [0.3, 0.3], brows: [0, -0.3] }, { over: 5 });
    yield* a.hold(20);
    a.hand(lid, LID, { over: 7 });
    a.nudge(lid, [0, 0, 0, 0, 0, 0], { over: 6 });
    a.bend({ neck: [-5, 0, 0], head: [-7, 0, 3] }, { over: 6 });
    a.mien({ lids: [0, 0], knit: [0, 0], brows: [0, 0] }, { over: 4 });
    yield 8;
    yield* wiped(a, cloth, 1.5);
  }
  nudged(a, cloth, [0, 0, 0, 0, 0, 0]);
  a.hand(cloth, 'breast_pocket', { over: 7 });
  yield 8;
  a.put('hanky');
  if (how === 'again') {
    a.look('you');
    a.bend({ neck: [4, 0, 0], head: [2, 0, 0], waist: [4, 0, 0], chest: [7, 0, 0], shoulders: [0.5, 0.5, -1.5] }, { over: 10 });
    a.mien({ cheeks: [0.5, 0.5], brows: [0.4, 0.4] }, { over: 7 });
    a.mouth('smile');
  }
  yield* a.hold(12);
  a.mouth(null);
});

// ---- The rod, and whose hand is on whom

/** A fist beside his jaw: the wooden end is behind his ear, on the bone, and the steel one looks where he does. */
const AT_THE_BONE: Spot = { from: 'head', at: [14.5, -3, 1], fingers: [0.1, 0.98, 0.15], palm: [-1, 0, 0.1], elbow: [1, -0.6, -0.2], grip: 'fist' };

/** The wooden end behind the ear, on the bone, the steel one on the thing, and his eyes shut. `teeth`: the same with a teaspoon. */
const rod: Clip = clip(['hands', 'eyes', 'body', 'face'], function* (a, { how, at }) {
  const teeth = how === 'teeth';
  const side = a.right;
  const thing: ThingName = teeth ? 'spoon' : 'rod';
  has(a, thing, side);
  a.look(at ?? `hand ${side}`);
  yield 4;
  a.hand(side, teeth ? { from: 'head', at: [4, -17, 14], fingers: [-0.45, 0.75, -0.45], palm: [-0.6, -0.2, -0.75], elbow: [0.5, -1, -0.2], grip: 'pinch' } : AT_THE_BONE, { over: 10, how: 'heavy' });
  a.bend(teeth ? { hips: [-14, 0, 0], waist: [-16, 0, 0], chest: [-9, 0, 0], neck: [-3, 0, 0], head: [4, 0, 0] } : { waist: [-6, 0, to(side) * 3], chest: [-4, 0, to(side) * 4], neck: [-2, 0, 0], head: [-2, to(side) * -8, to(side) * 13] }, { over: 11 });
  if (teeth) a.mouth('teeth');
  yield 11;
  a.look('nothing');
  a.mien({ lids: [-1.2, -1.2], brows: [0.35, 0.35], knit: [-0.2, -0.2] }, { over: 5 });
  yield* a.hold(teeth ? 34 : 42);
  a.hit({ head: [-4, 0, 0] }, { long: 1.6 });
  a.mien({ lids: [0, 0], brows: [0.4, 0.7] }, { over: 4 });
  a.look('you');
  if (teeth) {
    // Somebody is watching. It was in there for the taste.
    a.hit({ head: [3, 0, 0], shoulders: [2, 2, 0] });
    a.hand(side, a.at('held', { grip: 'pinch' }), { over: 3, how: 'quick' });
    a.mouth('pressed');
  }
  yield* a.hold(18);
  a.mouth(null);
});

/** Where one is touched: metres before your eyes, below them, and to your right. */
const YOURS: Readonly<Record<string, readonly [front: number, down: number, right: number]>> = { sleeve: [0.1, 0.42, 0.24], chest: [0.14, 0.4, 0], ear: [0.02, 0.05, 0.13], brow: [0.12, -0.05, 0], hand: [0.34, 0.5, 0.2] };

/** His hand on yours, on your sleeve, at your ear. You are close, or he would talk instead. */
const touches_you: Clip = clip(['hands', 'eyes', 'body', 'face'], function* (a, { how = 'hand' }) {
  const side = a.right;
  const mine = (part: string) => (): Vector3 => {
    const [front, down, right] = YOURS[part] ?? YOURS.hand!;
    const you = a.where('you');
    const from = you.clone().sub(a.puppet.position).setY(0).normalize();
    // Whichever hand it is, it takes the side of you that is before it.
    const at = you.clone().addScaledVector(from, -front).add(new Vector3(from.z, 0, -from.x).multiplyScalar(-right * to(side)));
    return at.setY(you.y - down);
  };
  const reach = (part: string, more: Partial<Touch> = {}): Touch => ({ on: mine(part), fingers: [-0.1, 0.35, 0.95], palm: [-0.3, -0.6, 0.7], elbow: [0.7, -0.9, -0.1], grip: 'soft', ...more });
  a.look('you');
  switch (how) {
    case 'sleeve': {
      const bench = a.knows('bench_top') ? a.where('bench_top') : before(a, 0, 0.9, 0.5);
      if (bench.distanceTo(a.puppet.position.setY(0.9)) < 1) {
        a.look(() => bench);
        a.hand(side, { on: bench, fingers: [0, -0.3, 1], palm: [0, -1, 0], grip: 'point' }, { over: 8 });
        yield 9;
        a.nudge(side, [16, 0, 0, 0, 0, 0], { over: 7 });
        yield 8;
      }
      a.hand(side, a.at('finger_up', { by: [-2, -3, -2] }), { over: 6 });
      a.nudge(side, [0, 0, 0, 0, 0, 0], { over: 4 });
      a.look(`hand ${side}`);
      a.mien({ lids: [-0.4, -0.3], brows: [0.1, 0.5] }, { over: 4 });
      yield* a.hold(16);
      a.look('you');
      a.hand(side, reach('sleeve', { grip: 'two' }), { over: 7, how: 'soft' });
      yield 8;
      for (const y of [-7, 0, -7]) {
        a.nudge(side, [0, y, 0, 0, 0, 0], { over: 3 });
        yield 4;
      }
      yield* a.hold(10);
      return;
    }
    case 'leads':
      a.hand(side, reach('sleeve', { grip: 'hold' }), { over: 6, how: 'quick' });
      yield 8;
      a.nudge(side, [0, 0, -9, 0, 0, 0], { over: 9, how: 'heavy' });
      a.bend({ hips: [4, 0, 0], waist: [3, to(side) * 8, 0] }, { over: 9, how: 'heavy' });
      yield 6;
      a.look('chain');
      yield* a.hold(14);
      return;
    case 'chest':
      a.hand(side, reach('chest', { grip: 'point', fingers: [-0.15, 0.1, 1], palm: [0, -1, 0] }), { over: 7, how: 'heavy' });
      a.mien({ lids: [-0.35, -0.35], brows: [0.4, 0.4] }, { over: 5 });
      yield 9;
      a.nudge(side, [0, 0, 7, 0, 0, 0], { over: 8, how: 'heavy' });
      a.bend({ hips: [-3, 0, 0], waist: [-5, 0, 0], chest: [-3, to(side) * 5, 0] }, { over: 8, how: 'heavy' });
      yield* a.hold(18);
      return;
    case 'ear':
      a.hand(side, 'at_ear', { over: 6, how: 'wind' });
      a.bend({ head: [0, to(side) * 6, to(side) * -6] }, { over: 5 });
      yield 8;
      for (let i = 0; i < 2; i++) {
        a.hit(side === 'r' ? { hand_r: [-5, 0, 0, 0, 0, 0] } : { hand_l: [-5, 0, 0, 0, 0, 0] });
        yield 4;
      }
      a.hand(side, reach('ear', { grip: 'point', fingers: [-0.2, 0.3, 0.95] }), { over: 7, how: 'wind' });
      a.bend({ head: [0, 0, 0], waist: [-4, 0, 0], chest: [-3, to(side) * 6, 0] }, { over: 7 });
      a.mien({ brows: [0.6, 0.8] }, { over: 5 });
      yield* a.hold(18);
      return;
    case 'watch':
      a.hand(side, 'breast_pocket', { over: 7 });
      a.look(`hand ${side}`);
      yield 9;
      a.take('watch', side);
      a.hand(side, a.at('lifted', { grip: 'pinch' }), { over: 6 });
      yield* a.hold(12);
      a.look('you');
      a.hand(side, reach('ear', { grip: 'pinch' }), { over: 9 });
      a.bend({ waist: [-5, 0, 0], chest: [-3, to(side) * 6, 0], head: [0, 0, to(side) * 7] }, { over: 9 });
      a.mien({ brows: [0.4, 0.7], lids: [-0.1, -0.1] }, { over: 6 });
      yield* a.hold(44);
      a.hit({ head: [-7, 0, 0] }, { long: 1.8 });
      a.mouth('smile');
      yield* a.hold(12);
      a.mouth(null);
      return;
    case 'brow':
      a.hand(side, reach('brow', { fingers: [-0.95, 0.1, 0.2], palm: [0, 0, -1], grip: 'flat' }), { over: 9 });
      a.look('nothing');
      a.mien({ brows: [0.5, 0.5], lids: [-0.2, -0.2] }, { over: 5 });
      yield* a.hold(26);
      a.look('you');
      for (const turn of [11, -11, 9, 0]) {
        a.bend({ head: [0, turn, 0] }, { over: 3, lead: 'all' });
        yield 4;
      }
      return;
    case 'rod':
      has(a, 'rod', side);
      a.hand(other(side), reach('brow', { fingers: [0.3, 0.7, 0.6], grip: 'two' }), { over: 9 });
      yield 11;
      a.nudge(other(side), [-7, 0, 0, 0, 0, 0], { over: 6 });
      yield 6;
      a.hand(side, reach('ear', { grip: 'hold' }), { over: 11, how: 'heavy' });
      a.bend({ waist: [-6, 0, 0], chest: [-4, 0, 0], head: [-3, 0, to(side) * 6] }, { over: 9 });
      yield 12;
      a.hand(other(side), null, { over: 8 });
      a.mien({ lids: [-0.6, -0.6] }, { over: 6 });
      yield* a.hold(40);
      return;
    default: {
      // By the hand, to where his was: that is the whole lesson.
      a.look('your hands');
      a.hand(side, reach('hand', { grip: 'hold' }), { over: 8 });
      a.bend({ waist: [-6, 0, 0], chest: [-3, to(side) * 5, 0] }, { over: 8 });
      yield* a.hold(12);
      if (!a.knows('car.edge r')) return;
      const wing = a.nearest(['car.edge r', 'car.edge l']);
      a.look(() => wing);
      a.hand(side, { on: wing.clone().add(new Vector3(0, 0.05, 0)), fingers: [-0.2, -0.05, 1], palm: [0, -1, 0], elbow: [0.9, -0.2, -0.2], grip: 'laid' }, { over: 11, how: 'heavy' });
      yield 13;
      a.nudge(side, [0, -1.5, 0, 0, 0, 0], { over: 3 });
      yield 3;
      a.hit({ hand_r: [0, 2, 0, 0, 0, 0], head: [-4, 0, 0] });
      a.look('you');
      yield* a.hold(20);
    }
  }
});

// ---- What is let go, and what is only touched

/** Held out over the floor, and three fingers that open. `crumbs`: he looks round first, and it was an accident. */
const drops: Clip = clip(['hands', 'eyes', 'body', 'face'], function* (a, { how, with: thing = how === 'crumbs' ? 'bread' : 'notes' }) {
  const crumbs = how === 'crumbs';
  const side = a.right;
  has(a, thing, side);
  a.look(crumbs ? 'left' : 'you');
  a.hand(side, a.at('held', { grip: 'pinch' }), { over: 7 });
  yield 9;
  if (crumbs) {
    a.look('right');
    a.mien({ lids: [-0.3, -0.3], brows: [0.2, 0.3] }, { over: 4 });
    yield 9;
  }
  a.hand(side, spot(crumbs ? [27, -30, 8] : [16, -10, 40], [0, -0.35, 0.95], [-0.2, -0.95, -0.2], 'pinch'), { over: 10, how: 'heavy' });
  a.bend({ chest: [2, to(side) * 5, 0], neck: [2, 0, 0], head: [4, 0, 0] }, { over: 8 });
  yield 13;
  // Whoever does that doesn't look at it.
  a.look(crumbs ? 'sky' : 'left');
  yield* a.hold(crumbs ? 8 : 15);
  const from = a.stage.things.at(thing) ?? before(a, 0.2, 1, 0.4);
  a.grip(side, 'open', { over: 2 });
  const { yaw } = a.puppet.moves;
  if (crumbs) {
    a.hit(side === 'r' ? { hand_r: [0, -2, 0, 0, 14, 0] } : { hand_l: [0, -2, 0, 0, 14, 0] });
    yield 2;
  } else {
    // Paper takes its time, and goes from side to side.
    for (let t = 0; from.y - 0.055 * t > 0.012; t++) {
      a.put(thing, [from.x + Math.sin(t * 0.55) * 0.07, from.y - 0.055 * t, from.z + Math.cos(t * 0.4) * 0.05], yaw + t * 9);
      yield 1;
    }
    a.put(thing, [from.x, 0.012, from.z], yaw + 60);
    a.tell('drops', 1);
  }
  yield* a.hold(crumbs ? 14 : 20);
  if (crumbs) a.look('floor');
  yield 8;
});

/** Whoever could open it now, and doesn't. */
const handle: Clip = clip(['hands', 'eyes', 'body'], function* (a, { at = 'car.handle' }) {
  const side = a.nearer(at);
  a.look(at);
  yield 4;
  a.hand(side, { on: a.where(at), fingers: [-0.2, 0.05, 1], palm: [-0.1, -0.35, 0.95], elbow: [0.8, -0.8, -0.2], grip: 'hold' }, { over: 11, how: 'heavy' });
  a.bend({ waist: [-4, 0, 0], chest: [-4, to(side) * 5, 0] }, { over: 9 });
  yield* a.hold(30);
  a.look(`hand ${side}`);
  a.bend({ neck: [-4, 0, 0], head: [-6, 0, 0] }, { over: 7 });
  yield* a.hold(14);
  a.nudge(side, [0, 3, -9, 0, 0, 0], { over: 8, how: 'drift' });
  a.grip(side, 'soft', { over: 6 });
  yield 9;
  a.bend({ waist: [2, 0, 0], neck: [0, 0, 0], head: [0, 0, 0] }, { over: 9 });
  yield 8;
});

/** Somebody else's shutter: hand over hand, and each time all of him hangs on it. `once` shows how it is done. */
const shutter: Clip = clip(['hands', 'eyes', 'body', 'face'], function* (a, { at = 'chain', how, times = how === 'once' ? 1 : 3 }) {
  yield* puts_on(a);
  const chain = a.where(at);
  const link = (y: number): Touch => ({ on: chain.clone().setY(y), fingers: [-0.2, 0.75, 0.6], palm: [-0.8, 0, 0.5], elbow: [0.8, -0.8, 0], grip: 'fist' });
  a.look(() => chain.clone().setY(2.3));
  let [high, low]: [Side, Side] = [a.right, a.left];
  a.hand(low, link(1.25), { over: 8 });
  for (let i = 0; i < times; i++) {
    a.hand(high, link(1.86), { over: 7 });
    a.bend({ shift: [0, 1, 3], waist: [3, 0, 0], chest: [4, 0, 0], neck: [5, 0, 0], head: [8, 0, 0], shoulders: [high === 'r' ? 4 : 0, high === 'l' ? 4 : 0, 0] }, { over: 6 });
    yield 8;
    a.mouth('pressed');
    a.hand(high, link(1.02), { over: 7, how: 'heavy', arc: 0 });
    a.bend({ shift: [0, -7, -4], hips: [-5, 0, 0], waist: [-8, 0, 0], chest: [-6, 0, 0], neck: [-2, 0, 0], head: [0, 0, 0], shoulders: [1, 1, 1] }, { over: 7, how: 'heavy' });
    yield 3;
    a.tell('shutter', 1);
    yield 6;
    a.mouth(null);
    [high, low] = [low, high];
  }
  a.bend({ shift: [0, 0, 0], hips: [0, 0, 0], waist: [2, 0, 0], chest: [2, 0, 0] }, { over: 8 });
  a.look('you');
  yield* a.hold(how === 'once' ? 22 : 10);
});

// ---- A small thing between two hands

const NEAR: Spot = spot([2, -6, 20], [-0.6, 0.3, 0.75], [-0.55, 0.2, -0.8], 'pinch');
/** What it is in a hand, for things that nobody modelled: then it is too small to be seen from there. */
const SMALL: Readonly<Partial<Record<string, ThingName>>> = { wire: 'wire', watch: 'watch', coin: 'coin', keys: 'key', spanner: 'spanner', nuts: 'part', hanky: 'hanky' };

/** `how` is the thing. Without one it is something that nobody can see from here. */
const fiddles: Clip = clip(['hands', 'eyes', 'body', 'face'], function* (a, { how = '', with: given }) {
  yield* puts_on(a);
  const [side, helps] = [a.right, a.left];
  const thing = given ?? SMALL[how] ?? null;
  if (thing !== null) has(a, thing, side);
  a.look(`hand ${side}`);
  a.hand(side, thing === 'spanner' ? a.at('offer', { by: [-2, -3, -9], grip: 'hold' }) : NEAR, { over: 8 });
  a.bend({ neck: [-5, 0, 0], head: [-8, 0, to(side) * 4], shoulders: [1, 1, 1.5] }, { over: 8 });
  a.mien({ lids: [-0.35, -0.35], knit: [0.3, 0.3] }, { over: 5 });
  if (how === 'spanner') {
    yield 9;
    for (let i = 0; i < 4; i++) {
      a.nudge(side, [0, i % 2 === 0 ? 4 : 0, 0, 0, 0, 0], { over: 3, how: 'heavy' });
      yield 4.5;
    }
    yield* a.hold(8);
    return;
  }
  if (how === 'watch') {
    a.hand(helps, spot([1, -8, 21], [-0.7, 0.2, 0.7], [-0.4, 0.7, -0.6], 'pinch'), { over: 9 });
    yield 10;
    for (let i = 0; i < 5; i++) {
      a.nudge(helps, [0, 0, 0, i % 2 === 0 ? 26 : -18, 0, 0], { over: 2 });
      yield 3;
    }
    a.nudge(helps, [0, 0, 0, 0, 0, 0]);
    // One ear, the other, and then the forehead: it has to be somewhere.
    a.look('nothing');
    a.hand(helps, null, { over: 9 });
    a.hand(side, a.at('ear', { grip: 'pinch' }), { over: 7 });
    a.bend({ neck: [0, 0, 0], head: [0, 0, to(side) * 8] }, { over: 6 });
    yield* a.hold(16);
    a.take('watch', helps);
    a.hand(helps, a.at('ear', { grip: 'pinch' }), { over: 6 });
    a.hand(side, null, { over: 8 });
    a.bend({ head: [0, 0, to(helps) * 8] }, { over: 6 });
    yield* a.hold(14);
    a.hand(helps, a.at('brow', { by: [0, 1, 3], grip: 'pinch' }), { over: 6 });
    a.bend({ head: [0, 0, 0] }, { over: 5 });
    a.mien({ lids: [-1.2, -1.2] }, { over: 4 });
    yield* a.hold(18);
    return;
  }
  if (how === 'lamp') {
    a.hand(helps, null, { over: 6 });
    a.hand(side, spot([15, 30, 32], [-0.1, 0.9, 0.45], [-0.6, 0.2, 0.7], 'hold', [0.9, -0.5, 0]), { over: 9 });
    a.look(`hand ${side}`);
    a.bend({ neck: [6, 0, 0], head: [10, 0, 0], chest: [4, 0, 0] }, { over: 8 });
    yield 11;
    for (let i = 0; i < 4; i++) {
      a.nudge(side, [0, 0, 0, i % 2 === 0 ? 34 : -20, 0, 0], { over: 3 });
      yield 4;
    }
    a.tell('lamp', 1);
    yield* a.hold(16);
    return;
  }
  if (how === 'switch' || how === 'bag') {
    const place = before(a, to(side) * 0.2, how === 'bag' ? 0.86 : 1.02, 0.5);
    a.hand(helps, null, { over: 6 });
    a.hand(side, { on: place, fingers: [-0.3, -0.35, 0.9], palm: [-0.5, -0.8, 0], elbow: [0.9, -0.5, -0.2], grip: 'soft' }, { over: 8 });
    a.bend({ hips: [-5, 0, 0], waist: [-8, to(side) * 5, 0], chest: [-4, to(side) * 5, 0] }, { over: 8 });
    yield 9;
    for (let i = 0; i < 3 && a.on; i++) {
      a.nudge(side, [i % 2 === 0 ? 4 : -4, -3, 2, i % 2 === 0 ? 20 : -12, 0, 0], { over: 3 });
      a.look(how === 'switch' ? 'car.roof' : i === 1 ? 'nothing' : `hand ${side}`);
      yield* a.hold(how === 'switch' ? 9 : 12);
    }
    a.nudge(side, [0, 0, 0, 0, 0, 0]);
    if (how === 'bag') {
      a.hand(side, NEAR, { over: 8 });
      a.mien({ brows: [0.7, 0.9], lids: [0, 0] }, { over: 4 });
      yield* a.hold(18);
    }
    return;
  }
  if (how === 'light') {
    yield 6;
    a.hand(side, spot([6, 14, 27], [-0.5, 0.4, 0.75], [-0.75, 0.1, -0.6], 'pinch'), { over: 7 });
    a.bend({ neck: [4, 0, 0], head: [6, 0, to(side) * -8] }, { over: 7 });
    a.mien({ lids: [-0.2, -1.2], brows: [0.2, -0.6], cheeks: [0, 0.8] }, { over: 4 });
    yield* a.hold(22);
    a.mien({ lids: [0, 0], brows: [0, 0.4], cheeks: [0, 0] }, { over: 4 });
    a.hand(side, 'breast_pocket', { over: 8 });
    a.look('you');
    yield 9;
    if (thing !== null) a.put(thing);
    yield* a.hold(8);
    return;
  }
  if (how === 'coin') {
    const table = a.knows('bench_front') ? a.nearest(['bench_front', 'bench_top']) : before(a, 0, 0.9, 0.45);
    a.hand(side, { on: table.clone().add(new Vector3(0, 0.05, 0)), fingers: [-0.2, -0.7, 0.6], palm: [-0.8, 0, 0.3], grip: 'pinch' }, { over: 9 });
    yield 10;
    a.nudge(side, [0, 1, 0, 80, 0, 0], { over: 2, how: 'flick' });
    a.put('coin', table.toArray());
    a.look(() => table);
    yield 3;
    a.nudge(side, [0, 13, 0, 0, 0, 0], { over: 4 });
    a.grip(side, 'flat');
    for (let i = 0; i < 12; i++) {
      a.put('coin', [table.x + Math.sin(i) * 0.02, table.y, table.z + Math.cos(i) * 0.02], i * 97);
      yield 1.5;
    }
    a.nudge(side, [0, -4, 0, 0, 0, 0], { over: 1.5, how: 'quick' });
    yield 2;
    a.tell('rap', 0.6);
    a.hit({ head: [-3, 0, 0], chest: [-2, 0, 0] });
    a.look('street');
    yield* a.hold(14);
    return;
  }
  a.hand(helps, spot([2, -9, 20], [-0.6, 0.3, 0.75], [-0.5, 0.4, -0.75], how === 'nuts' ? 'cup' : 'pinch'), { over: 9 });
  yield 10;
  for (let i = 0; i < 3 && a.on; i++) {
    for (let k = 0; k < 4; k++) {
      const s = k % 2 === 0 ? 1 : -1;
      a.nudge(side, [2 * s, 1.4 * s, 0, 14 * s, 0, 0], { over: 2.4 });
      a.nudge(helps, [1 + s, -s, 0, -10 * s, 0, 0], { over: 2.8 });
      yield a.between(2.5, 4);
    }
    if (how === 'nuts') a.look('you');
    else if (how === 'wire' || how === 'label') {
      // Along it, with one eye.
      a.hand(side, spot([8, 5, 31], [-0.45, 0.1, 0.9], [-0.85, 0, -0.4], 'pinch'), { over: 6 });
      a.bend({ neck: [2, 0, 0], head: [3, 0, 0] }, { over: 5 });
      a.mien({ lids: [-0.2, -1.2], brows: [0.2, -0.6], cheeks: [0, 0.8] }, { over: 4 });
      yield* a.hold(15);
      a.mien({ lids: [-0.35, -0.35], brows: [0, 0], cheeks: [0, 0] }, { over: 4 });
      a.bend({ neck: [-5, 0, 0], head: [-8, 0, to(side) * 4] }, { over: 5 });
      a.hand(side, NEAR, { over: 6 });
      yield 6;
    } else yield* a.hold(a.between(5, 12));
    if (how !== 'nuts') a.look(`hand ${side}`);
  }
  a.nudge(side, [0, 0, 0, 0, 0, 0]);
  a.nudge(helps, [0, 0, 0, 0, 0, 0]);
  yield 4;
});

// ---- To read, to write

/** `paper`: at the end of both arms, and now and then somebody is read over the top of it. With `at` it is a list on a wall. */
const reads: Clip = clip(['hands', 'eyes', 'body', 'face'], function* (a, { at, how = 'paper', times = 3 }) {
  if (how === 'list') {
    const place = a.where(at ?? 'ahead');
    const side = a.right;
    a.look(() => place);
    a.bend({ hips: [-3, 0, 0], waist: [-7, 0, 0], chest: [-3, 0, 0], neck: [-3, 0, 0], head: [5, 0, 0] }, { over: 9 });
    yield 9;
    const near = place.distanceTo(a.puppet.position.setY(place.y)) < 0.95;
    for (let line = 0; line < times + 1 && a.on; line++) {
      if (near) a.hand(side, { on: place.clone().add(flat(a.puppet.moves.yaw, -0.12, 0)).add(new Vector3(0, 0.1 - line * 0.07, 0)), fingers: [-0.1, 0.55, 0.85], palm: [-0.2, -0.75, 0.6], grip: 'point' }, { over: line === 0 ? 9 : 5 });
      yield near ? 7 : 3;
      for (let word = 0; word < 6; word++) {
        a.nudge(side, [word * 3.4, 0, 0, 0, 0, 0], { over: 3 });
        a.bend({ head: [5, 6 - word * 2.4, 0] }, { over: 3 });
        a.mouth(word % 2 === 0 ? 'small' : 'closed');
        yield a.between(2.5, 4.5);
      }
      if (line === 1) {
        // This one he reads again.
        a.mien({ brows: [0.9, 1], lids: [0.2, 0.2] }, { over: 3 });
        yield* a.hold(12);
        a.mien({ brows: [0, 0], lids: [0, 0] }, { over: 4 });
      }
    }
    a.mouth(null);
    a.hand(side, null, { over: 8 });
    a.bend({ hips: [0, 0, 0], waist: [2, 0, 0], head: [0, 0, 0], neck: [0, 0, 0] }, { over: 8 });
    yield 10;
    return;
  }
  yield* puts_on(a);
  const page = (y = 0): void => {
    a.hand('l', spot([20, -9 + y, 33], [-0.1, 0.25, 0.97], [-1, 0, 0], 'hold'), { over: 9 });
    a.hand('r', spot([20, -9 + y, 33], [-0.1, 0.25, 0.97], [-1, 0, 0], 'pinch'), { over: 9.5 });
  };
  has(a, 'newspaper', 'l');
  a.look('hand l');
  page();
  a.bend({ neck: [3, 0, 0], head: [3, 0, 0], waist: [3, 0, 0], shoulders: [0.8, 0.8, 0] }, { over: 9 });
  a.mien({ lids: [-0.3, -0.3], brows: [0.35, 0.35] }, { over: 6 });
  yield 10;
  const lines = (): Vector3 => a.where('hand l').add(flat(a.puppet.moves.yaw, 0.2, 0)).setY(a.where('hand l').y + 0.05);
  a.look(lines);
  if (how === 'folds') {
    a.hand('r', spot([-13, -7, 30], [-0.3, 0.3, 0.9], [-0.6, 0, -0.6], 'hold'), { over: 9, how: 'heavy' });
    yield 11;
    a.put('newspaper');
    a.hand('l', a.at('held'), { over: 7 });
    a.hand('r', null, { over: 8 });
    a.look('clock');
    yield* a.hold(18);
    return;
  }
  for (let i = 0; i < times && a.on; i++) {
    for (let k = 0; k < 4 && a.on; k++) {
      a.bend({ head: [3 - k, 5 - k * 3, 0] }, { over: 8 });
      yield* a.hold(a.between(10, 18));
    }
    if (i === 0) {
      // Not everything he reads is in the newspaper.
      a.look('you');
      page(-7);
      a.bend({ head: [-3, 0, 0] }, { over: 5 });
      yield* a.hold(20);
      a.look(lines);
      page();
    } else if (i === 1) {
      a.hand('r', spot([-9, -6, 30], [-0.4, 0.3, 0.85], [-0.6, 0, -0.6], 'pinch'), { over: 7 });
      yield 8;
      page();
      yield 9;
    }
  }
});

/** One knuckle on something that isn't a wing, and a look whether anybody has got it. */
const knocks: Clip = clip(['hands', 'eyes', 'body'], function* (a, { at = 'wall', times = 2 }) {
  const side = a.nearer(at);
  const place = a.where(at);
  a.look(at);
  yield 4;
  const wall = place.y > 1.25;
  a.hand(side, { on: place, fingers: wall ? [-0.1, 0.55, 0.85] : [-0.1, -0.05, 1], palm: wall ? [-0.1, -0.85, 0.5] : [-0.2, -1, 0], elbow: [0.9, -0.3, -0.2], grip: 'fist' }, { over: 9 });
  a.bend({ waist: [-4, 0, 0], chest: [-3, to(side) * 5, 0] }, { over: 8 });
  yield 10;
  yield* raps(a, side, times, 1.1);
  a.look('you');
  a.mien({ brows: [0.4, 0.7] }, { over: 4 });
  yield* a.hold(14);
});

/** Chalk on a wall, a pencil that crosses it `out` again, a finger in the `dust`, and one that `blows` it away. */
const draws: Clip = clip(['hands', 'eyes', 'body', 'face'], function* (a, { at = 'wall', how = '', times = 4 }) {
  const side = a.right;
  const thing: ThingName | undefined = how === '' ? 'chalk' : how === 'out' ? 'pencil' : undefined;
  if (thing !== undefined) has(a, thing, side);
  const place = a.where(at);
  const flatly = place.y < 1.2;
  a.look(at);
  yield 4;
  a.hand(side, { on: place, fingers: flatly ? [-0.15, -0.35, 1] : [-0.25, 0.7, 0.7], palm: flatly ? [0, -1, 0] : [-0.5, -0.5, 0.6], elbow: [0.9, -0.5, -0.2], grip: thing === undefined ? 'point' : 'pinch' }, { over: 10 });
  a.bend(flatly ? { hips: [-6, 0, 0], waist: [-10, 0, 0], chest: [-6, 0, 0], neck: [-4, 0, 0], head: [-5, 0, to(side) * 5] } : { waist: [-3, 0, 0], neck: [-1, 0, 0], head: [0, 0, to(side) * 6] }, { over: 9 });
  a.mouth('pressed');
  yield 11;
  for (let i = 0; i < times && a.on; i++) {
    const [x, y] = [a.between(-7, 7), a.between(-4, 5)];
    a.nudge(side, flatly ? [x, 0, y, 0, 0, 0] : [x, y, 0, 0, 0, 0], { over: 3 });
    a.tell('chalk', 1);
    yield 3.5;
    a.nudge(side, flatly ? [x + 6, 0, -y, 0, 0, 0] : [x + 1, y - 8, 0, 0, 0, 0], { over: 3, how: 'quick' });
    yield a.between(3, 6);
  }
  // Back a little, and a look at it with the head aside.
  a.hand(side, a.at('held', { grip: thing === undefined ? 'point' : 'pinch' }), { over: 7 });
  a.nudge(side, [0, 0, 0, 0, 0, 0]);
  a.bend({ hips: [0, 0, 0], waist: [4, 0, 0], chest: [3, 0, 0], neck: [2, 0, 0], head: [2, 0, to(side) * -10] }, { over: 8 });
  yield* a.hold(18);
  if (how === 'out') {
    a.hand(side, { on: place, fingers: [-0.25, 0.7, 0.7], palm: [-0.5, -0.5, 0.6], grip: 'pinch' }, { over: 6 });
    yield 7;
    a.nudge(side, [14, -9, 0, 0, 0, 0], { over: 3, how: 'quick' });
    a.tell('chalk', 1.6);
    yield 5;
  } else if (how === 'blows') {
    a.bend({ waist: [-14, 0, 0], chest: [-8, 0, 0], neck: [-6, 0, 0] }, { over: 6 });
    yield 6;
    a.mouth('small');
    a.mien({ cheeks: [1, 1] }, { over: 2 });
    yield 8;
    a.mien({ cheeks: [0, 0] }, { over: 3 });
  }
  a.mouth(null);
  yield 6;
});

// ---- And the rest of the day

/** Long strokes towards you, and one always comes too close to somebody's shoes. `carries` takes it for a walk. */
const broom: Clip = clip(['hands', 'eyes', 'body'], function* (a, { times = 6 }) {
  yield* puts_on(a);
  const [low, high] = [a.right, a.left];
  a.take('broom', high);
  a.hand(high, spot([-1, 2, 25], [-0.7, 0, 0.7], [-0.6, -0.2, -0.75], 'fist'), { over: 9 });
  a.hand(low, spot([-3, -22, 26], [-0.7, 0, 0.7], [-0.65, 0.1, -0.75], 'fist'), { over: 9 });
  a.bend({ hips: [-5, 0, 0], waist: [-9, 0, 0], chest: [-6, 0, 0], neck: [-3, 0, 0], head: [-6, 0, 0] }, { over: 9 });
  a.look('floor');
  yield 10;
  for (let i = 0; i < times && a.on; i++) {
    const s = to(high);
    a.nudge(high, [-4, 0, 2, 0, 0, 24], { over: 7, how: 'heavy' });
    a.nudge(low, [9, 0, 6, 0, 0, 0], { over: 7, how: 'heavy' });
    a.bend({ waist: [-10, s * -12, 0], chest: [-6, s * -10, 0] }, { over: 7, how: 'heavy' });
    yield 9;
    a.nudge(high, [2, 2, 0, 0, 0, -10], { over: 6 });
    a.nudge(low, [-5, 2, 0, 0, 0, 0], { over: 6 });
    a.bend({ waist: [-8, s * 6, 0], chest: [-5, s * 6, 0] }, { over: 6 });
    if (i === 2) a.glance('you', 9);
    yield 8;
  }
  yield 3;
});

/** One pocket after the other. `seat`: the chair, until somebody sits on it. `roof`: twice, while nobody looks. */
const pats: Clip = clip(['hands', 'eyes', 'body', 'face'], function* (a, { how = 'pockets', at }) {
  if (how !== 'pockets') {
    const place = edge(a, a.where(at ?? 'floor'));
    const side = a.nearer(at ?? 'floor');
    a.look(how === 'roof' ? 'you' : () => place);
    if (how === 'roof') {
      a.glance('left', 5);
      yield 8;
    }
    a.hand(side, { on: place.clone().add(new Vector3(0, 0.02, 0)), fingers: [-0.1, -0.05, 1], palm: [0, -1, 0], elbow: [0.9, -0.2, -0.2], grip: 'flat' }, { over: 9 });
    if (place.y < 0.8) a.bend({ hips: [-12, 0, 0], waist: [-14, 0, 0], chest: [-6, 0, 0] }, { over: 9 });
    yield 10;
    for (let i = 0; i < (how === 'roof' ? 2 : 4); i++) {
      a.nudge(side, [0, 5, 0, 0, 8, 0], { over: 2 });
      yield 2.5;
      a.nudge(side, [0, 0, 0, 0, 0, 0], { over: 1.3, how: 'quick' });
      yield 1;
      a.tell('rap', 0.3);
      yield how === 'roof' ? 1 : 2;
      if (i === 1) a.look('you');
    }
    yield* a.hold(how === 'roof' ? 6 : 14);
    return;
  }
  const pocket = (side: Side, where: Where | 'heart' | 'pocket' | 'belly'): void => {
    a.hand(side, where, { over: 5, how: 'quick' });
    a.hit(side === 'r' ? { hand_r: [0, 0, -1.5, 0, 0, 0] } : { hand_l: [0, 0, -1.5, 0, 0, 0] }, { at: 5 });
  };
  yield* puts_on(a);
  a.look('floor');
  a.mien({ knit: [0.4, 0.4] }, { over: 4 });
  pocket('r', 'heart');
  yield 7;
  pocket('l', 'heart');
  yield 7;
  pocket('r', 'pocket');
  a.bend({ chest: [0, -8, -3] }, { over: 5 });
  yield 7;
  pocket('l', 'pocket');
  a.bend({ chest: [0, 8, 3] }, { over: 5 });
  yield 7;
  a.hand('r', { from: 'back', at: [9, -6, 1.5], fingers: [-0.3, -1, 0], palm: [0, 0, 1], elbow: [1, 0, -0.5], grip: 'soft' }, { over: 6 });
  a.look('sky');
  yield 12;
  // They hang where they have hung for thirty years.
  a.look('hand l');
  a.hand('l', a.at('heart', { by: [2, -8, 1], grip: 'pinch' }), { over: 7 });
  a.bend({ chest: [0, 0, 0], neck: [-7, 0, 0], head: [-12, 0, 0] }, { over: 7 });
  a.mien({ knit: [0, 0], brows: [0.9, 0.9] }, { over: 4 });
  yield* a.hold(18);
});

/** A bite, a look, and a jaw that has all day. `how` is what it is: `bread`, `apple`, `spoon`. */
const eats: Clip = clip(['hands', 'eyes', 'face', 'body'], function* (a, { how = 'bread', times = 3 }) {
  yield* puts_on(a);
  const side = a.right;
  has(a, how as ThingName, side);
  const plate = a.at('held', { by: [0, -4, 0], grip: how === 'apple' ? 'hold' : 'pinch' });
  a.hand(side, plate, { over: 8 });
  a.hand(other(side), a.at('before_belly', { grip: 'cup' }), { over: 9 });
  a.look(`hand ${side}`);
  yield 9;
  for (let i = 0; i < times && a.on; i++) {
    a.hand(side, a.at('mouth', { by: [1, -2.5, 4], grip: how === 'apple' ? 'hold' : 'pinch' }), { over: 6 });
    a.bend({ neck: [-5, 0, 0], head: [-3, 0, 0] }, { over: 6 });
    yield 5;
    a.mouth('open');
    a.follow({ jaw: [14] });
    yield 3;
    a.mouth('teeth');
    a.follow({ jaw: [0] });
    a.hit({ head: [4, 0, 0] });
    yield 2;
    a.hand(side, plate, { over: 7 });
    a.bend({ neck: [0, 0, 0], head: [2, 0, 0] }, { over: 6 });
    a.look(a.pick(['you', 'your hands', 'you', 'street']));
    const cheek = a.pick([1, 0]);
    for (let k = 0; k < 9 && a.on; k++) {
      // The jaw goes round, not up and down.
      a.mouth(k % 2 === 0 ? 'pressed' : 'closed');
      a.follow({ jaw: [k % 2 === 0 ? 3 : 0] });
      a.mien({ cheeks: k % 2 === 0 ? [0.2 + cheek * 0.8, 1 - cheek * 0.8] : [0.1, 0.1] }, { over: 2 });
      yield 4;
    }
    a.hit({ neck: [-3, 0, 0] });
    a.mien({ cheeks: [0, 0] }, { over: 3 });
    yield a.between(5, 12);
  }
  a.mouth(null);
});

/** One shoe off, and the sole flat on the concrete: from here it comes up through the leg. */
const shoe: Clip = clip(['hands', 'eyes', 'body', 'face'], function* (a) {
  const side = a.right;
  a.look('feet');
  a.weight(other(side));
  a.bend({ hips: [-12, 0, 0], waist: [-22, 0, to(side) * 5], chest: [-14, 0, 0] }, { over: 9 });
  a.foot(side, { front: 14, heel: 30 }, { over: 7, high: 9 });
  a.hand(side, { from: 'knee', at: [5, -16, 10], fingers: [-0.1, -0.9, 0.4], palm: [-0.6, 0, -0.7], elbow: [1, 0, -0.2], grip: 'hold' }, { over: 10 });
  yield 13;
  a.nudge(side, [0, 4, 0, 0, 0, 0], { over: 3, how: 'quick' });
  yield 5;
  a.bend({ hips: [0, 0, 0], waist: [3, 0, 0], chest: [2, 0, 0] }, { over: 10 });
  a.foot(side, { front: 10 }, { over: 8 });
  a.hand(side, 'behind_ear', { over: 9, at: 6 });
  yield 14;
  a.look('nothing');
  a.mien({ lids: [-1.2, -1.2], brows: [0.4, 0.4] }, { over: 6 });
  yield* a.hold(44);
  a.mien({ lids: [0, 0] }, { over: 4 });
  a.look('you');
  a.foot(side, {}, { over: 7 });
  yield 10;
});

/** Up with it, both arms in, and it isn't in there either. */
const boot: Clip = clip(['hands', 'eyes', 'body', 'face'], function* (a, { at = 'car.boot' }) {
  yield* puts_on(a);
  const lid = a.where('car.tail');
  a.look(at);
  a.hand('both', { on: lid, fingers: [0, 0.2, 1], palm: [0, 1, 0], elbow: [0.8, -0.8, -0.2], grip: 'hold' }, { over: 8 });
  yield 9;
  a.tell('boot', 1);
  a.hand('both', { on: () => lid.clone().setY(1.55), fingers: [0, 0.7, 0.7], palm: [0, 0.4, 0.9], elbow: [0.8, -0.8, -0.2], grip: 'flat' }, { over: 7, how: 'wind' });
  a.bend({ chest: [6, 0, 0], shift: [0, 1, 2] }, { over: 7 });
  yield 10;
  a.hand('both', null, { over: 6 });
  a.bend({ hips: [-13, 0, 0], waist: [-18, 0, 0], chest: [-10, 0, 0], head: [0, 0, 6] }, { over: 9 });
  yield* a.hold(20);
  a.mien({ brows: [0.3, 0.8] }, { over: 5 });
  a.bend({ hips: [0, 0, 0], waist: [2, 0, 0], chest: [4, 0, 0], head: [0, 0, 0] }, { over: 8 });
  yield 8;
  const side = a.right;
  a.hand(side, { on: () => lid.clone().setY(1.5), fingers: [0, 0.4, 0.9], palm: [0, -0.9, 0.3], elbow: [0.8, -0.6, 0], grip: 'flat' }, { over: 6 });
  yield 7;
  a.tell('boot', 0);
  a.hand(side, { on: lid, fingers: [0, 0, 1], palm: [0, -1, 0], elbow: [0.8, -0.6, -0.2], grip: 'flat' }, { over: 3, how: 'heavy' });
  a.bend({ waist: [-6, 0, 0], chest: [-4, 0, 0] }, { over: 3 });
  yield 4;
  a.hit({ head: [-4, 0, 0] });
  yield* a.hold(12);
});

/** Away with it, whatever it is: steam, or a heat that nobody else feels. */
const fans: Clip = clip(['hands', 'eyes', 'body', 'face'], function* (a, { at, with: thing, times = 7 }) {
  const side = a.right;
  if (thing !== undefined) has(a, thing, side);
  if (at !== undefined) a.look(at);
  a.hand(side, spot([15, 2, 24], [-0.5, 0.6, 0.6], [-0.5, -0.1, 0.85], 'flat'), { over: 6 });
  a.bend({ chest: [5, 0, 0], neck: [3, to(side) * -6, 0], head: [3, to(side) * -10, 0] }, { over: 6 });
  a.mien({ lids: [-0.6, -0.6], knit: [0.4, 0.4] }, { over: 4 });
  yield 7;
  for (let i = 0; i < times && a.on; i++) {
    const s = i % 2 === 0 ? 1 : -1;
    a.nudge(side, [9 * s, 2 * s, 2, 0, 0, 24 * s], { over: 2.4, how: 'quick' });
    yield 3;
  }
  yield 3;
});

// ---- Three chains and five glasses

/** Straight down from a bent arm; it swings a little after him. */
const HUNG: Spot = { from: 'chest', at: [17, -3, 19], fingers: [-0.1, -0.1, 1], palm: [-1, 0, 0], elbow: [0.7, -0.9, -0.3], grip: 'hold' };

/** One glass where a hand will find it, taken off the tray by its rim, and the tray doesn't notice. `turns`: the tray once on its chains. */
const tray: Clip = clip(['hands', 'eyes', 'body'], function* (a, { how = 'puts', at }) {
  const side = a.has('tray') === 'l' ? 'l' : 'r';
  has(a, 'tray', side);
  a.hand(side, HUNG, { over: 5 });
  yield 4;
  if (how === 'turns') {
    a.look(`hand ${side}`);
    for (let i = 0; i < 24; i++) {
      nudged(a, side, [Math.sin(i * 0.5) * 2.5, 0, Math.cos(i * 0.5) * 2.5, 0, 0, 0]);
      yield 1;
    }
    a.look('you');
    yield* a.hold(10);
    return;
  }
  const place = at === undefined ? before(a, 0.15, 0.9, 0.55) : a.where(at);
  const free = other(side);
  const glass = (): Vector3 => a.where(`hand ${side}`).add(flat(a.puppet.moves.yaw, to(free) * 0.08, 0)).add(new Vector3(0, -0.29, 0));
  a.look(glass);
  a.hand(free, { on: glass, fingers: [-0.3, -0.75, 0.6], palm: [-0.9, 0.1, 0.1], elbow: [0.9, -0.3, -0.2], grip: 'open' }, { over: 7 });
  a.bend({ waist: [-5, to(free) * -6, 0], chest: [-4, to(free) * -6, 0], neck: [-4, 0, 0] }, { over: 7 });
  yield 9;
  a.take('tea', free);
  a.grip(free, 'glass', { over: 2 });
  a.look(() => place);
  a.bend({ waist: [-7, to(free) * 5, 0], chest: [-4, to(free) * 5, 0] }, { over: 8 });
  a.hand(free, { on: place.clone().add(new Vector3(0, GLASS_HIGH, 0)), fingers: [-0.2, -0.2, 1], palm: [-1, 0, 0], elbow: [0.8, -0.8, -0.2], grip: 'glass' }, { over: 10, how: 'heavy' });
  yield 11;
  a.put('tea', place.toArray());
  a.tell('put', 1);
  a.grip(free, 'open', { over: 2 });
  yield 3;
  a.hand(free, null, { over: 8 });
  a.bend({ waist: [0, 0, 0], chest: [2, 0, 0], neck: [0, 0, 0] }, { over: 8 });
  a.look('you');
  a.hit({ head: [-6, 0, 0] }, { long: 1.5, at: 4 });
  yield* a.hold(12);
});

export const STORY = {
  caught, behind_hand, bares, wears, counts, thermos, rod, touches_you, drops, handle, shutter, fiddles, reads, raps: knocks, draws, broom, pats, eats, shoe, boot, fans, tray,
} as const satisfies Readonly<Record<string, Clip>>;
