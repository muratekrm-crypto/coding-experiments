/**
 * Hands for work nobody watches: Doktor Cengiz over there, and you on a Sunday. They go through the
 * same commands as everybody, so the car remembers who has been at it, and whoever opens the bonnet
 * next finds his work inside.
 */
import type { Act } from '../car/module.ts';
import { runOf } from '../car/module.ts';
import { drive } from '../car/driver.ts';
import { tension } from '../car/machine/belt.ts';
import { step, stop } from '../car/machine/index.ts';
import { bolt, fork, grip, part, slotSpec } from '../car/run.ts';
import type { CarRun } from '../car/run.ts';
import type { BoltId, CarId, Fluid, SlotId, Who } from '../car/types.ts';
import { STEP } from '../game.ts';
import { badness } from '../job/truth.ts';
import type { Here } from './types.ts';

interface Hands {
  run: CarRun;
  act(...acts: readonly Act[]): void;
}

/** By hand it can be spun out from here on. */
const LOOSE = 0.15;
/** Worn like this a part is changed. Below that it is somebody else's business, next year. */
const WORN = 0.75;
/** Burnt points are another matter: long before that a cold engine turns and turns and won't catch. */
const BURNT = 0.55;
/** So wet it doesn't get dry on its own. */
const WET = 0.4;
/** What has to be in the bowl of the carburettor for it to start in the morning, and seconds somebody keeps at it. */
const THIRSTY = 0.2;
const KEY = 40;

const boltsOf = ({ run }: Hands, slot: SlotId): readonly BoltId[] => run.plan.bolts.get(slot) ?? [];

/** Everything that hides a part comes off. Returns how to put it back. */
const uncover = (hands: Hands, slot: SlotId): Act[] => slotSpec(hands.run, slot).under.flatMap((one) => off(hands, one)).reverse();

function loosen(hands: Hands, ids: readonly BoltId[], above: number): Act[] {
  const back: Act[] = [];
  for (const id of ids) {
    if (grip(bolt(hands.run, id)) <= above) continue;
    back.unshift(...uncover(hands, hands.run.spec.bolts[id]!.slot));
    hands.act({ type: 'bolt.turn', bolt: id, to: 0 });
    back.unshift({ type: 'bolt.turn', bolt: id, to: 1 });
  }
  return back;
}

/** Moves everything out of the way that keeps a part from being taken off or put on. Returns how to put it back. */
function clear(hands: Hands, slot: SlotId): Act[] {
  const back: Act[] = [];
  for (const front of slotSpec(hands.run, slot).behind) back.unshift(...off(hands, front));
  back.unshift(...loosen(hands, boltsOf(hands, slot), LOOSE));
  return back;
}

function off(hands: Hands, slot: SlotId): Act[] {
  if (!part(hands.run, slot).fitted) return [];
  const back = clear(hands, slot);
  hands.act({ type: 'part.off', slot });
  return [{ type: 'part.on', slot }, ...back];
}

function renew(hands: Hands, slot: SlotId): void {
  const back = clear(hands, slot);
  if (part(hands.run, slot).fitted) hands.act({ type: 'part.off', slot });
  hands.act({ type: 'part.fit', slot, grade: 'original' }, ...back);
}

/** Nothing missing, nothing loose. */
function snug(hands: Hands, slot: SlotId): void {
  for (const id of boltsOf(hands, slot)) {
    const own = bolt(hands.run, id);
    if (!own.missing && !own.stripped && own.turn >= 0.8) continue;
    const back = uncover(hands, hands.run.spec.bolts[id]!.slot);
    if (own.missing || own.stripped) hands.act({ type: 'bolt.fit', bolt: id });
    hands.act({ type: 'bolt.turn', bolt: id, to: 1 }, ...back);
  }
}

/** Levers the alternator out until the belt is as tight as it should be, neither less nor more. */
function tighten(hands: Hands): void {
  const { arm } = hands.run.spec.belt;
  const { adjust } = hands.run.kit.kinds[part(hands.run, arm).kind]!;
  const trial = fork(hands.run);
  let [slack, tight] = [adjust!.low, adjust!.high];
  for (let tries = 0; tries < 12; tries++) {
    const to = (slack + tight) / 2;
    part(trial, arm).adjust = to;
    if (tension(trial) < 1) slack = to;
    else tight = to;
  }
  set(hands, arm, (slack + tight) / 2);
}

