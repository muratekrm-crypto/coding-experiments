/**
 * Whatever hangs, lies about or sits loose in a car, and answers to the road or the engine in its own
 * way: the exhaust on its rubbers, a bottle in the boot, a spanner somebody has forgotten, a sheet of
 * tin on its last screw, and whatever somebody has tied on behind. None of them is told to make a noise. They have weight and room, and make it
 * when they run out of room.
 */
import { clamp, line } from '../../num.ts';
import { roll } from '../../rng.ts';
import { handsOn, mend } from '../patch.ts';
import { jolts, shaking } from '../places.ts';
import { held, part, slotSpec } from '../run.ts';
import type { CarRun } from '../run.ts';
import { hanging } from '../still.ts';
import type { ShelfSpec, Stranger, ThingSpec, TinSpec } from '../types.ts';
import { pitchOf } from './ride.ts';
import { TURN, sound } from './system.ts';
import type { System } from './system.ts';

const GRAVITY = 9.81;
/** Seconds in which a blow dies away. */
const FADES = 0.1;
/** Below this many metres a second nobody hears two things meet. */
const TOUCHES = 0.05;

/** How loud something is that weighs so much and strikes so fast. */
const blow = (kg: number, speed: number): number => (speed < TOUCHES ? 0 : clamp(0.8 * (0.5 * kg * speed * speed) ** 0.3));

// ---------------------------------------------------------------------------------------------
// The exhaust
// ---------------------------------------------------------------------------------------------

/** 1/s² it is pulled back with by hangers that are all there, and how much of that it loses between two swings. */
const RUBBER = 1200;
const DAMPS = 0.12;
/** Rubber rings give more easily along the car than up and down. */
const ALONG = 0.6;

/** Tension that carries its share of the pipe as well as rubber does. A belt asks for more. */
const ENOUGH = 0.7;

/** How well a hanger holds: by itself, or by whatever somebody has tied there instead. */
export function hangerHolds(run: CarRun, slot: string): number {
  const own = part(run, slot);
  return Math.max(own.fitted ? 1 - own.damage : 0, clamp(mend(run, slot, 'tension') / ENOUGH));
}

/** Share of its weight that hangs where it should. */
const carried = (run: CarRun): number =>
  run.spec.exhaust.hangers.reduce((sum, { slot, carries }) => sum + carries * hangerHolds(run, slot), 0);

/** How stiffly it hangs. What is left of three holds it at one end only, and it swings about that. */
export const pipeStiffness = (run: CarRun): number => RUBBER * Math.max(0.12, carried(run)) ** 3;

/** Moves the pipe by the acceleration of the body it hangs from. Returns how loud it has struck. */
export function swing(run: CarRun, up: number, forward: number, dt: number): number {
  const { live: { pipe }, spec: { exhaust: { mass, room } } } = run;
  const still = pipe.up === 0 && pipe.along === 0 && pipe.rises === 0 && pipe.goes === 0;
  if (still && up === 0 && forward === 0) return 0;
  const stiff = pipeStiffness(run);
  // A bar that is held at one end goes half as far again at the other.
  const lever = 1 + 1.25 * Math.max(0, 1 - carried(run));
  let struck = 0;
  const move = (at: 'up' | 'along', by: 'rises' | 'goes', pushed: number, pull: number): void => {
    const free = room[at];
    pipe[by] += (-pushed - pull * pipe[at] - 2 * DAMPS * Math.sqrt(pull) * pipe[by]) * dt;
    pipe[at] += pipe[by] * dt;
    if (Math.abs(pipe[at]) <= free) return;
    pipe[at] = Math.sign(pipe[at]) * free;
    if (pipe[by] * pipe[at] <= 0) return;
    struck = Math.max(struck, blow(mass, Math.abs(pipe[by])));
    pipe[by] *= -0.35;
  };
  move('up', 'rises', up * lever, stiff);
  move('along', 'goes', forward, stiff * ALONG);
  if (Math.abs(pipe.up) + Math.abs(pipe.along) < 1e-6 && Math.abs(pipe.rises) + Math.abs(pipe.goes) < 1e-6) {
    Object.assign(pipe, { up: 0, rises: 0, along: 0, goes: 0 });
  }
  return struck;
}

