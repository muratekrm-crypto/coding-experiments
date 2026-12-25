import assert from 'node:assert/strict';
import { test } from 'node:test';
import { meets, type Condition } from './content.ts';
import { FEEL } from './data/feel.ts';
import { Game } from './game.ts';
import { comes } from './goals.ts';
import type { GameState } from './state.ts';
import { only, record, scene, shove, stepUntil } from './testing.ts';

test('the next goal: how far, and what waits there', () => {
  const game = Game.start(1);
  const at = (best: number) => {
    game.tamper((s) => (s.best = best));
    return game.goal;
  };
  assert.deepEqual([at(10)!.milestone.at, at(10)!.kinds, at(10)!.share], [12, ['student'], 10 / 12]);
  const third = at(16)!;
  assert.deepEqual([third.milestone.at, third.kinds, third.parts, third.endsAct], [21, ['sleeper'], ['second-hand'], false]);
  assert.equal(third.share, 0);
  assert.ok(at(19)!.share > 0.5 && at(20)!.share < 1);
  assert.equal(at(99)!.endsAct, true);
  assert.equal(at(100), null);
  let last = 0;
  for (let best = 0; best < 100; best++) {
    const goal = at(best)!;
    assert.ok(goal.milestone.at >= last && goal.milestone.at > best && goal.share >= 0 && goal.share < 1);
    last = goal.milestone.at;
  }
});

test('what is waited for: every kind of condition', () => {
  const s = structuredClone(scene().state) as GameState;
  Object.assign(s, { best: 20, parts: { sill: 1 } });
  Object.assign(s.stats, { trips: 3, bursts: 1, earned: 500, longestStreak: 4 });
  const met: Condition[] = [{}, { best: 20 }, { trips: 3 }, { bursts: 1 }, { earned: 500 }, { streak: 4 }, { part: 'sill' }, { act: 'stop' }, { best: 5, trips: 1 }];
  const open: Condition[] = [{ best: 21 }, { trips: 4 }, { bursts: 2 }, { earned: 501 }, { streak: 5 }, { part: 'weld' }, { act: 'dough' }, { best: 5, trips: 9 }];
  assert.ok(meets(s, undefined) && met.every((c) => meets(s, c)));
  assert.deepEqual(open.filter((c) => meets(s, c)), []);
});

test('the last goal is told once, and the game goes on', () => {
  const game = scene({ aboard: { regular: 3 }, line: ['regular', 'regular', 'regular', 'regular'] });
  game.tamper((s) => (s.best = 100));
  const events = record(game);
  for (let i = 0; i < 3; i++) {
    shove(game);
    game.do({ type: 'pullAway' });
    stepUntil(game, () => game.bus.phase === 'board');
  }
  assert.deepEqual(only(events, 'actDone').map((e) => e.act), ['stop']);
  assert.equal(game.bus.place, 3);
});

test('records and milestones are told once, as they are reached, and a burst does not take them back', () => {
  const game = scene({ aboard: { regular: 10 }, line: ['regular', 'regular', 'regular', 'regular', 'regular'] });
  const events = record(game);
  shove(game);
  shove(game);
  assert.deepEqual(only(events, 'record').map((e) => e.people), [11, 12]);
  assert.deepEqual(only(events, 'milestone').map((e) => e.id), ['corner']);
  game.tamper((s) => (s.bus.riders[0]!.load = 90));
  stepUntil(game, () => game.bus.phase === 'burst');
  assert.equal(game.state.best, 12);
  stepUntil(game, () => game.bus.phase === 'board');
  events.length = 0;
  while (game.live().people < 12) shove(game);
  assert.equal(only(events, 'record').length + only(events, 'milestone').length, 0);
  shove(game);
  assert.deepEqual(only(events, 'record').map((e) => e.people), [13]);
  assert.equal(only(events, 'milestone').length, 0);
});

test('the hundredth splits the seams: the shocks are gone, and there is more room for good', () => {
  const game = scene({ aboard: { regular: 98 }, line: ['regular', 'regular', 'regular', 'regular'] });
  game.tamper((s, w) => {
    for (const p of s.bus.riders) p.load = 0.05;
    w.touch();
  });
  shove(game);
  const [room, best] = [game.live().sheet.room, game.state.best];
  assert.equal(best, 99);
  shove(game);
  assert.equal(game.state.best, 100);
  assert.ok(game.live().sheet.room > room * 1.1);
  assert.deepEqual(Object.values(game.bus.shock).filter((x) => x > 0), []);
  const again = Game.load(game.save());
  assert.ok(again.ok && again.game.live().sheet.room === game.live().sheet.room);
});

test('the log of what was new: in order, with its time, nothing twice', () => {
  const game = Game.start(1);
  const told: string[] = [];
  game.events.on('news', (e) => told.push(`${e.what} ${e.id}`));
  for (let i = 0; i < 3; i++) {
    for (let n = 0; n < 11; n++) shove(game);
    game.do({ type: 'pullAway' });
    stepUntil(game, () => game.bus.phase === 'board');
    for (const o of game.wall.offers) game.do({ type: 'buy', part: o.part.id });
  }
  const { news } = game.state;
  assert.deepEqual(news.map((n) => `${n.what} ${n.id}`), told);
  assert.equal(new Set(told).size, told.length);
  assert.deepEqual(told.slice(0, 3), ['first shove', 'milestone corner', 'first fares']);
  assert.ok(told.includes('kind student') && told.some((x) => x.startsWith('part ')));
  assert.ok(news.every((n, i) => n.at >= (news[i - 1]?.at ?? 0)));
});

test('nobody goes without news for long: what waits a little further on comes to meet them, what is far away does not', () => {
  const { after, reach } = FEEL.early;
  const game = scene();
  const within = (quiet: number, at: number): boolean => {
    let yes = false;
    game.tamper((s, w) => {
      Object.assign(s, { best: 100, time: 5000, news: [{ at: 5000 - quiet, what: 'part', id: 'sill' }] });
      yes = comes(w, at);
    });
    return yes;
  };
  assert.deepEqual([within(0, 100), within(0, 101), within(after - 1, 101)], [true, false, false]);
  assert.deepEqual([within(after + 1, 101), within(after + 1, 100 * reach), within(after + 1, 100 * reach + 1)], [true, true, false]);
});
