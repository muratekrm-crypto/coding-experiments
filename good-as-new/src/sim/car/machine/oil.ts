/** Oil: how much there is, how thick it is, and whether it gets where it should. */
import { clamp, line, toward } from '../../num.ts';
import { mend } from '../patch.ts';
import { held, part, slotSpec } from '../run.ts';
import type { CarRun } from '../run.ts';
import { treacle } from './crank.ts';
import type { System } from './system.ts';

/** bar the pump makes at this speed. */
export function oilPressure(run: CarRun): number {
  const { oilPump, block } = run.spec.engine;
  const sucks = line(run.car.fluids.oil.level, 0.12, 0.35);
  const flow = (oilPump.perThousand * Math.max(0, run.live.rpm)) / 1000;
  return Math.min(oilPump.relief, flow * treacle(run) ** 0.35 * (1 - 0.5 * part(run, block).wear)) * sucks;
}

/** 1 where oil keeps metal from metal, 0 where it doesn't. */
export function oilFilm(run: CarRun): number {
  return line(run.live.oil, 0.05, 0.7) * line(run.car.fluids.oil.level, 0.15, 0.4);
}

/** Litres an hour that find a way out, by the slot they come from. */
function oilLeaks(run: CarRun): { slot: string; litres: number }[] {
  const { engine } = run.spec;
  const leaks: { slot: string; litres: number }[] = [];
  const running = clamp(run.live.mean.rpm / 1500);
  for (const slot of [engine.cover, engine.sump]) {
    const own = part(run, slot);
    const open = own.fitted ? 0.4 * (1 - held(run, slot)) ** 2 + 2 * own.damage ** 2 : 1.5;
    const litres = open * (1 - mend(run, slot, 'seal')) * running;
    if (litres > 0.001) leaks.push({ slot, litres });
  }
  return leaks;
}

export const oil: System = {
  name: 'oil',

  slow(run, dt) {
    const { car, live, spec } = run;
    const { oil: own } = car.fluids;
    const hours = dt / 3600;
    if (live.mean.rpm > 100) {
      const rings = part(run, spec.engine.block).wear;
      const turns = live.mean.rpm / 3000;
      own.level = clamp(own.level - (0.002 + 0.05 * rings ** 3) * turns * hours, 0, 1.5);
      // Petrol down the walls of a cold engine thins the oil, a hot one drives it out again.
      const washes = live.mean.drips / 1e6;
      own.foreign = clamp(toward(own.foreign, 0, dt, 40_000 / (0.05 + line(car.heat.engine, 60, 90))) + washes * hours * 0.3, 0, 0.6);
      for (const { slot, litres } of oilLeaks(run)) {
        own.level = clamp(own.level - (litres / spec.fluids.oil.litres) * hours, 0, 1.5);
        const at = car.grime[slotSpec(run, slot).region]!;
        at.oil = clamp(at.oil + litres * hours * 0.8);
      }
    }
    // What was stirred in thins out and burns off with the hours it is hot.
    for (const id of Object.keys(own.stirred)) {
      const left = own.stirred[id]! * Math.exp((-hours * line(car.heat.engine, 40, 95)) / 25);
      if (left < 0.02) delete own.stirred[id];
      else own.stirred[id] = left;
    }
  },

  show(run, out) {
    const { live } = run;
    const on = live.controls.key !== 'off';
    out.engine.oil = live.rpm > 100 ? oilFilm(run) : 1;
    out.lamps.oil = on ? line(live.oil, 0.45, 0.3) * clamp(live.volts / 11) : 0;
    out.needles.oil = on ? clamp(live.oil / 5) : 0;
  },
};
