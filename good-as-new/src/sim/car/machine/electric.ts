/**
 * Battery, clamps, starter, alternator, lights. One circuit, solved in one go: the battery pushes
 * through its own resistance and the clamps, everything else hangs on what is left. A furred clamp
 * needs no rule of its own. It lets the lights through and starves the starter.
 */
import { clamp, line, mix, toward } from '../../num.ts';
import { roll } from '../../rng.ts';
import { mend } from '../patch.ts';
import { held, part } from '../run.ts';
import type { CarRun } from '../run.ts';
import { shaking } from '../places.ts';
import type { SlotId } from '../types.ts';
import { omega, sound } from './system.ts';
import type { System } from './system.ts';

/** The regulator lets the alternator go no higher. */
const REGULATED = 14.2;
/** Volts at which the starter's magnet moves, and at which it lets go again. */
const PULLS = 7.5;
const HOLDS = 3.5;
/** Seconds the magnet needs for its way, and to fall back. */
const TRAVEL = 0.07;
const FALL = 0.04;
/** Starter: ohms, and Nm per ampere at the crank, which is also volts per rad/s. */
const WINDING = 0.02;
const MOTOR = 0.42;
/** Seconds until a battery's volts tell the truth again. */
const SETTLES = 60;

/** Ohms between a battery pole and its clamp. */
function clampOhms(run: CarRun, slot: SlotId): number {
  const clamp_ = part(run, slot);
  if (!clamp_.fitted) return Infinity;
  // The current goes where bare metal touches bare metal. Fur leaves little of that, a good spot more.
  const fur = clamp_.dirt ** 2 * (1.6 - 0.6 * held(run, slot)) * (1 - mend(run, slot, 'conduct'));
  return 0.0004 + (0.016 * fur) / Math.max(0.04, clamp_.adjust) + 0.05 * clamp_.damage ** 2;
}

/** Ohms the battery has to push through before anything gets current. */
function path(run: CarRun): number {
  const { battery, clamps } = run.spec.electric;
  const { charge, health } = run.car.battery;
  if (!part(run, battery).fitted) return Infinity;
  const cold = 1 + 0.012 * Math.max(0, 25 - run.car.heat.ambient);
  let ohms = ((0.0075 + 0.004 * (1 - charge)) * cold) / Math.max(0.05, health);
  for (const slot of clamps) ohms += clampOhms(run, slot);
  return ohms;
}

function strapOhms(run: CarRun): number {
  const { strap } = run.spec.electric;
  const own = part(run, strap);
  if (!own.fitted) return Infinity;
  const broken = own.damage * (1 - mend(run, strap, 'conduct'));
  return 0.0005 + 0.4 * broken ** 4;
}

/** Volts of a battery left alone. */
function restVolts(run: CarRun): number {
  return 11.3 + 1.4 * Math.sqrt(clamp(run.car.battery.charge)) + run.live.polar;
}

/** Amperes the alternator could give at its present speed. */
function alternatorCan(run: CarRun): number {
  const { alternator, gives } = run.spec.electric;
  const own = part(run, alternator);
  const drive = run.spec.belt.drives.find((one) => one.slot === alternator);
  if (!own.fitted || drive === undefined) return 0;
  const speed = run.live.rpm * drive.ratio * (1 - run.live.slip);
  const brushes = line(own.wear, 1.02, 0.9);
  return speed > 1000 ? gives * brushes * (1 - Math.exp((1000 - speed) / 1100)) : 0;
}

const calls = ({ live, car, spec }: CarRun): boolean => live.controls.key === 'start' && car.parts[spec.electric.starter]!.fitted;

/**
 * Solves the circuit as it stands after a step of `dt`, which changes nothing yet. `into`: amperes
 * that go into the battery, `holds`: ohms with which it pushes back.
 */
function solved(run: CarRun, dt: number): { volts: number; amps: number; into: number; holds: number; motor: number; back: number } {
  const { live, car, spec } = run;
  const { controls } = live;
  const { takes } = spec.electric;
  const on = controls.key !== 'off';

  const ohms = path(run);
  // Filling a full battery is hard work: it pushes back. Emptying one is easy.
  const share = 1 - Math.exp(-dt / SETTLES);
  const can = alternatorCan(run);
  const stiff = (filling: boolean) => share * (filling ? 0.04 + 1.5 * car.battery.charge ** 12 : 0.004);
  const rest = 11.3 + 1.4 * Math.sqrt(clamp(car.battery.charge)) + (1 - share) * live.polar;

  const loads = ((on ? takes.ignition : 0) + (controls.lights ? takes.lights : 0) + (calls(run) ? takes.magnet : 0)) / 13;
  const shut = live.magnet >= 1;
  const strap = strapOhms(run);
  const back = MOTOR * omega(Math.max(0, live.rpm));
  // Its pinion freewheels: an engine that has caught doesn't drive the starter.
  const motor = shut && back < rest ? 1 / (WINDING * (1 + part(run, spec.electric.starter).wear) + strap) : 0;

  const solve = (series: number) => {
    const all = 1 / series + loads + motor;
    if (!(all > 0)) return { volts: 0, amps: 0 };
    const alone = (rest / series + motor * back) / all;
    const amps = clamp((REGULATED - alone) * all, 0, can);
    return { volts: alone + amps / all, amps };
  };
  let { volts, amps } = solve(ohms + stiff(true));
  if (volts < rest) ({ volts, amps } = solve(ohms + stiff(false)));

  const into = Number.isFinite(ohms) ? (volts - rest) / (ohms + stiff(volts >= rest)) : 0;
  return { volts: Math.max(0, volts), amps, into, holds: stiff(into >= 0), motor, back };
}

