/**
 * Ignition. The coil can push so many thousand volts, the gap at the plug asks for so many, more the
 * fuller the cylinder is, and the lead holds so many before it lets the spark out on the way. Who
 * wins is decided at every single firing.
 */
import { clamp, line } from '../../num.ts';
import { mend } from '../patch.ts';
import { wetAt } from '../places.ts';
import { part } from '../run.ts';
import type { CarRun, Cylinder } from '../run.ts';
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
  const gap = part(run, points).adjust;
  const opens = line(gap, 0.08, 0.28) * line(gap, 0.95, 0.65);
  return COIL * whole * opens * (1 - 0.25 * part(run, points).wear) * line(run.live.volts, 4.5, 11);
}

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
    chance: line(Math.min(arrives, holds) - asks, -1.3, 1.3),
    leak: line(Math.min(arrives, asks + 1.3) - holds, -1.3, 1.3),
  };
}

export const ignition: System = {
  name: 'spark',

  /** Rich mixture and missed beats soot a plug, hard work burns it clean again. */
  slow(run, dt) {
    const { mean } = run.live;
    if (mean.rpm < 200) return;
    const hours = dt / 3600;
    for (const cylinder of run.cylinders) {
      const { plug, now, spec } = cylinder;
      if (!plug.fitted) continue;
      const alive = clamp(now.mean);
      const rich = Math.max(0, mean.mixture - 1.25);
      const oil = Math.max(0, part(run, run.spec.engine.block).wear - 0.7);
      const cleans = alive * line(mean.fill * mean.rpm, 900, 2600) * 0.35;
      plug.dirt = clamp(plug.dirt + (0.25 * rich + 0.12 * oil + 0.16 * (1 - alive) * now.soaked - cleans * plug.dirt) * hours);
      if (run.car.parts[spec.lead]!.patch !== null) continue;
      // A crack in a lead that keeps sparking burns itself wider.
      cylinder.lead.damage = clamp(cylinder.lead.damage + 0.01 * now.snap * hours);
    }
  },

  show(run, out) {
    const { live, spec } = run;
    out.engine.spark = part(run, spec.engine.timing).adjust + 12 * (1 - line(part(run, spec.engine.points).adjust, 0.1, 0.4));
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
