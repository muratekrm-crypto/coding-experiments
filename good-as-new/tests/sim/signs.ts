/**
 * The signs docs/design/faults.md lists for the causes there are, as questions to a car. This is the only
 * place where a cause and what it sounds like stand side by side.
 */
import { observe, signals } from '../../src/sim/index.ts';
import type { CarRun, Heard, NoiseKind, Observation, Test } from '../../src/sim/index.ts';
import { cruise, stop, wait } from '../../src/sim/car/machine/index.ts';
import { answersAt, buzzes } from '../../src/sim/car/machine/loose.ts';
import { hold, live } from '../../src/sim/car/observe/trials.ts';
import { drivePace } from '../../src/sim/drive/pace.ts';
import { roll } from '../../src/sim/rng.ts';
import { ask, setOut } from '../../src/sim/drive/trip.ts';
import { coldIdle, filled, hotIdle, without } from '../../tools/sim/lab.ts';

/** What the ear, the eye, the hand and the nose find, and what shows in use. */
type Sense = 'ear' | 'eye' | 'hand' | 'nose' | 'use';
/** The same car standing there, just started, and hot. */
export interface Car {
  stands: CarRun;
  cold: CarRun;
  hot: CarRun;
}
type Sign = [Sense, string, (car: Car) => boolean];

export function see<K extends Observation['test']>(run: CarRun, trial: Extract<Test, { kind: K }>): Extract<Observation, { test: K }> {
  return observe(run, trial) as Extract<Observation, { test: K }>;
}

const loud = (heard: readonly Heard[], kind: NoiseKind, beat?: Heard['beat']): number =>
  heard.reduce((most, one) => (one.kind === kind && (beat === undefined || one.beat === beat) ? Math.max(most, one.loud) : most), 0);
const rod = (run: CarRun, at: string, kind: NoiseKind): number => loud(see(run, { kind: 'rod', at }).heard, kind);
const signs = (run: CarRun, slot: string): string[] => see(run, { kind: 'look', slot }).signs.map(({ sign }) => sign);
const stained = (run: CarRun, slot: string, of: string): boolean => see(run, { kind: 'look', slot }).stains.some((one) => one.of === of);
/** Where water shows up first once everything has been wiped dry. */
const wetFirst = (run: CarRun): string => see(filled(run), { kind: 'wipe' }).shows.find(({ of }) => of === 'water')?.region ?? '';
const growlClimbs = ({ stands }: Car): boolean => {
  const { idle, high } = see(stands, { kind: 'rev' });
  return loud(high, 'growl', 'drifts') > loud(idle, 'growl', 'drifts') + 0.08;
};
const HOSES = ['hose_top', 'hose_bottom', 'hose_heater'];

/** Turning the key on twelve mornings, with a drive in between, pushed off if need be. */
function mornings(run: CarRun): { failed: number; clicked: number; started: number } {
  const count = { failed: 0, clicked: 0, started: 0 };
  for (let day = 0; day < 12; day++) {
    for (let i = 0; i < 10; i++) cruise(run, 30, 9, 0, 0.3);
    stop(run);
    const { key } = see(run, { kind: 'key' });
    if (key.starts) count.started++;
    else count.failed++;
    if (key.clicks > 2.2) count.clicked++;
  }
  return count;
}

const round = (run: CarRun, place?: string) => see(run, place === undefined ? { kind: 'drive' } : { kind: 'drive', place });
const allRound = (run: CarRun) => Object.values(round(run).places).flat();
/** How loud something strikes on the way that comes from one of these zones of the car. */
const strikes = (all: ReturnType<typeof allRound>, ...from: RegExp[]): number =>
  Math.max(0, ...all.filter((one) => one.kind === 'clunk' && from.some((zone) => zone.test(one.from))).map((one) => one.loud));
/** The seconds the starter turned, on one morning after the other. */
const turned = (run: CarRun, times: number): number[] => Array.from({ length: times }, () => {
  cruise(run, 60, 9, 0, 0.3);
  stop(run);
  // Looking at a car uses up none of its luck, and every morning has luck of its own.
  roll(run.live, 'dice');
  return see(run, { kind: 'key' }).key.seconds;
});
/** Whether something has moved by itself since it was put there. */
function wanders(run: CarRun): boolean {
  const where = () => JSON.stringify(run.car.strangers.map(({ where: region, at }) => [region, at]));
  const was = where();
  setOut(run);
  for (let i = 0; i < 40 * 10; i++) {
    drivePace(run, 0.1);
    live(run, 0.1);
  }
  return where() !== was;
}
const BAY = [/bulkhead|battery|belt|side of the engine|top of the engine|front of the engine/];
const corners = (run: CarRun) => ['fuse_box', 'battery', 'fuel_pump', 'belt'].flatMap((slot) => see(run, { kind: 'look', slot }).things);
const TINS = ['heat_shield', 'plate_front', 'plate_rear', 'trim_fl', 'trim_fr', 'trim_rl', 'trim_rr'];

