/**
 * Who lives and works out there, and how. Each habit is a generator that yields the seconds in
 * which it has other things to do. The hours come from docs/research/sanayi.md, "Hour by hour".
 */
import { clamp, mix, step } from './dsp/core.ts';
import type { Rand } from './dsp/core.ts';
import { compose } from './dsp/hit-events.ts';
import type { MachineId } from './dsp/air-machines.ts';
import { nutSeconds } from './dsp/air-machines.ts';
import { composeShop } from './dsp/hit-shop.ts';
import type { GroundId } from './dsp/hit-shop.ts';
import type { Spot } from './graph.ts';
import { REACH } from './room.ts';
import type { Around } from './room.ts';
import type { Mouth } from './street.ts';
import { STREET } from '../content/places/shop.ts';
import { bark, beeper, call, crow, farCall, horn, sparrows, whistle } from './street-cries.ts';
import type { CallId, Voiced } from './street-cries.ts';

/** What a neighbour knows. */
export interface Town {
  /** Seconds since the street began. */
  readonly now: number;
  readonly around: Readonly<Around>;
  readonly wet: number;
  readonly praying: boolean;
  /** When the tray last came by, somebody drove in, something banged, somebody called out for an answer. */
  readonly news: { tea: number; stranger: number; bang: number; answer: number };
  /** A mouth for so many seconds, or none if everybody is busy already. */
  take(id: HabitId, seconds: number, how: { at: Spot; loud?: number; bright?: number; echo?: number }): Mouth | null;
  /** For whoever keeps a list. */
  say(id: HabitId, what: string, at: Spot): void;
  pray(seconds: number): void;
}

export type Habit = (town: Town, chance: Rand) => Life;
type Life = Generator<number, void, void>;

export const HOMES = {
  panel: [12, 1.1, 5.6], tyres: [-13, 0.6, 6], lathe: [13, 1.1, 21], tea: [-14, 1, 20.5], rival: [0.4, 1.4, 20.5], tree: [7.2, 4.6, 9.5],
  gate: [-31, 0.6, 12], roof: [-9, 7, 21],
} as const satisfies Record<string, Spot>;

/** Where the drain has its lid, in our lane. */
const LID = 6.4;
/** Seconds of the time that machines and walkers are told where they are. */
const FRAME = 0.05;

const between = (chance: Rand, low: number, high: number): number => low + (high - low) * chance.unit();
const whole = (chance: Rand, low: number, high: number): number => Math.min(high, Math.floor(between(chance, low, high + 1)));
const odds = (chance: Rand, p: number): boolean => chance.unit() < p;
const pick = <T>(chance: Rand, list: readonly T[]): T => list[whole(chance, 0, list.length - 1)]!;
/** The time until something that has no reason to come now: often soon, sometimes not for a long while. */
const sometime = (chance: Rand, mean: number): number => mean * (0.15 - 0.85 * Math.log(1 - 0.985 * chance.unit()));

/**
 * How much of the street is at work, 0 to 1. At noon they eat, on Fridays they are away longer, on
 * Saturdays it ends early and on Sundays it doesn't begin.
 */
export function bustle({ hour, day }: Pick<Around, 'hour' | 'day'>): number {
  if (day === 6) return 0;
  const home = day === 5 ? 16.8 : 18.7;
  const noon = Math.exp(-(((hour - 12.75) / 0.45) ** 2)) * (day === 4 ? 0.85 : 0.55);
  return step(7.8, 9.2, hour) * (1 - step(home - 0.7, home + 0.2, hour)) * (1 - noon);
}

/** How much people like to be out in this. */
function mild({ rain, snow, wind }: Readonly<Around>): number {
  return clamp(1 - 1.1 * rain - 0.35 * snow - 0.25 * step(0.5, 1, wind), 0.08, 1);
}

/** Says it from somewhere, if anybody is free to say it. True if it was heard. */
function voice(town: Town, id: HabitId, what: string, { cries, seconds }: Voiced, how: Parameters<Town['take']>[2]): boolean {
  const mouth = town.take(id, seconds, how);
  mouth?.sing(cries);
  if (mouth) town.say(id, what, how.at);
  return mouth !== null;
}

