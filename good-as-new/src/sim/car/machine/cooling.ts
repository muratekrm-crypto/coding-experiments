/**
 * Water. The fire heats the iron, the iron heats the water, the pump carries it to the radiator, the
 * fan and the road blow the heat away. The cap keeps the pressure in, and pressure is what lets water
 * pass a hundred degrees without boiling. Everything that goes wrong here goes wrong through that.
 */
import { clamp, line, mix, toward } from '../../num.ts';
import { roll } from '../../rng.ts';
import { mend, within } from '../patch.ts';
import { heatAt, hotSpot, thermostatOpen } from '../places.ts';
import { held, part, slotSpec } from '../run.ts';
import type { CarRun } from '../run.ts';
import type { PartState, SlotId } from '../types.ts';
import { lateness } from './spark.ts';
import { sound } from './system.ts';
import type { System } from './system.ts';

/** J per K: engine with its water, the hot iron round the fire, the radiator with its water. */
const BLOCK = 42_000;
const IRON = 14_000;
const RADIATOR = 12_000;
/** Share of the burning petrol's heat that goes into the iron: flat out, and how much more when hardly any burns. */
const INTO_IRON = 0.22;
const AT_IDLE = 0.36;
/** Longest stretch, in seconds, that is worked out in one go while it gets warmer or boils. */
const STRIDE = 10;
/** °C by which a bar of pressure lifts the boiling point. */
const BAR = 22;
/**
 * °C at the hottest spot. Boiling water keeps the iron below all of these; without water it gets
 * there, one after the other: it ticks and smells of hot paint, the engine labours, the head warps.
 */
const BAKES = 155;
const LABOURS = 180;
const WARPS = 200;
/** °C it has to fall below one of them before that is over. */
const CALMS = 15;
/** Share of a head gasket that an hour takes at the last of them. It starts at the first, grows with the square, and has an end. */
const COOKS = 5;
const AT_MOST = 36;
/** Share of the water below which none gets up to the heater any more. */
const HEATER = 0.55;
/** Litres a minute that nobody would call a drip, and litres after which it is told. */
const STREAM = 0.3;
const TOLD = 0.15;
/** bar a new hose stands. */
const HOSE = 2.2;
/** Shares of what it stands from which it swells, so that anybody can see it, and from which it begins to weep. */
const SWELLS = 0.7;
const WEEPS = 0.85;
/** mm² that dry up by themselves before anybody sees a drop. */
const TIGHT = 0.004;

export interface Leak {
  slot: SlotId;
  /** mm² */
  area: number;
}

/** Everything water can get out of. */
export function waterLeaks(run: CarRun): Leak[] {
  const { cooling } = run.spec;
  const leaks: Leak[] = [];
  // An egg in the water finds a pinhole by itself, but not a tear.
  const curdles = within(run, 'coolant', 'seal');
  const add = (slot: SlotId, area: number) => {
    if (area < TIGHT) return;
    // Half a gap lets much less than half the water through.
    const left = area * ((1 - mend(run, slot, 'seal')) * (1 - curdles * line(area, 1.2, 0.5))) ** 2;
    if (left > TIGHT) leaks.push({ slot, area: left });
  };
  for (const slot of cooling.hoses) {
    const hose = part(run, slot);
    // A clip that is only finger tight weeps, one that is off lets go.
    const loose = Math.max(0, 0.7 - held(run, slot));
    add(slot, hose.fitted ? hole(hose.damage) + 30 * loose ** 3 + 0.16 * line(strain(run, slot, hose), WEEPS, 1) : 300);
  }
  const radiator = part(run, cooling.radiator);
  add(cooling.radiator, radiator.fitted ? 0.5 * hole(radiator.damage) : 300);
  const pump = part(run, cooling.pump);
  // A seal lives as long as the shaft in it runs true.
  add(cooling.pump, pump.fitted ? 0.015 * line(pump.wear, 0.4, 0.7) * line(pump.damage, 0.3, 0.8) + 30 * Math.max(0, 0.7 - held(run, cooling.pump)) ** 3 : 300);
  add(cooling.housing, part(run, cooling.housing).fitted ? 30 * Math.max(0, 0.7 - held(run, cooling.housing)) ** 3 : 300);
  if (!part(run, cooling.cap).fitted) leaks.push({ slot: cooling.cap, area: 60 });
  return leaks;
}

