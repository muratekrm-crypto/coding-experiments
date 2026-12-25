/**
 * The scene this game is sold by: somebody comes to fetch his car, turns the key and listens, and
 * whoever has worked on it reads his face. One gets in, as he has done every day for thirty years.
 * The other doesn't: he leans in with one arm, because he wants to see your face while he listens.
 *
 * What there is to hear comes from `ears`, so the same few lines are a different scene each time:
 * nothing, a noise that comes and goes, or one that nobody can stand beside.
 */
import { Vector3 } from 'three';
import { ahead, between, ease, yawOf } from '../puppet-moves.ts';
import { POSES } from '../puppet-poses.ts';
import { ALL, clip } from './actor.ts';
import type { Actor, Clip, Ears, Script } from './actor.ts';
import { aims, at_wheel, other, raps, seatOf } from './basics.ts';
import { gathers, holding, housed, outdoors, skirt, stuffs_in } from './dress.ts';
import { ON_THE_EAR, puts_on } from './hat.ts';
import type { Spot as Placed, Touch, Where } from './spots.ts';

type Hearing = 'off' | 'starts' | Ears['noise'];
const hearing = ({ engine, noise }: Ears): Hearing => (engine === 0 ? 'off' : engine === 1 ? 'starts' : noise);

/** Goes on with a script for as long as something is true. Ears are quicker than any gesture. */
function* during(a: Actor, is: () => boolean, script: Script): Script {
  for (const poses of script) {
    for (let left = poses; left > 0; left -= 1) {
      yield Math.min(1, left);
      if (!is() || !a.on) return;
    }
  }
}

/** Where he is while he listens: at the wheel, in the open door, or simply near it. */
type Spot = 'wheel' | 'door' | 'near';
type Listener = Readonly<Record<Hearing, (a: Actor, at: Spot) => Script>>;

const seconds = (n: number) => n * 12;
/** The frame of a window is lower than a head: out and in again goes below it. */
const ducks = (a: Actor, over: number): void => a.bend({ shift: [-7, -4, -2], waist: [-21, 4, 11], chest: [-16, 5, 11], neck: [-5, 0, 0], head: [13, 0, -2] }, { over, lead: 'all', exact: true });
export const pulls_in = (a: Actor, over = 9): void => {
  ducks(a, over * 0.5);
  a.bend({ shift: [0, 0, 0], waist: [0, 0, 0], chest: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0] }, { over: over * 0.8, at: over * 0.5 });
};
/** The body of whoever sits comes out of the window as far as the shoulder; whoever stands leans to the bonnet. */
const lends_an_ear = (a: Actor, at: Spot, much = 1, over = 10): void => {
  if (at === 'wheel') {
    ducks(a, over * 0.55);
    a.bend({ shift: [-13 * much, -2, 1], waist: [-3 * much, 5 * much, 18 * much], chest: [-3 * much, 7 * much, 19 * much], neck: [-1 * much, 0, 3 * much], head: [8 * much, -4 * much, -9 * much] }, { over: over * 0.7, at: over * 0.55, lead: 'all', exact: true });
    ledge(a, over);
  } else a.bend({ hips: [-3 * much, 0, 0], waist: [-7 * much, 0, 0], chest: [-6 * much, 6 * much, 0], neck: [-3 * much, 0, 0], head: [2 * much, 13 * much, 9 * much] }, { over, lead: 'head' });
};
/** A forearm where the glass has gone down. */
export const ledge = (a: Actor, over = 9): void => {
  a.hand('l', { on: a.where('car.ledge'), fingers: [0.25, -0.5, 0.8], palm: [-0.15, -1, 0], elbow: [0.8, 0.5, -0.7], grip: 'soft' }, { over });
};

// ---- Hayri. He is afraid of both: that it is still there, and that it is gone and he has no reason to come any more.