/** Two doors down: dents. Four or five blows, a look, four or five blows. */
function* panel(town: Town, chance: Rand): Life {
  yield between(chance, 2, 60);
  while (true) {
    const { around, news } = town;
    if (town.praying || !odds(chance, bustle(around))) {
      yield between(chance, 20, 70);
      continue;
    }
    const dent = whole(chance, 0, 40);
    const beat = between(chance, 0.29, 0.38);
    const end = town.now + between(chance, 70, 260);
    let tired = 0;
    let left = whole(chance, 3, 8);
    while (town.now < end && !town.praying && town.now - news.tea > 40) {
      const blows = pick(chance, [3, 4, 4, 5, 5, 5, 6, 8]);
      const slow = beat * (1 + 0.3 * tired);
      const seconds = blows * slow * 1.1 + 0.5;
      const mouth = town.take('panel', seconds, { at: HOMES.panel, loud: 1.6 - 0.5 * tired, bright: 9000, echo: 0.5 });
      mouth?.hit(composeShop('panel', chance, blows, slow, dent, between(chance, 0.1, 0.9)));
      if (mouth) town.say('panel', `${blows} blows`, HOMES.panel);
      yield seconds + between(chance, 0.5, 1.9) * (1 + 1.6 * tired);
      tired = Math.min(1, tired + 0.035);
      if (--left > 0) continue;
      // He holds it against the light, and rubs his arm.
      yield between(chance, 5, 19) * (1 + tired);
      left = whole(chance, 2, 7);
      if (odds(chance, 0.12)) {
        town.take('panel', 2, { at: HOMES.panel, loud: 0.8, bright: 9000 })?.hit(composeShop('clatter', chance, whole(chance, 0, 4)));
        town.say('panel', 'puts something down', HOMES.panel);
      }
    }
    yield town.now - news.tea < 60 ? between(chance, 120, 320) : between(chance, 50, 210);
  }
}

/** On the other side, further down: the tyre man, four or five nuts at a time. */
function* tyres(town: Town, chance: Rand): Life {
  yield between(chance, 10, 160);
  const from = { at: HOMES.tyres, loud: 0.55, bright: 8000, echo: 0.45 };
  while (true) {
    if (town.praying || !odds(chance, bustle(town.around))) {
      yield between(chance, 30, 90);
      continue;
    }
    const nuts = pick(chance, [4, 4, 5, 5]);
    const wheels = pick(chance, [1, 1, 1, 2, 2, 4]);
    for (const tight of [true, false]) {
      for (let w = 0; w < wheels; w++) {
        for (let k = 0; k < nuts; k++) {
          const load = tight ? between(chance, 0.45, 1) : between(chance, 0.35, 0.6);
          // Some come at once, some need a second go, and some a third.
          for (let left = nutSeconds(load) * between(chance, 0.8, 1.25), first = true; left > 0.05; first = false) {
            const seconds = odds(chance, 0.35) ? left * between(chance, 0.3, 0.7) : left;
            left -= seconds;
            const mouth = town.take('tyres', seconds, from);
            if (mouth && first) town.say('tyres', tight ? 'nut off' : 'nut on', from.at);
            for (let t = 0; t < seconds; t += 0.09) {
              // It gives way little by little, or bites.
              mouth?.run({ machine: 'impact', speed: 1, load: clamp(load + (tight ? -0.3 : 0.35) * (t / seconds) + 0.12 * chance.white(), 0.15, 1) });
              yield Math.min(0.09, seconds - t);
            }
            mouth?.halt();
            if (left > 0.05) yield between(chance, 0.12, 0.35);
          }
          yield between(chance, 0.5, 1.3) + (odds(chance, 0.15) ? between(chance, 1, 4) : 0);
        }
        yield between(chance, 4, 14);
      }
      if (!tight) break;
      if (odds(chance, 0.6)) {
        town.take('tyres', 2, from)?.hit(composeShop('clatter', chance, 2));
        town.say('tyres', 'rim', from.at);
      }
      yield between(chance, 35, 120);
      if (odds(chance, 0.45)) {
        // The bead jumps into its seat, twice, once on each side.
        for (let k = 0; k < 2; k++) {
          town.take('tyres', 1, { ...from, loud: 1.4 })?.hit(compose('part.pop', chance, 0.5, 'rubber'));
          town.say('tyres', 'bead', from.at);
          yield between(chance, 0.6, 2.8);
        }
      }
      yield between(chance, 5, 20);
    }
    yield between(chance, 1, 5);
    // All that air has to be made again.
    const seconds = between(chance, 18, 42);
    const mouth = town.take('tyres', seconds, { ...from, loud: 0.3, bright: 2500 });
    if (mouth) town.say('tyres', 'compressor', from.at);
    for (let t = 0; mouth && t < seconds; t += 0.5) {
      mouth.run({ machine: 'compressor', speed: 1, load: t / seconds });
      yield 0.5;
    }
    mouth?.halt();
    yield sometime(chance, 170);
  }
}

