/** Fuel in the bowl, water on the metal, dust, wear by the kilometre: what simply goes on. */
import { clamp, line, mix, toward } from '../../num.ts';
import { mend } from '../patch.ts';
import { heatAt, hotSpot } from '../places.ts';
import { part, slotSpec } from '../run.ts';
import type { CarRun } from '../run.ts';
import type { RegionId, SlotId } from '../types.ts';
import { rubs } from './belt.ts';
import { runsOut, waterLeaks } from './cooling.ts';
import { blows } from './exhaust.ts';
import type { System } from './system.ts';

/** Joules in a litre of petrol. */
const LITRE = 32e6;
/** Seconds in which a belt at idle throws off two thirds of what has been poured over it. */
const FLUNG = 12;

/** Petrol from the tank to the carburettor. */
export const fuel: System = {
  name: 'fuel',
  slow(run, dt) {
    const { live, car, spec: { engine } } = run;
    const burnt = ((live.mean.fuel + live.mean.raw) / LITRE) * dt;
    const tank = car.fluids.fuel;
    let passes = tank.level > 0.005 ? 1 : 0;
    for (const slot of engine.fuelPath) {
      const own = part(run, slot);
      if (!own.fitted) passes = 0;
      else passes *= 1 - own.damage * 0.4 * (1 - mend(run, slot, 'seal'));
    }
    // The bowl holds about a tenth of a litre. The pump gives more than anybody burns, a float stops it.
    const pumped = live.rpm > 30 ? 0.004 * passes * dt : 0;
    live.bowl = clamp(live.bowl + (pumped - burnt) / 0.1);
    // What wets the walls of the intake dries up when the engine stands.
    if (live.mean.rpm < 30) live.film = toward(live.film, 0, dt, 90);
    tank.level = Math.max(0, tank.level - burnt / run.spec.fluids.fuel.litres);
  },
};

/** Water runs down, blows back, dries, and leaves a crust where it was anything but rain. */
export const wetness: System = {
  name: 'wetness',
  slow(run, dt) {
    const { car, live, spec, plan } = run;
    const falls = Math.max(0, live.world.rain);
    const blown = 1 + live.speed / 8 + live.mean.rpm / 2500;
    for (const leak of waterLeaks(run)) splash(run, leak.slot, (runsOut(run, leak) * dt) / 60);
    splash(run, spec.cooling.cap, (live.vents * dt) / 60);
    const warm = Math.max(0, car.heat.engine - 30) / 20;
    const dries = Math.exp((-dt * blown * (1 + warm)) / 1500);
    // A belt that goes round throws off what has been poured over it.
    const flung = Math.exp((-dt * live.mean.rpm * (1 - live.slip)) / (850 * FLUNG));
    const belt = slotSpec(run, spec.belt.slot).region;
    for (const { id, below, exposed } of plan.regions) {
      const at = car.grime[id]!;
      if (at.wet <= 0 && falls <= 0) continue;
      const rains = falls * exposed;
      const dry = at.wet * dries;
      // Rain finds its way back to it, and so it never gets drier than that.
      const wet = id === belt && dry > rains ? rains + (dry - rains) * flung : dry;
      at.wet = clamp(rains > wet ? toward(wet, rains, dt, 240) : wet < 0.003 ? 0 : wet);
      if (below !== null && at.wet > 0.35) {
        const runs = (at.wet - 0.35) * (1 - Math.exp(-dt / 60)) * 0.6;
        car.grime[below]!.wet = clamp(car.grime[below]!.wet + runs);
      }
    }
  },
};

/** Coolant on the outside: wet now, white crust later. Drips go on to the region below. */
function splash(run: CarRun, slot: SlotId, litres: number): void {
  if (litres <= 0) return;
  const { car, spec } = run;
  let region: RegionId | null = slotSpec(run, slot).region;
  for (let left = litres; region !== null && left > 1e-7; left *= 0.35) {
    const at = car.grime[region]!;
    at.wet = clamp(at.wet + left * 9);
    // Hot metal dries it at once. On cold metal most of it drips off first.
    at.crust = clamp(at.crust + left * 0.35 * mix(0.3, 1, line(heatAt(run, slotSpec(run, slot).around), 40, 80)));
    region = spec.regions[region]!.below;
  }
}

/** Kilometres it takes for a bolt that was left loose to shake itself out, roughly. */
const CREEPS = 400;

/** How many times faster than an original an ordinary copy wears. */
const COPY = 2.2;

/** Kilometres. Every part has so many in it, dust settles on all of them, and what is loose gets looser. */
export const mileage: System = {
  name: 'mileage',
  slow(run) {
    const { car, live, kit } = run;
    const km = car.odo - live.worn;
    if (km < 20) return;
    live.worn = car.odo;
    const hurry = 1 + 0.5 * line(live.world.cargo, 150, 500);
    for (const own of Object.values(car.parts)) {
      if (own.fitted) own.wear = clamp(own.wear + (km / kit.kinds[own.kind]!.life) * hurry * (own.soft ?? (own.grade === 'copy' ? COPY : 1)));
    }
    for (const at of Object.values(car.grime)) {
      at.dust = clamp(at.dust + (km / 4000) * (1 - at.dust) * (1 + 2 * at.oil));
    }
    for (const fluid of Object.values(car.fluids)) fluid.age += km;
    for (const one of Object.values(car.bolts)) {
      // Properly tight, friction holds it for good. Below that every bump turns it back a little.
      if (one.missing || one.turn >= 0.75) continue;
      one.turn = Math.max(0, one.turn - (0.78 - one.turn) * (km / CREEPS));
      one.missing = one.turn === 0;
    }
  },
};

/** What your nose finds. It hangs around for a while and blows away, faster on the road. */
export const air: System = {
  name: 'air',
  slow(run, dt) {
    const { live, car, spec } = run;
    const warm = line(car.heat.engine, 55, 90);
    let steams = live.vents;
    for (const leak of waterLeaks(run)) steams += runsOut(run, leak);
    let widest = 0;
    for (const cylinder of run.cylinders) widest = Math.max(widest, blows(run, cylinder));
    const turning = line(live.mean.rpm, 0, 400);
    // How strong each gets if it goes on like this.
    const goals = {
      rubber: 0.012 * rubs(run),
      petrol: (live.mean.raw / 25_000) * turning,
      sweet: 3.5 * steams * warm,
      oil: car.grime[slotSpec(run, spec.exhaust.manifold).region]!.oil * line(car.heat.exhaust, 150, 350),
      exhaust: 0.9 * widest * turning,
      paint: line(hotSpot(run), 145, 185),
    };
    for (const key of Object.keys(goals) as (keyof typeof goals)[]) {
      live.smell[key] = clamp(toward(live.smell[key], clamp(goals[key]), dt, 45 / (1 + live.speed / 5)));
    }
  },
  show(run, out) {
    Object.assign(out.smells, run.live.smell);
    out.smoke.blue = Math.max(out.smoke.blue, 0.5 * run.live.smell.oil);
  },
};
