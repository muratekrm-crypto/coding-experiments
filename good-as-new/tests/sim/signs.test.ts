/**
 * Every sign that docs/design/faults.md lists for the causes there are has to come out of the machine by
 * itself, and a healthy car of the same age, with the same owner, must not show it.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { cars } from '../../src/content/cars/index.ts';
import { splash } from '../../src/sim/car/acts.ts';
import { wait } from '../../src/sim/car/machine/index.ts';
import { arrive, bring, hotIdle, live, machine } from '../../tools/sim/lab.ts';
import { see, SIGNS, three } from './signs.ts';
import type { Car } from './signs.ts';

/** Whoever drives it, and whatever they have made of it since. */
const OWNERS: readonly [seed: number, driver: string, days: number][] = [[11, 'hayri', 12], [12, 'fikret', 2], [13, 'bayram', 3]];

const carOf = (cause: string | null, [seed, driver, days]: (typeof OWNERS)[number]): Car => three(bring(cause, seed, driver, days));

test('the table covers all causes, each with at least three senses', () => {
  assert.deepEqual(Object.keys(SIGNS).sort(), Object.keys(cars.causes).sort());
  for (const [cause, list] of Object.entries(SIGNS)) {
    assert.ok(new Set(list.map(([sense]) => sense)).size >= 3, `${cause} speaks to fewer than three senses`);
  }
});

for (const [cause, list] of Object.entries(SIGNS)) {
  test(`${cause} shows all its signs, and a healthy car none of them`, () => {
    const wrong: string[] = [];
    for (const owner of OWNERS) {
      for (const [, what, shows] of list) {
        if (!shows(carOf(cause, owner))) wrong.push(`${owner[1]}'s car never ${what}`);
        if (shows(carOf(null, owner))) wrong.push(`${owner[1]}'s healthy car also ${what}`);
      }
    }
    assert.deepEqual(wrong, []);
  });
}

test('a clamp that fails works again after a twist, and the lights never went out', () => {
  let failed = 0;
  let clicked = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const run = bring('clamp_dirty', seed, 'hayri', 0);
    const slot = run.car.parts['clamp_pos']!.dirt > 0.5 ? 'clamp_pos' : 'clamp_neg';
    const { before, after } = see(run, { kind: 'twist', slot });
    if (before.starts) continue;
    failed++;
    assert.ok(after.starts, `seed ${seed} doesn't start after a twist`);
    if (before.clicks < 2.2) continue;
    clicked++;
    Object.assign(run.live.controls, { key: 'on', lights: true });
    wait(run, 1);
    assert.ok(run.live.volts > 11, `seed ${seed} has lights of ${run.live.volts} V`);
  }
  assert.ok(failed >= 3, `only ${failed} of 12 furred clamps failed at once`);
  assert.ok(clicked >= 2 && clicked < failed, `${clicked} of ${failed} clicked, the others should have said nothing`);
});

test('water that boils over dries as a white crust round the filler', () => {
  const crust = (cause: string | null) => {
    const game = arrive(21);
    if (cause !== null) game.dispatch({ type: 'car.break', car: 'car', cause });
    live(game, 'fikret', 5);
    return machine(game).car.grime['filler']!.crust;
  };
  assert.ok(crust('cap_weak') > 0.3);
  assert.ok(crust(null) < 0.02);
});

test('a belt that goes round throws off what was poured over it, but not the rain', () => {
  const wetAfter = (seconds: number, rain = 0, runs = true): number => {
    const stands = bring('belt_slack', 11, 'hayri', 0);
    const run = runs ? hotIdle(stands) : stands;
    run.live.world.rain = rain;
    splash(run, 'belt', 0.4);
    wait(run, seconds);
    return run.car.grime['belt']!.wet;
  };
  // Long enough to hear that it screams in bursts now, and that they draw together again.
  assert.ok(wetAfter(8) > 0.15 && wetAfter(8) < 0.3, `${wetAfter(8)} after 8 s`);
  assert.ok(wetAfter(40) < 0.05, `${wetAfter(40)} after 40 s`);
  assert.ok(wetAfter(40, 0, false) > 0.35, `${wetAfter(40, 0, false)} on a belt that stands`);
  assert.ok(wetAfter(120, 0.8) > 0.05, `${wetAfter(120, 0.8)} in the rain`);
});

test('water from a split hose dries as a white crust beside it', () => {
  for (const [seed, driver, days] of OWNERS) {
    const { grime } = bring('hose_split', seed, driver, days).car;
    assert.ok(['hose_top', 'hose_bottom', 'bulkhead'].some((region) => grime[region]!.crust > 0.1), `${driver}'s car`);
  }
});

test('the machine has never heard of any cause', () => {
  const root = new URL('../../src/', import.meta.url);
  const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((file) => /^(sim|content).*\.ts$/.test(file) && !file.endsWith('causes.ts'));
  assert.ok(files.length > 30);
  const told = files.flatMap((file) => {
    const text = readFileSync(new URL(file, root), 'utf8');
    return Object.keys(cars.causes).filter((cause) => text.includes(cause)).map((cause) => `${file} knows ${cause}`);
  });
  assert.deepEqual(told, []);
});
