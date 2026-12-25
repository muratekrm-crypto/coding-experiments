/** What everybody does, each in his own manner. */
import { Vector3 } from 'three';
import { ahead, between, flat, yawOf } from '../puppet-moves.ts';
import type { Seat } from '../puppet-moves.ts';
import type { Feeling } from '../face.ts';
import { POSES } from '../puppet-poses.ts';
import type { Pose } from '../puppet-poses.ts';
import type { PoseName } from '../puppet-poses.ts';
import type { Side } from '../puppet-rig.ts';
import { ALL, ROLLS, clip } from './actor.ts';
import type { Actor, At, Clip, Script } from './actor.ts';
import { puts_on, takes_off } from './hat.ts';
import type { Spot, Where } from './spots.ts';
import { GLASS_HIGH, ROUND } from './things.ts';
import type { ThingName } from './things.ts';

// ---- Small things that many clips need

/** 1 if this hand is his right one: for bends that go towards the hand. */
export const to = (side: Side): 1 | -1 => (side === 'r' ? 1 : -1);
export const other = (side: Side): Side => (side === 'r' ? 'l' : 'r');

export const seatOf = (a: Actor, at: At): Seat => (typeof at === 'string' ? a.stage.around.seat?.(at) : null) ?? { at: a.where(at), yaw: a.puppet.moves.yaw };

/** In through the nose, and out again: shoulders and chest before the head. */
export function* breath(a: Actor, deep = 1): Script {
  a.bend({ chest: [5 * deep, 0, 0], shoulders: [1.6 * deep, 1.6 * deep, -0.5] }, { over: 6 });
  yield 8;
  a.bend({ chest: [-3 * deep, 0, 0], shoulders: [-0.8, -0.8, 0.3] }, { over: 10 });
  yield 8;
}

/** Two knuckles on something, the wrist a little before the hand. */
export function* raps(a: Actor, side: Side, times = 2, hard = 1): Script {
  for (let i = 0; i < times; i++) {
    a.nudge(side, [0, 4 * hard, -2, 0, -20 * hard, 0], { over: 2, how: 'quick' });
    yield 2;
    a.nudge(side, [0, 0, 0.6, 0, 3, 0], { over: 1, how: 'quick' });
    a.hit({ chest: [-1.5 * hard, 0, 0], head: [-2.5 * hard, 0, 0] });
    yield 1;
    a.tell('rap', hard);
    yield 1;
  }
  a.nudge(side, [0, 0, 0, 0, 0, 0], { over: 3 });
}

// ---- Standing about

/** Where hands live while there is nothing to do: the first is home, now and then it is one of the others. */
const HOMES: Readonly<Record<string, readonly PoseName[]>> = {
  sabri: ['behind', 'behind', 'one_hip'], hayri: ['brim'], fikret: ['akimbo', 'one_hip', 'belly'], bride: ['before_me', 'akimbo', 'one_hip'], bride_father: ['belly', 'before_me', 'behind'], zeyno: ['straps', 'pocket', 'akimbo'],
};
const ANYBODY: readonly PoseName[] = ['before_me', 'behind', 'pocket', 'elbow', 'one_hip', 'crossed'];
/** Hands that may stay where they are while the feet go. */
const STROLLS: ReadonlySet<string> = new Set(['before_me', 'hat', 'brim', 'cap', 'behind', 'pocket']);
type Hands = PoseName | 'goes' | 'swings_one' | 'hip_and_hat' | 'clutches';
/** Except when he feels like this. Hands behind a back don't tell anybody across the street that he is furious. `goes`: arms that swing or hang, as walking has them. */
const MOODS: Partial<Readonly<Record<Feeling, { readonly stands?: Hands; readonly goes: Hands }>>> = {
  furious: { stands: 'akimbo', goes: 'goes' }, hurt: { stands: 'elbow', goes: 'goes' }, tired: { stands: 'goes', goes: 'goes' }, amused: { goes: 'goes' }, relieved: { goes: 'goes' },
};
/** Whoever has a hat in a hand swings the other one or puts it on his hip, or holds on to the hat with both, close to him. */
export const clutched = (side: Side) => ({ ...POSES.brim[side], from: 'chest', at: [14.6, -11, 6.5], elbow: [0.7, -1, -0.5] }) as Where;
/** What eyes find by themselves. What isn't here is left out. */
const SIGHTS: Readonly<Record<string, readonly string[]>> = {
  sabri: ['you', 'car.engine', 'car.engine', 'hand r', 'floor', 'street'],
  hayri: ['car.bonnet', 'clock', 'feet', 'you', 'street', 'floor', 'roof'],
  fikret: ['car.bonnet', 'you', 'street', 'street', 'sky', 'left', 'hand l'],
  bride: ['you', 'clock', 'car.bonnet', 'you', 'street', 'feet', 'clock'],
  bride_father: ['bride', 'bride', 'floor', 'car.bonnet', 'bride', 'sky'],
};
const ANYWHERE = ['car.bonnet', 'floor', 'left', 'right', 'street', 'you', 'ahead'] as const;

/** A hand on the wheel of the car he sits in, wherever that is by now. Beside his left elbow there is a door. */
export const at_wheel = (a: Actor, side: 'r' | 'l') => {
  const on = (): Vector3 => a.where('car.wheel').add(flat(a.puppet.moves.yaw, to(side) * 0.17, 0).setY(0.05));
  return { on, fingers: [-0.35, 0.65, 0.7], palm: [-0.8, -0.3, 0.5], elbow: [side === 'l' ? 0.3 : 0.8, -1, -0.1], grip: 'hold' } as const;
};

/** What somebody has with him is held as one holds it while one goes or stands about with it. */
const carried = (at: Spot['at'], fingers: Spot['fingers'], palm: Spot['palm'], grip: Spot['grip'], elbow: Spot['elbow'] = [0.8, -0.9, -0.4]): Spot => ({ from: 'chest', at, fingers, palm, grip, elbow } as Spot);
export const CARRIED: Readonly<Partial<Record<ThingName, Spot>>> = {
  tea: carried([8, -14, 21], [-0.55, 0.1, 0.85], [-0.8, 0.1, -0.5], 'glass'),
  lid: carried([8, -14, 21], [-0.55, 0.1, 0.85], [-0.8, 0.1, -0.5], 'hold'),
  thermos: carried([9, -15, 17], [-0.6, 0.1, 0.8], [-0.8, 0.1, -0.6], 'hold'),
  tray: carried([17, -4, 18], [-0.1, -0.1, 1], [-1, 0, 0], 'hold', [0.7, -0.9, -0.3]),
  newspaper: { from: 'side', at: [5, -8, 5], fingers: [0, -0.9, 0.45], palm: [-1, 0, 0], elbow: [0.6, 0, -1], grip: 'hold' },
  rod: { from: 'side', at: [5, -8, 6], fingers: [0, -0.6, 0.8], palm: [-1, 0, 0], elbow: [0.6, 0, -1], grip: 'fist' },
  broom: carried([24, -8, 14], [-0.2, 0, 1], [-1, 0, 0], 'fist'),
  spanner: { from: 'side', at: [5, -8, 5], fingers: [0, -0.7, 0.7], palm: [-1, 0, 0], elbow: [0.6, 0, -1], grip: 'fist' },
};

