/**
 * The other half of a cause: the repair docs/design/faults.md calls the proper one, done through the
 * same commands as everything else, takes every sign away again. Nothing has to be told that it is
 * mended.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { signals } from '../../src/sim/index.ts';
import type { Act, Game, RegionId, SlotId } from '../../src/sim/index.ts';
import { strength } from '../../src/sim/car/machine/crank.ts';
import { byEar } from '../../src/sim/car/observe/ears.ts';
import { hold } from '../../src/sim/car/observe/trials.ts';
import { CAUSES } from '../../tools/sim/fair.ts';
import { fill, manage, renew, takeOff, tighten, work } from '../../tools/sim/hands.ts';
import { arrive, coldIdle, hotIdle, live, machine } from '../../tools/sim/lab.ts';
import { reason } from '../../tools/sim/ways.ts';
import { see, SIGNS, three } from './signs.ts';

/** A finger's breadth of give in the belt. */
const RIGHT = 11;

const worst = (game: Game, slots: readonly SlotId[], what: 'damage' | 'dirt' | 'adjust'): SlotId => {
  const { parts } = machine(game).car;
  return slots.reduce((a, b) => (parts[b]![what] > parts[a]![what] ? b : a));
};
const four = (id: string, to = 4): SlotId[] => Array.from({ length: to }, (_, i) => `${id}_${i + 1}`);
const rag = (game: Game, ...regions: RegionId[]): void => work(game, ...regions.map((region): Act => ({ type: 'car.wipe', region, care: 1 })));
/** Does something, and then everything that had to be done before it the other way round. */
const properly = (game: Game, act: Act): void => work(game, ...manage(game, act));

/** Takes out whatever lies about in the car. */
const clear = (game: Game): void => {
  for (const { what, where } of [...machine(game).car.strangers]) work(game, { type: 'tool.take', what, where });
};

const HOSES = ['hose_top', 'hose_bottom', 'hose_heater'];