/** Vahit across the street turns something. It hums, and the note changes with the work. */
function* lathe(town: Town, chance: Rand): Life {
  yield between(chance, 0, 90);
  while (true) {
    if (!odds(chance, 0.9 * bustle(town.around))) {
      yield between(chance, 40, 120);
      continue;
    }
    const seconds = between(chance, 50, 190);
    const at = { at: HOMES.lathe, loud: 0.8, bright: 4200, echo: 0.2 };
    const end = town.now + seconds;
    let speed = pick(chance, [0.2, 0.4, 0.55, 0.75]);
    let said = false;
    while (town.now < end) {
      // Along the piece and back: chips, then only the hum.
      for (const load of [between(chance, 0.4, 1), 0]) {
        const mouth = town.take('lathe', 1.2, at);
        if (mouth && !said) town.say('lathe', 'on', at.at);
        said ||= mouth !== null;
        const until = town.now + (load > 0 ? between(chance, 4, 17) : between(chance, 1.5, 8));
        while (town.now < until) {
          town.take('lathe', 1.2, at)?.run({ machine: 'lathe', speed, load });
          yield 0.5;
        }
      }
      if (odds(chance, 0.3)) speed = clamp(speed + between(chance, -0.25, 0.25), 0.1, 0.95);
    }
    yield sometime(chance, 130);
  }
}

interface Ride {
  id: HabitId;
  machine: MachineId;
  /** Metres per second. */
  pace: number;
  /** Metres between the axles, and 0 to 1 how much they carry. */
  axles: number;
  weight: number;
  loud: number;
}

/** Along the street from x to x. True when it got there with somebody to hear it. */
function* drive(town: Town, chance: Rand, ride: Ride, from: number, to: number, stops = false): Generator<number, boolean, void> {
  const way = Math.sign(to - from) || 1;
  const z = way > 0 ? STREET.lanes.theirs : STREET.lanes.ours;
  const slow = 1 - 0.35 * town.around.snow - 0.12 * town.around.rain;
  const how = (x: number) => ({ at: [x, 0.6, z] as const, loud: ride.loud, bright: 9000, echo: 0.35 });
  if (!town.take(ride.id, 1.5, how(from))) return false;
  town.say(ride.id, way > 0 ? 'drives in' : 'drives out', how(from).at);
  // Holes in the road and people on it: it never goes at one speed.
  const [wobble, where] = [between(chance, 0.05, 0.17), between(chance, 0, 6)];
  let x = from;
  let pace = stops ? ride.pace : ride.pace * 0.7;
  let lid = way < 0;
  while ((to - x) * way > 0) {
    const aim = ride.pace * slow * (1 - 2 * wobble + wobble * (Math.sin(x * 0.21 + where) + Math.sin(x * 0.083 * where))) * (stops ? clamp((to - x) * way * 0.16, 0.12, 1) : 1);
    pace += (aim - pace) * 0.06;
    const before = x;
    x += pace * way * FRAME;
    const mouth = town.take(ride.id, 0.6, how(x));
    const speed = clamp(pace / 14, 0, 1);
    const wet = Math.max(town.wet, 0.3 * town.around.snow);
    mouth?.run({ machine: ride.machine, speed: ride.machine === 'moped' ? clamp(pace / 11, 0, 1) : speed, load: ride.machine === 'moped' ? clamp(0.35 + (aim - pace) * 0.5, 0.1, 1) : wet });
    if (lid && (before - LID) * (x - LID) <= 0) {
      lid = false;
      mouth?.hit(composeShop('lid', chance, ride.axles / Math.max(1, pace), ride.weight));
      town.say(ride.id, 'over the lid', [x, 0, z]);
    }
    yield FRAME;
  }
  return true;
}