// ---------------------------------------------------------------------------------------------
// Things that don't belong there
// ---------------------------------------------------------------------------------------------

/** Metres from one place it can lie down to the next. */
const DROP = 0.25;
/** Turns a minute from which a fan strikes instead of pushing aside. */
const STRIKES = 250;
/** How often it throws out what it strikes. */
const FLIES = 0.4;

/** m/s² with which something wedged is pressed down, and what that adds to its drag. */
const PINCHED = 25;
const WEDGES = 1.5;
/** Metres a rag has to be off to one side before it does nothing any more. */
const APART = 0.15;
/** What is left of a carpet where the corners are: the runners of a seat, and the foot of a pipe, are bare metal. */
const RAILS = 0.3;
/** Metres an hour of ordinary road moves a rag. */
const CREEPS = 0.006;

/**
 * Something on a string hits the road so many times in a metre, up to so many times a second: the faster it is
 * pulled, the further it flies. From so many metres a second on it can't get any louder.
 */
const HOPS = { metre: 2.6, second: 9 };
const ALL_OUT = 3.5;

const shelfOf = (run: CarRun, { where }: Stranger): ShelfSpec | undefined => run.spec.regions[where]!.shelf;

const thingOf = (run: CarRun, { what }: Stranger): ThingSpec => {
  const thing = run.kit.things[what];
  if (thing === undefined) throw new Error(`Nobody knows the thing '${what}'`);
  return thing;
};

/** How firmly something is wedged: 1 in a corner or by a rag right under it, 0 by nothing, or by a rag that has worked its way out. */
function wedged(run: CarRun, stranger: Stranger): number {
  if (stranger.tucked !== undefined) return 1;
  let holds = 0;
  for (const one of run.car.strangers) {
    if (one !== stranger && one.where === stranger.where && thingOf(run, one).hard === 0) holds = Math.max(holds, 1 - Math.abs(one.at[0]) / APART);
  }
  return holds;
}

/** It goes over the edge, to where the edge leads. */
function tumble(run: CarRun, stranger: Stranger, into: string | null): void {
  const { strangers } = run.car;
  if (into === null) {
    strangers.splice(strangers.indexOf(stranger), 1);
    run.tell({ type: 'thing.lost', what: stranger.what });
    return;
  }
  stranger.where = into;
  stranger.at = [stranger.at[0] * 0.4, 0, 0];
  stranger.goes = [0, 0, 0];
  stranger.knock = Math.max(stranger.knock, strikes(thingOf(run, stranger), Math.sqrt(2 * GRAVITY * DROP), 0));
}

/**
 * How loud it is when it strikes something so soft. Bare tin sings, the more so the harder the thing
 * is, and a rag makes no noise whatever it falls on.
 */
const strikes = (thing: ThingSpec, speed: number, soft: number): number =>
  clamp(blow(thing.kg, speed) * line(thing.hard, 0, 0.35) * (0.7 + 0.9 * thing.hard) * (1.9 - 1.6 * soft));

/** Lies where something turns. Sooner or later that gets hold of it. */
function caught(run: CarRun, stranger: Stranger, slot: string, seconds: number): void {
  const { live, spec: { belt } } = run;
  const own = part(run, slot);
  if (live.mean.rpm < STRIKES || !own.fitted || roll(live, 'dice') > 1 - Math.exp(-0.5 * seconds)) return;
  const thing = thingOf(run, stranger);
  const hits = thing.hard * line(thing.kg, 0, 0.3);
  own.damage = clamp(own.damage + 0.2 * hits);
  part(run, belt.slot).damage = clamp(part(run, belt.slot).damage + 0.1 * hits);
  run.tell({ type: 'thing.struck', what: stranger.what, slot });
  stranger.knock = Math.max(stranger.knock, 0.9 * line(thing.hard, 0, 0.35));
  if (roll(live, 'dice') < FLIES) tumble(run, stranger, run.spec.regions[stranger.where]!.below);
}