/** What a good mechanic does. */
const REPAIRS: Record<string, (game: Game) => void> = {
  belt_slack(game) {
    renew(game, 'belt');
    tighten(game, RIGHT);
    rag(game, 'belt', 'alternator');
  },
  alt_bearing(game) {
    renew(game, 'alternator');
    tighten(game, RIGHT);
  },
  pump_bearing(game) {
    renew(game, 'water_pump');
    tighten(game, RIGHT);
    fill(game, 'coolant');
    rag(game, 'pump', 'block');
  },
  // Costs nothing but a wire brush.
  clamp_dirty(game) {
    const slot = worst(game, ['clamp_pos', 'clamp_neg'], 'dirt');
    work(game, { type: 'part.clean', slot, care: 1 }, { type: 'part.adjust', slot, to: 1 }, { type: 'bolt.turn', bolt: `${slot}_nut`, to: 1 });
  },
  // And whatever made it so: a choke that stays out, or a guide that lets oil past.
  plug_fouled(game) {
    const why = reason(machine(game));
    for (const slot of four('plug').filter((plug) => machine(game).car.parts[plug]!.dirt > 0.3)) {
      const back = takeOff(game, slot);
      work(game, { type: 'part.clean', slot, care: 1 }, { type: 'part.adjust', slot, to: 0.7 }, { type: 'part.on', slot }, ...back);
    }
    if (why === 'choke_cable') properly(game, { type: 'part.clean', slot: why, care: 1 });
    else if (why !== null) { renew(game, why); fill(game, 'coolant'); }
  },
  lead_cracked(game) {
    renew(game, worst(game, four('lead'), 'damage'));
  },
  hose_split(game) {
    renew(game, worst(game, HOSES, 'damage'));
    fill(game, 'coolant');
    rag(game, 'hose_top', 'hose_bottom', 'bulkhead', 'pump', 'block', 'gearbox', 'sump');
  },
  // And the hoses that have grown old with it.
  cap_weak(game) {
    for (const slot of HOSES) if (machine(game).car.parts[slot]!.wear > 0.75) renew(game, slot);
    renew(game, 'rad_cap');
    fill(game, 'coolant');
    rag(game, 'filler', 'radiator');
  },
  manifold_leak(game) {
    renew(game, 'manifold_gasket');
    for (const bolt of ['manifold_nut_1', 'manifold_nut_6']) {
      properly(game, { type: 'bolt.fit', bolt });
      properly(game, { type: 'bolt.turn', bolt, to: 1 });
    }
    rag(game, 'manifold');
  },
  // A new set, opened by a blade to what the book says. The plugs burn themselves clean.
  points_worn(game) {
    const back = takeOff(game, 'points');
    work(game, { type: 'part.fit', slot: 'points', grade: 'original' }, { type: 'part.adjust', slot: 'points', to: 0.4 }, ...back);
  },
  vacuum_leak(game) {
    renew(game, 'vac_pipe');
  },
  hanger_broken(game) {
    for (const slot of four('hanger', 3)) renew(game, slot);
  },
  hose_begun(game) {
    renew(game, 'hose_bottom');
    fill(game, 'coolant');
    rag(game, 'hose_bottom', 'pump', 'block', 'gearbox', 'sump');
  },
  boot_roller(game) {
    clear(game);
  },
  tins_tied(game) {
    clear(game);
  },
  loose_tin(game) {
    const { spec, car: { bolts, parts } } = machine(game);
    for (const { slot } of spec.tins) {
      if (parts[slot]!.damage > 0.3) renew(game, slot);
      for (const bolt of Object.keys(bolts).filter((id) => spec.bolts[id]!.holds.includes(slot) && bolts[id]!.turn < 1)) {
        properly(game, { type: 'bolt.turn', bolt, to: 1 });
      }
    }
  },
  tool_left(game) {
    clear(game);
  },
  tappet_loose(game) {
    const slot = worst(game, four('tappet', 8), 'adjust');
    properly(game, { type: 'part.adjust', slot, to: 0.3 });
    properly(game, { type: 'bolt.turn', bolt: `${slot}_nut`, to: 1 });
  },
};

for (const cause of CAUSES) {
  test(`${cause}: the proper repair takes all its signs away, and they stay away`, () => {
    for (const seed of [1, 2]) {
      const game = arrive(seed);
      game.dispatch({ type: 'car.break', car: 'car', cause });
      // Somebody who comes at once. Others drive on until there is more to repair than this.
      live(game, 'hayri', 2);
      REPAIRS[cause]!(game);
      for (const [, what, shows] of SIGNS[cause]!) assert.ok(!shows(three(machine(game))), `car ${seed} still ${what}`);
      const troubles = live(game, 'bayram', 14);
      assert.deepEqual(troubles, [], `car ${seed}`);
      for (const [, what, shows] of SIGNS[cause]!) assert.ok(!shows(three(machine(game))), `two weeks later car ${seed} ${what}`);
    }
  });
}

test('the idle screw hides a leak in the vacuum pipe, and is wrong as soon as somebody mends the pipe', () => {
  const game = arrive(1);
  game.dispatch({ type: 'car.break', car: 'car', cause: 'vacuum_leak' });
  const idles = () => see(hotIdle(machine(game)), { kind: 'listen', from: 'front' }).mood;
  const fast = idles().rpm;
  const was = machine(game).car.parts['carb']!.adjust;
  // Turned out until it idles as it should.
  let screw = was;
  for (; screw > 0.3 && idles().rpm > 830; screw -= 0.02) properly(game, { type: 'part.adjust', slot: 'carb', to: screw });
  const hidden = idles();
  assert.ok(fast > 890 && hidden.runs && hidden.rpm < 840, `${fast}, then ${hidden.rpm}`);
  renew(game, 'vac_pipe');
  const mended = idles();
  assert.ok(mended.rpm < hidden.rpm - 40 && mended.rpm < 770, `mended it idles at ${mended.rpm}`);
  properly(game, { type: 'part.adjust', slot: 'carb', to: was });
  assert.ok(idles().rpm > mended.rpm + 60, 'with the screw where it was all is well');
});