/** Customers and people who are lost. Some of them only pass, some stop and see somebody. */
function* cars(town: Town, chance: Rand): Life {
  yield between(chance, 3, 50);
  while (true) {
    const { around, news } = town;
    const many = 0.06 + 0.94 * bustle(around) * (0.55 + 0.45 * mild(around));
    const ride: Ride = { id: 'cars', machine: 'car', pace: between(chance, 4, 8), axles: 2.5, weight: 0.5, loud: between(chance, 0.65, 1) };
    const leaving = odds(chance, 0.55);
    const [from, to] = leaving ? [REACH[1], REACH[0]] : [REACH[0], REACH[1]];
    if (!odds(chance, 0.4)) {
      if (!leaving) news.stranger = town.now;
      yield* drive(town, chance, ride, from, to);
    } else {
      // To the tyre man, to Vahit, to the panel beater.
      const x = leaving ? pick(chance, [-13, 9]) : pick(chance, [-9, 11, 14]);
      if (!leaving) news.stranger = town.now;
      const came = yield* drive(town, chance, ride, from, x, true);
      const at = [x, 0.8, leaving ? STREET.lanes.ours : STREET.lanes.theirs] as const;
      const here = { at, loud: ride.loud, bright: 9000, echo: 0.4 };
      if (came) {
        if (odds(chance, 0.2)) {
          yield between(chance, 1, 3);
          voice(town, 'cars', 'horn', horn(chance, !odds(chance, 0.2)), { ...here, loud: 0.35 });
        }
        yield between(chance, 0.8, 2.5);
        for (let k = 0, doors = pick(chance, [1, 1, 2]); k < doors; k++) {
          town.take('cars', 1.5, { ...here, loud: 0.55 })?.hit(composeShop('car.shut', chance, between(chance, 0.4, 0.9), between(chance, 0.15, 0.9)));
          town.say('cars', 'door', at);
          yield between(chance, 0.5, 2.2);
        }
        if (odds(chance, 0.5)) news.answer = town.now;
        yield between(chance, 25, 150);
        town.take('cars', 1.5, { ...here, loud: 0.55 })?.hit(composeShop('car.shut', chance, between(chance, 0.4, 0.8), between(chance, 0.2, 0.9)));
        town.say('cars', 'door', at);
        yield between(chance, 2, 6);
        yield* drive(town, chance, { ...ride, pace: ride.pace * 0.9 }, x, leaving ? REACH[0] : REACH[1]);
      }
    }
    yield sometime(chance, 62 / many);
  }
}

/** Parts are brought by moped, and so is lunch. */
function* moped(town: Town, chance: Rand): Life {
  yield between(chance, 20, 200);
  while (true) {
    const { around } = town;
    const many = (0.05 + 0.95 * bustle(around)) * mild(around) * (around.hour > 12 && around.hour < 13.4 ? 1.8 : 1);
    const ride: Ride = { id: 'moped', machine: 'moped', pace: between(chance, 5.5, 9), axles: 1.25, weight: 0.12, loud: between(chance, 0.45, 0.75) };
    const leaving = odds(chance, 0.5);
    const [from, to] = leaving ? [REACH[1], REACH[0]] : [REACH[0], REACH[1]];
    if (odds(chance, 0.45)) {
      const x = pick(chance, [-14, 1, 12]);
      if (!leaving) town.news.stranger = town.now;
      if (yield* drive(town, chance, ride, from, x, true)) {
        yield between(chance, 12, 50);
        yield* drive(town, chance, ride, x, odds(chance, 0.5) ? REACH[0] : REACH[1]);
      }
    } else yield* drive(town, chance, ride, from, to);
    yield sometime(chance, 190 / many);
  }
}

/** The minibus that brings workers and takes parts. It reverses at the end, because there is no way to turn. */
function* minibus(town: Town, chance: Rand): Life {
  yield between(chance, 60, 420);
  while (true) {
    const ride: Ride = { id: 'minibus', machine: 'minibus', pace: between(chance, 3.8, 6), axles: 3.2, weight: 0.95, loud: 0.8 };
    if (odds(chance, bustle(town.around))) {
      const x = pick(chance, [-20, 15, 22]);
      if (yield* drive(town, chance, ride, REACH[0], x, true)) {
        const at = { at: [x, 1, STREET.lanes.theirs] as const, loud: 0.45, bright: 6000 };
        // The engine goes on. Nobody has ever seen it switched off.
        const waits = town.now + between(chance, 8, 26);
        while (town.now < waits) {
          town.take('minibus', 0.8, at)?.run({ machine: 'minibus', speed: 0, load: 0 });
          yield 0.25;
        }
        const seconds = between(chance, 4, 9);
        voice(town, 'minibus', 'reverses', beeper(chance, seconds), { ...at, loud: 0.28 });
        yield seconds + between(chance, 1, 3);
        yield* drive(town, chance, ride, x, REACH[0]);
      }
    }
    yield sometime(chance, 420);
  }
}

/** Tea is brought to whoever called for it, and at ten and at three to everybody. */
function* tea(town: Town, chance: Rand): Life {
  const { around, news } = town;
  const works = (): number => bustle(around);
  const due = (): number => [10, 15].find((hour) => works() > 0 && around.hour >= hour && around.hour < hour + 0.4) ?? -1;
  let round = due();
  let next = town.now + between(chance, 30, 260);
  while (true) {
    const everybody = due() > 0 && due() !== round;
    round = due();
    if (!everybody && town.now < next) {
      yield between(chance, 2, 9);
      continue;
    }
    if (everybody || odds(chance, works() * 0.8)) {
      if (everybody || odds(chance, 0.5)) {
        voice(town, 'tea', 'calls out', call(chance, 'tea', 165), { at: HOMES.tea, loud: 0.33, bright: 7000, echo: 0.7 });
        yield between(chance, 5, 14);
      }
      const to = pick(chance, [[11, 1.1, 6], [1.5, 1.1, 7.2], [13, 1.1, 18]] as const);
      yield* carry(town, chance, HOMES.tea, to, 1);
      news.tea = town.now;
      yield between(chance, 100, 260);
      yield* carry(town, chance, to, HOMES.tea, 0.55);
    }
    next = town.now + sometime(chance, 240);
  }
}

