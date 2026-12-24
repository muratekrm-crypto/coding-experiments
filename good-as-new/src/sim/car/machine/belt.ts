/**
 * One belt and what it turns. Tension presses it into the pulleys, load wants to pull it through,
 * and polish, water and oil decide who wins. The same tension hangs on the bearings.
 */
import { clamp, line, toward } from '../../num.ts';
import { mend } from '../patch.ts';
import { wetAt } from '../places.ts';
import { grip, held, part, slotSpec, stays } from '../run.ts';
import type { CarRun } from '../run.ts';
import { supply } from './electric.ts';
import { omega, sound } from './system.ts';
import type { System } from './system.ts';

/** How much of a belt's life is stretch, in turns of the lever. */
const STRETCH = 1.5;
/** Nm a dry bearing puts up at worst, and a sound one always does. */
const DRY = 2.6;
const FREE = 0.1;
/** Tension below which a belt simply hangs. */
const HANGS = 0.14;
/** Turns of the lever below which an alternator hasn't been put anywhere by anybody. */
const LEFT = 0.9;
/** Hours at 3000 turns a minute that a bearing lives at the pull it likes. */
const BEARING_LIFE = 8700;

/**
 * How much of where it was put the alternator keeps. In a hand all of it. Finger tight is enough for
 * it to stay where the bar has left it, as long as nothing turns. Without a nut it falls back by its own weight.
 */
function keeps(run: CarRun): number {
  const { arm } = run.spec.belt;
  return run.live.hand === arm ? 1 : stays((run.bolts.get(arm) ?? []).map(grip));
}

/** 1 is right, 0 hangs loose, 2 sings. */
export function tension(run: CarRun): number {
  const { slot, arm } = run.spec.belt;
  const belt = part(run, slot);
  const lever = part(run, arm);
  if (!lever.fitted) return 0;
  // Something else tied round the pulleys is as tight as whoever tied it could pull.
  if (!belt.fitted || belt.damage >= 1) return 0.75 * mend(run, slot, 'tension');
  return Math.max(0, lever.adjust * keeps(run) - STRETCH * belt.wear);
}

/** Turns of the lever that bolts, or a hand, can hold against a belt that pulls at it. */
function holdsOut(run: CarRun): number {
  if (run.live.hand === run.spec.belt.arm) return Infinity;
  const grips = line(held(run, run.spec.belt.arm), 0.1, 0.45);
  return grips < 1 ? 1.1 * grips : Infinity;
}

/** Why a belt hangs: nobody holds the alternator, or somebody does, and the belt is too long for where it stands. Null if it doesn't hang. */
export function hangs(run: CarRun): 'free' | 'long' | null {
  if (!part(run, run.spec.belt.slot).fitted || tension(run) > HANGS) return null;
  // Bolts that are done up hold it. Loose ones only where somebody has put it, and nobody puts it as far back as it falls.
  return holdsOut(run) === Infinity || (keeps(run) > 0.5 && part(run, run.spec.belt.arm).adjust > LEFT) ? 'long' : 'free';
}

/** Newtons with which the belt presses itself into the pulleys. */
export function pull(run: CarRun): number {
  return run.spec.belt.right * tension(run) ** 1.3;
}

/** Newtons it can hand on before it slips. */
function gripOf(run: CarRun): number {
  const { slot } = run.spec.belt;
  const belt = part(run, slot);
  const { grime } = run.car;
  const { region } = slotSpec(run, slot);
  const soaped = mend(run, slot, 'hush');
  return 1.55 * pull(run) * (1 - 0.45 * line(belt.wear, 0.1, 0.6)) * (1 - 0.45 * wetAt(run, slot)) *
    (1 - 0.6 * clamp(grime[region]!.oil)) * (1 - 0.15 * soaped);
}

/** Newtons everything on the belt asks for, and the Nm that costs the crank. */
export function asks(run: CarRun): number {
  const { live, spec: { belt, electric } } = run;
  let sum = 0;
  for (const { slot, ratio, inertia } of belt.drives) {
    const own = part(run, slot);
    if (!own.fitted) continue;
    const rpm = live.rpm * ratio * (1 - live.slip);
    const speed = Math.max(20, omega(rpm));
    const bearing = line(rpm, 0, 60) * (FREE + DRY * own.damage ** 2 * (1 - 0.8 * mend(run, slot, 'hush')));
    const work = slot === electric.alternator ? (live.amps * live.volts) / 0.55 / speed : 1e-7 * rpm * rpm;
    const flywheel = Math.max(0, inertia * omega(live.surge) * ratio);
    sum += ((bearing + work + flywheel) * ratio) / belt.radius;
  }
  return sum;
}

/** Share of its speed a belt loses to such a load. A sound one creeps by a hundredth. */
function slips(load: number, grips: number): number {
  return grips <= 0 ? 1 : load <= grips ? 0.01 * (load / grips) : 1 - 0.97 * (grips / load);
}

/** Moves the belt. Returns the Nm it takes from the crank. */
export function belt(run: CarRun, dt: number): number {
  const { live, spec } = run;
  const grips = gripOf(run);
  const load = asks(run);
  live.slip = toward(live.slip, slips(load, grips), dt, 0.05);
  live.belt = (live.belt + Math.max(0, live.rpm / 60) * (1 - live.slip) * dt) % 1000;
  return Math.min(load, grips) * spec.belt.radius;
}

/**
 * The same over a step so long that belt and alternator have found each other: the more it slips,
 * the less that one gives, and the less it asks.
 */
