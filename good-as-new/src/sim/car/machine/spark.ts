/**
 * Ignition. The coil can push so many thousand volts, the gap at the plug asks for so many, more the
 * fuller the cylinder is, and the lead holds so many before it lets the spark out on the way. Who
 * wins is decided at every single firing.
 */
import { clamp, line, toward } from '../../num.ts';
import { mend } from '../patch.ts';
import { hotSpot, wetAt } from '../places.ts';
import { part } from '../run.ts';
import type { CarRun, Cylinder } from '../run.ts';
import { drinks } from './breath.ts';
import { sound } from './system.ts';
import type { System } from './system.ts';

/** kV of a healthy coil, and that a healthy lead keeps in. */
const COIL = 27;
const HOLDS = 24;

interface Spark {
  /** How likely it is that the plug fires. */
  chance: number;
  /** How likely it is that the spark jumps out of the lead instead. */
  leak: number;
}

/** What coil, points and distributor give, in kV. The same for all cylinders. */
export function coilGives(run: CarRun): number {
  let whole = 1;
  for (const slot of run.spec.engine.sparkPath) {
    const own = part(run, slot);
    if (!own.fitted) return 0;
    whole *= 1 - 0.5 * own.damage;
  }
  // Points that never open or never shut give no spark at all.
  const { points } = run.spec.engine;
  const { adjust: gap, wear } = part(run, points);
  const opens = line(gap, 0.08, 0.28) * line(gap, 0.95, 0.65);
  return COIL * whole * opens * (1 - 0.25 * wear) * line(run.live.volts, 4.5, 11);
}

/**
 * How often burnt points let the current through at all. While the starter takes most of what the
 * battery has, there is little left to get past the burnt faces, and one turns and turns.
 */
function passes(run: CarRun): number {
  const burnt = line(part(run, run.spec.engine.points).wear, 0.55, 0.9);
  return burnt === 0 ? 1 : 1 - Math.min(0.93, 4 * burnt * line(run.live.volts, 12.4, 11));
}

/** What oil past a guide leaves on a plug in an hour, and how many times as much while the engine is cold. */
const OILS = 0.13;
const COLD = 8;

/**
 * Soot this thick bakes on, in about so many hours. A plug under such a crust never gets hot enough to
 * burn itself clean, and gathers more by itself, this much in an hour.
 */
const BAKES = 0.8;
const BAKED = 10;
const GATHERS = 0.03;

/** Degrees by which points that hardly open open late. */
const LAZY = 26;
/** How wet damp makes a plug hole that stands open, against petrol that floods it, and in how many hours. */
const DAMP = 1.6;
const OPEN = 6;

/** Degrees the spark comes too late. Below zero it comes too early. */
export function lateness(run: CarRun): number {
  const { timing, points } = run.spec.engine;
  return part(run, timing).adjust + LAZY * (1 - line(part(run, points).adjust, 0.1, 0.4));
}

/** Share of a push that is left when the spark comes at the wrong moment. Late, it chases a piston that is on its way down. */
export const timely = (late: number): number => Math.max(0.3, 1 - (late > 0 ? 0.001 : 0.0006) * late * late);

/** How likely a late spark finds enough to burn. On a shut throttle there is little in the cylinder, and it runs out of time. */
export const catches = (late: number, fill: number): number => 1 - 0.75 * line(late, 5, 15) * line(fill, 0.17, 0.12);

/** kV the way from the coil to the plug keeps in. */
function leadHolds(run: CarRun, cylinder: Cylinder): number {
  const { lead, spec } = cylinder;
  const wet = wetAt(run, spec.lead);
  const bare = HOLDS * (1 - 0.68 * lead.damage) * (1 - wet * (0.1 + 0.65 * lead.damage));
  return bare + 15 * mend(run, spec.lead, 'insulate') * (1 - 0.8 * wet);
}