function* carry(town: Town, chance: Rand, from: Spot, to: Spot, full: number): Life {
  const metres = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const pace = between(chance, 1.15, 1.45);
  town.say('tea', full > 0.8 ? 'full tray' : 'empty glasses', from);
  for (let gone = 0; gone < metres; gone += pace * FRAME) {
    const share = gone / metres;
    const at = [mix(from[0], to[0], share), 1.1, mix(from[2], to[2], share)] as const;
    const mouth = town.take('tea', 0.8, { at, loud: 1.5, bright: 14000, echo: 0.2 });
    // Two steps at a time.
    if (Math.floor(gone / 1.4) !== Math.floor((gone - pace * FRAME) / 1.4)) mouth?.hit(composeShop('tray', chance, 2, full));
    yield FRAME;
  }
}

/** Backgammon in front of the tea house, whenever there are two who have nothing to do. */
function* dice(town: Town, chance: Rand): Life {
  yield between(chance, 5, 120);
  const at = { at: HOMES.tea, loud: 1, bright: 6500, echo: 0.35 };
  while (true) {
    const { around } = town;
    const open = around.day === 6 ? 0.5 * step(10, 11, around.hour) * (1 - step(19, 20, around.hour)) : step(9, 10.5, around.hour) * (1 - step(20, 21.5, around.hour));
    if (town.praying || !odds(chance, 0.75 * open * mild(around))) {
      yield between(chance, 40, 130);
      continue;
    }
    const end = town.now + between(chance, 60, 260);
    while (town.now < end && !town.praying) {
      if (odds(chance, 0.16)) {
        town.take('dice', 2, at)?.hit(compose('tea.spoon', chance, whole(chance, 3, 9)));
        town.say('dice', 'spoon', at.at);
      } else {
        town.take('dice', 4.5, at)?.hit(composeShop('dice', chance, whole(chance, 1, 3)));
        town.say('dice', 'throw', at.at);
      }
      yield between(chance, 5, 13) + (odds(chance, 0.15) ? between(chance, 8, 25) : 0);
      if (odds(chance, 0.07)) voice(town, 'dice', 'laughs', call(chance, 'laugh', 150), at);
    }
    yield sometime(chance, 200);
  }
}

/** Sparrows in the mulberry tree. They have moods, and they all have the same one. */
function* birds(town: Town, chance: Rand): Life {
  while (true) {
    const { around, news } = town;
    const light = step(5.6, 6.6, around.hour) * (1 - step(18.8, 19.6, around.hour));
    const mood = light * (0.35 + 0.65 * Math.exp(-(((around.hour - 7.3) / 1) ** 2)) + 0.5 * Math.exp(-(((around.hour - 17.9) / 0.7) ** 2)));
    const keen = clamp(mood, 0, 1) * (1 - step(0.05, 0.35, around.rain)) * (1 - 0.6 * around.snow) * mix(0.55, 1, step(4, 18, around.celsius)) * (1 - step(0.4, 0.8, around.wind));
    if (town.now - news.bang < 3) {
      yield between(chance, 25, 70);
      continue;
    }
    if (!odds(chance, keen)) {
      yield between(chance, 15, 80);
      continue;
    }
    const end = town.now + between(chance, 15, 60 + 80 * keen);
    while (town.now < end && town.now - news.bang > 3) {
      const chat = sparrows(chance, whole(chance, 1, 1 + Math.round(3 * keen)), keen);
      const at = [HOMES.tree[0] + 1.6 * chance.white(), HOMES.tree[1] + chance.white(), HOMES.tree[2] + 1.4 * chance.white()] as const;
      voice(town, 'birds', 'sparrows', chat, { at, loud: 0.7, bright: 15000, echo: 0.1 });
      yield chat.seconds + sometime(chance, 7 - 4 * keen);
    }
    yield between(chance, 12, 90) * (1.4 - keen);
  }
}