/** One step of one thing on its shelf. Returns how loud it has struck. */
function slide(run: CarRun, stranger: Stranger, shelf: ShelfSpec, dt: number): number {
  const { ride, world: { slope } } = run.live;
  const thing = thingOf(run, stranger);
  const { at, goes } = stranger;
  const front = run.spec.nodes[shelf.node]!.at[2] < 0;
  let struck = 0;

  // What presses it down on its shelf, in m/s². Less than nothing, and it hops.
  const wedge = wedged(run, stranger);
  const muffled = 1 - 0.9 * wedge;
  const presses = GRAVITY + PINCHED * wedge + shelf.shakes * (front ? ride.front : ride.rear).bump;
  if (at[2] > 0 || presses < 0) {
    goes[2] -= presses * dt;
    at[2] += goes[2] * dt;
    if (at[2] <= 0) {
      struck = strikes(thing, -goes[2], shelf.soft) * muffled;
      at[2] = 0;
      goes[2] = goes[2] < -0.4 ? -0.3 * thing.hard * goes[2] : 0;
    }
  }

  const rolls = thing.across > 0;
  const pushed = [-ride.sway + GRAVITY * ride.roll, ride.surge + GRAVITY * (slope - pitchOf(run))];
  const holds = at[2] > 0 ? 0 : (thing.drag * (1 + (rolls ? 1.5 : 1) * shelf.soft) + WEDGES * wedge) * presses * dt;
  const half = [shelf.wide / 2, shelf.long / 2];
  // Part of the push goes into making it turn.
  const [x, z] = [goes[0] + (pushed[0]! * dt) / (rolls ? 1.4 : 1), goes[1] + (pushed[1]! * dt) / (rolls ? 1.4 : 1)];
  const speed = Math.hypot(x, z);
  const left = speed <= holds ? 0 : (speed - holds) / speed;
  goes[0] = x * left;
  goes[1] = z * left;
  for (const axis of [0, 1] as const) {
    at[axis] += goes[axis] * dt;
    if (Math.abs(at[axis]) <= half[axis]!) continue;
    const met = Math.abs(goes[axis]);
    at[axis] = Math.sign(at[axis]) * half[axis]!;
    if (goes[axis] * at[axis] <= 0) continue;
    if (shelf.edge !== undefined && met > shelf.edge.over) {
      tumble(run, stranger, shelf.edge.to);
      return stranger.knock;
    }
    struck = Math.max(struck, strikes(thing, met, shelf.nook === true ? RAILS * shelf.soft : shelf.soft) * muffled);
    goes[axis] *= met < TOUCHES ? 0 : -0.35 * thing.hard * (1 - 0.5 * shelf.soft);
  }
  return struck;
}

/** Everything loose, for one step. Returns how loud the loudest blow was, for whoever listens for that. */
export function looseStep(run: CarRun, dt: number): number {
  const { live, car } = run;
  const { ride, pipe } = live;
  const fades = Math.exp(-dt / FADES);
  pipe.knock = pipe.knock < 0.005 ? 0 : pipe.knock * fades;
  // The pipe hangs under the back of the car, and a little of the front reaches it.
  let struck = swing(run, 0.25 * ride.front.bump + 0.75 * ride.rear.bump, ride.surge, dt);
  pipe.knock = Math.max(pipe.knock, struck);
  for (let i = car.strangers.length - 1; i >= 0; i--) {
    const one = car.strangers[i]!;
    one.knock = one.knock < 0.005 ? 0 : one.knock * fades;
    const shelf = shelfOf(run, one);
    if (shelf === undefined) continue;
    const hit = slide(run, one, shelf, dt);
    one.knock = Math.max(one.knock, hit);
    struck = Math.max(struck, hit);
    if (shelf.turns !== undefined && car.strangers[i] === one) caught(run, one, shelf.turns, dt);
  }
  return struck;
}

