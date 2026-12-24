/** Oil: how much there is, how thick it is, and whether it gets where it should. */
import { clamp, line, toward } from '../../num.ts';
import { mend } from '../patch.ts';
import { held, part, slotSpec } from '../run.ts';
import type { CarRun } from '../run.ts';
import { treacle } from './crank.ts';
import { sound } from './system.ts';
import type { System } from './system.ts';

/** Share of its bearings that an engine without any oil loses in an hour, at so many turns a minute. */
const GRINDS = 8;
const AT = 900;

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

/** 1 when the bearings run on bare metal. Any oil that is under a little pressure is enough to keep them. */
const bare = (run: CarRun): number => line(oilPressure(run), 0.25, 0.05);

/**
 * How much harder an engine turns than it should: worn-out bearings drag, and without oil the last of
 * them weld themselves to the crank. Oil breaks them loose again, but it never gets quiet any more.
 */
export function drags(run: CarRun): number {
  const { damage } = part(run, run.spec.engine.block);
  if (damage === 0) return 1;
  return 1 + 1.2 * damage ** 2 + (damage > 0.9 ? 15 * line(damage, 0.9, 1) * line(run.car.fluids.oil.level, 0.2, 0.12) : 0);
}

/** Nothing turns this engine any more, neither its starter nor a hill. */
export const seized = (run: CarRun): boolean => drags(run) > 8;

/** Metal on metal. First it knocks, then the engine labours, in the end it stands. */
function grind(run: CarRun, hours: number): void {
  // There has just been enough.
  if (run.live.oil > 0.5) return;
  const slot = run.spec.engine.block;
  const own = part(run, slot);
  const eats = bare(run) * (run.live.mean.rpm / AT) * GRINDS * hours;
  if (eats <= 0 || own.damage >= 1) return;
  const was = own.damage;
  own.damage = clamp(was + eats);
  if (was < 0.5 && own.damage >= 0.5) run.tell({ type: 'engine.laboured', slot });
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
      grind(run, hours);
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
    const { damage } = part(run, run.spec.engine.block);
    if (damage < 0.05 || live.rpm < 60) return;
    sound(out, {
      id: 'bearings', kind: 'knock', at: slotSpec(run, run.spec.engine.sump).node, sync: 'crank', phase: 0.04, rate: 1, hz: live.rpm / 60,
      loud: line(damage, 0.05, 0.6) * (0.55 + 0.35 * out.load), bright: 0.2, rough: 0.3,
    });
  },
};