/** Rot and Balans at the gate. Balans begins, Rot has the last word. */
function* dogs(town: Town, chance: Rand): Life {
  let since = town.now;
  let next = sometime(chance, 200);
  while (true) {
    const { around, news } = town;
    const why = town.now - news.stranger < 3 ? 0.3 : town.now - news.bang < 1.5 ? 0.6 : 0;
    const bored = town.now - since > next;
    if ((bored || odds(chance, why)) && !town.praying) {
      const at = [HOMES.gate[0] + 4 * chance.white(), 0.5, HOMES.gate[2] + 3 * chance.white()] as const;
      const how = { at, loud: 1, bright: 7000, echo: 0.8 };
      for (let goes = whole(chance, 1, 3); goes > 0; goes--) {
        const balans = bark(chance, 'balans', whole(chance, 2, 7));
        if (odds(chance, 0.75)) voice(town, 'dogs', 'Balans', balans, how);
        yield balans.seconds + between(chance, 0.2, 1.8);
        if (!odds(chance, 0.55)) continue;
        const rot = bark(chance, 'rot', whole(chance, 1, 3));
        voice(town, 'dogs', 'Rot', rot, { ...how, at: [at[0] - 2, 0.7, at[2] + 1] });
        yield rot.seconds + between(chance, 0.4, 3);
      }
      since = town.now;
      // At night there is more to guard.
      next = sometime(chance, around.hour < 7 || around.hour > 19 ? 130 : 330);
      yield 12;
    }
    yield 1.4;
  }
}

function* crows(town: Town, chance: Rand): Life {
  yield between(chance, 10, 150);
  while (true) {
    const { around } = town;
    const cold = around.month >= 10 || around.month <= 3 ? 1 - step(6, 16, around.celsius) : 0;
    const light = step(6, 7, around.hour) * (1 - step(17.5, 18.5, around.hour));
    if (odds(chance, cold * light)) {
      const at = [between(chance, -25, 25), 9, between(chance, 14, 40)] as const;
      for (let k = whole(chance, 1, 3); k > 0; k--) {
        const caw = crow(chance);
        voice(town, 'crows', 'crow', caw, { at, loud: 1, bright: 9000, echo: 0.6 });
        yield caw.seconds + between(chance, 1.5, 7);
      }
    }
    yield sometime(chance, 130);
  }
}

/** Those who shout across the street, because walking there would take ten seconds. */
const SHOUTERS = [
  { at: HOMES.panel, hz: 128 }, { at: HOMES.tyres, hz: 152 }, { at: HOMES.lathe, hz: 112 }, { at: HOMES.rival, hz: 138 }, { at: [-24, 1.6, 13], hz: 170 }, { at: [5, 1.6, 19], hz: 205 },
] as const satisfies readonly { at: Spot; hz: number }[];

function* calls(town: Town, chance: Rand): Life {
  yield between(chance, 5, 90);
  while (true) {
    const { around, news } = town;
    if (!town.praying && odds(chance, bustle(around) * (0.4 + 0.6 * mild(around)))) {
      const who = pick(chance, SHOUTERS);
      const kind = pick<CallId>(chance, ['hey', 'hey', 'long', 'long', 'laugh']);
      const said = call(chance, kind, who.hz);
      if (voice(town, 'calls', kind, said, { at: who.at, loud: 0.3, bright: 6500, echo: 0.8 }) && kind !== 'laugh' && odds(chance, 0.6)) news.answer = town.now + said.seconds;
      yield said.seconds;
      // Nobody heard him the first time.
      if (kind === 'hey' && odds(chance, 0.3)) {
        yield between(chance, 1.2, 3);
        voice(town, 'calls', 'again', call(chance, 'hey', who.hz * 1.06), { at: who.at, loud: 0.4, bright: 7000, echo: 0.8 });
      }
    }
    yield sometime(chance, 105);
  }
}

/** Somebody answers, sooner or later. */
function* answers(town: Town, chance: Rand): Life {
  let heard = -Infinity;
  while (true) {
    const { answer } = town.news;
    if (answer > heard) {
      heard = answer;
      yield Math.max(0, answer - town.now) + between(chance, 0.5, 1.9);
      const who = pick(chance, SHOUTERS);
      voice(town, 'answers', 'answers', call(chance, pick<CallId>(chance, ['long', 'long', 'hey']), who.hz), { at: who.at, loud: 0.27, bright: 6000, echo: 0.8 });
    }
    yield 0.4;
  }
}

function underfoot(town: Town): GroundId {
  return town.around.snow > 0.15 ? 'snow' : town.wet > 0.3 ? 'wet' : 'grit';
}