/** What happens at the plug of a cylinder that is `fill` full when `gives` kV arrive. */
export function sparkAt(run: CarRun, cylinder: Cylinder, fill: number, gives: number): Spark {
  const { plug, lead, now } = cylinder;
  if (!plug.fitted || !lead.fitted || gives <= 0) return { chance: 0, leak: lead.fitted ? 0 : clamp(gives / COIL) };
  const gap = plug.adjust * (1 + 0.5 * plug.wear) / 0.7;
  const asks = 4 + 11 * gap * (0.12 + 0.88 * fill);
  // Soot and petrol give the current an easy way down the side.
  const arrives = (gives * (1 - 0.7 * plug.damage)) / (1 + 5 * plug.dirt ** 3 + 1.2 * now.soaked ** 2);
  const holds = leadHolds(run, cylinder);
  return {
    chance: passes(run) * line(Math.min(arrives, holds) - asks, -1.3, 1.3),
    leak: line(Math.min(arrives, asks + 1.3) - holds, -1.3, 1.3),
  };
}

export const ignition: System = {
  name: 'spark',

  /** Rich mixture and missed beats soot a plug, hard work burns it clean again. */
  slow(run, dt) {
    const { mean } = run.live;
    const hours = dt / 3600;
    if (mean.rpm < 200) {
      // A hole that stands open over night draws damp, and the first sparks in there drown.
      for (const { plug, now } of run.cylinders) if (!plug.fitted) now.soaked = toward(now.soaked, DAMP, hours, OPEN);
      return;
    }
    // Burnt points go on burning, and what they lose at the heel closes the gap.
    const points = part(run, run.spec.engine.points);
    points.adjust = Math.max(Math.min(0.1, points.adjust), points.adjust - 0.004 * line(points.wear, 0.6, 1) * (mean.rpm / 3000) * hours);
    for (const cylinder of run.cylinders) {
      const { plug, now, spec } = cylinder;
      if (!plug.fitted) continue;
      const alive = clamp(now.mean);
      const rich = Math.max(0, mean.mixture - 1.25);
      const oil = Math.max(0, part(run, run.spec.engine.block).wear - 0.7);
      const sips = drinks(cylinder);
      const drunk = sips > 0 ? sips * OILS * (1 + (COLD - 1) * line(run.car.heat.engine, 70, 40)) : 0;
      if (plug.dirt > BAKES) plug.baked = toward(plug.baked ?? 0, 1, hours, BAKED);
      const crust = plug.baked ?? 0;
      const cleans = alive * line(mean.fill * mean.rpm, 900, 2600) * 0.35 * (1 - crust);
      plug.dirt = clamp(plug.dirt + (0.25 * rich + 0.12 * oil + drunk + GATHERS * crust + 0.16 * (1 - alive) * now.soaked - cleans * plug.dirt) * hours);
      if (run.car.parts[spec.lead]!.patch !== null) continue;
      // A crack in a lead that keeps sparking burns itself wider.
      cylinder.lead.damage = clamp(cylinder.lead.damage + 0.01 * now.snap * hours);
    }
  },

  show(run, out) {
    const { live, spec } = run;
    out.engine.spark = lateness(run);
    // Lit too early, by the spark or by iron that glows, a full charge goes off all at once and hammers on the piston.
    const early = Math.max(line(-out.engine.spark, 5, 13), line(hotSpot(run), 165, 200));
    sound(out, {
      id: 'pings', kind: 'rattle', at: spec.slots[spec.engine.head]!.node, sync: 'cam', phase: 0, rate: 4, hz: live.rpm / 30,
      loud: live.running ? 0.6 * early * line(live.mean.fill, 0.42, 0.75) : 0, bright: 0.7, rough: 0.4,
    });
    const { node } = spec.slots[spec.engine.cylinders[0]!.lead]!;
    for (const { n, now, spec: { fires, lead } } of run.cylinders) {
      if (now.snap < 0.02) continue;
      out.sparks.push({ slot: lead, amount: now.snap });
      out.noises.push({
        id: `snap_${n}`, kind: 'tick', at: node, sync: 'cam', phase: fires / 2, rate: 1, hz: live.rpm / 120,
        loud: clamp(0.5 * Math.sqrt(now.snap)), bright: 0.95, rough: 0.15,
      });
    }
  },
};