/** Everything loose has come to rest where it is. */
export function settleDown(run: CarRun): void {
  run.live.pipe = hanging();
  for (const one of run.car.strangers) {
    one.at[2] = 0;
    one.goes = [0, 0, 0];
    one.knock = 0;
  }
}

// ---------------------------------------------------------------------------------------------
// Tin
// ---------------------------------------------------------------------------------------------

/** How little it takes to keep a sheet of tin ringing. The smaller, the narrower the band in which it answers. */
const RINGS_ON = 0.045;

/** How firmly it sits: its screws, or for something that is only pressed on, its clips. */
function sits(run: CarRun, { slot }: TinSpec): number {
  return run.bolts.has(slot) ? held(run, slot) : 1 - part(run, slot).damage;
}

/** Turns a second of whatever shakes it. */
const turnsOf = (run: CarRun, { by }: TinSpec): number =>
  (by === 'engine' ? run.live.mean.rpm / 60 : Math.abs(run.live.speed) / (run.spec.road.wheel * TURN));

/** Turns a second at which it answers best. */
export const answersAt = (run: CarRun, tin: TinSpec): number => (tin.rings + tin.holds * sits(run, tin)) / tin.beats;

/** How loud it buzzes right now. A finger is enough to stop it, and so is anything that fills the gap. */
export function buzzes(run: CarRun, tin: TinSpec): number {
  if (!part(run, tin.slot).fitted || run.live.finger === tin.slot) return 0;
  const loose = line(sits(run, tin), 0.85, 0.45);
  if (loose <= 0) return 0;
  const near = turnsOf(run, tin) / answersAt(run, tin);
  const answers = 1 / Math.sqrt((1 - near * near) ** 2 + (2 * RINGS_ON * near) ** 2);
  const stopped = Math.max(mend(run, tin.slot, 'fill'), mend(run, tin.slot, 'hush'), 0.9 * mend(run, tin.slot, 'bind'), 0.9 * mend(run, tin.slot, 'tension'));
  return 0.75 * loose * line(answers, 5, 9.5) * line(stopped, 0.55, 0.15);
}

/** Millimetres something of tin or on hangers gives when a hand shakes it, and how loud that is. */
export function shaken(run: CarRun, slot: string): { mm: number; loud: number } | null {
  const { spec: { exhaust, tins } } = run;
  if (exhaust.hangers.some((one) => one.slot === slot) || slotSpec(run, slot).node === exhaust.tail) {
    // A hand gives about sixty newtons, in time with the swing.
    const free = exhaust.room.along;
    const metres = Math.min(free, (2.2 * 60) / (exhaust.mass * pipeStiffness(run)));
    return { mm: metres * 1000, loud: metres < free ? 0 : blow(exhaust.mass, 0.25) };
  }
  const tin = tins.find((one) => one.slot === slot);
  if (tin === undefined) return null;
  const loose = part(run, slot).fitted ? line(sits(run, tin), 0.85, 0.45) : 0;
  return { mm: 6 * loose, loud: 0.4 * loose };
}

// ---------------------------------------------------------------------------------------------

/** Hours on an ordinary road until something gets over an edge, on average. The higher it is, the longer by far. */
const travels = (over: number): number => Math.exp(4 * over);