const drives = (a: Actor): boolean => a.puppet.moves.sits && a.knows('car.wheel') && seatOf(a, 'car.seat').at.clone().setY(0).distanceTo(a.puppet.moves.root.clone().setY(0)) < 0.15;

/** Whoever has nothing to do. It is what is left when all others have gone. */
const stands: Clip = clip(ALL, function* (a) {
  const homes = HOMES[a.stage.name] ?? [a.pick(ANYBODY), a.pick(ANYBODY)];
  const sights = (SIGHTS[a.stage.name] ?? ANYWHERE).filter((name) => !name.startsWith('car.') || a.knows(name));
  let was = '';
  const { stage: { idle }, puppet: { moves } } = a;
  for (;;) {
    if (idle.home === null) [idle.home, idle.stays] = [homes[0] as PoseName, a.between(200, 420)];
    // Whoever was called away from something that needed both hands still has it on.
    if (a.stage.things.lent('hat') !== null && a.free('r') && a.free('l')) {
      yield* takes_off(a);
      was = '';
    }
    // A hat that lies somewhere can't be held.
    const { home } = idle;
    const hat = a.has('hat');
    const holds = hat === 'r' || hat === 'l' ? hat : null;
    const hands: PoseName = (home === 'hat' || home === 'brim') && hat !== 'r' ? 'before_me' : home;
    const goes = moves.drive > 0.15;
    const mood = typeof a.stage.feels === 'string' ? MOODS[a.stage.feels]?.[goes ? 'goes' : 'stands'] : undefined;
    const own: Hands = goes && !STROLLS.has(hands) ? 'goes' : hands;
    const felt: Hands = mood === undefined ? own : holds === null ? mood : a.stage.feels === 'hurt' || a.stage.feels === 'tired' ? 'clutches' : goes ? 'swings_one' : 'hip_and_hat';
    const now = drives(a) ? 'drives' : moves.sits ? 'sits' : felt;
    const full = (['r', 'l'] as const).flatMap((side) => {
      const thing = a.stage.things.in(side);
      const how = thing === null ? undefined : CARRIED[thing];
      return how === undefined ? [] : [{ side, thing, how }];
    });
    const all = [now, ...full.map(({ side, thing }) => `${side} ${thing}`)].join();
    if (all !== was) {
      if (now === 'drives') for (const side of ['r', 'l'] as const) a.hand(side, at_wheel(a, side), { over: 9 });
      else if (now === 'sits' || now === 'goes') a.calm(8);
      else if (now === 'clutches') for (const side of ['r', 'l'] as const) a.hand(side, clutched(side), { over: 9 });
      else if (now === 'swings_one' || now === 'hip_and_hat') {
        const side = holds as Side;
        a.calm(8);
        a.hand(side, POSES.brim[side] as Where, { over: 9 });
        if (now === 'hip_and_hat') a.hand(other(side), 'hip', { over: 8 });
      } else {
        a.pose(now, { over: 9 });
        // A hand that this one has no use for hangs, and isn't left where the last one had it.
        const { r, l, both }: Pose = POSES[now];
        for (const [side, at] of [['r', r ?? both], ['l', l ?? both]] as const) if (at === undefined) a.hand(side, null, { over: 9 });
      }
      for (const { side, how } of full) a.hand(side, how, { over: 7 });
      was = all;
    }
    if (idle.stays < 0 && now === hands) [idle.home, idle.stays] = [a.pick(homes), a.between(160, 520)];
    if (idle.looks < 0) [idle.at, idle.looks] = [moves.drive > 0.3 ? 'ahead' : a.pick(sights), a.between(12, 60) * a.manner.stare];
    a.look(idle.at);
    idle.stays -= 2;
    idle.looks -= 2;
    yield 2;
  }
});

// ---- To go, to sit, to lean

/** Share of the time that a step takes otherwise. */
const BRISK = 0.64;
/** And when you are right behind him. */
const HURRIES = 0.5;
const TURNS = 50;
/** And so many poses it takes at the least, or an angry man has nothing left by which to be quicker. */
const QUICK = 5;

const goes: Clip = clip(['body'], function* (a, { at = 'ahead', yaw, how }) {
  a.look(at);
  // Two steps are taken as they come. Whoever has to go through the whole shop goes there, and whoever has been called doesn't stroll.
  a.pace(how === 'called' ? BRISK : Math.max(BRISK, 1 - 0.1 * Math.max(0, a.where(at).sub(a.puppet.moves.root).setY(0).length() - 1.2)), QUICK);
  yield 2;
  yield* a.walk(at, yaw ?? null);
});

/** Somebody comes through where he stands: half a step out of the way, or to where he has been asked to go, a nod, and he stays there. `how`: who it is. */
const lets_pass: Clip = clip(['body', 'eyes'], function* (a, { at, how: who = 'you' }) {
  const spot = at !== undefined ? a.where(at).setY(0) : a.stage.around.ways?.aside(a.stage, a.puppet.moves.root) ?? null;
  a.look(who);
  a.bend({ waist: [3, 0, 0], chest: [6, 0, 0], shoulders: [3.5, 3.5, -1.5], neck: [-2, 0, 0], head: [3, 0, 0] }, { over: 4, lead: 'head' });
  if (who === ROLLS && spot !== null) {
    // Before a car nobody lets anybody go first.
    const { root, yaw } = a.puppet.moves;
    a.pace(BRISK);
    a.stage.walk(a.stage.around.ways?.way(a.stage, root.clone(), spot, true, true) ?? [spot], yaw);
    yield* a.still();
  } else if (at !== undefined && spot !== null) yield* a.walk(spot, a.puppet.moves.yaw);
  else if (spot !== null) {
    a.stage.walk([spot], a.puppet.moves.yaw);
    yield* a.still();
  }
  a.hit({ head: [-14, 0, 2], neck: [-6, 0, 0] }, { long: 1.6 });
  a.bend({ waist: [0, 0, 0], chest: [0, 0, 0], shoulders: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0] }, { over: 7 });
  yield* a.hold(16);
});

