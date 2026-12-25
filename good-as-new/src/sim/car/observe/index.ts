/**
 * `observe(run, test)`: what a test shows. Pure: it asks the car, or a copy of it, and changes
 * nothing. What a test leaves behind on the real car (a wet belt, a clamp that sits better) is
 * `afterTest`, and only the command does that.
 */
import { clamp, line } from '../../num.ts';
import { lap } from '../../drive/lap.ts';
import { coveredBy } from '../acts.ts';
import { hangs, tension } from '../machine/belt.ts';
import { drinks } from '../machine/breath.ts';
import { swollen } from '../machine/cooling.ts';
import { signals, rest, stop } from '../machine/index.ts';
import { answersAt, buzzes, shaken } from '../machine/loose.ts';
import { shaking, tempOf } from '../places.ts';
import { fork, held, part, slotSpec } from '../run.ts';
import type { CarRun } from '../run.ts';
import type { Grime, NodeId, PartState, SlotId } from '../types.ts';
import { byEar, byRod, closest, moodOf } from './ears.ts';
import { Beside } from './stops.ts';
import type { Stopped } from './stops.ts';
import { crank, during, hold, live, running, warmUp } from './trials.ts';
import type { Dash, Heard, Lying, Named, Observation, Shows, Spot, Stain, Test } from './types.ts';

export type { Air, Beat, Cranking, Dash, Heard, Lying, Mood, Named, Observation, Smells, Shows, Smoke, Spot, Stain, Test } from './types.ts';
export type { Stop, Stopped } from './stops.ts';

const named = (run: CarRun, slot: SlotId): Named => ({ slot, name: slotSpec(run, slot).name });

const STAINS: readonly [Stain['of'], keyof Grime, number][] = [
  ['water', 'wet', 0.12], ['crust', 'crust', 0.12], ['oil', 'oil', 0.3], ['soot', 'soot', 0.15], ['dust', 'dust', 0.6],
];

/** What can be seen on the surfaces, the most striking first. */
function stains(run: CarRun, regions: readonly string[]): Stain[] {
  return regions
    .flatMap((region) => STAINS.map(([of, key, from]) =>
      ({ region, where: run.spec.regions[region]!.where, of, much: run.car.grime[region]![key], from })))
    .filter(({ much, from }) => much > from)
    .sort((a, b) => b.much / b.from - a.much / a.from)
    .map(({ from: _, ...stain }) => stain);
}

/** Regions somebody sees from where they stand, bonnet open. */
function inSight(run: CarRun, from: Spot): string[] {
  const seen = new Set<string>();
  const { nodes } = run.spec;
  for (const { node, region } of Object.values(run.spec.slots)) {
    const [x, y, z] = nodes[node]!.at;
    const ahead = z < -0.6;
    const visible = {
      front: ahead && y > 0.5, left: ahead && x < 0.1 && y > 0.4, right: ahead && x > -0.1 && y > 0.4,
      cabin: region === 'cabin', under: y < 0.55, rear: z > 1.2,
    }[from];
    if (visible) seen.add(region);
  }
  return [...seen];
}

function dashOf({ needles, lamps, heater }: ReturnType<typeof signals>): Dash {
  return { temp: needles.temp, charge: needles.charge, lamps: { charge: lamps.charge, oil: lamps.oil }, heater };
}

/** Which cylinder doesn't pull its weight. 0 when all do. */
function deadOne(run: CarRun): number {
  const worst = run.cylinders.reduce((a, b) => (b.now.mean < a.now.mean ? b : a));
  return run.live.running && worst.now.mean < 0.55 ? worst.n : 0;
}

/** Swaps what two slots hold, without asking whether hands could. */
function trade(a: PartState, b: PartState): void {
  const was = { ...a };
  Object.assign(a, b);
  Object.assign(b, was);
}

/** What lies about in some regions of the car. */
const lying = (run: CarRun, regions: readonly string[]): Lying[] =>
  run.car.strangers.filter(({ where }) => regions.includes(where)).map(({ what, where, whose }) => {
    const { name, signed, trails } = run.kit.things[what]!;
    return { what, name, where: trails === undefined ? run.spec.regions[where]!.where : 'behind the back bumper', whose: signed === true ? whose : null };
  });

