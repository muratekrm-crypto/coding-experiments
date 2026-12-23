/**
 * The other half of a cause: the repair docs/design/faults.md calls the proper one, done through the
 * same commands as everything else, takes every sign away again. Nothing has to be told that it is
 * mended.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { signals } from '../../src/sim/index.ts';
import type { Act, Game, RegionId, SlotId } from '../../src/sim/index.ts';
import { byEar } from '../../src/sim/car/observe/ears.ts';
import { hold } from '../../src/sim/car/observe/trials.ts';
import { CAUSES } from '../../tools/sim/fair.ts';
import { fill, manage, renew, takeOff, tighten, work } from '../../tools/sim/hands.ts';
import { arrive, coldIdle, live, machine } from '../../tools/sim/lab.ts';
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
  plug_fouled(game) {
    const slot = worst(game, four('plug'), 'dirt');
    const back = takeOff(game, slot);
    work(game, { type: 'part.clean', slot, care: 1 }, { type: 'part.adjust', slot, to: 0.7 }, { type: 'part.on', slot }, ...back);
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