/** You come, and he is in your way. No nod and no words: he goes, and whatever his hands are at goes along. */
const gives_way: Clip = clip(['feet'], function* (a, { at }) {
  const { root, yaw } = a.puppet.moves;
  const spot = at === undefined ? root.clone().add(ahead(yaw, -0.6)) : a.where(at).setY(0);
  a.glance('you', 12);
  a.pace(HURRIES);
  const points = a.stage.around.ways?.way(a.stage, root.clone(), spot, true, true) ?? [spot];
  // There is no time to turn round: he backs off, or goes sideways, with his face to you.
  const way = yawOf(points[0]!.clone().sub(root).setY(0));
  a.stage.walk(points, yaw, Math.abs(between(yaw, way)) > TURNS);
  yield* a.still();
});

const turns: Clip = clip(['body', 'eyes'], function* (a, { at = 'you' }) {
  a.look(at);
  a.bend({ chest: [0, 6 * Math.sign(between(a.puppet.moves.yaw, yawOf(a.where(at).sub(a.puppet.position)))), 0] }, { over: 5, lead: 'head' });
  yield 4;
  // Nobody gets up from a chair to look round.
  if (a.sits) {
    const off = Math.max(-34, Math.min(34, between(a.puppet.moves.yaw, yawOf(a.where(at).sub(a.puppet.position))) * 0.5));
    a.bend({ waist: [0, off * 0.35, 0], chest: [0, off * 0.65, 0] }, { over: 8 });
    yield* a.hold(18);
    a.bend({ waist: [0, 0, 0], chest: [0, 0, 0] }, { over: 9 });
    yield 6;
  } else yield* a.face(at, 0, 8);
});

const sits: Clip = clip(['body', 'eyes', 'hands'], function* (a, { at = 'stool' }) {
  const seat = seatOf(a, at);
  a.look(() => seat.at);
  // The last step is always the same one: backwards, until the seat is felt.
  const before = seat.at.clone().setY(0).add(ahead(seat.yaw, 0.42));
  if (before.distanceTo(a.puppet.moves.root) > 0.5) yield* a.walk(before, seat.yaw);
  a.stage.sit(seat);
  yield* a.until(() => a.sits);
  a.look('floor');
  a.mien({ lids: [-0.25, -0.25], knit: [0.3, 0.3] }, { over: 5 });
  yield* a.still();
  // The seat has him. A breath, and everything comes to rest.
  a.look('ahead');
  a.mien({ lids: [-0.5, -0.5], knit: [0, 0], brows: [0.3, 0.3] }, { over: 4 });
  a.bend({ waist: [-5, 0, 0], chest: [6, 0, 0], shoulders: [-1.6, -1.6, 0.4] }, { over: 9, how: 'heavy' });
  yield 9;
  a.mien({ lids: [0, 0], brows: [0, 0] }, { over: 5 });
  yield 5;
});

const gets_up: Clip = clip(['body', 'eyes'], function* (a) {
  a.look('floor');
  // The feet go under him and the back goes forward, or nobody gets up.
  a.foot('l', { front: -8 }, { over: 5, high: 2 });
  a.bend({ waist: [-8, 0, 0], chest: [-6, 0, 0] }, { over: 6 });
  yield 5;
  a.puppet.stand();
  a.mien({ brows: [-0.4, -0.4], knit: [0.5, 0.5], lids: [-0.35, -0.35] }, { over: 5 });
  a.mouth('pressed');
  const hat = a.has('hat');
  if (hat === 'r' || hat === 'l') {
    // One hand is enough to push. The hat comes up in front of him, not between his legs.
    yield 4;
    a.hand(hat, POSES.brim[hat] as Where, { over: 9 });
  }
  yield* a.still();
  a.look('ahead');
  a.mouth(null);
  a.bend({ waist: [4, 0, 0], chest: [6, 0, 0], shoulders: [0.8, 0.8, -1] }, { over: 8 });
  yield 9;
});

/** Hip against something as high as a hip, ankles crossed. Whoever is stiff leans less and keeps both feet where they are. */
const leans: Clip = clip(['body', 'hands'], function* (a, { at = 'car.lean l', much = Infinity }) {
  const seat = a.stage.around.seat?.(typeof at === 'string' ? at : '') ?? null;
  const loose = a.manner.size > 0.9;
  if (seat !== null) yield* a.walk(seat.at.clone().setY(0), seat.yaw);
  // The hand that isn't the clever one leans, but never on a hat.
  const free = a.has('hat') === a.left ? a.right : a.left;
  a.bend({ shift: [0, -2, -13], waist: [5, 0, to(free) * 3], chest: [4, 0, to(free) * 2] }, { over: 9, how: 'heavy' });
  a.tell('leans', 1);
  yield 5;
  if (loose) a.foot(free, { out: -17, front: 13, heel: 24, yaw: 10 }, { over: 8, high: 5 });
  // The hand behind him finds the wing without being looked for; without a wing it stays on his hip.
  a.hand(free, seat === null ? 'hip' : { on: seat.at.clone().add(ahead(seat.yaw, -0.38)).add(flat(seat.yaw, to(free) * 0.27, 0)), fingers: [0.75, 0.02, -0.65], palm: [0, -1, 0], elbow: [0.9, 0.1, -0.6], grip: 'soft' }, { over: 9 });
  // Whoever has his hands behind his back has no room for them now.
  if (a.free(other(free))) a.hand(other(free), loose ? 'pocket' : 'belly', { over: 8 });
  yield 8;
  // `much`: seconds until he has leant enough.
  for (const until = a.now + much * 12; a.on && a.now < until;) {
    if (a.odds(0.3)) a.bend({ shift: [0, -2.5, -13.5], waist: [6, 0, to(free) * a.between(0, 5)], chest: [3, 0, to(free) * a.between(-3, 4)] }, { over: 12 });
    yield 24;
  }
  a.tell('leans', 0);
  if (loose) a.foot(free, {}, { over: 7 });
  a.bend({ shift: [0, 0, 0], waist: [-4, 0, 0], chest: [0, 0, 0] }, { over: 7 });
  a.hand(free, null, { over: 8 });
  a.hand(other(free), null, { over: 9 });
  yield 8;
});

/** Something hisses: hands before the face first, then the head, and the feet last. */
const steps_back: Clip = clip(ALL, function* (a, { at = 'car.engine' }) {
  a.look(at);
  a.feel('astonished', 2);
  a.hand('both', { from: 'chest', at: [12, 4, 26], fingers: [-0.1, 1, 0.1], palm: [0, 0.05, 1], elbow: [0.9, -0.8, 0], grip: 'open' }, { over: 3, how: 'flick', arc: 0.05 });
  a.bend({ hips: [6, 0, 0], waist: [9, 6, 0], chest: [6, 8, 0], neck: [4, 0, 0], head: [2, -14, 6], shoulders: [3.5, 3.5, 1] }, { over: 3, how: 'flick', lead: 'head' });
  a.mien({ lids: [-0.9, -0.7], knit: [0.5, 0.5] }, { over: 3, at: 2 });
  a.pace(0.6);
  yield 2;
  // As far as there is room behind him.
  const { ways } = a.stage.around;
  const back = [0.62, 0.5, 0.38, 0.26].map((far) => besides(a, -far, 0.1)).find(({ x, z }) => ways?.fits(x, z) !== false);
  if (back !== undefined) yield* a.walk(back, a.puppet.moves.yaw);
  a.mien({ lids: [-0.2, 0.1], knit: [0, 0] }, { over: 5 });
  yield 8;
  a.feel('doubting', 6);
  a.hand('both', { from: 'chest', at: [16, -10, 24], fingers: [0.2, 0.75, 0.6], palm: [0, -0.2, 1], elbow: [0.8, -1, -0.3], grip: 'open' }, { over: 8 });
  a.bend({ hips: [0, 0, 0], waist: [-6, 3, 0], chest: [-4, 5, 0], head: [2, -8, 7], shoulders: [1, 1, 0] }, { over: 9 });
  yield* a.hold(12);
});

