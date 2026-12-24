/**
 * Chains 1, 2 and 6 of docs/design/faults.md. Somebody does the obvious thing, the owner drives, and
 * the car breaks somewhere else. Nobody tells it to: every link is wear, pressure, heat or water.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { observe, signals } from '../../src/sim/index.ts';
import type { Game, Trouble, Weather } from '../../src/sim/index.ts';
import { cruise } from '../../src/sim/car/machine/index.ts';
import { fill, renew, tighten, work } from '../../tools/sim/hands.ts';
import { arrive, coldIdle, DRY, live, machine, RAIN } from '../../tools/sim/lab.ts';

const SEEDS = [1, 2, 3, 4, 5];

/** The taxi, because it gets everywhere first. */
function afterwards(cause: string, seed: number, job: (game: Game) => void, days: number, weather: readonly Weather[] = DRY): { game: Game; troubles: Trouble[] } {
  const game = arrive(seed);
  game.dispatch({ type: 'car.break', car: 'car', cause });
  job(game);
  return { game, troubles: live(game, 'fikret', days, weather) };
}

/** When something first happened, or never. */
const first = (troubles: readonly Trouble[], type: Trouble['what']['type']): number => {
  const found = troubles.findIndex(({ what }) => what.type === type);
  return found < 0 ? Infinity : found;
};

const slotOf = (what: Trouble['what'] | undefined): string => (what !== undefined && 'slot' in what ? what.slot : '');

test('chain 1: belt too tight, pump bearing, belt thrown, boiled, head gasket', () => {
  let cooked = 0;
  for (const seed of SEEDS) {
    const { game, troubles } = afterwards('belt_slack', seed, (one) => tighten(one, 6), 21);
    const [thrown, boiled, blown] = [first(troubles, 'belt.thrown'), first(troubles, 'engine.boiled'), first(troubles, 'gasket.blown')];
    assert.ok(machine(game).car.parts['water_pump']!.damage > 0.9, `seed ${seed}: the bearing held`);
    assert.ok(thrown < boiled && boiled < Infinity, `seed ${seed}: ${troubles.map(({ what }) => what.type).join(', ')}`);
    assert.ok(troubles[thrown]!.day > 4, `seed ${seed}: a bearing doesn't go in ${troubles[thrown]!.day} days`);
    if (blown < Infinity) {
      cooked++;
      assert.ok(boiled < blown, `seed ${seed}: the gasket went before it boiled`);
    }
  }
  // Whoever happens to be in town when the belt goes, or stops at the first steam, gets away with a tow.
  assert.ok(cooked * 3 >= SEEDS.length, `only ${cooked} of ${SEEDS.length} cooked the head gasket`);
});

test('chain 1 stays away when the belt gives a finger\'s breadth', () => {
  for (const seed of SEEDS) {
    const { game, troubles } = afterwards('belt_slack', seed, (one) => tighten(one, 11), 21);
    assert.deepEqual(troubles, [], `seed ${seed}`);
    assert.ok(machine(game).car.parts['water_pump']!.damage < 0.05, `seed ${seed}`);
  }
});

test('a tight belt warns: it whines, and later the bearing growls', () => {
  const game = arrive(1);
  game.dispatch({ type: 'car.break', car: 'car', cause: 'belt_slack' });
  tighten(game, 6);
  const heard = (kind: string) => {
    const seen = observe(coldIdle(machine(game)), { kind: 'rev' });
    return seen.test === 'rev' ? Math.max(0, ...seen.high.filter((one) => one.kind === kind).map(({ loud }) => loud)) : 0;
  };
  assert.ok(heard('whine') > 0.15 && heard('growl') < 0.05);
  live(game, 'fikret', 7);
  assert.ok(heard('growl') > 0.15, `${heard('growl')}`);
});

test('chain 2: new cap on old hoses, the oldest one bursts', () => {
  for (const seed of SEEDS) {
    const { game, troubles } = afterwards('cap_weak', seed, (one) => renew(one, 'rad_cap'), 10);
    const burst = first(troubles, 'hose.burst');
    assert.ok(burst < Infinity, `seed ${seed}: ${JSON.stringify(troubles)}`);
    const { parts } = machine(game).car;
    const oldest = ['hose_top', 'hose_bottom', 'hose_heater'].reduce((a, b) => (parts[b]!.wear > parts[a]!.wear ? b : a));
    assert.equal(slotOf(troubles[burst]!.what), oldest);
    assert.ok(first(troubles, 'engine.boiled') > burst && first(troubles, 'gasket.blown') < Infinity, `seed ${seed}`);
  }
});

test('chain 2 stays away when somebody squeezed the hoses first', () => {
  for (const seed of SEEDS) {
    const { troubles } = afterwards('cap_weak', seed, (game) => {
      for (const slot of ['hose_top', 'hose_bottom', 'hose_heater']) {
        const seen = observe(machine(game), { kind: 'squeeze', slot });
        if (seen.test === 'squeeze' && seen.perished > 0.75) renew(game, slot);
      }
      renew(game, 'rad_cap');
      fill(game, 'coolant');
    }, 10);
    assert.deepEqual(troubles, [], `seed ${seed}`);
  }
});

/** The lead with the crack, as somebody finds it who looks at sparks in the dark. */
function cracked(game: Game): string {
  const seen = observe(machine(game), { kind: 'mist' });
  assert.ok(seen.test === 'mist' && seen.sparks.length === 1);
  return seen.sparks[0]!.slot;
}

const tape = (game: Game) => work(game, { type: 'patch.put', slot: cracked(game), material: 'tape', care: 0.9 });

test('chain 6: taped lead, first rain, dead cylinder, raw fuel, hot exhaust', () => {
  for (const seed of SEEDS) {
    let lead = '';
    const patched = afterwards('lead_cracked', seed, (game) => { lead = cracked(game); tape(game); }, 3, RAIN);
    const [gone, dead] = [first(patched.troubles, 'patch.failed'), first(patched.troubles, 'cylinder.dead')];
    assert.ok(gone < dead && dead < Infinity, `seed ${seed}: ${JSON.stringify(patched.troubles)}`);
    const { what, day, rain } = patched.troubles[gone]!;
    assert.deepEqual([slotOf(what), what.type === 'patch.failed' && what.why, day, rain], [lead, 'water', 3, true]);

    // The same wet road with this car and with one that got a new lead.
    const mended = afterwards('lead_cracked', seed, (game) => renew(game, cracked(game)), 3, RAIN);
    assert.deepEqual(mended.troubles, [], `seed ${seed}`);
    const [bad, good] = [patched, mended].map(({ game }) => {
      game.dispatch({ type: 'car.world', car: 'car', rain: 0.8 });
      const run = coldIdle(machine(game));
      for (let i = 0; i < 30; i++) cruise(run, 30, 80 / 3.6, 0, 0.4);
      return { exhaust: run.car.heat.exhaust, raw: run.live.mean.raw, black: signals(run).smoke.black, silencer: run.car.parts['silencer']!.damage };
    });
    assert.ok(bad!.raw > 5 * good!.raw + 2000, `seed ${seed}: ${bad!.raw} W of raw fuel against ${good!.raw} W`);
    assert.ok(bad!.exhaust > good!.exhaust + 40, `seed ${seed}: exhaust at ${bad!.exhaust} °C against ${good!.exhaust} °C`);
    assert.ok(bad!.silencer > good!.silencer, `seed ${seed}`);
  }
});

test('chain 6 waits as long as it is dry', () => {
  for (const seed of SEEDS) assert.deepEqual(afterwards('lead_cracked', seed, tape, 14).troubles, [], `seed ${seed}`);
});