/**
 * How high water stands in an open neck before it goes over, as a share of all there is. Warm water
 * wants more room, and a pump that turns pushes it up and out, the harder the faster it turns.
 */
export function brim(run: CarRun): number {
  const moving = flow(run);
  return 1 - 0.03 * line(run.car.heat.engine, 20, 95) - 0.05 * line(moving, 0, 0.3) - 0.25 * line(moving, 0.35, 1);
}

/** Litres a minute through a leak. Without pressure a slit nearly shuts, a burst hose doesn't. */
export function runsOut(run: CarRun, { slot, area }: Leak): number {
  const weighs = 1e-6 + 0.02 * line(area, 1, 60);
  const { cap } = run.spec.cooling;
  if (slot === cap && !part(run, cap).fitted) {
    const over = brim(run);
    return 0.5 * area * Math.sqrt(run.live.water + weighs) * line(run.car.fluids.coolant.level, over, over + 0.04);
  }
  // What sits high runs dry first, except that the pump lifts water up to it.
  const height = slotSpec(run, slot).spills?.to ?? 0;
  const there = Math.max(line(run.car.fluids.coolant.level, height - 0.08, height + 0.08), Math.min(1, 3 * flow(run)));
  return 0.5 * area * Math.sqrt(run.live.water + weighs) * there;
}

/** A crack opens a little, then a lot, and a burst hose is just open. */
function hole(damage: number): number {
  return 2.6 * damage ** 2 + (damage > 0.9 ? 60 * line(damage, 0.9, 1) : 0);
}

/** bar at which the cap lets go. */
export function capOpens(run: CarRun): number {
  const { cap, opens } = run.spec.cooling;
  const own = part(run, cap);
  if (!own.fitted) return 0;
  const seals = 1 - own.damage * (1 - mend(run, cap, 'seal'));
  return opens * Math.max(0.03, seals) * held(run, cap);
}

/** °C at which water boils under this pressure. */
export function boilsAt(pressure: number): number {
  return 100 + BAR * pressure;
}

/** bar a hose stands before it bursts. */
export function hoseStands(run: CarRun, slot: SlotId, hose = part(run, slot)): number {
  return HOSE * (1 - 0.75 * hose.wear) * (1 - 0.6 * hose.damage) + 1.2 * mend(run, slot, 'bind');
}

/** Pressure in a hose, as a share of what it stands. At 1 it bursts. */
const strain = (run: CarRun, slot: SlotId, hose?: PartState): number => (run.live.water <= 0 ? 0 : run.live.water / hoseStands(run, slot, hose));

/** How far a hose has swollen: 0 as it should be, 1 about to burst. Only while there is pressure in it. */
export const swollen = (run: CarRun, slot: SlotId): number =>
  (run.spec.cooling.hoses.includes(slot) && part(run, slot).fitted && part(run, slot).damage < 0.9 ? line(strain(run, slot), SWELLS, 1) : 0);

/** m/s of air through the radiator. */
function wind(run: CarRun): number {
  const { fan } = run.spec.cooling;
  const own = part(run, fan.slot);
  let blows = 0;
  if (own.fitted && own.damage < 0.9) {
    const drive = run.spec.belt.drives.find(({ slot }) => slot === run.spec.cooling.pump);
    blows = fan.drive === 'belt'
      ? (6.5 * run.live.mean.rpm * (drive?.ratio ?? 0) * (1 - run.live.slip)) / 3400
      : 5 * line(run.car.heat.engine, 92, 97) * line(run.live.volts, 8, 12);
  }
  return Math.hypot(blows * (1 - own.damage), 0.5 * run.live.speed);
}