const hayri: Listener = {
  /** It is quiet because it is off. He says he is sorry, as if it were his fault. */
  *off(a, at) {
    if (at === 'wheel') lends_an_ear(a, at, 0.9, 12);
    a.look('you');
    a.mien({ knit: [-0.9, -0.9], brows: [0.5, 0.5], lids: [-0.1, -0.1] }, { over: 7 });
    yield seconds(1.3);
    a.mouth('pressed');
    for (const turn of [8, -8, 6, 0]) {
      a.bend({ head: [-3, turn, 5] }, { over: 5, lead: 'all' });
      yield 5.5;
    }
    a.look('car.bonnet');
    a.mouth(null);
    for (;;) {
      yield* a.hold(a.between(30, 60));
      a.look(a.pick(['you', 'car.bonnet', 'nothing']));
    }
  },
  *starts(a, at) {
    a.look(at === 'wheel' ? 'car.dash' : 'car.bonnet');
    a.mouth('pressed');
    a.mien({ brows: [0.5, 0.5], knit: [-0.6, -0.6] }, { over: 3 });
    // While it turns over he stays inside with it, bent over the wheel as if it needed help.
    a.bend({ shoulders: [3.6, 3.6, 0.8], ...(at === 'wheel' ? { waist: [-7, 3, 3], chest: [-8, 4, 3], neck: [-2, 0, 0], head: [6, 4, 3] } : { neck: [-3, 0, 0], head: [3, 0, 0] }) }, { over: 4 });
    for (;;) {
      a.hit({ chest: [1, 0, 0.8], head: [-1.6, 0, 1.2] });
      yield 2;
      a.hit({ chest: [-1, 0, -0.8], head: [1.6, 0, -1.2] });
      yield 2;
    }
  },
  *quiet(a, at) {
    const inside = at === 'wheel';
    // First nothing at all. He has stopped breathing.
    a.mouth('pressed');
    a.look(inside ? 'car.bonnet' : 'car.engine');
    a.mien({ brows: [0.55, 0.55], knit: [-0.5, -0.5], lids: [0.2, 0.2] }, { over: 3 });
    yield seconds(0.7);
    lends_an_ear(a, at);
    if (!inside) a.hand(a.right, 'behind_ear', { over: 10 });
    a.mien({ lids: [-0.95, -0.95], brows: [0.3, 0.3], knit: [0.2, 0.2] }, { over: 7, at: 5 });
    yield seconds(2.5);
    // One eye. It is still quiet.
    a.mien({ lids: [0, -0.95], brows: [0.9, 0.1] }, { over: 3 });
    a.glance('you', 14);
    yield seconds(1.1);
    a.mien({ lids: [0.2, 0.2], brows: [0.8, 0.8], knit: [-0.8, -0.8] }, { over: 4 });
    a.look('you');
    a.bend({ head: [2, 0, 4] }, { over: 6 });
    yield seconds(1.2);
    // That can't be. The other ear.
    a.look(inside ? 'car.wheel fl' : 'car.bonnet');
    a.bend(inside ? { waist: [-2, 9, 19], chest: [-6, 10, 18], head: [-4, 12, -9] } : { head: [-1, -10, -9] }, { over: 9, exact: true });
    a.mien({ knit: [0.4, 0.4], brows: [0.1, 0.1], lids: [-0.35, -0.35] }, { over: 5 });
    yield seconds(2);
    // And then it goes out of him, all of it: shoulders, breath, thirty nights.
    if (!inside) a.hand(a.right, null, { over: 12 });
    a.look('nothing');
    a.mouth('open');
    a.mien({ lids: [-0.7, -0.7], brows: [0.6, 0.6], knit: [-0.9, -0.9] }, { over: 6 });
    a.bend({ ...(inside ? { waist: [5, 4, 15], chest: [-7, 4, 13] } : { shift: [0, -1, -2], waist: [2, 0, 0], chest: [-7, 0, 0] }), shoulders: [-3, -3, 1], neck: [0, 0, 0], head: [-6, 0, 3] }, { over: 14, how: 'heavy', exact: true });
    yield seconds(1.6);
    a.mouth('half');
    a.feel('amused', 12);
    a.mien({ lids: [-0.15, -0.15], brows: [0.1, 0.1], knit: [-0.7, -0.7] }, { over: 8 });
    // It gets a pat, as a horse does. He doesn't look at anybody while he does it.
    if (inside) {
      a.look('car.flank');
      a.hand('l', { on: a.where('car.flank'), fingers: [0.1, -1, 0.25], palm: [-1, 0, 0], elbow: [0.5, 1, -0.5], grip: 'flat' }, { over: 9 });
      yield 10;
      yield* pats(a, 'l', [5, 0, 0]);
    } else yield 9;
    a.look('you');
    a.mouth('smile');
    a.bend({ head: [-9, 0, 4], neck: [-4, 0, 0] }, { over: 7 });
    yield seconds(0.9);
    a.bend({ head: [2, 0, 5], neck: [0, 0, 0], shoulders: [-1, -1, 0] }, { over: 9 });
    yield seconds(2.2);
    // Now there is no reason to come on Tuesday.
    a.mouth(null);
    a.feel(null, 14);
    if (inside) ledge(a, 12);
    a.look(inside ? 'car.mirror' : 'floor');
    a.mien({ lids: [-0.35, -0.35], knit: [-0.6, -0.6], brows: [0.1, 0.1] }, { over: 14 });
    a.bend({ neck: [-4, 0, 0], head: [-7, 0, 3] }, { over: 14 });
    for (;;) {
      yield* a.hold(a.between(30, 60));
      a.look(a.pick(['car.bonnet', 'you', 'nothing']));
      a.mien({ lids: [-0.2, -0.2] }, { over: 5 });
    }
  },
  *chirps(a, at) {
    const inside = at === 'wheel';
    const points = inside ? 'l' : a.right;
    const finger = inside ? { on: a.where('car.finger'), fingers: [-0.05, 1, 0.1], palm: [-0.3, 0, 0.95], elbow: [0.6, -1, -0.5], grip: 'point' } as const : a.at('finger_up', { by: [6, 2, 0] });
    a.look('car.bonnet');
    lends_an_ear(a, at, 0.95, 7);
    a.mouth('pressed');
    a.mien({ lids: [-0.4, -0.4], knit: [0.3, 0.3], brows: [0.2, 0.2] }, { over: 5 });
    let [had, times, since] = [a.ears.chirps, 0, 0];
    for (;;) {
      yield 1;
      since++;
      if (a.ears.chirps === had) {
        // Between two of them he waits for the next one, and his shoulders wait with him.
        if (since === 12) a.bend({ shoulders: [2.6, 2.6, 0.6] }, { over: 18, how: 'drift' });
        continue;
      }
      [had, since] = [a.ears.chirps, 0];
      times++;
      a.hit({ head: [6, 0, -8], neck: [3, 0, 0], shoulders: [3.4, 3.4, 0], brows: [0.8, 0.9], lids: [0.8, 0.8], cheeks: [0.5, 0.2] }, { long: 1.7 });
      a.bend({ shoulders: [0.6, 0.6, 0] }, { over: 7, at: 3 });
      if (times === 1) {
        // There. The finger was quicker than he.
        a.hand(points, finger, { over: 3, how: 'quick' });
        a.look('you');
        a.mien({ lids: [0.15, 0.15], knit: [-0.8, -0.8], brows: [0.7, 0.7] }, { over: 3 });
      } else if (times === 2) {
        a.nudge(points, [0, 3, 3, 0, 12, 0], { over: 2, how: 'quick' });
        a.nudge(points, [0, 0, 0, 0, 0, 0], { over: 3, at: 3 });
        a.look('car.bonnet');
        a.mien({ lids: [-0.5, -0.5], knit: [0.2, 0.2], brows: [0.3, 0.3] }, { over: 5, at: 4 });
      } else {
        // He knows it by heart and says it along with it, sadly.
        a.mouth('ciyk');
        a.look(times % 2 === 1 ? 'you' : 'car.bonnet');
        a.hit(points === 'r' ? { hand_r: [0, 3, 3, 0, 14, 0] } : { hand_l: [0, 3, 3, 0, 14, 0] }, { long: 1.4 });
        yield 5;
        a.mouth('closed');
        a.mien({ knit: [-0.9, -0.9], brows: [0.3, 0.3], lids: [-0.15, -0.15] }, { over: 5 });
        a.hit({ head: [-7, 0, 0] }, { long: 1.6 });
      }
    }
  },
  *screams(a, at) {
    // Everything goes together: shoulders, neck, eyes. The hat is nearer than the hand.
    a.mouth('teeth');
    a.feel(null, 1);
    a.mien({ lids: [-1.1, -1.1], brows: [-0.9, -0.9], knit: [0.4, 0.4], cheeks: [1, 1], under: [0.8, 0.8] }, { over: 1.5 });
    for (const side of ['r', 'l'] as const) a.hand(side, a.has('hat') === side ? ON_THE_EAR : 'ear', { over: 3.5, how: 'flick', arc: 0.06 });
    // It comes from the front. Behind the wheel there is only the back of the seat to go to.
    const sits = at === 'wheel';
    a.bend({ shift: [sits ? -3 : 0, sits ? -3 : -5, sits ? -6 : -4], hips: [4, 0, 0], waist: [sits ? 5 : -9, 0, sits ? 5 : 0], chest: [sits ? -6 : -14, sits ? 5 : 0, sits ? 6 : 0], neck: [-6, 0, 0], head: [-9, sits ? 14 : 0, 0], shoulders: [6, 6, 3] }, { over: 3.5, how: 'flick', lead: 'all', exact: true });
    yield seconds(sits ? 1.1 : 1.6);
    a.look('you');
    a.mien({ lids: [-0.35, -1.1], brows: [0.2, -0.9] }, { over: 3 });
    a.bend({ head: [2, 0, 7] }, { over: 5 });
    yield seconds(1);
    // Something polite that nobody can hear.
    a.mien({ lids: [0, 0], brows: [0.6, 0.6], knit: [-0.9, -0.9], cheeks: [0.3, 0.3], under: [0.2, 0.2] }, { over: 3 });
    for (const shape of ['open', 'small', 'round', 'wide', 'small', 'open'] as const) {
      a.mouth(shape);
      a.hit({ head: [-3, 0, 0] });
      yield 2.6;
    }
    a.mouth('teeth');
    a.look('car.bonnet');
    a.mien({ lids: [-0.6, -0.6], brows: [-0.2, -0.2], knit: [-0.3, -0.3], cheeks: [0.8, 0.8] }, { over: 4 });
    yield seconds(1.2);
    if (at === 'wheel') {
      // One hand has to leave an ear for it. That side of him suffers.
      a.look('car.key');
      a.bend({ waist: [-13, 0, 6], chest: [-14, -6, 6], head: [-4, 0, 14], shoulders: [3, 6.5, 2] }, { over: 5 });
      a.hand('r', { on: a.where('car.key'), fingers: [-0.1, 0, 1], palm: [-1, 0, 0], elbow: [0.9, -0.6, 0], grip: 'key' }, { over: 6 });
      yield 7;
      a.nudge('r', [0, 0, 0, -45, 0, 0], { over: 2, how: 'quick' });
      yield 1;
      a.tell('key', 0);
    }
    for (;;) yield* a.hold(24);
  },
};

