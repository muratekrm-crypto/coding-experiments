/**
 * The days between two visits. The car lives them on the same machine as in the shop, only in bigger
 * steps: every trip starts with the key, goes along its legs, and ends with the engine cooling down.
 * What breaks on the way breaks because of how this owner drives, and is brought back as a list of
 * troubles, which is what they will tell you about, in their own words.
 */
import { mix } from '../num.ts';
import { chokeFor } from './driver.ts';
import { wouldStart } from './machine/crank.ts';
import { aSpot } from './machine/electric.ts';
import { needle } from './machine/cooling.ts';
import { cruise, rest, stop } from './machine/index.ts';
import { held, part, runFor } from './run.ts';
import type { CarRun, Incident } from './run.ts';
import type { CarContent, CarState, Driver, Fluid, Leg, Weather } from './types.ts';

/** What a machine does to warn whoever stands beside it, or to say that it has thought better of it. Nobody tells that as a story. */
type Sign = 'engine.baked' | 'engine.laboured' | 'cylinder.back' | 'fluid.runs';
const SIGNS: readonly Incident['type'][] = ['engine.baked', 'engine.laboured', 'cylinder.back', 'fluid.runs'] satisfies Sign[];
const isMishap = (what: Incident): what is Exclude<Incident, { type: Sign }> => !SIGNS.includes(what.type);

export type Mishap =
  | Exclude<Incident, { type: Sign }>
  /** The key was turned and nothing came of it. `cranks`: the starter at least turned. */
  | { type: 'start.failed'; cranks: boolean }
  /** What the owner has poured in, in litres. */
  | { type: 'fluid.topped'; fluid: Fluid; litres: number };

/** What owners do about it, from the least to the most. */
const REACTIONS = ['drove on', 'stopped', 'got help', 'stranded'] as const;
export type Reaction = (typeof REACTIONS)[number];

export interface Trouble {
  what: Mishap;
  /** The first time: which day, counted from 1, how far from where they set out, and in what weather. */
  day: number;
  km: number;
  rain: boolean;
  /** Kilometres since they got the car back. */
  driven: number;
  /** How often, and the last day it happened. */
  times: number;
  last: number;
  /** The most they ever did about it. */
  then: Reaction;
}

/** Seconds of road that are worked out in one go: while things still change, and once they don't. */
const STRETCH = 30;
const STEADY = 240;
/** How long somebody waits at the roadside with the bonnet up, and how often on one trip. */
const COOLS_OFF = 40 * 60;
const STOPS = 3;
/** Where the needle has to stand for even a careless driver to see it. */
const NEEDLE = 0.9;

/** Everything that happened to a car while it was away. The same thing again is the same story. */
class Diary {
  readonly troubles: Trouble[] = [];
  day = 1;
  km = 0;
  driven = 0;
  rain = false;

  note(what: Mishap, then: Reaction = 'drove on'): void {
    const same = this.troubles.find((one) => one.what.type === what.type && on(one.what) === on(what));
    if (same === undefined) {
      const { day, km, rain, driven } = this;
      this.troubles.push({ what, day, km, rain, driven, times: 1, last: day, then });
      return;
    }
    same.times++;
    same.last = this.day;
    this.react(same, then);
    if (what.type === 'fluid.topped' && same.what.type === 'fluid.topped') same.what.litres += what.litres;
  }

  /** What they did about the last trouble of a kind. */
  react(trouble: Trouble | undefined, then: Reaction): void {
    if (trouble !== undefined && REACTIONS.indexOf(then) > REACTIONS.indexOf(trouble.then)) trouble.then = then;
  }

  latest(type: Mishap['type']): Trouble | undefined {
    return this.troubles.find(({ what, last }) => what.type === type && last === this.day);
  }
}

/** What a mishap happened to: two hoses that burst are two stories. */
const on = (what: Mishap): string => ('slot' in what ? what.slot : 'fluid' in what ? what.fluid : '');

/** Lives so many days. `weather` has a day each, and starts again when it runs out. */
export function ageCar(
  car: CarState, kit: CarContent, days: number, driver: Driver, weather: readonly Weather[],
): Trouble[] {
  const diary = new Diary();
  // Whatever the machine reports goes into the diary, with the day and the kilometre.
  const run = runFor(car, kit, (incident) => {
    if (isMishap(incident)) diary.note(incident);
  });
  const { heat, live } = car;
  let stranded = false;
  stop(run);
  live.world.cargo = driver.cargo;

  for (let day = 1; day <= days; day++) {
    const sky = weather[(day - 1) % weather.length]!;
    diary.day = day;
    if (stranded) {
      heat.ambient = mix(sky.night, sky.day, 0.5);
      rest(run, 24 * 3600);
      continue;
    }
    if (driver.tops) topUp(run, diary);
    for (const [i, trip] of driver.trips.entries()) {
      heat.ambient = mix(sky.night, sky.day, i === 0 ? 0.35 : 1);
      stranded = !travel(run, trip.legs, driver, sky.rain, diary);
      stop(run);
      Object.assign(live.controls, { handbrake: true, lights: false });
      live.under = 'asphalt';
      live.world.slope = 0;
      heat.ambient = sky.night;
      live.world.rain = sky.rain * 0.5;
      rest(run, (stranded ? 14 : trip.restHours) * 3600);
      if (stranded) break;
    }
  }
  live.world.rain = 0;
  live.world.cargo = 0;
  return diary.troubles;
}