/** How much water the pump moves: 1 is what it does at 3000. */
function flow(run: CarRun): number {
  const { pump } = run.spec.cooling;
  const own = part(run, pump);
  const drive = run.spec.belt.drives.find(({ slot }) => slot === pump);
  if (!own.fitted || drive === undefined) return 0;
  const turns = (run.live.mean.rpm / 3000) * (1 - run.live.slip);
  return turns * (1 - 0.3 * own.damage) * line(run.car.fluids.coolant.level, 0.3, 0.75);
}

/** One stretch, short enough that nothing much changes on the way. */
function stretch(run: CarRun, dt: number): void {
  const { car, live, spec: { cooling, fluids } } = run;
  const { heat, fluids: { coolant } } = car;
  const radiator = part(run, cooling.radiator);

  // Heat goes from the fire into the iron and from there into the water.
  const moving = flow(run);
  // Water that stands still turns to steam where it matters most, and steam carries nothing away.
  const hands = (90 + 1500 * moving ** 0.8) * line(coolant.level, 0.02, 0.5) + 25;
  // Whatever burns late burns against the walls instead of pushing.
  const late = 1 + 0.022 * Math.max(0, lateness(run));
  const fire = (INTO_IRON + AT_IDLE * Math.exp(-live.mean.fuel / 14_000)) * live.mean.fuel * late;
  const iron = toward(heat.soak, fire / hands, dt, IRON / hands);
  const intoWater = fire - ((iron - heat.soak) * IRON) / dt;
  heat.soak = iron;

  // Engine and radiator, solved together, so that any step is a calm one.
  const carries = 3 + 2600 * moving * thermostatOpen(run);
  const core = (cooling.core.still + cooling.core.wind * (wind(run) / 10) ** 0.65) *
    (1 - 0.8 * radiator.dirt) * (radiator.fitted ? line(coolant.level, 0.1, 0.7) : 0) + 4;
  const skin = 9 + 0.3 * live.speed;
  const water = BLOCK * (0.55 + 0.45 * Math.min(1, coolant.level));
  const a = water / dt + carries + skin;
  const b = RADIATOR / dt + carries + core;
  const p = (water / dt) * heat.engine + intoWater + skin * heat.ambient;
  const q = (RADIATOR / dt) * heat.rad + core * heat.ambient;
  const engine = (p * b + q * carries) / (a * b - carries * carries);
  heat.rad = (q + carries * engine) / b;
  heat.engine = engine;

  // Pressure: warm water wants more room than there is. What has leaked out leaves room, so a small
  // leak runs out of breath by itself, until the rest is so hot that steam takes over.
  const leaks = waterLeaks(run);
  const area = leaks.reduce((sum, leak) => sum + leak.area, 0);
  const swells = 0.9 * (Math.max(0, heat.engine - 20) / 80) ** 1.6 * mix(0.15, 1, line(coolant.level, 0.55, 0.92));
  const wants = (swells + Math.max(0, heat.engine - 100) / BAR) * line(coolant.level, 0, 0.1);
  const holds = capOpens(run);
  live.water = toward(live.water, Math.min(wants / (1 + (area / 1.5) ** 2), holds), dt, 3);

  // Past the cap goes what it can't hold back, and steam where the iron is hotter than water can be.
  live.vents = 0.0045 * Math.max(0, wants - holds) * coolant.level;
  const seethes = hotSpot(run) - boilsAt(live.water);
  if (seethes > 0 && coolant.level > 0.02) {
    const steam = Math.min(0.5, 0.03 * seethes);
    live.vents += steam;
    heat.engine -= Math.min(seethes, (steam * dt * 9000) / water);
    if (!live.boiling && seethes > 1.5) {
      live.boiling = true;
      run.tell({ type: 'engine.boiled', slot: cooling.cap });
    }
  } else if (seethes < -6) {
    live.boiling = false;
  }
  let lost = live.vents;
  let most = STREAM;
  let where: SlotId | null = null;
  for (const leak of leaks) {
    const runs = runsOut(run, leak);
    lost += runs;
    if (runs > most) [most, where] = [runs, leak.slot];
  }
  const was = coolant.level;
  coolant.level = Math.max(0, was - ((lost / 60) * dt) / fluids.coolant.litres);
  streams(run, where, (was - coolant.level) * fluids.coolant.litres * (most / Math.max(most, lost)));
  suffer(run, dt);
}