test('a turn of the distributor helps burnt points a little, new points help for good', () => {
  const [turnedOnly, mended] = [arrive(1), arrive(1)];
  const pulls = (game: Game) => strength(hotIdle(machine(game)));
  for (const game of [turnedOnly, mended]) game.dispatch({ type: 'car.break', car: 'car', cause: 'points_worn' });
  const worn = pulls(turnedOnly);
  properly(turnedOnly, { type: 'part.adjust', slot: 'dist_body', to: -8 });
  REPAIRS['points_worn']!(mended);
  const [little, good] = [pulls(turnedOnly), pulls(mended)];
  assert.ok(little > worn + 0.03 && good > little + 0.05, `${worn}, turned ${little}, mended ${good}`);
  // Whoever does both hears it rattle uphill, and has to turn it back.
  properly(mended, { type: 'part.adjust', slot: 'dist_body', to: -8 });
  assert.ok(signals(hotIdle(machine(mended))).engine.spark < -5);
});

test('a belt that is only tightened is quiet as well, but it still looks old', () => {
  const game = arrive(1);
  game.dispatch({ type: 'car.break', car: 'car', cause: 'belt_slack' });
  tighten(game, RIGHT);
  const { blip } = see(machine(game), { kind: 'rev' });
  assert.ok(!blip.some(({ kind }) => kind === 'squeal'));
  assert.ok(see(machine(game), { kind: 'look', slot: 'belt' }).signs.some(({ sign }) => sign === 'glazed'));
});

test('"it wasn\'t doing that before you": the loud noise hides the quiet one', () => {
  for (const seed of [1, 2, 3]) {
    const game = arrive(seed);
    for (const cause of ['belt_slack', 'pump_bearing']) game.dispatch({ type: 'car.break', car: 'car', cause });
    const kinds = () => {
      const run = coldIdle(machine(game));
      hold(run, 2500, 2);
      return byEar(run, signals(run), 'front').map(({ kind }) => kind);
    };
    assert.deepEqual(kinds(), ['squeal'], `car ${seed} before`);
    REPAIRS['belt_slack']!(game);
    assert.deepEqual(kinds(), ['growl'], `car ${seed} after`);
  }
});

test('a new plug has nothing on it of what was baked onto the old one', () => {
  const game = arrive(1);
  const back = takeOff(game, 'plug_1');
  const plug = machine(game).car.parts['plug_1']!;
  Object.assign(plug, { baked: 0.8, soft: 5 });
  work(game, { type: 'part.fit', slot: 'plug_1', grade: 'original' }, ...back);
  assert.ok(!('baked' in plug) && !('soft' in plug), JSON.stringify(plug));
});

test('what has been carried off isn\'t there any more, and only another one goes into its place', () => {
  const game = arrive(1);
  const back = takeOff(game, 'coil');
  work(game, { type: 'part.take', slot: 'coil' });
  const tries = (act: Act): string | undefined => {
    game.drain();
    game.dispatch({ ...act, car: 'car', by: 'me' });
    return game.drain().flatMap((event) => (event.type === 'act.blocked' ? [event.why] : []))[0];
  };
  for (const act of [{ type: 'part.on', slot: 'coil' }, { type: 'part.take', slot: 'coil' }, { type: 'part.clean', slot: 'coil', care: 1 }] satisfies Act[]) assert.equal(tries(act), 'none', act.type);
  const seen = see(machine(game), { kind: 'look', slot: 'coil' });
  assert.ok(seen.test === 'look' && !seen.fitted && seen.signs.length === 0);
  work(game, { type: 'part.fit', slot: 'coil', grade: 'original' }, ...back);
  assert.ok(machine(game).car.parts['coil']!.away === undefined);
});