/** Head and shoulders over the engine, hands on the edge of the wing. The eyes go from one thing to the next. */
const looks_into: Clip = clip(ALL, function* (a, { at = 'car.engine' }) {
  const place = a.where(at);
  yield* a.face(at, 0, 14);
  a.look(at);
  a.weight(a.pick(['r', 'l']));
  a.foot(a.right, { front: 9 }, { over: 7 });
  const near = (side: Side) => {
    // Where the wing is, if there is one: on his way to what he looks at, a hand's breadth to each side.
    const [root, yaw] = [a.puppet.moves.root, a.puppet.moves.yaw];
    const far = Math.min(0.5, place.clone().setY(0).distanceTo(root.clone().setY(0)) * 0.55);
    return root.clone().add(ahead(yaw, far)).add(flat(yaw, to(side) * 0.24, 0)).setY(0.93);
  };
  const [r, l] = [near('r'), near('l')];
  a.bend({ hips: [-14, 0, 0], waist: [-14, 0, 0], chest: [-12, 0, 0], neck: [-3, 0, 0], shift: [0, -1, -6] }, { over: 10, how: 'heavy' });
  for (const side of ['l', 'r'] as const) {
    // With a hat in it, it stays out of the engine.
    if (a.has('hat') !== side) a.hand(side, { on: side === 'l' ? l : r, fingers: [0.35, -0.1, 1], palm: [0, -1, 0], elbow: [1, -0.2, -0.4], grip: 'flat' }, { over: 9, at: side === 'l' ? 0 : 2 });
  }
  a.mien({ brows: [-0.3, 0.2], knit: [0.4, 0.2], under: [0.3, 0.3] }, { over: 8 });
  yield 11;
  while (a.on) {
    const [x, y, z] = [a.between(-0.32, 0.32), a.between(-0.15, 0.1), a.between(-0.25, 0.25)];
    a.look(place.clone().add(new Vector3(x, y, z)));
    a.bend({ hips: [-14, 0, 0], waist: [-14, x * 14, x * -10], chest: [-12 + y * 30, x * 16, x * -12], head: [0, 0, a.between(-9, 9)] }, { over: 9 });
    yield* a.hold(a.between(14, 34));
  }
});

/** Down on his heels, to see what is under something. */
const crouches: Clip = clip(ALL, function* (a, { at = 'floor' }) {
  yield* puts_on(a);
  const side = a.right;
  a.look(at);
  yield 2;
  a.bend({ waist: [-9, 0, 0] }, { over: 4 });
  a.foot(side, { front: -20, heel: 34 }, { over: 7 });
  yield 6;
  a.frame.go('weight', [0, 1], a.now, 4, 'soft');
  a.bend({ shift: [0, -40, -6], hips: [-16, 0, 0], waist: [-12, 0, 0], chest: [-8, 0, 0], heels: [12, 12] }, { over: 12, how: 'heavy' });
  a.hand(other(side), 'knee', { over: 9 });
  a.hand(side, { ...a.at('floor'), grip: 'soft' }, { over: 12 });
  a.mien({ knit: [0.4, 0.4], lids: [-0.2, -0.2] }, { over: 6 });
  yield 14;
  a.bend({ shift: [to(side) * 3, -42, -8], waist: [-18, 0, -to(side) * 8], chest: [-12, 0, -to(side) * 10], head: [4, 0, to(side) * 16] }, { over: 9, exact: true });
  yield* a.hold(20);
  // Up over the knee, with a hand on it.
  a.bend({ waist: [-26, 0, 0], chest: [-16, 0, 0], head: [0, 0, 0] }, { over: 5 });
  yield 4;
  a.hand(side, 'knee', { over: 5 });
  a.mouth('pressed');
  a.bend({ shift: [0, 0, 0], hips: [0, 0, 0], heels: [0, 0] }, { over: 14, how: 'heavy' });
  yield 8;
  a.mouth(null);
  a.bend({ waist: [4, 0, 0], chest: [4, 0, 0] }, { over: 9 });
  yield 9;
});

// ---- Hands

/** An arm towards something, and how far that is to the side of him: 1 right, -1 left, 0 straight on. */
export function aims(a: Actor, side: Side, at: At | Vector3, up = 0): { spot: Spot; aside: number } {
  const place = at instanceof Vector3 ? at : a.where(at);
  const far = place.clone().sub(a.puppet.position);
  const off = (between(a.puppet.moves.yaw, yawOf(far)) * -to(side) * Math.PI) / 180;
  const steep = Math.atan2(place.y - 1.2, Math.hypot(far.x, far.z));
  const [s, c] = [Math.sin(off), Math.cos(off)];
  return {
    aside: s * to(side),
    spot: a.at('point', { at: [13 + s * 40, Math.sin(steep) * 40 + 2 + up, Math.max(9, c * 42)], fingers: [s, Math.tan(steep) - up * 0.02, Math.max(0.1, c)] }),
  };
}

/** The eyes first, then the head; a finger comes last and stays until it has been seen. */
const points: Clip = clip(['hands', 'eyes', 'body'], function* (a, { at = 'ahead', side = a.nearer(at), much = 1 }) {
  a.look(at);
  yield 3;
  // Whoever points beside himself turns with it.
  const { spot, aside } = aims(a, side, at);
  a.bend({ waist: [-2, to(side) * 5 - 8 * aside, 0], chest: [2, to(side) * 9 - 14 * aside, to(side) * -3], shoulders: side === 'r' ? [2.2, -0.6, 0] : [-0.6, 2.2, 0], shift: [to(side) * 2, 0, 3] }, { over: 7, how: 'wind' });
  a.weight(side);
  a.hand(side, spot, { over: 7, how: 'wind' });
  a.mien({ brows: [0.5, 0.5] }, { over: 5 });
  yield 9;
  a.look('you');
  for (let i = 0; i < 2; i++) {
    a.nudge(side, [0, 1, 4 * much, 0, 4, 0], { over: 1.5, how: 'quick' });
    a.hit({ head: [-4, 0, 0] });
    yield 3;
    a.nudge(side, [0, 0, 0, 0, 0, 0], { over: 3 });
    yield 4;
  }
  yield* a.hold(5);
  a.look(at);
  yield 5;
});