/** A stream of water is news, and so is every further litre of it. */
function streams(run: CarRun, slot: SlotId | null, litres: number): void {
  const { live } = run;
  if (slot === null) {
    live.stream = null;
    return;
  }
  if (live.stream?.slot !== slot) live.stream = { slot, litres: 0, told: 0 };
  const { stream } = live;
  stream.litres += litres;
  if (stream.litres < (stream.told === 0 ? TOLD : stream.told + 1)) return;
  stream.told = stream.litres;
  run.tell({ type: 'fluid.runs', slot, fluid: 'coolant', litres: stream.litres });
}

/** Share of its push an engine has left. What comes into a hot cylinder has swollen on the way, and there is less in it. */
export const labours = (run: CarRun): number => 1 - 0.4 * line(hotSpot(run), LABOURS - 10, WARPS + 30);

/** How far iron has got that no water cools. Each step is told once, and none is over before it has cooled a little. */
function bakes(run: CarRun): void {
  const { live, spec: { engine } } = run;
  const hot = hotSpot(run);
  if (live.bakes === 0 && hot < BAKES) return;
  if (live.bakes < 1) {
    live.bakes = 1;
    run.tell({ type: 'engine.baked', slot: engine.head });
  }
  if (live.bakes < 2 && hot >= LABOURS) {
    live.bakes = 2;
    run.tell({ type: 'engine.laboured', slot: engine.head });
  }
  if (hot < BAKES - CALMS) live.bakes = 0;
  else if (live.bakes === 2 && hot < LABOURS - CALMS) live.bakes = 1;
}

/** Hoses under pressure, and a head that gets too hot. */
function suffer(run: CarRun, dt: number): void {
  const { spec } = run;
  const hours = dt / 3600;
  for (const slot of spec.cooling.hoses) {
    const hose = part(run, slot);
    if (!hose.fitted || hose.damage >= 1) continue;
    const share = strain(run, slot, hose);
    if (share >= 1) {
      hose.damage = 1;
      run.tell({ type: 'hose.burst', slot });
    } else {
      // Rubber that is stretched nearly as far as it goes gets tired by the hour.
      hose.wear = clamp(hose.wear + 0.01 * share ** 8 * hours);
      if (hose.damage > 0.05) hose.damage = Math.min(0.95, hose.damage + 0.5 * hose.damage * share ** 4 * hours);
    }
  }
  bakes(run);
  const gasket = part(run, spec.engine.headGasket);
  const over = hotSpot(run) - BAKES;
  if (over <= 0 || gasket.damage >= 1) return;
  const whole = gasket.damage < 0.5;
  gasket.damage = clamp(gasket.damage + Math.min(AT_MOST, COOKS * (over / (WARPS - BAKES)) ** 2) * hours);
  if (!whole || gasket.damage < 0.5) return;
  gasket.adjust ||= 2;
  run.tell({ type: 'gasket.blown', slot: spec.engine.headGasket });
}

/**
 * The hand of the gauge. What it shows is measured high up in the head: water that no longer goes round
 * takes on the heat of the iron there, and the hand climbs. Once there is only steam it falls back, and
 * people are relieved.
 */
export function needle({ live, car: { heat, fluids: { coolant } } }: CarRun): number {
  if (live.controls.key === 'off') return 0;
  return line(heat.engine + heat.soak * line(coolant.level, 0.6, 0.3), 40, 125) * line(coolant.level, 0.08, 0.3);
}