/** A tin that has a chance of buzzing, at the revs at which it would. Others are held at something ordinary. */
function buzzing(run: CarRun, slot: SlotId): { copy: CarRun; rpm: number } {
  const copy = running(run);
  const tin = run.spec.tins.find((one) => one.slot === slot);
  const best = tin?.by === 'engine' ? answersAt(copy, tin) * 60 : 2200;
  hold(copy, best, 3);
  // A foot that hunts for the worst of it finds it within a few turns.
  if (tin?.by === 'engine') {
    for (let tries = 0; tries < 12 && buzzes(copy, tin) < 0.2; tries++) hold(copy, best + (tries % 2 === 0 ? 1 : -1) * 15 * tries, 0.4);
  }
  return { copy, rpm: copy.live.mean.rpm };
}

/** rpm, looked at long enough for the ups and downs to even out. */
function settled(run: CarRun, seconds = 3): number {
  live(run, 1.5);
  let sum = 0;
  for (let i = 0; i < 20; i++) {
    live(run, seconds / 20);
    sum += run.live.rpm / 20;
  }
  return sum;
}

/** What keeps eyes and hands from a part, by name. */
const inTheWay = (run: CarRun, slot: SlotId): string[] => coveredBy(run, slot).map((one) => slotSpec(run, one).name);

function lookAt(run: CarRun, slot: SlotId): Observation {
  const own = part(run, slot);
  const spec = slotSpec(run, slot);
  const covers = coveredBy(run, slot);
  const { shows } = run.kit.kinds[own.kind]!;
  const hidden = covers.length > 0;
  const signs = (['damage', 'dirt', 'wear'] as const).flatMap((what) => {
    const sign = shows[what];
    const from = { damage: 0.12, dirt: 0.35, wear: 0.4 }[what];
    return sign !== undefined && own[what] > from ? [{ sign, much: own[what] }] : [];
  });
  // Soot is dry. Oil that has burnt on is black as well, and wet.
  const oiled = run.cylinders.find(({ spec: { plug } }) => plug === slot);
  if (oiled !== undefined && Math.min(drinks(oiled), 2 * own.dirt) > 0.3) signs.push({ sign: 'greasy', much: own.dirt });
  // Only for as long as something presses from inside.
  if (swollen(run, slot) > 0.12) signs.push({ sign: 'bulged', much: swollen(run, slot) });
  const { patch } = own;
  return {
    test: 'look', ...named(run, slot), fitted: own.fitted, hiddenBy: inTheWay(run, slot),
    signs: hidden ? [] : signs.sort((a, b) => b.much - a.much),
    stains: hidden ? [] : stains(run, [spec.region]),
    missing: hidden ? 0 : (run.plan.bolts.get(slot) ?? []).filter((id) => run.car.bolts[id]!.missing || run.car.bolts[id]!.turn < 0.02).length,
    things: hidden ? [] : lying(run, [spec.region]),
    patch: hidden || patch === null ? null : {
      material: patch.material, name: run.kit.materials[patch.material]!.name, place: patch.place,
      state: patch.life <= 0 ? 'gone' : patch.life < 0.35 ? 'tired' : 'good',
    },
  };
}

/** What has turned up by now where it was dry, or where there was less of it. */
function turnsUp(run: CarRun, shows: Shows[], minutes: number, was: Readonly<Record<string, Grime>> = {}): void {
  for (const [region, at] of Object.entries(run.car.grime)) {
    for (const [of, key] of STAINS) {
      if (of === 'dust' || of === 'crust' || at[key] - (was[region]?.[key] ?? 0) < 0.05) continue;
      if (!shows.some((one) => one.region === region && one.of === of)) shows.push({ region, where: run.spec.regions[region]!.where, of, minutes });
    }
  }
}

/** Wipes a copy dry, warms it up and keeps looking. */
function wipeAndRun(run: CarRun, on: boolean): Observation {
  const copy = running(run);
  const mood = moodOf(copy);
  for (const at of Object.values(copy.car.grime)) Object.assign(at, { oil: 0, dust: 0, soot: 0, crust: 0, wet: 0 });
  const shows: Shows[] = [];
  const beside = new Beside(copy, on ? 'on' : 'fresh');
  for (let minutes = 1; minutes <= 25 && copy.live.running && beside.stopped === null; minutes++) {
    // Somebody blips it now and then, as one does while waiting.
    hold(copy, 2500, 0.4);
    beside.wait(60);
    turnsUp(copy, shows, minutes);
  }
  return { test: 'wipe', mood, shows, stopped: beside.stopped };
}