export const loose: System = {
  name: 'loose',

  /** On the loop every bump is worked out by itself. Everywhere else they are a chance by the hour. */
  slow(run, dt) {
    const { live, car, spec: { exhaust } } = run;
    if (live.road !== null || live.speed === 0) return;
    const hours = (dt / 3600) * jolts(run) * Math.min(1, live.speed / 9);
    for (const one of [...car.strangers]) {
      const shelf = shelfOf(run, one);
      if (one.tucked !== undefined && (one.tucked -= hours) <= 0) delete one.tucked;
      if (thingOf(run, one).hard === 0 && shelf !== undefined) one.at[0] = Math.min(shelf.wide / 2, one.at[0] + CREEPS * hours);
      if (shelf?.turns !== undefined) caught(run, one, shelf.turns, dt);
      else if (shelf?.edge !== undefined && wedged(run, one) < 0.5 && roll(live, 'dice') < 1 - Math.exp(-hours / travels(shelf.edge.over))) {
        tumble(run, one, shelf.edge.to);
      }
    }
    // What one hanger doesn't carry, the others have to.
    const lost = 1 - carried(run);
    if (lost < 0.1) return;
    exhaust.hangers.forEach(({ slot }) => {
      const own = part(run, slot);
      if (own.fitted && own.patch === null) own.damage = clamp(own.damage + 0.004 * lost * (1 + own.wear) * hours);
    });
  },

  show(run, out) {
    const { live, car, spec } = run;
    const { exhaust, tins } = spec;
    sound(out, {
      id: 'pipe', kind: 'clunk', at: exhaust.meets, sync: 'event', phase: 0, rate: 0, hz: 0,
      loud: live.pipe.knock, bright: 0.12, rough: 0.3,
    });
    // Rubber keeps the engine's shaking out of the floor, and that is all it is there for.
    for (const { slot } of exhaust.hangers) {
      sound(out, {
        id: `floor_${slot}`, kind: 'hum', at: exhaust.meets, sync: 'crank', phase: 0, rate: 2, hz: live.rpm / 30,
        loud: line(live.rpm, 60, 700) * handsOn(run, slot) * (0.5 + shaking(run)), bright: 0.1, rough: 0.5,
      });
    }
    car.strangers.forEach((one, i) => {
      const thing = thingOf(run, one);
      const { trails = 0 } = thing;
      const pulled = Math.abs(live.speed);
      // No two strings are the same length.
      for (let n = 0; n < trails && pulled > 0; n++) {
        const rate = (1 - 0.07 * n) / (1 / (HOPS.metre * pulled) + 1 / HOPS.second);
        sound(out, {
          id: `trails_${i}_${n}`, kind: 'rattle', at: exhaust.tail, sync: 'free', phase: n / trails, rate, hz: rate,
          loud: line(pulled, 0.3, ALL_OUT), bright: thing.hard, rough: 0.9,
        });
      }
      const shelf = shelfOf(run, one);
      if (shelf === undefined) return;
      sound(out, {
        id: `knock_${i}`, kind: 'clunk', at: shelf.node, sync: 'event', phase: 0, rate: 0, hz: 0,
        loud: one.knock, bright: thing.hard * (1 - 0.5 * shelf.soft), rough: 0.15,
      });
      const speed = one.at[2] > 0 ? 0 : Math.hypot(one.goes[0], one.goes[1]);
      const weighs = line(thing.kg, 0, 2) ** 0.25 * (1 - 0.5 * shelf.soft) * line(thing.hard, 0, 0.35);
      sound(out, {
        id: `slides_${i}`, kind: thing.across > 0 ? 'growl' : 'scrape', at: shelf.node, sync: 'free', phase: 0, rate: 0,
        hz: thing.across > 0 ? (4 * speed) / (Math.PI * thing.across) : 150 * speed,
        loud: 0.8 * weighs * line(speed, 0.08, 1), bright: 0.6 * thing.hard, rough: 0.35,
      });
    });
    for (const tin of tins) {
      sound(out, {
        id: `tin_${tin.slot}`, kind: 'rattle', at: slotSpec(run, tin.slot).node, sync: tin.by === 'engine' ? 'crank' : 'wheel',
        phase: 0, rate: tin.beats, hz: turnsOf(run, tin) * tin.beats, loud: buzzes(run, tin), bright: 0.92, rough: 0.55,
      });
    }
  },
};