/** °C of what the heater blows. The first thing that runs dry is the way up to it. */
export function heater(run: CarRun): number {
  const { heat, fluids: { coolant } } = run.car;
  return heat.ambient + 0.8 * Math.max(0, heat.engine - heat.ambient) * line(coolant.level, HEATER - 0.1, HEATER + 0.05) * Math.min(1, 5 * flow(run));
}

/** Iron ticks as it stretches, whenever it likes. Called at every step of a car that has got that hot. */
export function ticksAway(run: CarRun, dt: number): void {
  const { live } = run;
  live.ticks = roll(live, 'dice') < (live.bakes + 0.5) * dt ? 1 : toward(live.ticks, 0, dt, 0.12);
}

export const cooling: System = {
  name: 'cooling',

  slow(run, dt) {
    const { car, live, spec } = run;
    let stride = STRIDE;
    for (let left = dt; left > 0;) {
      const now = Math.min(stride, left);
      const before = car.heat.engine;
      stretch(run, now);
      left -= now;
      // Once hardly anything moves any more, or it only cools, bigger steps do no harm.
      const calm = !live.boiling && (!live.running || Math.abs(car.heat.engine - before) < 0.3);
      stride = calm ? stride * 2 : STRIDE;
    }
    // Whatever is stirred into the water settles where it is narrowest.
    const { coolant } = car.fluids;
    for (const id of Object.keys(coolant.stirred)) {
      const settles = coolant.stirred[id]! * (1 - Math.exp((-dt / 3600) * line(car.heat.engine, 40, 90) / 6));
      coolant.stirred[id]! -= settles;
      const radiator = part(run, spec.cooling.radiator);
      radiator.dirt = clamp(radiator.dirt + settles * (run.kit.materials[id]!.harms.clogs ?? 0));
      if (coolant.stirred[id]! < 0.02) delete coolant.stirred[id];
    }
  },

  show(run, out) {
    const { live, spec, car } = run;
    const { cooling: { cap, hoses } } = spec;
    const { node } = slotSpec(run, cap);
    out.needles.temp = needle(run);
    out.heater = heater(run);
    if (live.bakes > 0) {
      sound(out, {
        id: 'iron', kind: 'tick', at: slotSpec(run, spec.exhaust.gasket).node, sync: 'free', phase: 0, rate: live.bakes + 0.5, hz: live.bakes + 0.5,
        loud: (0.25 + 0.3 * line(hotSpot(run), BAKES, LABOURS)) * (0.55 + 0.45 * live.ticks), bright: 0.9, rough: 0.05,
      });
    }
    for (const { slot, area } of waterLeaks(run)) {
      const jet = area * Math.sqrt(live.water) * line(car.fluids.coolant.level, 0.02, 0.2);
      const hot = line(heatAt(run, slotSpec(run, slot).around), 55, 95);
      if (jet * hot > 0.02) out.smoke.steam.push({ slot, amount: clamp(1.4 * jet * hot) });
      // A drip is silent. It takes a jet to hiss.
      sound(out, {
        id: `leak_${slot}`, kind: 'hiss', at: slotSpec(run, slot).node, sync: 'free', phase: 0, rate: 0, hz: 0,
        loud: 0.8 * (1 - Math.exp(-6 * Math.max(0, jet - 0.07))), bright: hoses.includes(slot) ? 0.75 : 0.6, rough: 0.5 + 0.3 * hot,
      });
    }
    if (live.boiling && car.fluids.coolant.level > 0.02) {
      out.smoke.steam.push({ slot: cap, amount: 0.9 });
      sound(out, {
        id: 'boil', kind: 'hiss', at: node, sync: 'free', phase: 0, rate: 0, hz: 0, loud: 0.7, bright: 0.35, rough: 0.9,
      });
    }
  },
};