// ---- Fikret. It is your fault until proved otherwise, and he looks at you, not at the car.

const chews = function* (a: Actor, times: number): Script {
  for (let i = 0; i < times; i++) {
    a.hit({ jaw: [5], cheeks: [0.35, 0.1] }, { long: 1.3 });
    yield 3;
  }
};
/** Elbow on the top edge of the open door, if there is one. */
const props = (a: Actor, at: Spot, over = 8): void => {
  if (at === 'door') a.hand('l', { on: a.where('car.door_top'), fingers: [-0.7, -0.15, 0.7], palm: [0, -1, 0], elbow: [1, 0.1, -0.2], grip: 'soft' }, { over, arc: 0.07 });
};

/** A flat hand on the roof. It is round at its edge: fingers go up there, or they go into it. */
const on_roof = (a: Actor): Touch => ({ on: a.where('car.roof').add(new Vector3(0, 0.02, 0)), fingers: [0.05, 0.24, 1], palm: [0, -1, 0.24], elbow: [1, 0.2, 0], grip: 'flat' });

/** In the open door there is glass on his left: what that hand has to say it says above it. */
const above = (at: Spot, what: Placed, out: number, front: number, up = 3): Placed => (at === 'door' ? { ...what, from: 'head', at: [out, up, front] } : what);
const shows = (a: Actor, at: Spot, side: 'l' | 'both', over: number): void => {
  // With every shout it comes down by a hand's breadth.
  a.hand('l', above(at, a.at('wide_open'), 27, 9, 7), { over, how: 'wind' });
  if (side === 'both') a.hand('r', 'wide_open', { over, how: 'wind' });
};

