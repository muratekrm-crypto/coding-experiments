/**
 * Air, petrol and valves: how much a cylinder gets at each breath, of what, and whether it can hold
 * it. Everything here is a question about the present state. Nothing is changed.
 */
import { clamp, line } from '../../num.ts';
import { mend } from '../patch.ts';
import { held, part } from '../run.ts';
import type { CarRun, Cylinder } from '../run.ts';
import type { PartState, SlotId } from '../types.ts';

/** How much richer an engine idles than it runs. */
const IDLES = 0.17;

/** Share of its own volume a cylinder takes in at this speed with nothing in the way. */
export function breathes(rpm: number): number {
  const best = 0.88 - 0.16 * ((rpm - 3200) / 2600) ** 2;
  // Beyond this the valve springs can't keep up, which is what stops an engine from bursting.
  return Math.max(0.3, best) * (1 - 0.8 * line(rpm, 5800, 7200));
}

/** Pressure ratio to flow: past about half an atmosphere of suction, more suction brings no more air. */
export function flows(pressure: number): number {
  return pressure < 0.53 ? 1 : Math.sqrt(Math.max(0, 1 - ((pressure - 0.53) / 0.47) ** 2));
}

/** What of a leak is left while a finger holds it shut, or soapy water is sucked into it. */
const PINCHED = 0.04;
const SOAPED = 0.35;

/** Air that gets in at a pipe or a joint behind the throttle, as an opening like that of the throttle. */
export function leaksAt(run: CarRun, slot: SlotId): number {
  const { vacuum, intake } = run.spec.engine;
  const own = part(run, slot);
  const open = slot === vacuum ? (own.fitted ? 0.02 * own.damage : 0.02) : slot === intake ? 0.03 * (1 - held(run, slot)) : 0;
  if (open <= 0) return 0;
  const { finger, soap } = run.live;
  return open * (1 - mend(run, slot, 'seal')) * (finger === slot ? PINCHED : 1) * (soap?.slot === slot ? SOAPED : 1);
}

/** How far out the choke stays when it is pushed in, and its cable has rusted solid. Half out, and it wouldn't climb a hill on three cylinders. */
const STICKS = 0.4;

/** How far the choke is really shut, whatever the knob says. */
function choked(run: CarRun): number {
  const cable = part(run, run.spec.engine.choke);
  return cable.fitted ? Math.max(run.live.controls.choke, STICKS * line(cable.dirt, 0.6, 0.9)) : 0;
}

/** How much oil a worn guide lets past the inlet valve of a cylinder: 0 none, 1 it drinks it. */
export const drinks = ({ inletValve }: Cylinder): number => line(inletValve.wear, 0.62, 0.92);

interface Openings {
  throttle: number;
  leaks: number;
  choke: number;
}

/** Air that gets past the throttle: with the carburettor's blessing, and through leaks behind it. */
export function openings(run: CarRun): Openings {
  const { engine } = run.spec;
  const { controls } = run.live;
  const carb = part(run, engine.carb);
  const pedal = part(run, engine.throttle).fitted ? controls.throttle * (1 - part(run, engine.throttle).damage) : 0;
  // Pulling the choke also props the throttle open a little: the fast idle.
  const choke = choked(run);
  const filter = 1 - 0.35 * part(run, engine.filter).dirt ** 2;
  const throttle = carb.fitted
    ? (engine.idle * carb.adjust * (1 + 0.9 * choke) + (1 - engine.idle) * pedal ** 1.8) * filter
    : 0;
  return { throttle, choke, leaks: leaksAt(run, engine.vacuum) + leaksAt(run, engine.intake) };
}

/**
 * How lean or rich a cylinder has it, against the mixture they all share. Air from a leak hasn't been
 * past the carburettor, and most of it ends up in the cylinder nearest to where it gets in.
 */
export function shareOf(run: CarRun, { n }: Cylinder, { throttle, leaks }: Openings): number {
  return leaks === 0 ? 1 : 1 + ((n === run.spec.engine.leaksInto ? -0.36 : 0.12) * leaks) / (throttle + leaks);
}

/** What the carburettor mixes, as petrol per air. 1 is just right. */
export function mixes(run: CarRun, { throttle, leaks, choke } = openings(run)): number {
  const { engine } = run.spec;
  const { bowl } = run.live;
  const starved = line(bowl, 0, 0.15);
  const strangled = 0.6 * part(run, engine.filter).dirt ** 2;
  // At idle a carburettor gives a little more, because some of it never gets there.
  const mixed = 1.06 + 0.1 * line(throttle, 0.5, 1) + IDLES * line(throttle, 0.07, 0.03) + 0.9 * choke + strangled;
  return mixed * starved * (throttle / (throttle + leaks + 1e-6));
}

/** How much of the petrol turns to vapour. In a cold engine a third of it runs down the walls. */
export function vapour(run: CarRun): number {
  return clamp(0.5 + 0.0075 * run.car.heat.engine, 0.25, 1);
}

/** How well a mixture burns: how likely at all, and how much of the best push it gives. */
export function burns(mixture: number): { chance: number; push: number } {
  return {
    chance: line(mixture, 0.55, 0.8) * line(mixture, 3, 2.2),
    push: (0.55 + 0.45 * line(mixture, 0.6, 1)) * (1 - 0.3 * line(mixture, 1.3, 2.6)),
  };
}

/** A thin charge burns badly in what is left over from the last one. */
export function thin(fill: number): number {
  return 1 - 0.6 * Math.exp(-fill / 0.3);
}

/** Millimetres of play a valve has right now. Heat makes it grow, the outlet valve most. */
export function lashOf(run: CarRun, tappet: PartState, outlet: boolean): number {
  return tappet.adjust - (outlet ? 0.12 : 0.05) * line(run.car.heat.engine, 20, 90);
}

/** How much of its squeeze a cylinder keeps: 1 sound, 0 there is a hole in it. */
export function keeps(run: CarRun, cylinder: Cylinder): number {
  const { engine } = run.spec;
  const { plug, inlet, outlet, inletValve, outletValve, n } = cylinder;
  if (!plug.fitted || !part(run, engine.head).fitted) return 0;
  const gasket = part(run, engine.headGasket);
  const blown = gasket.adjust === n || gasket.adjust === n - 1 ? gasket.damage : 0;
  const rings = part(run, engine.block).wear;
  // A valve without any play never quite shuts once it's hot.
  const ajar = line(lashOf(run, outlet, true), 0, -0.2) + line(lashOf(run, inlet, false), 0, -0.2);
  return clamp(held(run, engine.head) * 1.25) *
    (1 - 0.95 * outletValve.damage) * (1 - 0.95 * inletValve.damage) *
    (1 - 0.9 * blown) * (1 - 0.35 * rings ** 2) * (1 - 0.35 * Math.min(1, ajar));
}
