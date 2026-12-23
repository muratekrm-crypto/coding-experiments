import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Rng } from '../engine/rng.ts';
import { REFUSALS, type Command } from './commands.ts';
import type { GameEvent } from './events.ts';
import { BOOK, Game } from './game.ts';
import { faults } from './save/faults.ts';
import { record } from './testing.ts';

/** Any command at any time, sensible or not. */
function anything(r: Rng, game: Game): Command {
  const { bus, wall } = game;
  const openings = [...game.live().openings, 'chimney', '__proto__'];
  const people = [undefined, ...bus.queue.map((p) => p.id), -1, 0.5, NaN];
  const forms: [number, () => object][] = [
    [12, () => ({ type: 'beginShove' })],
    [3, () => ({ type: 'beginShove', person: r.pick(people), opening: r.pick([undefined, ...openings]) })],
    [12, () => ({ type: 'endShove' })],
    [1, () => ({ type: 'aim', opening: r.pick([null, ...openings]) })],
    [0.5, () => ({ type: 'pullAway' })],
    [1, () => ({ type: 'buy', part: r.pick([...wall.offers.map((o) => o.part.id), ...BOOK.parts.keys(), 'constructor']) })],
    [0.5, () => ({ type: 'use', part: r.pick(['megaphone', 'tea', 'hasOwnProperty', bus.trip.mood ?? '']) })],
    [0.3, () => ({ type: 'rush' })],
    [0.1, () => ({ type: 'assist', window: r.pick([1, 1.5, 2, 0, NaN, 9]) })],
    [0.2, () => ({ type: r.pick(['knead', 'toString', '']) })],
  ];
  return r.weighted(forms, ([n]) => n)[1]() as Command;
}

test('100,000 steps of random commands: never an impossible state, and what was reached stays reached', () => {
  let steps = 0;
  const seen = new Set<string>();
  for (let round = 0; round < 10; round++) {
    const r = new Rng(round);
    const game = Game.start(round);
    const events = record(game);
    game.tamper((s) => ([s.money, s.best] = [round * 5000, 9 + round * 9]));
    let { best } = game.state;
    let met = 0;
    let news = 0;
    let earned = 0;
    let overdue = 0;
    let goal = game.goal!.milestone.at;
    let phase = game.state.breath.bar + game.state.breath.phase;
    for (let i = 0; i < 10_000; i++, steps++) {
      if (r.chance(0.3)) {
        const c = anything(r, game);
        const { money } = game.state;
        const before = JSON.stringify(game.state);
        const no = game.do(c);
        assert.ok(no === null || (REFUSALS.includes(no) && JSON.stringify(game.state) === before), `${JSON.stringify(c)}: ${no}`);
        if (c.type !== 'buy' && c.type !== 'pullAway') assert.equal(game.state.money, money);
      }
      game.step(r.pick([1 / 60, 1 / 30, 1 / 144, 0.05]));
      const { state } = game;
      game.tamper((_s, w) => {
        const wrong = faults(w);
        assert.deepEqual(wrong, [], `round ${round}, step ${i}: ${wrong.join()}`);
      });
      assert.ok(state.best >= best && state.met.length >= met && state.news.length >= news && state.stats.earned >= earned);
      const now = state.breath.bar + state.breath.phase;
      assert.ok(now > phase && now - phase < 0.3);
      const next = game.goal?.milestone.at ?? Infinity;
      assert.ok(next >= goal);
      overdue = game.strain() >= 1 && state.bus.scream === null && state.bus.phase === 'board' ? overdue + 1 : 0;
      assert.ok(overdue < 2, 'full strain screams at once');
      [best, met, news, earned, goal, phase] = [state.best, state.met.length, state.news.length, state.stats.earned, next, now];
    }
    for (const e of events) seen.add(e.type);
  }
  assert.equal(steps, 100_000);
  const everything: GameEvent['type'][] = [
    'took', 'aimed', 'putBack', 'shoved', 'joined', 'walkedOn', 'cue', 'scream', 'spilled', 'rescued', 'burst', 'phase', 'paid', 'stop', 'hung', 'bought', 'record',
    'milestone', 'news', 'save', 'mood', 'antic', 'moodOver',
  ];
  assert.deepEqual(everything.filter((type) => !seen.has(type)), [], 'all of it has happened');
});