const fikret: Listener = {
  *off(a) {
    a.look('you');
    yield* chews(a, 4);
    yield* a.hold(8);
  },
  *starts(a) {
    a.look('you');
    a.mien({ brows: [-0.2, 0.7], lids: [-0.25, -0.1] }, { over: 3 });
    for (;;) {
      a.hit({ chest: [1, 0, 1], head: [-1, 0, 1] });
      yield 2;
      a.hit({ chest: [-1, 0, -1], head: [1, 0, -1], jaw: [4] });
      yield 2;
    }
  },
  *quiet(a, at) {
    // He stops chewing. That is all, for a while.
    a.look('car.bonnet');
    props(a, at);
    a.mien({ lids: [-0.45, -0.3], brows: [-0.3, 0.5], under: [0.4, 0.4], knit: [0.4, 0.1] }, { over: 6 });
    a.bend({ hips: [-3, 0, 0], waist: [-6, 5, 4], chest: [-4, 8, 4], neck: [-2, 0, 0], head: [4, 14, 10] }, { over: 9, lead: 'head' });
    yield seconds(2.1);
    // Only the eyes: who is he waiting for, the engine or you?
    a.glance('you', 14);
    yield seconds(1.3);
    a.bend({ head: [6, -8, -9], neck: [2, 0, 0] }, { over: 8, how: 'heavy' });
    yield seconds(1.4);
    a.look('you');
    a.mouth('pressed');
    a.mien({ lids: [-0.4, -0.2], brows: [0.1, 0.9], cheeks: [-0.2, -0.2] }, { over: 5 });
    a.bend({ hips: [2, 0, 0], waist: [3, 0, 0], chest: [5, -5, 0], neck: [2, 0, 0], head: [7, 0, -7], shoulders: [0.5, 0.5, -0.6] }, { over: 10, how: 'heavy' });
    yield seconds(1.6);
    // Lower lip out, and three nods that cost him something.
    a.mouth('tucked');
    for (const much of [1, 0.75, 0.5]) {
      a.hit({ head: [-9 * much, 0, 0], neck: [-3 * much, 0, 0], brows: [0.2, 0.2] }, { long: 1.8 });
      yield 6;
    }
    if (at !== 'near') {
      const side = other('l');
      a.hand(side, at === 'door' ? on_roof(a) : { on: a.where('car.dash'), fingers: [0, 0.05, 1], palm: [0, -1, 0], elbow: [1, 0.2, 0], grip: 'flat' }, { over: 6, how: 'wind' });
      yield 7;
      yield* raps(a, side, 2, 1.2);
    }
    // As if he had known. One can still talk about the price.
    a.mouth('half');
    a.mien({ lids: [-0.35, -0.35], brows: [-0.1, 0.7], cheeks: [0.1, 0.7], under: [0.2, 0.4] }, { over: 5 });
    shows(a, at, 'l', 7);
    a.bend({ shoulders: [2.5, 3.5, 0], head: [5, 0, 9], chest: [3, 3, 0] }, { over: 7, how: 'wind' });
    yield seconds(1.3);
    props(a, at, 9);
    a.bend({ shoulders: [0, 0, 0], head: [3, 0, 5], chest: [2, 0, 3] }, { over: 9 });
    a.mouth(null);
    for (;;) {
      yield* chews(a, 5);
      a.look(a.pick(['car.bonnet', 'street', 'you']));
      yield* a.hold(a.between(12, 40));
    }
  },
  *chirps(a, at) {
    a.look('car.bonnet');
    props(a, at);
    a.bend({ waist: [-4, 0, 0], chest: [-3, 5, 0], head: [2, 9, 7] }, { over: 7 });
    a.mien({ lids: [-0.4, -0.3], brows: [-0.2, 0.3] }, { over: 4 });
    let [had, times] = [a.ears.chirps, 0];
    const free = a.right;
    for (let since = 0; ; since++) {
      if (a.ears.chirps === had) {
        if (since % 3 === 0 && since > 8 && times < 2) a.hit({ jaw: [4] });
        yield 1;
        continue;
      }
      [had, since] = [a.ears.chirps, 0];
      times++;
      // The jaw stops half open. Then the head, very slowly, all by itself.
      a.mien({ lids: [0.15, 0.2], brows: [0.5, 0.9] }, { over: 1.5 });
      a.hit({ head: [3, 0, -3], shoulders: [1, 1, 0] }, { long: 1.4 });
      if (times === 1) {
        a.mouth('small');
        yield 6;
        a.look('you');
        a.mien({ lids: [-0.45, -0.35], brows: [-0.4, 1] }, { over: 9 });
        a.bend({ head: [5, 0, -6], neck: [2, 0, 0] }, { over: 12, how: 'heavy' });
      } else if (times === 2) {
        // You heard that, didn't you?
        a.mouth('pressed');
        a.hand(free, 'at_ear', { over: 5, how: 'wind' });
        for (const later of [6, 10]) {
          a.nudge(free, [-5, 0, 0, 0, 0, 0], { over: 1.5, how: 'quick', at: later });
          a.nudge(free, [0, 0, 0, 0, 0, 0], { over: 2, at: later + 2 });
        }
        a.look('you');
        a.bend({ head: [7, 0, 5], chest: [3, 0, 0] }, { over: 6, how: 'wind' });
      } else if (times === 3) {
        a.mouth('ciyk');
        shows(a, at, 'both', 5);
        a.bend({ waist: [4, 0, 0], chest: [6, 0, 0], shoulders: [4, 4, -1], head: [8, 0, 9] }, { over: 5, how: 'wind' });
        a.mien({ lids: [0, 0], brows: [0.8, 1.1] }, { over: 3 });
        yield 14;
        a.mouth('half');
      } else {
        // He counts them for you. On his fingers, so that you can follow.
        a.hand(free, above(at, a.at('finger_up', { grip: times % 2 === 0 ? 'two' : 'point' }), 28, 8), { over: 4, how: 'quick' });
        a.hit({ head: [-6, 0, 0] });
        a.mouth('wide');
        yield 4;
        a.mouth('pressed');
        if (times === 5) a.hand('l', null, { over: 8 });
      }
    }
  },
  *screams(a, at) {
    a.mouth('teeth');
    a.mien({ lids: [-0.6, -1.1], brows: [-0.6, -0.2], cheeks: [0.6, 1], under: [0.5, 0.8] }, { over: 1.5 });
    a.bend({ waist: [7, 0, 0], chest: [6, 0, 0], neck: [-4, 0, 0], head: [5, -14, -8], shoulders: [5, 5, 1] }, { over: 3, how: 'flick', lead: 'all' });
    a.hand('l', 'ear', { over: 4, how: 'flick' });
    yield 9;
    a.look('you');
    // And now everybody in the street is to hear what he has to put up with.
    a.feel('furious', 3);
    a.mien({ lids: [0, 0], brows: [0.2, 0.4], cheeks: [0, 0], under: [0, 0] }, { over: 3 });
    shows(a, at, 'both', 5);
    a.bend({ hips: [-3, 0, 0], waist: [-2, 0, 0], chest: [4, 0, 0], neck: [-2, 0, 0], head: [7, 0, 5], shoulders: [3.5, 3.5, 0] }, { over: 5, how: 'wind' });
    yield 7;
    for (const shape of ['open', 'wide', 'open', 'teeth', 'open'] as const) {
      a.mouth(shape);
      a.hit({ head: [-8, 0, a.between(-4, 4)], hand_r: [2, -6, 3, 0, 10, 0], hand_l: [2, -6, 3, 0, 10, 0], shoulders: [1.5, 1.5, 0] }, { long: 1.3 });
      yield 4;
    }
    for (let round = 1; ; round++) {
      // There. There! Do you hear that?
      a.look('car.bonnet');
      const side = a.right;
      const { spot } = aims(a, side, 'car.engine', 12);
      a.hand(side, above(at, spot, 22, 32, 4), { over: 6, how: 'wind' });
      a.hand(other(side), 'ear', { over: 7 });
      a.bend({ waist: [-6, 0, 0], chest: [-4, 0, 0], head: [2, 0, -8], shoulders: [4, 4, 1] }, { over: 6 });
      yield 8;
      for (let i = 0; i < 3; i++) {
        a.hit(side === 'r' ? { hand_r: [0, -3, 6, 0, 8, 0], head: [-5, 0, 0] } : { hand_l: [0, -3, 6, 0, 8, 0], head: [-5, 0, 0] });
        yield 4;
      }
      a.look('you');
      a.mouth('open');
      shows(a, at, 'both', 6);
      yield* a.hold(18);
      a.mouth('teeth');
      if (at === 'door' && a.odds(0.6)) {
        a.hand('r', on_roof(a), { over: 5 });
        yield 6;
        yield* raps(a, 'r', 3, 1.6);
      }
      if (at !== 'door' || round < 2) continue;
      // Enough. He turns it off without looking, because he is looking at you.
      a.mouth('pressed');
      a.mien({ lids: [-0.35, -0.35], brows: [-0.3, -0.3], cheeks: [0, 0] }, { over: 4 });
      props(a, at, 7);
      yield* reaches_in(a);
      a.nudge('r', [0, 0, 0, -45, 0, 0], { over: 2, how: 'quick' });
      yield 1;
      a.tell('key', 0);
    }
  },
};