/** Takes something from where it lies. The eyes are there first and leave as soon as he has it. */
const takes: Clip = clip(['hands', 'eyes', 'body'], function* (a, { with: thing = 'part', at = thing, side = a.right, how }) {
  a.look(at);
  yield 3;
  a.hand(side, { on: a.where(at), fingers: [-0.15, -0.12, 1], palm: [-0.55, -0.85, 0], elbow: [0.9, -0.5, -0.3], grip: 'open' }, { over: 9, how: 'heavy' });
  yield 9;
  a.grip(side, thing === 'tea' ? 'glass' : thing === 'key' || thing === 'seed' ? 'pinch' : 'hold', { over: 2 });
  yield 2;
  a.take(thing, side);
  a.hand(side, a.at('held', { grip: thing === 'tea' ? 'glass' : 'hold' }), { over: 9, how: 'soft', arc: 0.22 });
  yield 5;
  a.look(`hand ${side}`);
  yield* a.hold(12);
  // Whoever is to keep it holds it until somebody says what for.
  if (how === 'keeps') yield* a.until(() => false);
});

const puts: Clip = clip(['hands', 'eyes', 'body'], function* (a, { with: thing = 'part', at = 'floor', side }) {
  const has = a.has(thing);
  const hand = side ?? (has === 'l' || has === 'r' ? has : a.free(a.right) ? a.right : a.left);
  if (has !== 'r' && has !== 'l') a.take(thing, hand);
  a.look(at);
  yield 3;
  const place = a.where(at);
  a.hand(hand, { on: place.clone().add(new Vector3(0, thing === 'tea' ? GLASS_HIGH : 0.03, 0)), fingers: [-0.1, -0.2, 1], palm: [-1, 0, 0], elbow: [0.8, -0.8, -0.3], grip: thing === 'tea' ? 'glass' : 'hold' }, { over: 10, how: 'heavy' });
  yield 11;
  a.put(thing, [place.x, place.y, place.z], a.puppet.moves.yaw);
  a.tell('put', 1);
  a.grip(hand, 'open', { over: 2 });
  yield 2;
  a.nudge(hand, [1, 5, -4, 0, 0, 0], { over: 5 });
  yield 5;
});

/** Holds it out, looks at whoever is to have it, and lets go when it is taken: `person.do(…).end()`. */
const hands_over: Clip = clip(['hands', 'eyes', 'body'], function* (a, { with: thing = 'part', at = 'you', side = a.right }) {
  if (a.has(thing) !== side) a.take(thing, side);
  a.look(`hand ${side}`);
  yield 3;
  a.hand(side, 'offer', { over: 9, how: 'soft' });
  a.bend({ hips: [-4, 0, 0], waist: [-7, to(side) * 8, 0], chest: [-4, to(side) * 8, 0], head: [-3, 0, to(side) * -5] }, { over: 9 });
  yield 6;
  a.look(at);
  a.mien({ brows: [0.5, 0.6] }, { over: 5 });
  yield* a.hold(30);
  a.put(thing);
  a.grip(side, 'open', { over: 2 });
  a.tell('given', 1);
  yield 3;
  a.bend({ head: [-9, 0, 0] }, { over: 4 });
  yield 6;
});

/** One hand open before him: he waits for something to be put into it. */
const receives: Clip = clip(['hands', 'eyes', 'body'], function* (a, { with: thing = 'part', at = 'you', side = a.right }) {
  a.look(at);
  a.hand(side, 'receive', { over: 8, how: 'soft' });
  a.bend({ waist: [-6, to(side) * 7, 0], chest: [-3, to(side) * 6, 0] }, { over: 8 });
  yield 7;
  a.look(`hand ${side}`);
  yield* a.hold(30);
  a.take(thing, side);
  a.grip(side, 'hold', { over: 2 });
  a.hit({ hand_r: side === 'r' ? [0, -3, 0, 0, 0, 0] : [0, 0, 0, 0, 0, 0], hand_l: side === 'l' ? [0, -3, 0, 0, 0, 0] : [0, 0, 0, 0, 0, 0] });
  yield 3;
  a.hand(side, 'held', { over: 8 });
  yield* a.hold(12);
});

const GLASS = { fingers: [-0.2, -0.2, 1], palm: [-1, 0, 0], elbow: [0.8, -0.8, -0.2] } as const;
/** Where the palm has to be for the hand to close round a glass that stands there. */
const beside_glass = (a: Actor, side: Side, at: Vector3): Vector3 => flat(a.puppet.moves.yaw, to(side) * ROUND, ROUND).add(at).setY(at.y + GLASS_HIGH);

/** The forearm across his lap, when somebody on a stool bends down to one side: with a hand that stays on its knee the elbow would end up above his back. */
export const ACROSS: Spot = { from: 'hips', at: [-3, 5, 17], fingers: [-0.9, -0.1, 0.4], palm: [0, -1, 0], elbow: [1, -0.6, -0.1], grip: 'laid' };
function braces(a: Actor, side: Side, down: Vector3, over: number): void {
  if (a.sits && down.y < 0.35) a.hand(side, ACROSS, { over: over * 0.8 });
}

/**
 * Takes his glass from where it stands: where the game has one for him, or on the ground beside his
 * stool. Says where that was. Whoever stands far from any tea has brought his glass along.
 */
export function* fetches_tea(a: Actor, side: Side): Generator<number, Vector3 | null, unknown> {
  if (a.has('tea') === side) return null;
  const { root, yaw, sits } = a.puppet.moves;
  if (a.has('tea') !== 'left') {
    const near = a.knows('tea') && a.where('tea').distanceTo(root) < 1.1;
    if (!near && !sits) {
      a.take('tea', side);
      return null;
    }
    a.put('tea', (near ? a.where('tea').add(new Vector3(0, -GLASS_HIGH, 0)) : flat(yaw, to(side) * 0.3, -0.12).add(root)).toArray(), yaw);
  }
  const at = a.where('tea');
  a.look(() => at);
  yield a.between(3, 6);
  // It is done fifty times a day, and never twice alike.
  const over = a.between(8.5, 12.5);
  a.bend({ chest: [a.between(-5, 2), to(side) * a.between(-9, 1), 0], shoulders: [a.between(0, 1.5), a.between(0, 1.5), 0] }, { over });
  braces(a, other(side), at, over);
  a.hand(side, { ...GLASS, on: beside_glass(a, side, at), grip: 'open' }, { over, arc: a.between(0.05, 0.4) });
  yield over + 1;
  a.grip(side, 'glass', { over: 2 });
  yield 2;
  a.take('tea', side);
  a.ease(['chest', 'shoulders'], 9);
  // Only when he is upright again: his back takes longer than his arm.
  if (sits) a.hand(other(side), null, { over: 10, at: 14 });
  return at;
}