/** People on foot, past the shop or across to the other side. After dark it is the watchman. */
function* walkers(town: Town, chance: Rand): Life {
  yield between(chance, 5, 60);
  while (true) {
    const { around } = town;
    const night = around.hour < 6 || around.hour > 20.5;
    if (night || odds(chance, 0.25 + 0.75 * bustle(around) * mild(around))) {
      const right = odds(chance, 0.5) ? 1 : -1;
      const z = pick(chance, [9.3, 9.3, 16.6]);
      const ground = underfoot(town);
      // In the rain one runs.
      const pace = night ? 1.05 : between(chance, 1.2, 1.7) + 1.3 * step(0.25, 0.6, around.rain);
      const stride = 0.62 + 0.12 * (pace - 1);
      const [from, to] = [-13 * right, between(chance, 4, 13) * right];
      const sings = !night && !town.praying && odds(chance, 0.12);
      town.say('walkers', night ? 'watchman' : 'walks by', [from, 0, z]);
      for (let x = from, k = 0; (to - x) * right > 0; x += stride * right, k++) {
        const how = { at: [x, 0.05, z + 0.1 * (k % 2)] as const, loud: 0.75, bright: 14000, echo: 0.15 };
        town.take('walkers', stride / pace + 0.3, how)?.hit(composeShop('step', chance, ground, between(chance, 0.35, 0.6) + (pace > 2 ? 0.3 : 0)));
        if (sings && k === 3) voice(town, 'walkers', 'whistles', whistle(chance), { ...how, at: [x, 1.6, z] });
        yield (stride / pace) * between(chance, 0.94, 1.07);
      }
    }
    yield sometime(chance, night ? 260 : 80);
  }
}

/** The morning begins with a broom, and so does the evening. */
function* broom(town: Town, chance: Rand): Life {
  yield between(chance, 0, 12);
  while (true) {
    const { around } = town;
    const time = Math.max(step(7.2, 7.5, around.hour) * (1 - step(8.4, 8.8, around.hour)), 0.7 * step(17.8, 18.1, around.hour) * (1 - step(18.7, 19, around.hour)));
    if (around.day !== 6 && around.rain < 0.05 && odds(chance, time)) {
      let x = between(chance, -11, 11);
      for (let goes = whole(chance, 5, 14); goes > 0; goes--) {
        const strokes = whole(chance, 3, 8);
        const seconds = strokes * 0.62;
        town.take('broom', seconds, { at: [x, 0.1, 18], loud: 1, bright: 12000, echo: 0.25 })?.hit(composeShop('broom', chance, strokes));
        town.say('broom', `${strokes} strokes`, [x, 0.1, 18]);
        x += between(chance, 0.2, 0.7);
        yield seconds + between(chance, 0.6, 4);
      }
    }
    yield between(chance, 20, 70);
  }
}

/** Every shop has its hours, on weekdays. */
const SHUTTERS: readonly { at: Spot; from: number; to: number; pulls: number }[] = [
  { at: [11, 1.5, 5], from: 7.85, to: 18.55, pulls: 4 }, { at: [-12, 1.5, 5], from: 8.05, to: 19.05, pulls: 5 },
  { at: [13, 1.5, 19.8], from: 8.25, to: 18.35, pulls: 6 }, { at: [0.4, 1.5, 19.8], from: 8.7, to: 19.25, pulls: 3 }, { at: [-25, 1.5, 19.8], from: 8.4, to: 18.8, pulls: 4 },
];

/** The long rattle that ends in a bang, and is answered down the street. */
function* shutters(town: Town, chance: Rand): Life {
  const late = SHUTTERS.map(() => 0.12 * chance.white());
  const open = SHUTTERS.map(() => false);
  let last = -9;
  while (true) {
    const { hour, day } = town.around;
    const soon = Math.abs(hour - last) < 0.5;
    last = hour;
    for (const [k, { at, from, to, pulls }] of SHUTTERS.entries()) {
      const home = day === 5 ? to - 1.9 : to;
      const should = day !== 6 && hour > from + late[k]! && hour < home + late[k]!;
      if (should === open[k]) continue;
      // Whoever comes at noon finds them open.
      if (soon && !(yield* roll(town, chance, at, should, pulls))) continue;
      open[k] = should;
    }
    yield between(chance, 1, 4);
  }
}