// ---- Sabri. He can't hear it. He sees it: in your face, in his tea, and feels it in his palm.

const sabri: Listener = {
  *off(a) {
    a.look('car.engine');
    yield* a.hold(30);
  },
  *starts(a) {
    a.look('car.engine');
    a.bend({ neck: [-3, 0, 0], head: [2, 0, 4] }, { over: 8 });
    yield* a.hold(40);
  },
  *quiet(a) {
    a.look('car.engine');
    a.mien({ lids: [-0.3, -0.3] }, { over: 10 });
    for (;;) {
      yield* a.hold(a.between(40, 80));
      a.look('you');
      yield* a.hold(a.between(14, 26));
      if (a.odds(0.3)) a.hit({ head: [-7, 0, 0] }, { long: 2 });
      a.look('car.engine');
    }
  },
  *chirps(a) {
    // The noise is in your face before it is in his hand.
    a.look('you');
    let had = a.ears.chirps;
    for (;;) {
      yield 2;
      if (a.ears.chirps === had) continue;
      had = a.ears.chirps;
      a.mien({ lids: [0.2, 0.2], brows: [0.3, 0.5] }, { over: 3 });
      yield 8;
      a.look('car.engine');
      a.mien({ lids: [-0.3, -0.3], brows: [0, 0.2], knit: [0.4, 0.4] }, { over: 8 });
      yield 18;
      a.look('you');
    }
  },
  *screams(a) {
    // For half a minute he lets you. Then he has something to say about it: `minds` below.
    a.look('car.engine');
    a.mien({ knit: [0.5, 0.5], lids: [-0.3, -0.3], under: [0.3, 0.3] }, { over: 8 });
    a.bend({ head: [2, 0, 6], neck: [-2, 0, 0] }, { over: 10 });
    for (;;) {
      yield* a.hold(a.between(40, 70));
      a.look(a.pick(['you', 'car.engine', 'car.engine']));
    }
  },
};

const anybody: Listener = {
  off: hayri.off,
  starts: hayri.starts,
  *quiet(a, at) {
    a.look('car.bonnet');
    lends_an_ear(a, at, 0.8);
    a.mien({ brows: [0.4, 0.5], lids: [0.15, 0.15] }, { over: 5 });
    yield seconds(2.4);
    a.look('you');
    a.mien({ brows: [0.8, 0.9] }, { over: 4 });
    yield seconds(1);
    a.look('car.bonnet');
    yield seconds(1.4);
    a.feel('relieved', 6);
    a.bend({ waist: [2, 0, 0], chest: [-2, 0, 0], shoulders: [-2, -2, 0], head: [3, 0, 4] }, { over: 11, how: 'heavy' });
    yield seconds(1.4);
    a.feel('amused', 8);
    a.look('you');
    for (;;) yield* a.hold(30);
  },
  *chirps(a, at) {
    a.look('car.bonnet');
    lends_an_ear(a, at, 0.8);
    let [had, times] = [a.ears.chirps, 0];
    for (;;) {
      yield 1;
      if (a.ears.chirps === had) continue;
      had = a.ears.chirps;
      times++;
      a.hit({ head: [4, 0, -7], shoulders: [3, 3, 0], brows: [0.8, 0.8], lids: [0.5, 0.5] }, { long: 1.6 });
      a.look(times % 2 === 1 ? 'you' : 'car.bonnet');
      if (times === 2) a.hand(a.right, 'finger_up', { over: 5, how: 'quick' });
      if (times === 3) a.feel('doubting', 5);
    }
  },
  *screams(a, at) {
    yield* hayri.screams(a, at);
  },
};

const LISTENERS: Readonly<Record<string, Listener>> = { hayri, fikret, sabri };

/** Lives with what there is to hear, whatever it turns into. */
function* listening(a: Actor, at: Spot, most = Infinity): Script {
  const listener = LISTENERS[a.stage.name] ?? anybody;
  let was: Hearing | null = null;
  const end = a.now + a.poses(most);
  while (a.on && a.now < end) {
    const now = hearing(a.ears);
    if (was !== null && was !== now) {
      // What is over, is over: nobody's hands stay on his ears once it is quiet.
      a.frame.calm(a.now, a.poses(was === 'screams' ? 14 : 8));
      a.mouth(null);
      a.feel(null, 6);
      if (was === 'screams' || now === 'screams') {
        const over = was === 'screams' ? 12 : 4;
        a.hand('r', null, { over });
        // On an open door it stays where it is: below that hand there is glass.
        if (at === 'door') props(a, at, over);
        else a.hand('l', null, { over });
      }
      if (was === 'screams') yield* relief(a);
    }
    was = now;
    yield* during(a, () => hearing(a.ears) === now, listener[now](a, at));
    yield 0.5;
  }
}

/** The moment after a scream: nobody has noticed how high his shoulders were. */
function* relief(a: Actor): Script {
  a.mien({ lids: [0.2, 0.2], brows: [0.5, 0.5] }, { over: 3 });
  a.mouth('open');
  yield 8;
  a.bend({ shoulders: [-2.4, -2.4, 0.4], chest: [-4, 0, 0], head: [-3, 0, 0] }, { over: 12, how: 'heavy' });
  a.mien({ lids: [-0.4, -0.4] }, { over: 8 });
  yield 14;
  a.mouth(null);
}

function* pats(a: Actor, side: 'r' | 'l', [out, up, front]: readonly [number, number, number], times = 3): Script {
  for (let i = 0; i < times; i++) {
    a.nudge(side, [out, up, front, 0, -14, 0], { over: 2.5 });
    yield 3;
    a.nudge(side, [0, 0, 0, 0, 0, 0], { over: 2 });
    yield 2.5;
  }
}

// ---- Getting in and out

const place = (a: Actor, name: string): Vector3 => a.where(name);

/**
 * How far a door still has to go so many seconds after somebody has let go of it, 1 to 0. It is the
 * swing of `car/hinges.ts`: a hand that holds on to a door has to go exactly where the door goes.
 */
export function swings(t: number): number {
  const [w, dies] = [2 * Math.PI * 0.62, 0.82];
  const own = w * Math.sqrt(1 - dies * dies);
  return own * t > Math.PI - Math.atan2(own, dies * w) ? 0 : Math.exp(-dies * w * t) * (Math.cos(own * t) + ((dies * w) / own) * Math.sin(own * t));
}

