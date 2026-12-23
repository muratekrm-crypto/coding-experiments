import assert from 'node:assert/strict';
import { test } from 'node:test';
import { planWalkOns } from './boarding.ts';
import { heads, join, MOST_PARTIES, room } from './crowd.ts';
import { FEEL } from './data/feel.ts';
import { cramOf, MOST_MONEY } from './fares.ts';
import { BOOK, Game } from './game.ts';
import { refill } from './queue.ts';
import type { Party, Phase } from './state.ts';
import { BEAT, bookWith, DT, only, record, scene, shove, stepUntil } from './testing.ts';

const line = Array.from({ length: 6 }, () => 'regular');

test('the first moment: the door is open, a few sit inside, a queue waits, parts hang on the wall', () => {
  const game = Game.start(9);
  assert.equal(game.bus.phase, 'board');
  assert.ok(game.live().people > 0 && game.live().people < 6);
  assert.ok(game.bus.queue.length >= 3 && game.bus.queue.every((p) => p.kind === 'regular'));
  assert.ok(game.wall.offers.length >= 3 && game.wall.next !== null);
  assert.equal(game.goal!.milestone.at, 12);
});

test('a trip: pull, ride, arrive, board, each as long as the data says', () => {
  const game = scene({ line });
  shove(game);
  const phases: [Phase, number][] = [];
  let since = game.state.time;
  game.events.on('phase', (e) => {
    phases.push([e.phase, game.state.time - since]);
    since = game.state.time;
  });
  game.do({ type: 'pullAway' });
  since = game.state.time;
  stepUntil(game, () => game.bus.phase === 'board');
  assert.deepEqual(phases.map(([p]) => p), ['pull', 'ride', 'arrive', 'board']);
  const { pull, ride, arrive } = FEEL.time;
  for (const [i, long] of [0, pull, ride, arrive].entries()) assert.ok(Math.abs(phases[i]![1] - long) < 2 * DT);
  assert.equal(game.bus.place, 1);
});

test('long steps do not add up to a longer trip', () => {
  const game = scene({ line });
  shove(game);
  game.do({ type: 'pullAway' });
  const t = game.state.time;
  stepUntil(game, () => game.bus.phase === 'board', 60, 0.035);
  const { pull, ride, arrive } = FEEL.time;
  assert.ok(game.state.time - t - (pull + ride + arrive) < 0.035);
});

test('the next stop comes into sight with new people; everybody gets off there and routine people walk on', () => {
  const game = scene({ aboard: { regular: 6 }, line });
  shove(game);
  const old = game.bus.queue.map((p) => p.id);
  const events = record(game);
  game.do({ type: 'pullAway' });
  stepUntil(game, () => game.bus.phase === 'ride');
  assert.equal(only(events, 'stop')[0]!.place, 1);
  assert.ok(game.bus.queue.every((p) => !old.includes(p.id)));
  assert.equal(game.live().people, 7, 'they ride');
  stepUntil(game, () => game.bus.phase === 'arrive');
  assert.equal(game.live().people, 0);
  stepUntil(game, () => game.bus.phase === 'board');
  const walked = only(events, 'walkedOn');
  assert.equal(walked.length, planWalkOns(15, 1));
  assert.equal(game.live().people, walked.length);
  assert.ok(game.bus.riders.every((p) => p.season));
});

test('the cord: not before somebody was shoved in, unless nobody is there', () => {
  const game = Game.start(2);
  assert.equal(game.mayPullAway, false);
  assert.equal(game.do({ type: 'pullAway' }), 'too-empty');
  shove(game);
  assert.equal(game.mayPullAway, true);
  assert.equal(game.do({ type: 'pullAway' }), null);
  assert.equal(game.do({ type: 'pullAway' }), 'not-now');
  // Somebody in the hand goes back in line.
  const busy = scene({ line });
  shove(busy);
  busy.do({ type: 'beginShove' });
  const n = busy.live().people;
  assert.equal(busy.do({ type: 'pullAway' }), null);
  assert.equal(busy.bus.hand, null);
  assert.equal(busy.live().people, n);
});

test('fares: the tighter the more, and the coins of the riders and the tips are the total, to the coin', () => {
  const comfort = 0.4;
  assert.equal(cramOf(0.2, comfort), 1);
  assert.equal(cramOf(0.6, 0.7), 1, 'what walks on by itself is no feat');
  assert.equal(cramOf(1.02, comfort), FEEL.fare.cram);
  assert.equal(cramOf(3, comfort), FEEL.fare.cram);
  for (let f = 0.42; f < 1.02; f += 0.02) assert.ok(cramOf(f, comfort) > cramOf(f - 0.02, comfort));

  const game = scene({ aboard: { student: 5, auntie: 3, cat: 1, musician: 2 }, parts: { 'change-tray': 1, 'tip-jar': 1, weld: 3 }, line });
  for (let i = 0; i < 3; i++) shove(game, BEAT);
  const events = record(game);
  game.do({ type: 'pullAway' });
  const { receipt } = only(events, 'paid')[0]!;
  assert.ok(receipt.tips > 0);
  assert.equal(receipt.total, receipt.tips + receipt.fares.reduce((a, f) => a + f.coins, 0));
  assert.ok(receipt.fares.every((f) => Number.isInteger(f.coins) && f.coins > 0));
  assert.equal(receipt.people, 13);
  assert.equal(game.state.money, receipt.total);
  assert.equal(game.state.stats.earned, receipt.total);
  assert.deepEqual([game.state.stats.carried, game.state.stats.bestTrip, game.state.stats.bestCram], [receipt.people, receipt.total, receipt.cram]);
  assert.ok(receipt.cram > 1 && receipt.grade === FEEL.fare.grades.filter((g) => receipt.cram >= g).length);
});