function* roll(town: Town, chance: Rand, at: Spot, up: boolean, pulls: number): Generator<number, boolean, void> {
  const how = { at, loud: 1.5, bright: 10000, echo: 0.8 };
  if (!town.take('shutters', 1, how)) return false;
  town.say('shutters', up ? 'goes up' : 'comes down', at);
  let gone = 0;
  const total = up ? pulls : Math.max(1, Math.round(pulls / 2));
  for (let k = 0; k < total; k++) {
    const seconds = up ? between(chance, 0.8, 1.3) : between(chance, 0.9, 1.7);
    const reach = (k + between(chance, 0.9, 1.05)) / total + (k === total - 1 ? 1 : 0);
    const [from, to] = [gone, Math.min(1, reach)];
    for (let t = 0; t < seconds; t += FRAME) {
      const share = step(0, seconds, t + FRAME);
      gone = mix(from, to, share);
      town.take('shutters', 1, how)?.roll(up ? gone : 1 - gone);
      yield FRAME;
    }
    if (k < total - 1) yield between(chance, 0.12, 0.45);
  }
  town.take('shutters', 2, how)?.hit(composeShop(up ? 'shutter.stop' : 'shutter.land', chance, between(chance, 0.5, 0.95)));
  yield 2.5;
  return true;
}

/** A sheet of tin on the roof across, which somebody has wanted to nail down for years. */
function* tin(town: Town, chance: Rand): Life {
  while (true) {
    const { wind } = town.around;
    if (odds(chance, step(0.35, 0.95, wind))) {
      for (let k = whole(chance, 1, 4); k > 0; k--) {
        const mouth = town.take('tin', 1.6, { at: HOMES.roof, loud: 0.12 + 0.4 * wind * chance.unit(), bright: 3200, echo: 0.3 });
        mouth?.hit(composeShop('clatter', chance, 1));
        if (mouth) town.say('tin', 'flaps', HOMES.roof);
        yield between(chance, 0.35, 2.2);
      }
    }
    yield sometime(chance, 26);
  }
}

/** Noon, afternoon and evening, by month, for the middle of Anatolia. The clock there is the same all year. */
const PRAYERS: readonly (readonly [number, number, number])[] = [
  [13.03, 15.33, 17.5], [13.12, 15.87, 18.08], [13.03, 16.3, 18.58], [12.88, 16.6, 19.08], [12.82, 16.75, 19.58], [12.88, 16.87, 20],
  [12.98, 16.95, 20], [12.95, 16.75, 19.58], [12.83, 16.33, 19.08], [12.63, 15.7, 18.28], [12.62, 15.03, 17.52], [12.78, 15, 17.33],
];
/** Far away, on three sides of the town, with the note each of them rests on. */
const MOSQUES = [
  { at: [-52, 16, 48], home: 147, after: 0 }, { at: [61, 14, 60], home: 165, after: 9 }, { at: [18, 16, 88], home: 139, after: 19 },
] as const satisfies readonly { at: Spot; home: number; after: number }[];

/**
 * The call to prayer, very far away: how it rises and falls, and nothing that could be a word. The
 * mosques are never quite together. Often the wind takes it elsewhere, and then the shop doesn't hear it.
 */
function mosque(which: number): Habit {
  const { at, home, after } = MOSQUES[which]!;
  const id = (['mosque.1', 'mosque.2', 'mosque.3'] as const)[which]!;
  return function* (town, chance) {
    let last = town.around.hour;
    while (true) {
      const { hour, month } = town.around;
      const passed = PRAYERS[clamp(Math.round(month), 1, 12) - 1]!.some((time) => last < time && hour >= time && hour - last < 0.3);
      last = hour;
      const { rain, wind } = town.around;
      // The first one decides for all, so that nobody calls alone from the far side.
      if (passed && odds(chance, which === 0 ? 0.72 : 0.85) && rain < 0.5 && wind < 0.75) {
        if (which > 0) yield after * between(chance, 0.7, 1.3);
        if (which === 0 || town.praying) yield* pray(town, chance);
      }
      yield 1;
    }
  };

  function* pray(town: Town, chance: Rand): Life {
    const end = town.now + between(chance, 80, 105);
    town.pray(end - town.now + 5);
    for (let line = 0; town.now < end; line++) {
      const sung = farCall(chance, home, line);
      voice(town, id, 'far call to prayer', sung, { at, loud: 0.14, bright: 1300, echo: 1 });
      yield sung.seconds + between(chance, 2.4, 5.5);
    }
  }
}

export const HABITS = {
  panel, tyres, lathe, cars, moped, minibus, tea, dice, birds, dogs, crows, calls, answers, walkers, broom, shutters, tin,
  'mosque.1': mosque(0), 'mosque.2': mosque(1), 'mosque.3': mosque(2),
} as const satisfies Record<string, Habit>;

export type HabitId = 'panel' | 'tyres' | 'lathe' | 'cars' | 'moped' | 'minibus' | 'tea' | 'dice' | 'birds' | 'dogs' | 'crows' | 'calls' | 'answers' | 'walkers'
  | 'broom' | 'shutters' | 'tin' | 'mosque.1' | 'mosque.2' | 'mosque.3';