export function* stands_tea(a: Actor, side: Side, at: Vector3 | null): Script {
  // Somebody has given it to him: then he goes on holding it.
  if (at === null) return;
  const over = a.between(9, 13.5);
  a.look(() => at);
  braces(a, other(side), at, over);
  a.hand(side, { ...GLASS, on: beside_glass(a, side, at), grip: 'glass' }, { over, arc: a.between(0.05, 0.35) });
  yield over + 1;
  a.put('tea', at.toArray());
  a.tell('put', 1);
  a.grip(side, 'open', { over: 2 });
  yield a.between(2, 6);
  a.hand(side, null, { over: a.between(6, 12), arc: a.between(0.05, 0.4) });
  if (a.sits) a.hand(other(side), null, { over: 10, at: 12 });
}

/** Hot, thin and small. It is blown at, and the lips go to the glass, not the glass to the lips. */
export function* sip(a: Actor, side: Side, first = true): Script {
  a.hand(side, a.at('sip', { by: [0, -4, 4] }), { over: 8 });
  a.look(`hand ${side}`);
  yield 7;
  if (first) {
    a.mouth('small');
    a.mien({ cheeks: [0.4, 0.4], brows: [0.3, 0.3] }, { over: 3 });
    a.bend({ neck: [-7, 0, 0], head: [-7, 0, 0] }, { over: 5, lead: 'head' });
    yield 9;
    a.mouth(null);
    a.mien({ cheeks: [0, 0], brows: [0, 0] }, { over: 3 });
    yield 3;
  }
  a.hand(side, 'sip', { over: 5 });
  a.bend({ neck: [-4, 0, 0], head: [-4, 0, 0] }, { over: 4, lead: 'head' });
  yield 4;
  a.nudge(side, [0, 1.5, 0, -26, 0, 0], { over: 6 });
  a.bend({ neck: [4, 0, 0], head: [9, 0, 0], chest: [2, 0, 0] }, { over: 7, lead: 'head' });
  a.mien({ lids: [-0.75, -0.75], brows: [0.35, 0.35] }, { over: 5 });
  a.mouth('small');
  yield 10;
  a.nudge(side, [0, 0, 0, 0, 0, 0], { over: 5 });
  a.hand(side, a.at('lifted', { grip: 'glass' }), { over: 8 });
  a.bend({ neck: [0, 0, 0], head: [-2, 0, 0], chest: [0, 0, 0] }, { over: 7 });
  a.mouth('pressed');
  yield 5;
  // It was good: the eyes come back later than the glass.
  a.mien({ lids: [-0.3, -0.3], brows: [0.2, 0.2], cheeks: [0.35, 0.4] }, { over: 6 });
  yield 5;
  a.mouth(null);
  a.mien({ lids: [0, 0], brows: [0, 0], cheeks: [0, 0] }, { over: 7 });
}

const drinks: Clip = clip(['hands', 'eyes', 'face'], function* (a, { side = a.right, times = 2 }) {
  const stood = yield* fetches_tea(a, side);
  a.hand(side, a.at('held', { grip: 'glass' }), { over: 8 });
  yield 8;
  for (let i = 0; i < times && a.on; i++) {
    yield* sip(a, side, i === 0);
    a.look(a.pick(['ahead', 'you', 'street']));
    yield* a.hold(a.between(12, 30));
  }
  yield* stands_tea(a, side, stood);
});

/** The purse comes out of a back pocket, and each note is looked at once more before it goes. */
const pays: Clip = clip(['hands', 'eyes', 'body', 'face'], function* (a, { at = 'you', times = 3 }) {
  yield* puts_on(a);
  const [gives, holds] = [a.right, a.left];
  a.look('hands');
  a.bend({ waist: [-3, to(gives) * -8, 0], chest: [0, to(gives) * -12, to(gives) * -5], shoulders: gives === 'r' ? [1.5, 0, -2] : [0, 1.5, -2] }, { over: 7 });
  a.hand(gives, { from: 'back', at: [9, -6, 1.5], fingers: [-0.3, -1, 0], palm: [0, 0, 1], elbow: [1, 0, -0.5], grip: 'soft' }, { over: 8 });
  yield 10;
  a.take('notes', gives);
  a.grip(gives, 'pinch');
  a.hand(holds, a.at('book', { grip: 'hold' }), { over: 9 });
  a.hand(gives, a.at('book', { by: [2, 6, 3], fingers: [-0.7, -0.3, 0.6], palm: [-0.3, -0.7, -0.6], grip: 'pinch' }), { over: 9 });
  a.bend({ waist: [0, 0, 0], chest: [-5, 0, 0], neck: [-6, 0, 0], head: [-5, 0, 4], shoulders: [0.5, 0.5, 1] }, { over: 8 });
  yield 8;
  a.take('notes', holds);
  a.mien({ brows: [0.3, 0.3], lids: [-0.2, -0.2] }, { over: 5 });
  for (let i = 0; i < times; i++) {
    if (i === 0 && a.manner.show > 0.8) {
      // A thumb is licked, so that nobody misses how much this is.
      a.hand(gives, a.at('mouth', { by: [0, 1, 0] }), { over: 5 });
      yield 6;
      a.hand(gives, a.at('book', { by: [2, 6, 3], fingers: [-0.7, -0.3, 0.6], palm: [-0.3, -0.7, -0.6], grip: 'pinch' }), { over: 5 });
      yield 5;
    }
    a.nudge(gives, [-4, -3, 0, 0, 10, 0], { over: 2 });
    yield 3;
    a.nudge(gives, [7, 3, 2, 0, -14, 0], { over: 3, how: 'quick' });
    a.mouth(a.pick(['small', 'closed']));
    a.hit({ head: [-3, 0, 0] });
    yield 5;
  }
  a.mouth(null);
  a.nudge(gives, [0, 0, 0, 0, 0, 0]);
  a.take('notes', gives);
  a.hand(holds, null, { over: 9 });
  a.hand(gives, a.at('offer', { grip: 'pinch' }), { over: 9 });
  a.bend({ waist: [-7, to(gives) * 8, 0], chest: [-2, to(gives) * 8, 0], neck: [0, 0, 0], head: [0, 0, to(gives) * -5] }, { over: 9 });
  yield 5;
  a.look(at);
  yield* a.hold(20);
  a.put('notes');
  a.grip(gives, 'open', { over: 2 });
  a.tell('given', 1);
  yield 5;
});