function set(hands: Hands, slot: SlotId, to: number): void {
  const back = uncover(hands, slot);
  back.unshift(...loosen(hands, slotSpec(hands.run, slot).frees ?? boltsOf(hands, slot), 0.5));
  hands.act({ type: 'part.adjust', slot, to }, ...back);
}

function clean(hands: Hands, slot: SlotId): void {
  const { bench } = hands.run.kit.kinds[part(hands.run, slot).kind]!;
  const back = bench ? off(hands, slot) : uncover(hands, slot);
  hands.act({ type: 'part.clean', slot, care: 1 }, ...back);
}

function fill(hands: Hands, fluid: Fluid): void {
  const back = off(hands, hands.run.spec.fluids[fluid].filler);
  hands.act({ type: 'fluid.pour', fluid, amount: 1 }, ...back);
}

/** One part, if there is anything the matter with it. True if it took a new one. */
function mend(hands: Hands, slot: SlotId, anew: boolean): boolean {
  const { run } = hands;
  const own = part(run, slot);
  const { adjust } = run.kit.kinds[own.kind]!;
  const { arm, slot: belt } = run.spec.belt;
  if (anew || own.damage > 0.12 || own.wear > (slot === run.spec.engine.points ? BURNT : WORN)) {
    renew(hands, slot);
    snug(hands, slot);
    if (slot === arm || slot === belt) tighten(hands);
    return true;
  }
  if (own.patch !== null) {
    const back = uncover(hands, slot);
    hands.act({ type: 'patch.off', slot }, ...back);
  }
  if (own.dirt > 0.35) clean(hands, slot);
  if (slot === arm) tighten(hands);
  else if (adjust !== undefined && adjust.unit !== 'port' && Math.abs(own.adjust - adjust.right) > 0.12 * (adjust.high - adjust.low)) set(hands, slot, adjust.right);
  if (!own.fitted) hands.act({ type: 'part.on', slot });
  snug(hands, slot);
  return false;
}

/**
 * Whoever has mended an engine starts it once. Above all one that has died of thirst: until somebody
 * leans on the key the pump fills nothing, and no owner on his way to work has that much patience.
 */
function start({ run, act }: Hands): void {
  if (run.live.bowl > THIRSTY) return;
  act({ type: 'car.wish', wish: 'start' });
  for (let time = 0; time < KEY && run.live.bowl < 1; time += STEP) {
    drive(run, STEP);
    step(run, STEP);
  }
  stop(run);
}

/** Puts a whole car right, with a new part wherever one was `promised`. Returns the parts it took. */
export function putRight(game: Here, car: CarId, by: Who, promised: readonly SlotId[] = []): SlotId[] {
  const run = runOf(game as unknown as Parameters<typeof runOf>[0], car);
  const hands: Hands = { run, act: (...acts) => { for (const act of acts) game.send({ ...act, car, by }); } };
  game.send({ type: 'clock.aside', on: true });
  hands.act({ type: 'car.controls', set: { key: 'off' } });
  stop(run);
  const parts: SlotId[] = [];
  for (const slot of Object.keys(run.car.parts)) {
    const anew = promised.includes(slot);
    const { comfort = false } = run.kit.kinds[run.car.parts[slot]!.kind]!;
    if (slotSpec(run, slot).fixed === true || (!anew && (comfort || badness(run, slot) === 0))) continue;
    if (mend(hands, slot, anew)) parts.push(slot);
  }
  // Whatever rolls about in there and doesn't belong.
  for (const { what, where } of [...run.car.strangers]) hands.act({ type: 'tool.take', what, where });
  // Whatever killed a spark, by now that plug swims in petrol.
  for (const { spec, now } of run.cylinders) if (now.dead || now.soaked > WET) clean(hands, spec.plug);
  if (run.car.fluids.coolant.level < 0.95) fill(hands, 'coolant');
  if (run.car.fluids.oil.level < 0.7) fill(hands, 'oil');
  start(hands);
  game.send({ type: 'clock.aside', on: false });
  return parts;
}
