/** Every fault tempts: three ways out of each, and none that is best for everybody. The table is in docs/sim.md. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CauseId } from '../../src/sim/index.ts';
import { signals } from '../../src/sim/index.ts';
import { coldIdle, hotIdle } from '../../tools/sim/lab.ts';
import { arrive, heldWith, LONG, machine, priceOf, reason, seedsWith, STYLES, WAYS } from '../../tools/sim/ways.ts';

const CAUSES = Object.keys(WAYS) as CauseId[];
/** Whoever finds these has mended them. What tempts here is what one says about it, and what one writes on the bill. */
const FOUND = ['boot_roller', 'tool_left'];
/** The first car that has nothing the matter with it but this. */
const plain = (cause: CauseId): number => (cause === 'plug_fouled' ? seedsWith(cause, false, 1)[0]! : 1);

test('the proper way costs more, or takes longer, than some other', () => {
  for (const cause of CAUSES) {
    const [proper, cheap, quick] = STYLES.map((style) => priceOf(cause, style, 1));
    const best = [cheap!, quick!].every((other) => proper!.lira <= other.lira && proper!.minutes <= other.minutes + 1);
    assert.equal(best, FOUND.includes(cause), `${cause}: ${JSON.stringify([proper, cheap, quick])}`);
  }
});

test('the quick way comes back within two months of driving a taxi, and says so', () => {
  for (const cause of CAUSES) {
    const { days, bye } = heldWith(cause, 'quick', 'fikret', 1);
    assert.ok(days < 60 && bye !== null, `${cause}: ${days} days, ${bye}`);
  }
});

test('the cheap way is right for somebody who only drives to the bakery', () => {
  for (const cause of CAUSES) {
    const [cheap, quick] = [heldWith(cause, 'cheap', 'hayri', plain(cause)), heldWith(cause, 'quick', 'hayri', plain(cause))];
    assert.ok(cheap.days >= 5, `${cause}: ${JSON.stringify(cheap)}`);
    assert.ok(cheap.days >= quick.days || priceOf(cause, 'quick', 1).minutes <= priceOf(cause, 'cheap', 1).minutes, `${cause}: ${JSON.stringify([cheap, quick])}`);
  }
});

test('the proper way holds, whoever drives', () => {
  for (const cause of CAUSES) {
    for (const owner of ['hayri', 'fikret'] as const) {
      const { days, bye } = heldWith(cause, 'proper', owner, 1);
      assert.ok(days >= (owner === 'hayri' ? LONG : 40), `${cause} with ${owner}: ${days} days, ${bye}`);
    }
  }
});

test('half the fouled plugs have a reason, and it shows before the plug is brushed', () => {
  const seeds = Array.from({ length: 24 }, (_, i) => i + 1);
  const why = seeds.map((seed) => reason(machine(arrive(seed, 'plug_fouled'))));
  const some = why.filter((one) => one !== null).length;
  assert.ok(some >= 8 && some <= 16, `${some} of 24`);
  assert.ok(new Set(why).size >= 3, 'the choke, a guide, and nothing at all');

  const [cold, hot] = [coldIdle, hotIdle].map((idle) => (seed: number) => signals(idle(machine(arrive(seed, 'plug_fouled')))).smoke);
  const [none] = seedsWith('plug_fouled', false, 1);
  const choke = seeds[why.indexOf('choke_cable')]!;
  const guide = seeds[why.findIndex((one) => one !== null && one !== 'choke_cable')]!;
  assert.ok(hot!(choke).black > hot!(none!).black + 0.2, `${hot!(choke).black} against ${hot!(none!).black}`);
  for (const smoke of [cold!, hot!]) assert.ok(smoke(guide).blue > smoke(none!).blue + 0.2, `${smoke(guide).blue} against ${smoke(none!).blue}`);
});

test('a brushed plug lasts as long as nobody oils or chokes it again', () => {
  for (const [has, holds] of [[false, true], [true, false]] as const) {
    for (const seed of seedsWith('plug_fouled', has, 2)) {
      const { days, bye } = heldWith('plug_fouled', 'cheap', 'bayram', seed);
      assert.equal(days > 21, holds, `seed ${seed}, ${has ? 'with' : 'without'} a reason: ${days} days, ${bye}`);
      assert.ok(heldWith('plug_fouled', 'proper', 'bayram', seed).days >= 60, `seed ${seed}`);
    }
  }
});