export function beltMean(run: CarRun, dt: number): number {
  const { live, spec } = run;
  const grips = gripOf(run);
  let load = 0;
  let [low, high] = [0, 1];
  live.slip = 0.01;
  for (let round = 0; round < 8; round++) {
    supply(run, dt);
    load = asks(run);
    const goal = slips(load, grips);
    if (round === 0 && goal <= live.slip) {
      live.slip = goal;
      break;
    }
    if (goal > live.slip) low = live.slip;
    else high = live.slip;
    live.slip = (low + high) / 2;
  }
  return Math.min(load, grips) * spec.belt.radius;
}

/** Watts that go into heat, noise and black dust instead of work. */
export function rubs(run: CarRun): number {
  const { live, spec } = run;
  if (live.rpm < 30) return 0;
  return Math.min(asks(run), gripOf(run)) * omega(live.rpm) * spec.belt.radius * Math.max(0, live.slip - 0.01);
}

export const beltDrive: System = {
  name: 'belt',

  slow(run, dt) {
    const { live, car, spec } = run;
    if (live.mean.rpm < 100) return;
    const { slot, drives, arm } = spec.belt;
    const own = part(run, slot);
    const lever = part(run, arm);
    const out = holdsOut(run);
    if (lever.adjust > out) lever.adjust = Math.max(out, toward(lever.adjust, 0, dt, 2));
    const hours = dt / 3600;
    const newtons = pull(run);
    const watts = rubs(run);
    if (own.fitted && own.damage < 1) {
      own.wear = clamp(own.wear + 0.0002 * watts * hours);
      const { region } = slotSpec(run, slot);
      for (const at of [region, slotSpec(run, arm).region]) {
        car.grime[at]!.soot = clamp(car.grime[at]!.soot + 0.03 * watts * hours);
      }
    }

    let wobble = 0;
    for (const { slot: driven, ratio, bears } of drives) {
      const bearing = part(run, driven);
      if (!bearing.fitted) continue;
      const speed = (live.mean.rpm * ratio * (1 - live.slip)) / 3000;
      // The law every bearing lives by: half the load, twenty times the life. Old and bruised ones go faster.
      const load = Math.max(0.35, (2 * newtons * ratio ** 0.2) / bears) ** 4.2;
      const greased = 1 - 0.7 * mend(run, driven, 'hush');
      const eats = load * speed * greased * (1 + 1.5 * bearing.wear + 9 * bearing.damage);
      bearing.damage = clamp(bearing.damage + (eats * hours) / BEARING_LIFE);
      // What is left of the grease ends up as a ring on the housing.
      bearing.dirt = clamp(bearing.dirt + 0.02 * bearing.damage ** 2 * speed * hours);
      wobble = Math.max(wobble, line(bearing.damage, 0.82, 1));
    }
    if (!own.fitted) return;
    own.damage = clamp(own.damage + (0.9 * wobble ** 2 + 0.25 * line(own.wear, 0.85, 1)) * hours);
    if (own.damage < 1) return;
    own.fitted = false;
    run.tell({ type: 'belt.thrown', slot });
  },

  show(run, out) {
    const { live, spec } = run;
    const { slot, drives } = spec.belt;
    const own = part(run, slot);
    const t = tension(run);
    out.belt = {
      slip: live.slip, load: clamp(asks(run) / 180), wet: wetAt(run, slot), tension: t, turns: live.belt,
    };
    const fan = drives.find((one) => one.slot === spec.cooling.pump);
    out.engine.fan = fan !== undefined && own.fitted ? clamp(1 - live.slip) : 0;
    if (live.rpm < 60) return;
    const perSecond = (live.rpm / 60) * (1 - live.slip);
    const { node } = slotSpec(run, slot);
    if (own.fitted) {
      const hushed = 1 - 0.95 * mend(run, slot, 'hush');
      // Metres a second that rubber and steel slide past each other. Water makes them stick and let go in turns.
      const slides = omega(live.rpm) * spec.belt.radius * Math.max(0, live.slip - 0.01) * (1 + 0.6 * wetAt(run, slot));
      sound(out, {
        id: 'belt', kind: 'squeal', at: node, sync: 'belt', phase: 0, rate: 0.43, hz: perSecond * 0.43,
        loud: hushed * (1 - Math.exp(-((slides / 3.2) ** 0.9))), bright: 0.8, rough: 0.25 + 0.6 * own.damage,
      });
      sound(out, {
        id: 'belt_tight', kind: 'whine', at: node, sync: 'belt', phase: 0, rate: 8, hz: perSecond * 8,
        loud: 0.6 * line(t, 1.25, 1.9) * line(live.rpm, 300, 1800), bright: 0.7, rough: 0.05,
      });
    }
    for (const { slot: driven, ratio } of drives) {
      const bearing = part(run, driven);
      const rpm = live.rpm * ratio * (1 - live.slip);
      if (!bearing.fitted || rpm < 60) continue;
      const dry = bearing.damage ** 1.2 * (1 - 0.85 * mend(run, driven, 'hush'));
      sound(out, {
        id: `bearing_${driven}`, kind: 'growl', at: slotSpec(run, driven).node, sync: 'belt', phase: 0,
        // Balls go round a little slower than the shaft and roll over every bruise.
        rate: ratio * 3.1, hz: perSecond * ratio * 3.1, loud: (0.04 + 0.85 * dry) * (0.35 + 0.65 * line(rpm, 400, 4500)),
        bright: 0.25 + 0.2 * line(rpm, 1000, 6000), rough: 0.25 + 0.7 * dry,
      });
    }
  },
};