/** A rag, and circles that get smaller. Without a place he wipes his own hands, finger by finger. */
const wipes: Clip = clip(['hands', 'eyes', 'body'], function* (a, { at, times = 6 }) {
  const [hand, idle] = [a.right, a.left];
  a.take('rag', hand);
  if (at === undefined) {
    a.look('hands');
    a.hand(idle, a.at('before_belly', { fingers: [-0.6, 0.2, 0.8], palm: [-0.4, 0.9, 0], grip: 'open' }), { over: 7 });
    a.hand(hand, a.at('before_belly', { by: [-3, 3.5, 0], fingers: [-0.9, 0, 0.4], palm: [-0.1, -1, 0], grip: 'hold' }), { over: 7 });
    a.bend({ neck: [-5, 0, 0], head: [-5, 0, 3] }, { over: 7 });
    yield 7;
    for (let i = 0; i < times && a.on; i++) {
      a.nudge(hand, [i % 2 === 0 ? 5 : -4, 0, i % 2 === 0 ? 3 : -2, i % 2 === 0 ? 20 : -12, 0, 0], { over: 3 });
      a.nudge(idle, [0, 0, 0, i % 2 === 0 ? -14 : 16, 0, 0], { over: 4 });
      if (i === 3) a.look('you');
      yield 4;
    }
  } else {
    a.look(at);
    yield 2;
    a.hand(hand, { ...a.touch(at), fingers: [-0.3, -0.05, 1], palm: [0, -1, 0], grip: 'flat' }, { over: 8 });
    a.hand(idle, { ...a.touch(at, { by: [0, 0, 0] }), on: a.where(at).add(flat(a.puppet.moves.yaw, to(idle) * 0.34, 0.05)), fingers: [0.2, -0.1, 1], palm: [0, -1, 0], grip: 'flat' }, { over: 9 });
    yield 8;
    for (let i = 0; i < times * 4 && a.on; i++) {
      const [t, r] = [(i / 5) * Math.PI * 2, 8 * (1 - (i / (times * 4)) * 0.5)];
      const round = [Math.cos(t) * r, 0, Math.sin(t) * r, 0, 0, 0] as const;
      a.follow({ ...(hand === 'r' ? { hand_r: round } : { hand_l: round }), chest: [Math.sin(t) * -2.5, Math.cos(t) * 4 * to(hand), 0] });
      yield 1;
    }
  }
  a.nudge(hand, [0, 0, 0, 0, 0, 0]);
  yield 3;
  a.put('rag');
});

/** With all of him: arms straight, head between the shoulders, the back leg does it. */
const pushes: Clip = clip(ALL, function* (a, { at = 'car.tail' }) {
  yield* puts_on(a);
  const tail = () => a.where(at);
  // From behind it, on whichever side of it he comes from.
  const [nose, end] = [a.where('car.nose'), a.where('car.tail')];
  const yaw = yawOf(nose.add(end).multiplyScalar(0.5).sub(tail()).setY(0));
  const stood = tail();
  // It may be rolling before he is ready: a loaded game does all this again behind a car that is on its way already.
  const leaves = (): boolean => {
    const off = tail().sub(stood).setY(0).length() > 0.03;
    const to = tail().sub(a.puppet.position).setY(0);
    return off && to.dot(ahead(yaw)) > 0 && Math.abs(to.cross(ahead(yaw)).y) < 0.4;
  };
  for (const pose of a.walk(stood.clone().setY(0).add(ahead(yaw, -BEHIND)), yaw)) {
    if (leaves()) break;
    yield pose;
  }
  a.look(at);
  a.hand('both', null);
  const grip = (side: Side) => () => tail().add(flat(a.puppet.moves.yaw, to(side) * 0.3, 0)).setY(tail().y);
  for (const side of ['l', 'r'] as const) a.hand(side, { on: grip(side), fingers: [0.1, 0.75, 0.6], palm: [0, -0.4, 1], elbow: [0.7, -0.9, -0.2], grip: 'flat' }, { over: 7, at: side === 'r' ? 1.5 : 0 });
  yield* a.until(leaves, 6);
  const drives = a.right;
  // Short legs can't stand as far behind them.
  const leg = Math.min(1, a.puppet.rig.joint('thigh_r').rest.at.y / 0.8) ** 2;
  a.foot(drives, { front: -30 * leg, heel: 30 }, { over: 7 });
  a.bend({ hips: [-18, 0, 0], waist: [-12, 0, 0], chest: [-8, 0, 0], shift: [0, -8, -4], shoulders: [2.5, 2.5, 2] }, { over: 9, exact: true });
  yield* a.until(leaves, 9);
  a.feel('furious', 5);
  const gone = (): number => tail().sub(a.puppet.position).setY(0).dot(ahead(yaw)) - BEHIND;
  const rolls = (): boolean => gone() >= 0.05;
  while (a.on && !rolls()) {
    // Winds up, throws himself into it, and has to breathe.
    a.bend({ hips: [-15, 0, 0], shift: [0, -11, -12], chest: [-14, 0, 0], neck: [8, 0, 0] }, { over: 6, exact: true });
    yield* a.until(rolls, 6);
    a.bend({ hips: [-28, 0, 0], waist: [-8, 0, 0], shift: [0, -7, 11 * leg], chest: [-2, 0, 0], neck: [-14, 0, 0], head: [-14, 0, 0], shoulders: [4, 4, 3], heels: [drives === 'r' ? 14 : 8, drives === 'r' ? 8 : 14] }, { over: 5, how: 'wind', exact: true });
    a.mouth('teeth');
    a.mien({ lids: [-0.8, -0.8], cheeks: [0.7, 0.7] }, { over: 4 });
    a.tell('pushes', 1);
    for (let i = 0; i < 9 && a.on && !rolls(); i++) {
      a.hit({ chest: [a.between(-1.5, 1.5), a.between(-1, 1), 0], head: [a.between(-2, 2), 0, a.between(-2, 2)] });
      yield 2;
    }
    if (rolls()) break;
    a.tell('pushes', 0);
    a.mouth('open');
    a.mien({ lids: [0, 0], cheeks: [0, 0], brows: [0.4, 0.4] }, { over: 5 });
    a.bend({ hips: [-16, 0, 0], shift: [0, -7, -2], chest: [-12, 0, 0], neck: [-6, 0, 0], head: [-8, 0, 0], shoulders: [0.5, 0.5, 2], heels: [0, 0] }, { over: 9, exact: true });
    yield* a.until(rolls, 12);
    a.mouth('teeth');
  }
  if (a.on) yield* goes_along(a, gone, yaw, drives);
});

/** How far behind it somebody stands who pushes it. */
const BEHIND = 0.76;