export const SIGNS: Record<string, readonly Sign[]> = {
  belt_slack: [
    ['ear', 'squeals after a cold start', ({ stands }) => loud(see(stands, { kind: 'overnight' }).heard, 'squeal') > 0.15],
    ['ear', 'squeals when blipped', ({ stands }) => loud(see(stands, { kind: 'rev' }).blip, 'squeal') > 0.4],
    ['ear', 'squeals with the lights on', ({ stands }) => loud(see(stands, { kind: 'lights' }).heard, 'squeal') > 0.15],
    ['ear', 'gets louder with water on it', ({ stands }) => {
      const { before, after } = see(stands, { kind: 'splash' });
      return loud(before, 'squeal') > 0.15 && loud(after, 'squeal') > loud(before, 'squeal') + 0.1;
    }],
    ['eye', 'is shiny', ({ stands }) => signs(stands, 'belt').includes('glazed')],
    ['eye', 'leaves black dust', ({ stands }) => stained(stands, 'belt', 'soot')],
    ['eye', 'lets the charge lamp glow at idle', ({ hot }) => see(hot, { kind: 'dash' }).lamps.charge > 0.12],
    ['hand', 'gives too far under the thumb', ({ stands }) => see(stands, { kind: 'press' }).mm > 18],
    ['nose', 'smells of hot rubber when it has to work', ({ cold }) => {
      cold.live.controls.lights = true;
      hold(cold, 2500, 20);
      return see(cold, { kind: 'smell' }).smells.rubber > 0.15;
    }],
  ],

  alt_bearing: [
    ['ear', 'growls, climbing with the revs and drifting against the marks', growlClimbs],
    ['ear', 'is loudest on its own housing', ({ cold }) => rod(cold, 'alternator', 'growl') > 0.08 + rod(cold, 'pump', 'growl')],
    ['eye', 'has a ring of grease', ({ stands }) => signs(stands, 'alternator').includes('greasy')],
    ['hand', 'is rough when spun', ({ stands }) => see(stands, { kind: 'spin', slot: 'alternator' }).rough > 0.4],
    ['hand', 'buzzes', ({ cold }) => see(cold, { kind: 'buzz', slot: 'alternator' }).gritty > 0.15],
  ],

  pump_bearing: [
    ['ear', 'growls, climbing with the revs and drifting against the marks', growlClimbs],
    ['ear', 'is loudest on its own housing', ({ cold }) => rod(cold, 'pump', 'growl') > 0.08 + rod(cold, 'alternator', 'growl')],
    ['eye', 'drips from under the pump', ({ stands }) => wetFirst(stands) === 'pump'],
    ['hand', 'lets the fan rock', ({ stands }) => see(stands, { kind: 'play', slot: 'water_pump' }).mm > 2],
    ['hand', 'is rough when spun', ({ stands }) => see(stands, { kind: 'spin', slot: 'water_pump' }).rough > 0.4],
  ],

  clamp_dirty: [
    ['ear', 'clicks or says nothing, now and then', ({ stands }) => {
      const { failed, started } = mornings(stands);
      return failed > 0 && started > 0;
    }],
    ['eye', 'wears green-white fur', ({ stands }) => ['clamp_pos', 'clamp_neg'].some((slot) => signs(stands, slot).includes('furred'))],
    ['hand', 'turns by hand', ({ stands }) => ['clamp_pos', 'clamp_neg'].some((slot) => see(stands, { kind: 'twist', slot }).moves)],
  ],

  plug_fouled: [
    ['ear', 'misses a beat at idle', ({ cold }) => loud(see(cold, { kind: 'listen', from: 'front' }).heard, 'miss', 'every second mark') > 0.1],
    ['eye', 'leaves one of four beats without a spike', ({ cold }) => see(cold, { kind: 'strip', at: 'rocker' }).dead === 1],
    ['eye', 'makes the tea ripple in threes', ({ cold }) => see(cold, { kind: 'tea' }).pattern === 'in threes'],
    ['eye', 'is black', ({ stands }) => [1, 2, 3, 4].some((n) => signs(without(stands, [`lead_${n}`]), `plug_${n}`).includes('sooty'))],
    ['hand', 'shakes the engine', ({ cold }) => see(cold, { kind: 'buzz', slot: 'rocker_cover' }).buzz > 0.5],
    ['use', 'takes the fault along when it is swapped', ({ stands }) => see(stands, { kind: 'swap', what: 'plug' }).moves],
  ],

  lead_cracked: [
    ['ear', 'snaps, dry and sharp, in the wet', ({ stands }) => {
      const { heard } = see(stands, { kind: 'mist' });
      return heard.some(({ kind, beat, bright, loud: much }) => kind === 'tick' && beat === 'every second mark' && bright > 0.85 && much > 0.15);
    }],
    ['ear', 'misses a beat in the wet', ({ stands }) => loud(see(stands, { kind: 'mist' }).heard, 'miss') > 0.1],
    ['eye', 'shows a blue spark in the dark', ({ stands }) => see(stands, { kind: 'mist' }).sparks.length > 0],
    ['use', 'misses under load', ({ stands }) => see(stands, { kind: 'clutch' }).after.uneven > 0.5],
    ['use', 'takes the fault along when it is swapped', ({ stands }) => see(stands, { kind: 'swap', what: 'lead', mist: true }).moves],
  ],

  hose_split: [
    ['ear', 'hisses when hot', ({ hot }) => loud(see(hot, { kind: 'stand', from: 'front' }).heard, 'hiss') > 0.12],
    ['eye', 'steams when hot', ({ hot }) => see(hot, { kind: 'stand', from: 'front' }).steam.length > 0],
    ['eye', 'leaves a wet trail that starts at the hose', ({ stands }) => ['hose_top', 'hose_bottom', 'bulkhead'].includes(wetFirst(stands))],
    ['eye', 'is split', ({ stands }) => HOSES.some((slot) => signs(stands, slot).includes('split'))],
    ['hand', 'has gone soft and sticky', ({ stands }) => HOSES.some((slot) => see(stands, { kind: 'squeeze', slot }).perished > 0.55)],
    ['nose', 'smells sweet', ({ hot }) => see(hot, { kind: 'smell' }).smells.sweet > 0.15],
    ['use', 'lets the needle climb', ({ hot }) => {
      wait(hot, 90 * 60);
      return hot.live.boiling || see(hot, { kind: 'dash' }).temp > 0.6;
    }],
  ],

  cap_weak: [
    ['eye', 'has lost its rubber', ({ stands }) => signs(stands, 'rad_cap').includes('gone')],
    ['hand', 'leaves the hose soft when hot', ({ stands }) => see(stands, { kind: 'squeeze', slot: 'hose_top', hot: true }).hard < 0.35],
    ['use', 'boils over uphill though it never gets very hot', ({ hot }) => {
      Object.assign(hot.car.heat, { ambient: 28 });
      hot.live.world.cargo = 460;
      let hottest = 0;
      for (let i = 0; i < 60 && !hot.live.boiling; i++) {
        cruise(hot, 15, 10.5, 0.075, 0.6);
        hottest = Math.max(hottest, hot.car.heat.engine);
      }
      return hot.live.boiling && hottest < 103;
    }],
  ],

  manifold_leak: [
    ['ear', 'ticks at every second mark, with a fuzzy tail', ({ cold }) =>
      see(cold, { kind: 'listen', from: 'front' }).heard.some(({ kind, beat, rough, loud: much }) =>
        kind === 'tick' && beat === 'every second mark' && rough > 0.5 && much > 0.2)],
    ['ear', 'is gone when warm', ({ stands }) => {
      const { cold, hot } = see(stands, { kind: 'warm' });
      return loud(cold, 'tick', 'every second mark') > 0.2 && loud(hot, 'tick', 'every second mark') < 0.05;
    }],
    ['ear', 'is louder pulling', ({ stands, cold }) =>
      loud(see(stands, { kind: 'clutch' }).heard, 'tick', 'every second mark') > 1.2 * loud(see(cold, { kind: 'listen', from: 'front' }).heard, 'tick', 'every second mark')],
    ['eye', 'has blown a black fan of soot', ({ stands }) => stained(without(stands, ['heat_shield']), 'manifold_gasket', 'soot')],
    ['hand', 'puffs against the palm', ({ cold }) => see(cold, { kind: 'heat', slot: 'manifold_gasket' }).puffs > 0.15],
    ['nose', 'smells of exhaust', ({ cold }) => {
      wait(cold, 20);
      return see(cold, { kind: 'smell' }).smells.exhaust > 0.12;
    }],
  ],

  points_worn: [
    ['ear', 'pops when the foot comes off', ({ hot }) => loud(allRound(hot), 'pop') > 0.12],
    ['use', 'pulls badly', ({ hot }) => round(hot).pulls < 1.4],
    ['use', 'turns for a long time now and then before it starts', ({ stands }) => Math.max(...turned(stands, 8)) > 2.2],
    ['use', 'runs hot on a long hill', ({ hot }) => {
      for (let i = 0; i < 90; i++) cruise(hot, 10, 50 / 3.6, 0.065, 0.5);
      return see(hot, { kind: 'dash' }).temp > 0.58;
    }],
    ['hand', 'picks up when the distributor is turned a little earlier', ({ hot }) => see(hot, { kind: 'dist' }).early > 30],
    ['eye', 'has burnt faces under the cap', ({ stands }) => signs(without(stands, ['dist_cap', 'rotor']), 'points').includes('burnt')],
  ],

  vacuum_leak: [
    ['ear', 'hisses, thin and steady', ({ cold }) =>
      see(cold, { kind: 'listen', from: 'left' }).heard.some(({ kind, beat, bright, loud: much }) =>
        kind === 'hiss' && beat === 'steady' && bright > 0.8 && much > 0.15)],
    ['ear', 'stops hissing when the pipe is pinched', ({ hot }) => {
      const { before, after } = see(hot, { kind: 'pinch', slot: 'vac_pipe' });
      return loud(before, 'hiss') > 0.15 && loud(after, 'hiss') < 0.05;
    }],
    ['use', 'idles too fast', ({ hot }) => see(hot, { kind: 'listen', from: 'front' }).mood.rpm > 890],
    ['use', 'calms down when the pipe is pinched', ({ hot }) => see(hot, { kind: 'pinch', slot: 'vac_pipe' }).sinks > 60],
    ['hand', 'runs more evenly with soapy water on the place', ({ hot }) => {
      const { mood, then } = see(hot, { kind: 'soap', slot: 'vac_pipe' });
      return mood.uneven > then.uneven + 0.12;
    }],
    ['eye', 'lets one corner of the tea tremble', ({ hot }) => see(hot, { kind: 'tea' }).pattern === 'one corner'],
  ],

  hanger_broken: [
    ['ear', 'thumps under the floor over the grating, and never while it stands', ({ hot }) =>
      strikes(round(hot, 'grating').places['grating']!, /under the floor/) > 0.12
        && loud(see(hot, { kind: 'stand', from: 'cabin' }).heard, 'clunk') === 0],
    ['ear', 'thumps when somebody brakes hard', ({ hot }) => {
      const { live: now } = hot;
      setOut(hot);
      now.speed = 12;
      Object.assign(now.controls, { gear: 3, clutch: 0 });
      let struck = 0;
      ask(hot, { gas: 0, brake: 1 });
      live(hot, 3, () => (struck = Math.max(struck, now.pipe.knock)) > 0.3);
      return struck > 0.3;
    }],
    ['hand', 'lets the tail pipe swing until it knocks', ({ stands }) => {
      const { gives, knocks } = see(stands, { kind: 'shake', slot: 'tailpipe' });
      return gives > 20 && knocks > 0.2;
    }],
    ['eye', 'is torn', ({ stands }) => ['hanger_1', 'hanger_2', 'hanger_3'].some((slot) => signs(stands, slot).includes('torn'))],
  ],

  // Not enough to hiss yet, and hardly enough to steam.
  hose_begun: [
    ['eye', 'leaves a wet trail that starts at the bottom hose', ({ stands }) => wetFirst(stands) === 'hose_bottom'],
    ['eye', 'is split along the bend', ({ stands }) => signs(stands, 'hose_bottom').includes('split')],
    ['hand', 'has begun to go soft', ({ stands }) => see(stands, { kind: 'squeeze', slot: 'hose_bottom' }).perished > 0.5],
    ['nose', 'smells sweet when it is hot, if one bends down for it', ({ hot }) => see(hot, { kind: 'smell' }).smells.sweet > 0.03],
  ],

  tins_tied: [
    ['ear', 'rattles behind the car wherever it rolls, and never while it stands', ({ hot }) =>
      Object.values(round(hot).places).every((all) => all.some(({ kind, loud: much }) => kind === 'rattle' && much > 0.3))
        && loud(see(hot, { kind: 'stand', from: 'cabin' }).heard, 'rattle') === 0],
    ['eye', 'hangs behind the back bumper', ({ stands }) => see(stands, { kind: 'look', slot: 'tailpipe' }).things.some(({ what }) => what === 'tins')],
    ['use', 'is quiet at once when the wheels stop', ({ hot }) => {
      const { live: now } = hot;
      setOut(hot);
      const heard = [6, 0].map((speed) => {
        now.speed = speed;
        return signals(hot).noises.some(({ kind, loud: much }) => kind === 'rattle' && much > 0.3);
      });
      return heard[0]! && !heard[1]!;
    }],
  ],

  boot_roller: [
    ['ear', 'thunks in the boot round every bend', ({ hot }) => {
      const { places } = round(hot);
      return ['bends', 'quince'].every((place) => strikes(places[place]!, /the boot/) > 0.08);
    }],
    ['eye', 'lies in the boot', ({ stands }) => see(stands, { kind: 'boot' }).things.length > 0],
    ['use', 'never lies where it lay before', ({ hot }) => wanders(hot)],
  ],

  loose_tin: [
    ['ear', 'buzzes in one narrow band of revs or speed', ({ hot }) => allRound(hot).some(({ kind, bright, between: { rpm, kmh } }) =>
      kind === 'rattle' && bright > 0.8 && ((rpm !== null && rpm[1] - rpm[0] < 500) || (kmh !== null && kmh[1] - kmh[0] < 12)))],
    ['hand', 'rattles when it is shaken', ({ stands }) => TINS.some((slot) => see(stands, { kind: 'shake', slot }).knocks > 0.2)],
    ['use', 'is silent with a finger on it', ({ hot }) => TINS.some((slot) => {
      const { live: now, spec } = hot;
      const tin = spec.tins.find((one) => one.slot === slot)!;
      const turns = answersAt(hot, tin);
      if (tin.by === 'engine') now.mean.rpm = 60 * turns;
      else now.speed = turns * spec.road.wheel * 2 * Math.PI;
      const was = buzzes(hot, tin);
      now.finger = slot;
      const is = buzzes(hot, tin);
      now.finger = null;
      return was > 0.3 && is === 0;
    })],
  ],

  tool_left: [
    ['ear', 'clanks or slides about under the bonnet', ({ hot }) => {
      const all = allRound(hot);
      return strikes(all, ...BAY) > 0.1;
    }],
    ['eye', 'lies in a corner of the engine bay', ({ stands }) => corners(stands).length > 0],
    ['use', 'never lies where it lay before', ({ hot }) => wanders(hot)],
  ],

  tappet_loose: [
    ['ear', 'ticks at every second mark', ({ cold }) => loud(see(cold, { kind: 'listen', from: 'front' }).heard, 'tick', 'every second mark') > 0.15],
    ['ear', 'ticks the same cold and hot', ({ stands }) => {
      const { cold, hot } = see(stands, { kind: 'warm' });
      const [was, is] = [loud(cold, 'tick', 'every second mark'), loud(hot, 'tick', 'every second mark')];
      return was > 0.15 && is > 0.75 * was && is < 1.33 * was;
    }],
    ['ear', 'is strongest on the rocker cover', ({ cold }) =>
      rod(cold, 'rocker', 'tick') > 0.15 && ['block', 'manifold', 'pump', 'plugs'].every((at) => rod(cold, 'rocker', 'tick') > rod(cold, at, 'tick'))],
    ['eye', 'draws a spike at every second mark', ({ cold }) => loud(see(cold, { kind: 'strip', at: 'rocker' }).heard, 'tick', 'every second mark') > 0.15],
    ['hand', 'has a wide gap, and is quiet with the blade in it', ({ stands }) => {
      const { gaps, widest, quieter } = see(stands, { kind: 'feeler' });
      return gaps[widest - 1]! > 0.5 && quieter > 0.15;
    }],
  ],
};

/** Three copies to ask, because some questions wear a car out. */
export const three = (stands: CarRun): Car => ({ stands, cold: coldIdle(stands), hot: hotIdle(stands) });