/** Which door: the driver's, or the one behind it. */
export type Door = 'car' | 'rear';

/** A place on the door: metres from its hinge, how high, and how far inside it (or outside, if less than nought). */
function on_door(a: Actor, by: Door, share: number, along: number, high: number, inside: number): Vector3 {
  const hinge = place(a, `${by}.hinge`);
  const shut = yawOf(place(a, `${by}.handle`).sub(hinge));
  const wide = between(shut, yawOf(place(a, `${by}.door_edge`).sub(hinge)));
  const yaw = shut + wide * share;
  return hinge.setY(high).add(ahead(yaw, along)).add(ahead(yaw - 90 * Math.sign(wide), inside));
}

/** Shoves the door or pulls it along, and stays on it until it has stopped. */
export function* moves_door(a: Actor, much: 0 | 1, side: 'r' | 'l', rest: Omit<Touch, 'on'>, at: readonly [along: number, high: number, inside: number], over: number, by: Door = 'car'): Script {
  let share = 1 - much;
  a.hand(side, { ...rest, on: () => on_door(a, by, share, ...at) }, { over });
  yield over + 1;
  a.tell(by === 'car' ? 'door' : 'door rear', much);
  const began = a.now;
  while (share !== much) {
    yield 1 / a.manner.tempo;
    share = Math.abs(much - swings((a.now - began) / 12));
  }
}

export function* opens(a: Actor, by: Door = 'car'): Script {
  const yaw = seatOf(a, `${by}.seat`).yaw;
  yield* a.walk(`${by}.by_door`, yaw - 78);
  a.look(`${by}.handle`);
  yield 2;
  a.bend({ hips: [3, 0, 0], waist: [4, 6, 0] }, { over: 8, at: 9 });
  yield* moves_door(a, 1, 'l', { fingers: [-0.5, 0.1, 0.85], palm: [-0.3, 0.9, 0.2], elbow: [0.9, -0.8, -0.3], grip: 'hold' }, [0.67, 0.87, -0.03], 8, by);
  a.calm(8);
}

/** Backwards, like somebody with a hip: he sits down sideways first, then one leg, then the other. */
export function* climbs_in(a: Actor, by: Door = 'car'): Script {
  const [seat, edge] = [seatOf(a, `${by}.seat`), seatOf(a, `${by}.edge`)];
  yield* a.walk(`${by}.beside`, edge.yaw);
  if (skirt(a) !== undefined) yield* gathers(a, ['r']);
  a.look(() => edge.at);
  a.hand('l', { on: a.where(`${by}.pillar`), fingers: [-0.2, 0.9, 0.3], palm: [0.4, 0, -0.9], elbow: [1, 0, -0.4], grip: 'hold' }, { over: 9 });
  a.bend({ neck: [-6, 0, 0], head: [-6, 0, 0] }, { over: 8 });
  a.stage.sit(edge);
  yield* a.until(() => a.puppet.moves.seated > 0.4, 60);
  // The roof is lower than one thinks. It always was.
  a.bend({ neck: [-14, 0, 0], head: [-16, 0, 0], chest: [-9, 0, 0] }, { over: 6 });
  yield* a.still();
  a.look('feet');
  yield 3;
  const { feet } = a.puppet.moves;
  const [r, l] = [feet.r.at.clone(), feet.l.at.clone()];
  a.stage.plant('l', l, feet.l.yaw, a.now, 1, 0, 0);
  a.stage.plant('r', r, feet.r.yaw, a.now, 1, 0, 0);
  a.hand('l', null, { over: 8 });
  a.bend({ waist: [5, 0, 8], chest: [2, 0, 5], shift: [0, 2, -2] }, { over: 6 });
  a.plant('r', place(a, `${by}.foot r`), { over: 10, high: 18, yaw: seat.yaw - 6 });
  yield 4;
  // The rest of him goes round after the first leg, and the second one waits until it has to.
  const turn = 14;
  for (let i = 1; i <= turn; i++) {
    const s = ease(i / turn);
    a.stage.seatAt({ at: edge.at.clone().lerp(seat.at, s), yaw: edge.yaw + (seat.yaw - edge.yaw) * s });
    if (i === 9) housed(a, seat, 1);
    if (i === 8) a.plant('l', place(a, `${by}.foot l`), { over: 9, high: 18, yaw: seat.yaw + 6 });
    yield 1;
  }
  // From here on the floor of the car is what his feet are on.
  a.stage.stands(place(a, `${by}.foot r`).y);
  a.stage.seatAt(seat);
  yield 4;
  a.bend({ neck: [0, 0, 0], head: [0, 0, 0], waist: [-6, 0, 0], chest: [0, 0, 0], shift: [0, 0, 0] }, { over: 7 });
  yield 4;
  a.plant('r', null, { over: 4, high: 1 });
  a.plant('l', null, { over: 4, high: 1 });
  a.bend({ waist: [0, 0, 0] }, { over: 7 });
  yield 5;
  skirt(a)?.hold('r', 0);
}

/** Slams it, or shuts it so that nobody is frightened. */
export function* shuts(a: Actor, by: Door = 'car'): Script {
  yield* stuffs_in(a, by);
  a.look(`${by}.door_edge`);
  a.bend({ waist: [-7, 6, 8], chest: [-5, 8, 5], shift: [-3, 0, 0] }, { over: 8 });
  a.bend({ waist: [0, 0, 0], chest: [0, 0, 0], shift: [0, 0, 0] }, { over: 10, at: 11 });
  yield* moves_door(a, 0, 'l', PULL, [0.44, 0.8, 0.115], 8, by);
}
const PULL = { fingers: [0.1, 0.1, 1], palm: [-1, 0, 0], elbow: [-0.2, -0.3, -1], grip: 'hold' } as const;

/** The glass goes down by hand. One can't hear anything through glass. */
function* winds_down(a: Actor): Script {
  a.look('car.window');
  a.hand('l', { on: a.where('car.crank'), fingers: [0.2, -0.2, 1], palm: [0.9, 0, 0], elbow: [-0.3, 0.1, -1], grip: 'fist' }, { over: 6 });
  yield 6;
  const turns = 3;
  for (let i = 0; i <= turns * 5; i++) {
    const t = (i / 5) * Math.PI * 2;
    a.nudge('l', [0, Math.cos(t) * 5, Math.sin(t) * 5, 0, 0, 0], { over: 1.2, how: 'drift' });
    a.hit({ shoulders: [0, Math.cos(t) * 0.8, 0], head: [0, 0, Math.cos(t) * 1.2] });
    a.tell('window', i / (turns * 5));
    yield 1.2;
  }
  a.nudge('l', [0, 0, 0, 0, 0, 0], { over: 3 });
}