test('season tickets: whoever walks on pays for the squeeze only', () => {
  const pay = (season: boolean, load: number): number => {
    const game = scene({ aboard: { regular: 10 } });
    game.tamper((s) => {
      for (const p of s.bus.riders) p.season = season;
      s.bus.riders[0]!.load = load;
    });
    return game.worth.total;
  };
  assert.equal(pay(true, -5), 0);
  assert.equal(pay(false, -5), 50);
  assert.equal(pay(false, 9) - pay(true, 9), 50);
});

test('money stays whole and stops at a thousand million million', () => {
  const game = scene({ aboard: { regular: 8 }, line });
  game.tamper((s) => ((s.money = MOST_MONEY - 10), (s.stats.earned = MOST_MONEY - 10)));
  shove(game);
  game.do({ type: 'pullAway' });
  assert.equal(game.state.money, MOST_MONEY);
  assert.equal(game.state.stats.earned, MOST_MONEY);
});

test('12 to 25 shoves are left for the hand, whatever the numbers', () => {
  for (const unit of [1, 2, 3, 7, 60, 900, 12_000]) {
    for (let room = 15 * unit; room <= Math.min(2e6, 4000 * unit); room = Math.ceil(room * 1.3)) {
      const walkOns = planWalkOns(room, unit);
      const shoves = (room - walkOns) / unit;
      assert.ok(shoves >= 12 && shoves <= 25.1, `${shoves} shoves into ${room} by ${unit}`);
    }
  }
  assert.equal(planWalkOns(0, 1), 0);
  assert.equal(planWalkOns(-50, 5), 0);
});

test('a kind that is new has the stop to itself, and only one is new at a time', () => {
  const game = Game.start(4);
  const debuts: string[] = [];
  game.events.on('news', (e) => void (e.what === 'kind' && debuts.push(e.id)));
  game.tamper((s) => (s.best = 40));
  for (let i = 0; i < 5; i++) {
    shove(game);
    game.do({ type: 'pullAway' });
    stepUntil(game, () => game.bus.phase === 'ride');
    const { debut } = game.bus.trip;
    assert.equal(debut, debuts[i]);
    assert.equal(debuts.length, i + 1);
    const kinds = game.bus.queue.map((p) => p.kind);
    assert.ok(kinds.every((k) => k === 'regular' || k === debut));
    assert.equal(kinds.filter((k) => k === debut).length, 1);
    assert.notEqual(kinds[0], debut);
    stepUntil(game, () => game.bus.phase === 'board');
    assert.ok(game.bus.queue.slice(0, game.live().sheet.reach).some((p) => p.kind === debut), 'within reach');
  }
  assert.deepEqual(debuts, ['student', 'auntie', 'sleeper', 'baker', 'wrestler']);
});

test('the queue offers a choice: seldom two of a special kind at once', () => {
  const game = scene({ met: [...BOOK.kinds.keys()] });
  let twice = 0;
  let special = 0;
  for (let i = 0; i < 400; i++) {
    game.tamper((s, w) => {
      s.bus.queue = [];
      refill(w, s.bus);
    });
    const kinds = game.bus.queue.map((p) => p.kind).filter((k) => k !== 'regular');
    if (new Set(kinds).size < kinds.length) twice++;
    if (kinds.length > 0) special++;
  }
  assert.ok(special > 340 && twice < 45, `${special} with somebody special, ${twice} with two of them`);
});

test('huge crowds: few parties, exact counts', () => {
  const book = bookWith({ base: { room: 1_800_000, fare: 5, bundle: 45_678 }, milestones: [{ id: 'all', at: 9e6, name: '' }] });
  const game = Game.start(1, book);
  let sum = 0;
  let bunches = 0;
  game.events.on('walkedOn', (e) => ((sum += e.party.people), bunches++));
  game.events.on('shoved', (e) => (sum += heads(e.shove.parties)));
  for (let i = 0; i < 14; i++) shove(game);
  game.do({ type: 'pullAway' });
  sum = bunches = 0;
  stepUntil(game, () => game.bus.phase === 'board');
  assert.ok(sum > 200_000 && bunches <= 60, 'they come in bunches');
  for (let i = 0; i < 16; i++) shove(game);
  assert.ok(sum > 1_000_000 && Number.isInteger(sum));
  assert.equal(game.live().people, sum);
  assert.equal(game.state.best, sum);
  assert.ok(game.bus.riders.length <= MOST_PARTIES);
  assert.equal(Game.start(1).live().sheet.bundle, 1, 'the next game knows nothing of it');
});

test('many small parties become fewer, and nobody gets lost', () => {
  const list: Party[] = [];
  const sum = { people: 0, load: 0, fare: 0, season: 0 };
  for (let id = 1; id <= 5000; id++) {
    const people = id % 5 ? 1 : 3;
    const season = id % 2 === 0;
    join(list, { id, kind: id % 3 ? 'regular' : 'auntie', people, load: 2 * people, fare: 3 * people, season });
    sum.people += people;
    sum.load += 2 * people;
    sum.fare += 3 * people;
    if (season) sum.season += people;
    assert.ok(list.length <= MOST_PARTIES);
  }
  assert.equal(heads(list), sum.people);
  assert.equal(room(list), sum.load);
  assert.equal(list.reduce((n, p) => n + p.fare, 0), sum.fare);
  assert.equal(heads(list.filter((p) => p.season)), sum.season, 'whoever has a ticket keeps it');
  assert.equal(list.at(-1)!.id, 5000, 'the last ones in stay as they are');
});