/** What the alternator would give and see, at the speed the belt gives it now. */
export function supply(run: CarRun, dt: number): void {
  const { volts, amps } = solved(run, dt);
  run.live.volts = volts;
  run.live.amps = amps;
}

/** Current flows. Any length of step will do. */
export function electric(run: CarRun, dt: number): void {
  const { live, car, spec: { electric: { holds: capacity, starter } } } = run;
  const { volts, amps, into, holds, motor, back } = solved(run, dt);
  live.polar = Math.exp(-dt / SETTLES) * live.polar + holds * into;
  live.volts = volts;
  live.amps = amps;
  // A battery loses a little on its own, an old one more.
  const lost = (0.004 / 24) * (2 - car.battery.health);
  car.battery.charge = clamp(car.battery.charge + ((into / capacity) * 0.95 - lost) * (dt / 3600));

  live.pull = Math.max(0, (live.volts - back) * motor) * MOTOR * (1 - 0.6 * part(run, starter).damage);
  const before = live.magnet;
  live.drops = !calls(run) || live.volts < (before > 0.5 ? HOLDS : PULLS) || (live.drops && before > 0);
  live.magnet = clamp(before + (live.drops ? -dt / FALL : dt / TRAVEL));
  live.clicks = toward(live.clicks, 0, dt, 0.7) + (live.magnet >= 1 && before < 1 ? 1 / 0.7 : 0);
}

/**
 * What the starter would manage against so many Nm, without trying it: turns a minute and the volts
 * that are left meanwhile. 0 turns when its magnet doesn't pull in, or lets go again at once.
 */
export function wouldCrank(run: CarRun, nm: number): { rpm: number; volts: number } {
  const { starter, takes } = run.spec.electric;
  const own = part(run, starter);
  const ohms = path(run);
  const rest = restVolts(run);
  const amps = nm / (MOTOR * (1 - 0.6 * own.damage));
  const waiting = rest - ohms * (takes.magnet + takes.ignition) * (rest / 13);
  const volts = rest - ohms * (amps + takes.magnet + takes.ignition);
  if (!own.fitted || !(waiting > PULLS) || !(volts > HOLDS)) return { rpm: 0, volts: Math.max(0, waiting || 0) };
  const turns = (volts - amps * (WINDING * (1 + own.wear) + strapOhms(run))) / MOTOR;
  return { rpm: Math.max(0, (turns * 60) / (2 * Math.PI)), volts };
}

/** Where a loose clamp comes to sit next: seldom well, and now and then it hardly touches at all. */
export function aSpot({ live }: CarRun): number {
  return roll(live, 'dice') < 0.12 ? 0.04 : mix(0.2, 0.62, roll(live, 'dice'));
}

export const electrics: System = {
  name: 'electric',

  /** A clamp that isn't tight sits a little differently after every bump, and grows fur meanwhile. */
  slow(run, dt) {
    for (const slot of run.spec.electric.clamps) {
      const own = part(run, slot);
      const loose = 1 - held(run, slot);
      if (!own.fitted || loose < 0.4) continue;
      own.dirt = clamp(own.dirt + (0.0006 * loose * dt) / 3600);
      const bumps = (0.3 * shaking(run) + 0.02 * run.live.speed) * loose;
      if (roll(run.live, 'dice') < 1 - Math.exp((-bumps * dt) / 60)) own.adjust = aSpot(run);
    }
  },

  show(run, out) {
    const { live, spec } = run;
    const { controls } = live;
    const on = controls.key !== 'off';
    const { starter } = spec.electric;
    const { node } = spec.slots[starter]!;
    out.engine.starter = clamp(live.pull / 60);
    if (live.clicks > 0.4 && live.pull < 5) {
      sound(out, {
        id: 'magnet', kind: 'tick', at: node, sync: live.clicks > 2.2 ? 'free' : 'event', phase: 0,
        rate: live.clicks > 2.2 ? live.clicks : 0, hz: live.clicks, loud: 0.55, bright: 0.55, rough: 0.2,
      });
    }
    if (live.pull > 0.5) {
      sound(out, {
        id: 'starter', kind: 'whine', at: node, sync: 'crank', phase: 0, rate: 10, hz: (live.rpm / 60) * 10,
        loud: 0.6, bright: 0.45, rough: 0.35 + 0.4 * part(run, starter).wear,
      });
    }
    // Between the two sides of this lamp sits the battery on one end and the alternator on the other.
    const drive = spec.belt.drives.find(({ slot }) => slot === spec.electric.alternator);
    const alternator = live.amps > 0 ? line(live.rpm * (drive?.ratio ?? 0) * (1 - live.slip), 1000, 1450) : 0;
    out.lamps.charge = on ? (1 - alternator) * clamp(live.volts / 11) : 0;
    out.needles.charge = on ? line(live.volts, 8, 16) : 0;
    out.lamps.head = controls.lights ? clamp((live.volts / 13) ** 3) : 0;
    out.lamps.hand = controls.handbrake && on ? clamp(live.volts / 11) : 0;
  },
};