const gets_in: Clip = clip(ALL, (a, { how }) => holding(a, (function* () {
  if (how !== 'open') yield* opens(a);
  // One hand is for the pillar, and the other one has the hat before it, all the way in.
  if (a.has('hat') === 'r') a.hand('r', POSES.brim.r as Where, { over: 8 });
  yield* climbs_in(a);
  if (a.has('hat') === 'r') {
    // The hat gets the seat beside him, as it has for a while now.
    a.look('car.beside_me');
    a.hand('r', { on: a.where('car.beside_me').add(new Vector3(0, 0.06, 0)), fingers: [0.3, 0, 1], palm: [0, -1, 0], elbow: [0.8, -0.5, -0.3], grip: 'hold' }, { over: 10 });
    a.bend({ waist: [-6, -6, -9], chest: [-5, -8, -7] }, { over: 9 });
    yield 12;
    a.put('hat', 'car.beside_me', a.puppet.moves.yaw);
    a.nudge('r', [0, 3, 0, 0, 0, 0], { over: 3 });
    yield 3;
    a.nudge('r', [0, 0, 0, 0, 0, 0], { over: 3 });
    yield 5;
    a.hand('r', null, { over: 8 });
    a.bend({ waist: [0, 0, 0], chest: [0, 0, 0] }, { over: 8 });
    yield 4;
  }
  yield* shuts(a);
  a.hand('l', at_wheel(a, 'l'), { over: 7 });
  a.hand('r', at_wheel(a, 'r'), { over: 8 });
  a.look('ahead');
  yield 9;
})()));

/** Shoves the door open and gets out of it. The hat comes along. */
export function* climbs_out(a: Actor, by: Door = 'car'): Script {
  const [seat, edge] = [seatOf(a, `${by}.seat`), seatOf(a, `${by}.edge`)];
  if (a.sits === false) return;
  a.look(`${by}.handle`);
  a.bend({ waist: [0, 6, 10], chest: [0, 8, 8], shift: [-4, 0, 0] }, { over: 9, at: 9 });
  yield* moves_door(a, 1, 'l', { ...PULL, fingers: [-0.35, 0.3, 0.9], grip: 'flat' }, [0.44, 0.8, 0.12], 7, by);
  if (a.has('hat') === 'left') {
    a.look('hat');
    a.hand('r', { on: a.where('hat'), fingers: [-0.1, 0, 1], palm: [0, -1, 0], elbow: [0.8, -0.8, 0], grip: 'hold' }, { over: 8 });
    yield 9;
    a.take('hat', 'r');
    a.hand('r', 'held', { over: 8 });
  }
  a.hand('l', null, { over: 8 });
  a.look('feet');
  const { feet } = a.puppet.moves;
  for (const side of ['r', 'l'] as const) a.stage.plant(side, feet[side].at.clone(), feet[side].yaw, a.now, 1, 0, 0);
  a.bend({ neck: [-12, 0, 0], head: [-12, 0, 0], waist: [-3, 0, -6], chest: [0, 0, -4], shift: [0, 1, -2] }, { over: 7 });
  a.plant('l', place(a, `${by}.out l`), { over: 10, high: 14, yaw: edge.yaw + 6 });
  yield 4;
  const turn = 14;
  for (let i = 1; i <= turn; i++) {
    const s = ease(i / turn);
    a.stage.seatAt({ at: seat.at.clone().lerp(edge.at, s), yaw: seat.yaw + (edge.yaw - seat.yaw) * s });
    if (i === 3) housed(a, seat, 1);
    if (i === 8) outdoors(a);
    if (i === 8) a.plant('r', place(a, `${by}.out r`), { over: 9, high: 16, yaw: edge.yaw - 6 });
    yield 1;
  }
  a.stage.stands(null);
  a.stage.seatAt(edge);
  yield 3;
  a.plant('r', null, { over: 4, high: 1 });
  a.plant('l', null, { over: 4, high: 1 });
  a.bend({ neck: [-10, 0, 0], head: [-14, 0, 0], waist: [-10, 0, 0], chest: [-6, 0, 0], shift: [0, 0, 0] }, { over: 6 });
  a.hand('l', { on: a.where(`${by}.pillar`), fingers: [-0.2, 0.9, 0.3], palm: [0.4, 0, -0.9], elbow: [1, 0, -0.4], grip: 'hold' }, { over: 7 });
  yield 6;
  a.puppet.stand();
  a.mouth('pressed');
  yield* a.still();
  a.mouth(null);
  a.hand('l', null, { over: 8 });
  a.ease(['neck', 'head', 'waist', 'chest'], 8);
  a.look('you');
  // A step away from the door: his elbow is in the way when it swings.
  const beside = place(a, `${by}.beside`);
  yield* a.walk(beside.clone().add(beside.clone().sub(place(a, `${by}.hinge`)).setY(0).setLength(0.12)), edge.yaw);
}

const gets_out: Clip = clip(ALL, (a) => climbs_out(a));

// ---- The key

/** One's own car. `how: 'open'` if the door stands open already. */
const tries: Clip = clip(ALL, function* (a, { how, much }) {
  yield* (OWNERS[a.stage.name] ?? at_the_wheel)(a, how === 'open', much ?? Infinity);
});