/** Stays beside a car as it is, and sees what comes. */
function waitBeside(run: CarRun, minutes: number, on: boolean): Observation {
  const copy = fork(run);
  const was = structuredClone(copy.car.grime);
  const shows: Shows[] = [];
  const beside = new Beside(copy, on ? 'on' : 'fresh');
  for (let minute = 1; minute <= minutes && beside.wait(60); minute++) turnsUp(copy, shows, minute, was);
  const { stopped, seconds } = beside;
  turnsUp(copy, shows, Math.ceil(seconds / 60), was);
  return { test: 'wait', mood: moodOf(copy), minutes: stopped?.after ?? minutes, shows, heard: during(copy, 1, front(copy)), stopped };
}

/** Degrees a careful hand turns the distributor to see what that does. */
const TWIST = 8;

const front = (run: CarRun) => (out: ReturnType<typeof signals>): Heard[] => byEar(run, out, 'front');

export function observe(run: CarRun, test: Test): Observation {
  const { car } = run;
  switch (test.kind) {
    case 'stand': {
      const out = signals(run);
      const tied = lying(run, car.strangers.filter(({ what }) => run.kit.things[what]!.trails !== undefined).map(({ where }) => where));
      return {
        test: 'stand', from: test.from, mood: moodOf(run), heard: byEar(run, out, test.from), smells: out.smells,
        stains: stains(run, inSight(run, test.from)),
        smoke: { white: out.smoke.white, blue: out.smoke.blue, black: out.smoke.black },
        steam: out.smoke.steam.map(({ slot, amount }) => ({ ...named(run, slot), much: amount })),
        dash: test.from === 'cabin' ? dashOf(out) : null,
        ...(test.from === 'rear' && tied.length > 0 && { trails: tied }),
      };
    }
    case 'listen':
      return { test: 'listen', from: test.from, mood: moodOf(run), heard: byEar(run, signals(run), test.from) };
    case 'rod': case 'strip': {
      const at: NodeId = test.at;
      const node = run.spec.nodes[at];
      if (node === undefined) throw new Error(`A ${run.spec.name} has no node '${at}'`);
      const heard = byRod(run, signals(run), at);
      if (test.kind === 'rod') return { test: 'rod', where: node.name, mood: moodOf(run), heard };
      const dead = run.live.running ? run.cylinders.filter(({ now }) => now.mean < 0.35).length : 0;
      return { test: 'strip', where: node.name, mood: moodOf(run), heard: heard.filter(({ kind }) => kind !== 'miss'), dead };
    }
    case 'tea': {
      const { uneven, runs, rpm } = moodOf(run);
      const ripples = shaking(run);
      return { test: 'tea', mood: { uneven, runs, rpm }, ripples, pattern: uneven < 0.13 ? 'smooth' : uneven < 0.62 ? 'one corner' : uneven < 0.97 && ripples > 0.9 ? 'wild' : 'in threes' };
    }
    case 'heat': {
      const { manifold, gasket } = run.spec.exhaust;
      const puffs = test.slot === manifold || test.slot === gasket ? Math.max(0, ...signals(run).engine.gap) : 0;
      // Whoever can't get at it feels what is in front of it. Gas finds its way round that.
      const front = coveredBy(run, test.slot)[0] ?? test.slot;
      return { test: 'heat', ...named(run, test.slot), hiddenBy: inTheWay(run, test.slot), degrees: tempOf(run, front), puffs: run.live.running ? puffs : 0 };
    }
    case 'buzz': {
      const hiddenBy = inTheWay(run, test.slot);
      const { node, around } = slotSpec(run, coveredBy(run, test.slot)[0] ?? test.slot);
      const gritty = byRod(run, signals(run), node).filter(({ kind }) => kind === 'growl').reduce((most, { loud }) => Math.max(most, loud), 0);
      return { test: 'buzz', ...named(run, test.slot), hiddenBy, buzz: clamp(around.shake * shaking(run) + 0.7 * gritty), gritty };
    }
    case 'wet': {
      const at = car.grime[slotSpec(run, test.slot).region]!;
      return { test: 'wet', ...named(run, test.slot), water: at.wet, oil: at.oil, crust: at.crust };
    }
    case 'play': {
      const own = part(run, test.slot);
      const hiddenBy = inTheWay(run, test.slot);
      if (hiddenBy.length > 0) return { test: 'play', ...named(run, test.slot), hiddenBy, mm: 0 };
      const rocks = (run.kit.kinds[own.kind]!.rocks ?? 0) * line(own.damage, 0.15, 0.8);
      // Something that lies on the cloth has no bolts that could be loose.
      return { test: 'play', ...named(run, test.slot), hiddenBy, mm: rocks + (own.fitted ? 5 * line(held(run, test.slot), 0.6, 0) : 0) };
    }
    case 'smell':
      return { test: 'smell', smells: { ...run.live.smell } };
    case 'look':
      return lookAt(run, test.slot);
    case 'wipe':
      return wipeAndRun(run, test.on === true);
    case 'wait':
      return waitBeside(run, test.minutes, test.on === true);
    case 'splash': {
      const dry = running(run);
      const wet = fork(dry);
      wet.car.grime[slotSpec(wet, wet.spec.belt.slot).region]!.wet = 1;
      return { test: 'splash', mood: moodOf(dry), before: during(dry, 1.5, front(dry)), after: during(wet, 1.5, front(wet)) };
    }
    case 'mist': {
      const copy = running(run);
      const mood = moodOf(copy);
      copy.car.grime[slotSpec(copy, copy.spec.engine.cylinders[0]!.lead).region]!.wet = 1;
      live(copy, 2);
      const heard = during(copy, 1, front(copy));
      const sparks = signals(copy).sparks.map(({ slot, amount }) => ({ ...named(run, slot), much: amount }));
      return { test: 'mist', mood, after: moodOf(copy), heard, sparks: sparks.filter(({ much }) => much > 0.1) };
    }
    case 'pull': {
      const copy = running(run);
      live(copy, 1.5);
      const round = copy.live.mean.rpm;
      return {
        test: 'pull', mood: moodOf(copy),
        drops: copy.cylinders.map((_, i) => {
          const pulled = running(copy);
          pulled.cylinders[i]!.lead.fitted = false;
          live(pulled, 2.5);
          return copy.live.running ? round - pulled.live.mean.rpm : 0;
        }),
      };
    }
    case 'swap': {
      const copy = running(run);
      const region = copy.car.grime[slotSpec(copy, copy.spec.engine.cylinders[0]!.lead).region]!;
      if (test.mist === true) region.wet = 1;
      live(copy, 3);
      const mood = moodOf(copy);
      const before = deadOne(copy);
      const one = copy.cylinders[Math.max(0, before - 1)]!;
      const next = copy.cylinders[before % copy.cylinders.length]!;
      const other = one === next ? copy.cylinders[1]! : next;
      trade(one[test.what], other[test.what]);
      // A plug takes its petrol with it.
      if (test.what === 'plug') [one.now.soaked, other.now.soaked] = [other.now.soaked, one.now.soaked];
      if (test.mist === true) region.wet = 1;
      live(copy, 4);
      const after = deadOne(copy);
      return { test: 'swap', mood, what: test.what, before, after, moves: before !== 0 && after !== 0 && after !== before };
    }
    case 'press':
      return { test: 'press', mm: part(run, run.spec.belt.slot).fitted ? Math.min(45, 10 * Math.max(0.1, tension(run)) ** -0.75) : 45, hangs: hangs(run) };
    case 'beltoff': {
      const on = running(run);
      const mood = moodOf(on);
      hold(on, 1600, 2);
      const off = fork(on);
      part(off, off.spec.belt.slot).fitted = false;
      live(on, 0.5);
      live(off, 0.5);
      return { test: 'beltoff', mood, before: during(on, 1.5, front(on)), after: during(off, 1.5, front(off)) };
    }
    case 'spin': {
      const { damage } = part(run, test.slot);
      const hiddenBy = inTheWay(run, test.slot);
      return { test: 'spin', ...named(run, test.slot), hiddenBy, ...(hiddenBy.length > 0 ? { rough: 0, coasts: 0 } : { rough: damage ** 1.1, coasts: 5 * (1 - damage) ** 1.5 }) };
    }
    case 'squeeze': {
      let hot = run;
      let stopped: Stopped | null = null;
      if (test.hot === true) {
        hot = running(run);
        ({ stopped } = warmUp(hot, test.on));
        if (stopped === null) hold(hot, 2500, 1);
      }
      return {
        test: 'squeeze', ...named(run, test.slot), hard: clamp(hot.live.water / 0.8), perished: part(run, test.slot).wear,
        degrees: tempOf(hot, test.slot), stopped,
      };
    }
    case 'twist': {
      const before = crank(run);
      const copy = running(run);
      const moves = held(run, test.slot) < 0.6;
      stop(copy);
      if (moves) part(copy, test.slot).adjust = 0.97;
      return { test: 'twist', ...named(run, test.slot), moves, before, after: crank(copy) };
    }
    case 'jump': {
      const copy = running(run);
      stop(copy);
      const { clamps, strap } = run.spec.electric;
      if (test.over === 'clamps') for (const slot of clamps) Object.assign(part(copy, slot), { dirt: 0, damage: 0 });
      if (test.over === 'strap') Object.assign(part(copy, strap), { damage: 0, fitted: true });
      if (test.over === 'battery') Object.assign(copy.car.battery, { charge: 1, health: 1 });
      return { test: 'jump', over: test.over, before: crank(run), after: crank(copy) };
    }
    case 'rev': {
      const copy = running(run);
      const idle = during(copy, 1, front(copy));
      hold(copy, 3500, 0.15);
      const blip = during(copy, 0.35, front(copy));
      hold(copy, 3500, 1.5);
      const high = during(copy, 1, front(copy));
      copy.live.wheel.wish = copy.live.running ? 'idle' : 'nothing';
      let pops = 0;
      for (let i = 0; i < 30; i++) {
        live(copy, 0.1);
        pops = Math.max(pops, copy.live.pop);
      }
      return { test: 'rev', idle, blip, high, mood: moodOf(copy), pops };
    }
    case 'overnight': {
      const copy = running(run);
      stop(copy);
      copy.car.heat.ambient -= 8;
      rest(copy, 11 * 3600);
      const key = crank(copy);
      const started = running(copy);
      const heard = during(started, 1.5, front(started));
      const { white, blue, black } = signals(started).smoke;
      return { test: 'overnight', key, heard, smoke: { white, blue, black } };
    }
    case 'dip':
      return {
        test: 'dip', oil: car.fluids.oil.level, petrol: car.fluids.oil.foreign, water: car.fluids.coolant.level,
        ring: 1 - part(run, run.spec.cooling.cap).damage,
      };
    case 'clutch': {
      const copy = running(run);
      const mood = moodOf(copy);
      Object.assign(copy.live.controls, { handbrake: true, brake: 1, gear: 2, clutch: 1 });
      hold(copy, 2400, 1.5);
      // The foot comes up as slowly as the other one goes down, or it would simply stall.
      for (let clutch = 0.85; clutch > 0.6; clutch -= 0.02) {
        copy.live.controls.clutch = clutch;
        live(copy, 0.2);
      }
      const heard = during(copy, 1, front(copy));
      return { test: 'clutch', mood, after: moodOf(copy), heard };
    }
    case 'key':
      return { test: 'key', key: crank(run) };
    case 'lights': {
      const copy = running(run);
      copy.live.controls.lights = true;
      const heard = during(copy, 2.5, front(copy));
      const mood = moodOf(copy);
      const { head: idle, charge: lamp } = signals(copy).lamps;
      hold(copy, 2500, 2);
      return { test: 'lights', mood, idle, high: signals(copy).lamps.head, lamp, heard };
    }
    case 'feeler': {
      const slots = run.cylinders.flatMap(({ spec }) => [spec.inlet, spec.outlet]).sort();
      const gaps = slots.map((slot) => part(run, slot).adjust);
      const widest = gaps.indexOf(Math.max(...gaps));
      const open = running(run);
      const filled = fork(open);
      part(filled, slots[widest]!).adjust = Math.min(gaps[widest]!, 0.3);
      const { node } = slotSpec(run, run.spec.engine.cover);
      const mood = moodOf(open);
      const ticks = (car: CarRun) => during(car, 1.5, (out) => byRod(car, out, node))
        .filter(({ kind, beat }) => kind === 'tick' && beat === 'every second mark').reduce((sum, { loud }) => sum + loud, 0);
      return { test: 'feeler', mood, gaps, widest: widest + 1, quieter: Math.max(0, ticks(open) - ticks(filled)) };
    }
    case 'warm': {
      const copy = running(run);
      const mood = moodOf(copy);
      const cold = during(copy, 1, front(copy));
      const { minutes, stopped } = warmUp(copy, test.on);
      return { test: 'warm', mood, minutes, degrees: copy.car.heat.engine, cold, hot: during(copy, 1, front(copy)), stopped };
    }
    case 'drive': {
      const copy = running(run);
      const mood = moodOf(copy);
      const { places, pulls, home, stopped } = lap(copy, test.place, test.on);
      return { test: 'drive', mood, home, pulls, where: run.kit.loop.places, places, stopped };
    }
    case 'shake': {
      const { mm, loud } = shaken(run, test.slot) ?? { mm: 5 * line(held(run, test.slot), 0.6, 0), loud: 0 };
      return { test: 'shake', ...named(run, test.slot), gives: mm, knocks: loud };
    }
    case 'finger': {
      const { copy, rpm } = buzzing(run, test.slot);
      const pressed = fork(copy);
      pressed.live.finger = test.slot;
      const beside = closest(run, slotSpec(run, test.slot).node);
      const listen = (one: CarRun) => during(one, 1, () => byEar(one, signals(one), beside));
      return { test: 'finger', ...named(run, test.slot), mood: moodOf(copy), rpm, before: listen(copy), after: listen(pressed) };
    }
    case 'boot':
      return { test: 'boot', things: lying(run, ['boot']) };
    case 'soap': case 'pinch': {
      const copy = running(run);
      const other = fork(copy);
      if (test.kind === 'soap') other.live.soap = { slot: test.slot, left: 60 };
      else other.live.finger = test.slot;
      const was = settled(copy);
      const is = settled(other);
      const what = { ...named(run, test.slot), mood: moodOf(copy), then: moodOf(other), sinks: was - is };
      if (test.kind === 'pinch') return { test: 'pinch', ...what, before: during(copy, 1, front(copy)), after: during(other, 1, front(other)) };
      const { manifold, gasket } = run.spec.exhaust;
      const blows = test.slot === manifold || test.slot === gasket ? Math.max(0, ...signals(copy).engine.gap) : 0;
      return { test: 'soap', ...what, bubbles: copy.live.running ? blows : 0 };
    }
    case 'dist': {
      const copy = running(run);
      const turned = [0, -TWIST, TWIST].map((by) => {
        const one = fork(copy);
        part(one, one.spec.engine.timing).adjust += by;
        return settled(one);
      });
      return { test: 'dist', mood: moodOf(copy), early: turned[1]! - turned[0]!, late: turned[2]! - turned[0]! };
    }
    case 'dash':
      return { test: 'dash', mood: moodOf(run), ...dashOf(signals(run)) };
  }
}

/** What somebody notices who just stands there, in words. */
export function describeCar(run: CarRun, from: Spot): string {
  return run.kit.describe(observe(run, { kind: 'stand', from }));
}

/** What a test leaves behind on the car it was done to. */
export function afterTest(run: CarRun, test: Test): void {
  const at = (slot: SlotId) => run.car.grime[slotSpec(run, slot).region]!;
  // Nobody lets an engine run all night.
  if (test.kind === 'overnight') stop(run);
  if (test.kind === 'splash') at(run.spec.belt.slot).wet = 1;
  if (test.kind === 'soap') run.live.soap = { slot: test.slot, left: 40 };
  if (test.kind === 'mist' || (test.kind === 'swap' && test.mist === true)) at(run.spec.engine.cylinders[0]!.lead).wet = 0.9;
  if (test.kind === 'wipe') for (const one of Object.values(run.car.grime)) Object.assign(one, { oil: one.oil * 0.2, dust: one.dust * 0.3, soot: 0, crust: 0, wet: 0 });
  if (test.kind === 'twist' && held(run, test.slot) < 0.6) part(run, test.slot).adjust = 0.97;
}