/** It rolls, and now it mustn't stop. Behind it, for as long as it goes, with straight arms; and then nobody has any breath left. */
function* goes_along(a: Actor, gone: () => number, yaw: number, drives: Side): Script {
  const { moves } = a.puppet;
  a.foot(drives, { front: 0, heel: 0 }, { over: 3 });
  a.weight('both', { over: 3 });
  a.bend({ hips: [-17, 0, 0], waist: [-8, 0, 0], chest: [-4, 0, 0], shift: [0, -5, 4], neck: [-4, 0, 0], head: [-7, 0, 0], shoulders: [3.5, 3.5, 3], heels: [0, 0] }, { over: 7, exact: true });
  a.stage.walk([moves.root.clone().add(ahead(yaw, FAR))], yaw);
  let [stands, was] = [0, moves.root.clone()];
  for (let i = 0; a.on && stands < 6; i++) {
    const now = gone();
    // Where the car is, whoever walks behind it: does that still change?
    const car = moves.root.clone().add(ahead(yaw, now));
    // An arm is longer or shorter by a hand, and his steps do the rest.
    a.pace(Math.min(1.5, Math.max(0.42, 0.62 - 2.2 * now)));
    stands = car.distanceTo(was) < 0.004 ? stands + 1 : 0;
    was = car;
    if (i % 9 === 0) a.mouth(i % 27 === 18 ? 'open' : 'teeth');
    a.hit({ chest: [a.between(-1, 1), 0, 0] });
    yield 1;
  }
  a.stage.stop();
  a.tell('pushes', 0);
  a.pace(1);
  // Not off it at once: one last look whether it stays.
  yield* a.still();
  a.mouth('open');
  a.mien({ lids: [0, 0], cheeks: [0, 0], brows: [0.5, 0.5] }, { over: 5 });
  for (let i = 0; i < 2 && a.on; i++) {
    a.bend({ shoulders: [3, 3, 0], chest: [4, 0, 0] }, { over: 5 });
    yield 7;
    a.bend({ shoulders: [0, 0, 0], chest: [-3, 0, 0] }, { over: 7 });
    yield 9;
  }
}
/** Farther than anybody pushes a car: he goes until it stands. */
const FAR = 12;

/** A fist below the chin that holds together whatever he has on, in front of any scarf, with the elbow down where it is dry. */
const HOLDS_SHUT: Spot = { from: 'chest', at: [1, 7, 8], fingers: [-0.7, 0.7, -0.1], palm: [-0.2, 0, -1], elbow: [0.3, -1, 0.1], grip: 'fist' };

/** Under an eave or an open sky: collar up, neck in, and now and then a look whether it is over. */
const in_rain: Clip = clip(ALL, function* (a) {
  yield* puts_on(a);
  const [one, two] = [a.right, a.left];
  a.bend({ hips: [-3, 0, 0], waist: [-6, 0, 0], chest: [-10, 0, 0], neck: [-6, 0, 0], head: [2, 0, 0], shoulders: [4.6, 4.6, 2.5] }, { over: 8 });
  a.mien({ knit: [0.35, 0.35], lids: [-0.35, -0.35], under: [0.4, 0.4] }, { over: 6 });
  const huddles = () => {
    if (a.free(one)) a.hand(one, HOLDS_SHUT, { over: 8, arc: 0.02 });
    if (a.free(two)) a.hand(two, a.at('belly', { from: 'waist', at: [-3, 5, 2.5] }), { over: 9 });
  };
  // A palm asks the sky, at arm's length, and nobody looks at it: rain comes from above. The first drop says no.
  const asks = function* (): Script {
    a.look('sky');
    a.hand(two, { from: 'chest', at: [25, 5, 40], fingers: [0.4, 0.15, 0.9], palm: [-0.05, 1, 0], elbow: [0.5, -1, -0.2], grip: 'open' }, { over: 8 });
    a.bend({ waist: [-1, 0, 0], chest: [1, 0, 0], neck: [5, 0, 0], head: [9, 0, 0], shoulders: two === 'r' ? [4, 2, 1.5] : [2, 4, 1.5] }, { over: 8 });
    yield 20;
    a.hit({ [`hand_${two}`]: [0, -4, 0, 0, 0, 0], head: [-4, 0, 0], lids: [-1, -1], shoulders: [2, 2, 0] });
    yield 2;
    a.look(`hand ${two}`);
    a.bend({ head: [0, 0, 0] }, { over: 4 });
    yield 10;
    a.nudge(two, [2, -5, 0, 30, 0, 0], { over: 2, how: 'quick' });
    yield 3;
    a.nudge(two, [0, 0, 0, 0, 0, 0]);
    a.bend({ waist: [-6, 0, 0], chest: [-10, 0, 0], neck: [-6, 0, 0], head: [2, 0, 0], shoulders: [4.6, 4.6, 2.5] }, { over: 7 });
    huddles();
  };
  a.foot(two, { out: -5 }, { over: 6 });
  // Round him, and not through him: it may have been behind his back.
  if (a.free(one)) a.hand(one, HOLDS_SHUT, { over: 10 });
  yield* asks();
  yield 12;
  while (a.on) {
    const what = a.luck();
    if (what < 0.32) {
      yield* asks();
    } else if (what < 0.55) {
      // A shiver runs up from the knees.
      for (let i = 0; i < 6; i++) {
        a.hit({ waist: [0, 0, i % 2 === 0 ? 2 : -2], chest: [0, i % 2 === 0 ? 3 : -3, 0], head: [0, i % 2 === 0 ? -5 : 5, 0], shoulders: [1.2, 1.2, 0] });
        yield 1.4;
      }
    } else if (what < 0.75) {
      a.look('feet');
      a.foot(one, { heel: 0, front: 2 }, { over: 5, high: 5 });
      yield 8;
      a.foot(two, { out: -5, front: 1 }, { over: 5, high: 5 });
      yield 8;
    } else {
      // Water in the eyes.
      a.hand(two, 'brow', { over: 5 });
      yield 6;
      a.nudge(two, [-7, 0, 0, 0, 0, 0], { over: 4 });
      a.mien({ lids: [-0.95, -0.95] }, { over: 3 });
      yield 5;
      a.nudge(two, [0, 0, 0, 0, 0, 0]);
      a.mien({ lids: [-0.35, -0.35] }, { over: 4 });
      huddles();
    }
    a.look(a.pick(['street', 'floor', 'you', 'ahead']));
    yield* a.hold(a.between(18, 50));
  }
});

/** So far before him and to his left, on the floor. */
export const besides = (a: Actor, far: number, left: number): Vector3 => ahead(a.puppet.moves.yaw, far).add(flat(a.puppet.moves.yaw, -left, 0)).add(a.puppet.moves.root);

export const BASICS = {
  stands, goes, lets_pass, gives_way, turns, sits, gets_up, leans, steps_back, looks_into, crouches, points, takes, puts, hands_over, receives, drinks, pays, wipes, pushes, in_rain,
} as const satisfies Readonly<Record<string, Clip>>;