function* at_the_wheel(a: Actor, open: boolean, most: number): Script {
  if (!a.sits) yield* gets_in.script(a, open ? { how: 'open' } : {});
  const careful = a.stage.name === 'hayri';
  // For whoever hears nothing anyway the glass can stay where it is.
  if (a.stage.name !== 'sabri') yield* winds_down(a);
  // Everything has to be as it always is, or the comparison isn't fair.
  a.hand('l', at_wheel(a, 'l'), { over: 7 });
  if (careful) {
    a.hand('r', a.at('throat', { by: [0, -2, 0], grip: 'pinch' }), { over: 6 });
    a.look('ahead');
    a.bend({ chest: [4, 0, 0], head: [6, 0, 0], neck: [3, 0, 0] }, { over: 6 });
    yield 8;
    a.nudge('r', [0, 0, 0, 14, 0, 0], { over: 2 });
    yield 3;
    a.nudge('r', [0, 0, 0, -10, 0, 0], { over: 2 });
    yield 4;
  }
  // Out of the window once more: shall I? You are supposed to say yes.
  a.look('you');
  if (careful) lends_an_ear(a, 'wheel', 0.95, 9);
  else a.bend({ chest: [0, 0, 0], neck: [0, 0, 0], head: [2, 0, 5] }, { over: 7 });
  a.mien({ brows: [0.7, 0.7], knit: [-0.8, -0.8] }, { over: 5 });
  yield careful ? 17 : 10;
  a.hit({ head: [-7, 0, 0] }, { long: 1.7 });
  yield 7;
  a.look('car.key');
  if (careful) pulls_in(a);
  else a.ease(['shift', 'waist', 'chest', 'neck', 'head'], 8);
  a.hand('l', at_wheel(a, 'l'), { over: 8 });
  a.hand('r', { on: a.where('car.key'), fingers: [-0.1, 0, 1], palm: [-1, 0, 0], elbow: [0.9, -0.6, 0], grip: 'key' }, { over: 8 });
  a.nudge('r', [0, 0, 0, -30, 0, 0], { over: 4 });
  a.mien({ brows: [0, 0], knit: [-0.3, -0.3] }, { over: 5 });
  yield 11;
  // Eyes ahead, one breath, and then he turns it.
  a.look('ahead');
  a.bend({ chest: [5, 0, 0], shoulders: [2, 2, 0], head: [2, 0, 0] }, { over: 7 });
  a.mouth('closed');
  yield 11;
  a.nudge('r', [0, 0, 0, 50, 0, 0], { over: 2, how: 'quick' });
  yield 1;
  a.tell('key', 2);
  yield* a.until(() => a.ears.engine !== 0, 12);
  yield* during(a, () => a.ears.engine === 1, (LISTENERS[a.stage.name] ?? anybody).starts(a, 'wheel'));
  a.mouth(null);
  a.nudge('r', [0, 0, 0, 10, 0, 0], { over: 3 });
  a.hand('r', at_wheel(a, 'r'), { over: 9 });
  yield* listening(a, 'wheel', most);
}

/** He doesn't get in. One foot on the sill, one arm inside, and his face over the door where you can see it. */
function* over_the_door(a: Actor, open: boolean, most: number): Script {
  const yaw = seatOf(a, 'car.seat').yaw;
  yield* puts_on(a);
  if (!open) {
    yield* opens(a);
  }
  yield* a.walk('car.in_door', yaw - 24);
  props(a, 'door', 7);
  a.look('you');
  a.bend({ shift: [2, 0, 0], waist: [3, 0, 3], chest: [2, 0, 3], head: [4, 0, -5] }, { over: 7 });
  a.mien({ brows: [-0.1, 0.6], lids: [-0.25, -0.15] }, { over: 5 });
  yield 5;
  a.plant('r', place(a, 'car.sill').add(new Vector3(0, 0.02, 0)), { over: 8, high: 7, yaw: yaw - 40 });
  yield* chews(a, 4);
  // His arm goes to the key by itself; he has done it two hundred times a day, and looks at you.
  yield* reaches_in(a);
  a.mien({ brows: [0.2, 1] }, { over: 3 });
  yield 6;
  a.nudge('r', [0, 0, 0, 50, 0, 0], { over: 2, how: 'quick' });
  yield 1;
  a.tell('key', 2);
  yield* a.until(() => a.ears.engine !== 0, 12);
  yield* during(a, () => a.ears.engine === 1, fikret.starts(a, 'door'));
  a.nudge('r', [0, 0, 0, 0, 0, 0], { over: 3 });
  props(a, 'door', 9);
  // Up again, elbow on the door, the other hand on the roof: comfortable, and in the way.
  a.bend({ shift: [1, 0, 2], hips: [0, 0, 0], waist: [0, 0, 2], chest: [0, 0, 2], neck: [0, 0, 0], head: [0, 0, 4] }, { over: 9, how: 'heavy' });
  yield* out_of_the_door(a);
  yield 4;
  a.hand('r', on_roof(a), { over: 7 });
  yield 5;
  yield* listening(a, 'door', most);
}

/** From beside the open door to the key, with half of him. */
function* reaches_in(a: Actor): Script {
  yield* out_of_the_door(a);
  // The other one slides along the top of the door: an arm isn't as long as that.
  a.hand('l', { on: on_door(a, 'car', 1, 0.38, 1.36, 0.01), fingers: [-0.7, -0.15, 0.7], palm: [0, -1, 0], elbow: [1, 0.1, -0.2], grip: 'hold' }, { over: 10, how: 'heavy', arc: 0.04 });
  a.hand('r', { on: a.where('car.key'), fingers: [-0.5, -0.05, 0.85], palm: [-0.7, -0.6, 0], elbow: [0.9, 0.2, 0], grip: 'key' }, { over: 10, how: 'heavy' });
  a.bend({ shift: [8, -5, 6], hips: [-7, -6, -6], waist: [-15, -8, -10], chest: [-10, -8, -8], neck: [4, 6, 0], head: [10, 10, 8], shoulders: [0, 0, 0] }, { over: 10, how: 'heavy', exact: true });
  yield 12;
}

/** Between the key and the roof there is a roof: a hand that was inside comes out first. */
function* out_of_the_door(a: Actor): Script {
  a.hand('r', { from: 'chest', at: [16, 4, 17], fingers: [-0.2, 0.7, 0.7], palm: [-0.3, -0.5, 0.8], elbow: [1, -0.5, -0.1], grip: 'soft' }, { over: 5 });
  yield 4;
}

const OWNERS: Readonly<Record<string, (a: Actor, open: boolean, most: number) => Script>> = { fikret: over_the_door };

/** Turns it off again, from wherever he is. */
const turns_off: Clip = clip(ALL, function* (a) {
  a.look('car.key');
  if (a.sits) {
    a.hand('r', { on: a.where('car.key'), fingers: [-0.3, 0, 1], palm: [-1, -0.2, 0], elbow: [0.9, -0.4, 0], grip: 'key' }, { over: 8 });
    yield 9;
  } else {
    yield* puts_on(a);
    yield* reaches_in(a);
  }
  a.nudge('r', [0, 0, 0, -45, 0, 0], { over: 2, how: 'quick' });
  yield 1;
  a.tell('key', 0);
  yield 5;
});

/** Somebody else's hands are on the key: he stands or sits there and hears it. */
const hears: Clip = clip(['body', 'hands', 'face', 'eyes'], function* (a, { much }) {
  yield* listening(a, 'near', much ?? Infinity);
});

export const CAR = { gets_in, gets_out, tries, turns_off, hears } as const satisfies Readonly<Record<string, Clip>>;
