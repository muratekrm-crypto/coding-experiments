import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Game } from '../game.ts';
import { bookWith, record } from '../testing.ts';
import { play } from './player.ts';
import { SteadyHand, type Habits } from './steady.ts';

const HUNDRED = { until: (g: { state: { best: number } }) => g.state.best >= 100, most: 4 * 3600 };
const EXPERT: Partial<Habits> = { late: 0.03, uneven: 0.035, rest: 0.12, startled: 0.35, easy: 0.8, nerve: 0.85 };
/** Shoves as fast as the hand can go, whatever the breath does. */
const MASHER: Partial<Habits> = { late: 0, uneven: 9, rest: 0.1, startled: 0.4, easy: 99, nerve: 0.8 };
/** Shoves until it bursts, every time. */
const BLIND: Partial<Habits> = { ...MASHER, rest: 0.4, startled: 9, nerve: 9 };

// How long all sorts of players need is for the bots to say: tools/bots.
test('the example player gets from 10 to 100 people in about the time that the design gives', () => {
  for (const seed of [1, 2, 3]) {
    const game = Game.start(seed);
    const shoves: number[] = [];
    let n = 0;
    game.watch((e) => {
      if (e.type === 'shoved') n++;
      if (e.type === 'paid' || e.type === 'burst') [n] = [0, shoves.push(n)];
    });
    const played = play(game, new SteadyHand(seed), HUNDRED);
    assert.ok(played.done, `only ${game.state.best}`);
    assert.equal(played.refused, 0);
    assert.ok(played.seconds > 15 * 60 && played.seconds < 45 * 60, `${played.seconds / 60} min`);

    const usual = shoves.sort((a, b) => a - b)[shoves.length >> 1]!;
    assert.ok(usual >= 12 && usual <= 25, `${usual} shoves in a trip`);
    const at = [0, ...game.state.news.filter((x) => x.what !== 'first').map((x) => x.at)];
    const gap = Math.max(...at.map((t, i) => t - (at[i - 1] ?? 0)));
    assert.ok(gap < 8 * 60, `nothing new for ${gap / 60} min`);
  }
});

test('timing and nerve pay, on a small bus and on a large one', () => {
  class NoShopping extends SteadyHand {
    protected override choose(): null {
      return null;
    }
  }
  // Three evenings: what goes on at the stops is worth more on one than on another.
  const income = (habits: Partial<Habits>, parts: Record<string, number>): number => [5, 6, 7].reduce((sum, seed) => {
    // Act I goes on for as long as it takes.
    const game = Game.start(seed, bookWith({}));
    game.tamper((s) => ([s.parts, s.best] = [parts, 200]));
    play(game, new NoShopping(seed, habits), { most: 1500 });
    return sum + game.state.stats.earned;
  }, 0);
  const buses: Record<string, number>[] = [
    {}, { weld: 4, benches: 1, 'second-hand': 1 }, { weld: 9, benches: 1, 'second-hand': 1, 'wide-door': 1, plunger: 1, accordion: 1 },
  ];
  for (const parts of buses) {
    const expert = income(EXPERT, parts);
    assert.ok(income({}, parts) < expert, 'the average');
    assert.ok(income(MASHER, parts) < expert * 0.8, 'fast and deaf');
    assert.ok(income(BLIND, parts) < expert * 0.5, 'bursts every time');
    assert.ok(income({ ...EXPERT, nerve: 0.4 }, parts) < expert * 0.7, 'leaves early');
  }
});

test('the same start and the same commands give the same game, to the last digit', () => {
  const run = (seed: number, hand: number) => {
    const game = Game.start(seed);
    const events = record(game);
    play(game, new SteadyHand(hand, { nerve: 1 }), { most: 500, dt: 1 / 45 });
    return { events, save: game.save() };
  };
  const once = run(8, 1);
  assert.deepEqual(run(8, 1), once);
  assert.notEqual(run(9, 1).save, once.save);
  assert.notEqual(run(8, 2).save, once.save);
});