/** Somebody who keeps an eye on the needle, each in their own way. Says after each stretch of so many seconds whether they pull over. */
export function pullsOver({ heed }: Driver): (run: CarRun, seconds: number) => boolean {
  const patience = 20 + 400 * (1 - heed) ** 2;
  let worried = 0;
  return (run, seconds) => {
    worried = run.live.boiling || needle(run) > NEEDLE ? worried + seconds : 0;
    if (worried < patience) return false;
    worried = 0;
    return true;
  };
}

/** One journey, from turning the key to turning it back. False when somebody had to tow them. */
function travel(run: CarRun, legs: readonly Leg[], driver: Driver, rain: number, diary: Diary): boolean {
  const { car, live } = run;
  const { coolant } = car.fluids;
  diary.km = 0;
  diary.rain = rain > 0.2;
  live.world.rain = rain;
  live.controls.handbrake = false;
  live.wheel.wish = 'drive';
  live.controls.choke = chokeFor(car.heat.engine);
  live.controls.lights = diary.rain;
  fillUp(car);
  if (!wouldStart(run).catches && !persuade(run, diary)) return false;
  // Starting takes a bite out of the battery, and it wants that back at once.
  car.battery.charge = Math.max(0, car.battery.charge - 0.004);
  live.polar -= 0.5;

  let stops = 0;
  const enough = pullsOver(driver);
  for (const leg of legs) {
    live.under = leg.surface ?? 'asphalt';
    let stretch = STRETCH;
    for (let left = leg.minutes * 60; left > 0;) {
      fillUp(car);
      const dt = Math.min(left, stretch);
      const { engine, exhaust } = car.heat;
      const { speed, runs } = cruise(run, dt, leg.speed / 3.6, leg.slope, driver.revs);
      const calm = !live.boiling && Math.abs(car.heat.engine - engine) < 1 && Math.abs(car.heat.exhaust - exhaust) < 10;
      stretch = calm ? Math.min(STEADY, stretch * 2) : STRETCH;
      left -= dt;
      diary.km += (speed * dt) / 1000;
      diary.driven += (speed * dt) / 1000;

      if (!runs) {
        diary.note({ type: 'engine.died' }, 'stranded');
        return false;
      }
      if (!enough(run, dt)) continue;
      stop(run);
      stops++;
      diary.react(diary.latest('engine.boiled'), stops > STOPS ? 'stranded' : 'stopped');
      if (stops > STOPS) return false;
      rest(run, COOLS_OFF);
      // After the first time everybody has a bottle of water in the boot.
      coolant.level = Math.max(coolant.level, 0.8);
      live.controls.key = 'on';
      live.wheel.wish = 'drive';
    }
  }
  return true;
}

/** Whatever else people don't look at, they look at that needle: before they set out, and on the way. */
function fillUp({ fluids: { fuel } }: CarState): void {
  if (fuel.level < 0.08) fuel.level = 1;
}

/** It doesn't start. They try again, they bang the bonnet, in the end somebody pushes. */
function persuade(run: CarRun, diary: Diary): boolean {
  const { clamps } = run.spec.electric;
  const { cranks } = wouldStart(run);
  for (let tries = 0; tries < 3; tries++) {
    // A loose clamp sits a little better or worse after every bang.
    for (const slot of clamps) {
      if (held(run, slot) < 0.6) part(run, slot).adjust = aSpot(run);
    }
    if (!wouldStart(run).catches) continue;
    diary.note({ type: 'start.failed', cranks });
    return true;
  }
  // Rolling down the street in second gear needs no starter, only sparks, petrol and two good cylinders.
  const ready = run.cylinders.filter(({ plug, lead, now }) => plug.fitted && lead.fitted && !now.dead).length;
  const rolls = run.car.battery.charge > 0.05 && ready >= 2;
  if (rolls) run.live.volts = Math.max(run.live.volts, 11);
  diary.note({ type: 'start.failed', cranks }, rolls ? 'got help' : 'stranded');
  return rolls;
}

/** A look under the bonnet in the morning. */
function topUp(run: CarRun, diary: Diary): void {
  for (const [fluid, low, goal] of [['coolant', 0.85, 0.97], ['oil', 0.5, 0.95]] as const) {
    const own = run.car.fluids[fluid];
    if (own.level >= low) continue;
    diary.km = 0;
    diary.note({ type: 'fluid.topped', fluid, litres: (goal - own.level) * run.spec.fluids[fluid].litres });
    own.level = goal;
  }
}
