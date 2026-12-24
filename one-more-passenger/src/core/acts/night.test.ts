import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Rng } from '../../engine/rng.ts';
import type { Command } from '../commands.ts';
import { makeReady } from '../boarding.ts';
import { DISTRICTS } from '../data/act4.ts';
import { GUEST_SIGN, GUESTS, NIGHT, NIGHT_CONTENT, NIGHT_TALK, NOUNS, PAIRS, TITLES, VISITORS, WISHES, WITH } from '../data/night.ts';
import type { GameEvent } from '../events.ts';
import { Game, WHOLE } from '../game.ts';
import { bringStamps, enterNight, loadNight, NIGHT_BOOK, nightOpen, nightSeed, NO_NIGHTS, packNights, startNight, unpackNights } from '../nightshift.ts';
import { play } from '../play/player.ts';
import { SteadyHand } from '../play/steady.ts';
import { faults } from '../save/faults.ts';
import { cityScene, DT, letGoAt, only, record, stepUntil } from '../testing.ts';
import { CITY_RULES, type RuleId } from './cityrules.ts';
import type { NightCity } from './night.ts';
import { offersOf, stopsOf } from './nightplaces.ts';

const layer = (game: Game): NightCity => (game.state as unknown as { layers: { city: NightCity } }).layers.city;
const whole = (game: Game): void => game.tamper((_s, w) => assert.deepEqual(faults(w), [], `${game.state.time.toFixed(2)} s, ${game.bus.phase}`));
const steps = (game: Game, seconds: number): void => {
  for (let t = 0; t < seconds; t += DT) game.step(DT);
};
const open = (seed = 1): Game => {
  const game = startNight(nightSeed(seed));
  stepUntil(game, () => game.bus.phase === 'board' && game.bus.next === 0);
  return game;
};

test('it opens after the end of the story, and only then', () => {
  assert.equal(nightOpen(Game.start(1).state), false);
  assert.equal(nightOpen(cityScene({ at: 'high-rise' }).state), false);
  const end = cityScene({ at: 'high-rise' });
  end.tamper((s) => Object.assign(s.layers['city']!, { stage: 'over' }));
  assert.equal(nightOpen(end.state), true);
  const night = open();
  night.tamper(() => void (layer(night).stage = 'over'));
  assert.equal(nightOpen(night.state), false, 'a night is not a story');
});

test('a night is a game of its own: neither reads the save of the other, and the bus is as the story left it, without a coin', () => {
  const night = open();
  const story = cityScene();
  assert.equal(Game.load(night.save(), WHOLE).ok, false);
  assert.equal(loadNight(story.save()).ok, false);
  assert.equal(night.state.act, 'city');
  assert.equal(night.state.money, 0);
  assert.ok(night.state.parts['megaphone'] === 1 && night.state.parts['vent'] === 4 && !night.state.parts['hangar']);
  assert.equal(night.goal, null);
  assert.ok(story.night === null && night.night!.score === 0 && night.night!.stop === 1);
  assert.ok(night.wall.offers.length === 4 && night.wall.offers[0]!.price < 5000);
});

test('the same number is the same night; another number is another one', () => {
  const told = (seed: number): string[] => {
    const game = startNight(nightSeed(seed));
    const events = record(game);
    play(game, new SteadyHand(3), { most: 60 });
    return events.map((e) => JSON.stringify(e));
  };
  assert.deepEqual(told(4), told(4));
  assert.notDeepEqual(told(4), told(5));
  assert.equal(nightSeed(3), nightSeed('3'));
  assert.equal(new Set(Array.from({ length: 200 }, (_, i) => nightSeed(i))).size, 200);
});

test('every stop has a rule and a guest; all of them come, later two at a time and with ever more strange ones', () => {
  const pairs = new Set<string>();
  const strange = [0, 0, 0];
  let twos = 0;
  const met = new Set<string>();
  for (let n = 1; n <= 60; n++) for (let leg = 0; leg < 14; leg++) for (const d of stopsOf(nightSeed(n), leg)) {
    assert.equal(d.giants.length, NIGHT.giants);
    for (const [i, g] of d.giants.entries()) {
      assert.ok(g.guests.length >= 1 && g.guests.length <= 2 && !g.guests.includes(d.rule) && new Set(g.guests).size === g.guests.length);
      assert.ok(g.guests.every((r) => GUESTS[d.rule].includes(r)) && g.guests[0] === d.giants[0]!.guests[0], 'one guest for all of the stop');
      assert.ok(g.people >= 1000 && g.people < 40_000 && g.name.length <= 28, `${g.name}, ${g.people}`);
      if (g.guests.length > 1) twos++;
      if (g.visitor) met.add(g.visitor.id);
      if (g.visitor && i < 3) strange[Math.min(2, Math.floor(leg / 5))]!++;
    }
    pairs.add(`${d.rule} ${d.giants[0]!.guests[0]}`);
  }
  assert.equal(pairs.size, Object.values(GUESTS).reduce((n, list) => n + list.length, 0));
  assert.ok(pairs.size >= 40, `${pairs.size}`);
  assert.equal(met.size, VISITORS.length);
  assert.ok(strange[0]! < strange[1]! && strange[1]! < strange[2]! * 1.3 && twos > 100, strange.join());
});

test('in ten stops the bus has been everywhere, and there is always a choice', () => {
  for (let n = 1; n < 30; n++) {
    let been: string[] = [];
    for (let leg = 0; leg < 25; leg++) {
      const offers = offersOf(n, leg, been);
      assert.ok(offers.length >= 1 && offers.length === Math.min(3, 10 - been.length) && offers.every((id) => !been.includes(id)));
      been = [...been, offers[offers.length - 1]!];
      if (been.length === 10) been = [];
    }
  }
});

/** At the door of this district, with this guest. */
const visit = (rule: RuleId, guest: RuleId): Game => {
  for (let n = 1; ; n++) for (const d of stopsOf(nightSeed(n), 0)) {
    if (d.rule !== rule || d.giants[0]!.guests[0] !== guest) continue;
    const game = startNight(nightSeed(n));
    game.tamper((s, w) => {
      const c = layer(game);
      Object.assign(c, { at: null, index: -1, rest: 0 });
      Object.assign(c.night, { leg: -1, offers: [d.id] });
      Object.assign(s.bus, { phase: 'arrive', since: 0, queue: [] });
      w.touch();
      for (const x of w.live(s.bus).effects) x.rule.comes?.(x.effect, x, w, s.bus);
      makeReady(w, s.bus, null);
    });
    return game;
  }
};

test('every pair of a rule and a guest can be played: whoever does the simple thing gets the first of them in, and home', () => {
  const slow: string[] = [];
  for (const rule of Object.keys(GUESTS) as RuleId[]) for (const guest of GUESTS[rule]) {
    const game = visit(rule, guest);
    stepUntil(game, () => game.bus.phase === 'board' && game.city!.giant !== null);
    assert.deepEqual(game.city!.rules, [rule, guest]);
    const events = record(game);
    const { done, seconds } = play(game, new SteadyHand(1), { until: () => only(events, 'swallowed').length > 0, most: 150 });
    assert.ok(done, `${rule} with ${guest}`);
    if (seconds > 60) slow.push(`${rule} with ${guest}: ${seconds.toFixed()} s`);
    whole(game);
  }
  assert.ok(slow.length <= 6, slow.join('\n'));
});

test('a guest gives, and hardly ever takes: what it is worth has a floor and a ceiling', () => {
  const plain = visit('slosh', 'stamps');
  stepUntil(plain, () => plain.bus.phase === 'board' && plain.city!.giant !== null);
  const bite = (ready: number): number => {
    plain.tamper(() => (layer(plain).memo['ready'] = ready));
    return plain.city!.bite;
  };
  const [none, some, nine] = [bite(0), bite(4), bite(9)];
  assert.ok(none > 0 && some > none && nine / none < NIGHT.guest / 0.85 ** 0.7 + 0.1, `${none}, ${some}, ${nine}`);
});

test('the shift that comes along with somebody else: a shove on its whistle is worth more', () => {
  const at = (bar: number): number => {
    const game = visit('carpet', 'whistle');
    stepUntil(game, () => game.bus.phase === 'board' && game.city!.giant !== null);
    stepUntil(game, () => game.breath.bar % 3 === bar && game.breath.phase > game.breath.exhale + 0.02 && game.breath.phase < 0.7);
    return game.city!.bite;
  };
  assert.ok(at(2) > 1.8 * at(0));
});

test('a trip brings everybody home who is in; nobody comes back for the others; and then there is a choice of three', () => {
  const game = open(2);
  const events = record(game);
  play(game, new SteadyHand(2), { until: () => only(events, 'paid').length > 0, most: 200 });
  const { people } = only(events, 'paid')[0]!.receipt;
  assert.equal(game.night!.home, people);
  stepUntil(game, () => game.city!.choosing !== null);
  assert.equal(only(events, 'offers')[0]!.districts.length, 3);
  assert.deepEqual([game.city!.district, game.bus.queue.length, game.city!.giant], [null, 0, null]);
  const { offers } = game.night!;
  assert.deepEqual(offers.map((o) => o.district), only(events, 'offers')[0]!.districts);
  assert.deepEqual(game.city!.map.filter((p) => p.state === 'open').map((p) => p.id).sort(), offers.map((o) => o.district).sort());
  assert.equal(game.do({ type: 'go', district: game.city!.map.find((p) => p.state === 'locked')!.id }), 'not-now');
  assert.equal(game.do({ type: 'go', district: offers[2]!.district }), null);
  stepUntil(game, () => game.bus.phase === 'board');
  assert.equal(game.city!.district, offers[2]!.district);
  assert.deepEqual([game.city!.map.find((p) => p.state === 'here')!.people, game.night!.guests], [offers[2]!.people, offers[2]!.guests], 'what was announced is there');
  assert.equal(only(events, 'homeward')[0]!.people, people);
  assert.equal(game.live().people, 0);
  assert.equal(game.city!.outside, 1_000_000 - people);
  whole(game);
});

test('a burst: nobody is home, the first one is at the door again, and that was that trip', () => {
  const game = open(3);
  letGoAt(game, game.breath.bar + 1 + 0.65);
  const events = record(game);
  stepUntil(game, () => (game.tamper((s) => void (s.bus.scream === null && (s.bus.shock['wasp'] = 3))), only(events, 'burst').length > 0));
  assert.equal(only(events, 'spatOut')[0]!.back, 0);
  stepUntil(game, () => game.bus.phase === 'board');
  assert.deepEqual([game.night!.home, game.city!.giant!.index, game.city!.giant!.door, game.night!.guests.length], [0, 0, 0, 1]);
  assert.ok(game.state.stats.bursts === 1 && game.live().people === 0);
  whole(game);
});

test('wishes: one of each row, granted once, with coins; and no burst before three is lost with the first one', () => {
  for (let n = 1; n < 40; n++) {
    const { wishes } = startNight(nightSeed(n)).night!;
    assert.deepEqual(wishes.map((x) => WISHES.find((d) => d.id === x.id)!.row), [0, 1, 2]);
    assert.ok(wishes.every((x) => x.state === 'open' && x.now === 0 && x.text.length <= 40 && !x.text.includes('{}')), wishes.map((x) => x.text).join());
  }
  const game = open();
  const events = record(game);
  game.tamper(() => (layer(game).night.wishes = [{ id: 'parts', n: 2, state: 0 }, { id: 'perfect', n: 3, state: 0 }, { id: 'calm', n: 3, state: 0 }]));
  game.tamper((s) => ([s.money, s.stats.perfect] = [20_000, 3]));
  for (const { part } of game.wall.offers.slice(0, 2)) assert.equal(game.do({ type: 'buy', part: part.id }), null);
  steps(game, 0.1);
  assert.deepEqual(only(events, 'wish').map((e) => [e.id, e.granted, e.coins]), [['parts', true, NIGHT.wish], ['perfect', true, NIGHT.wish]]);
  assert.equal(game.night!.score, 2 * NIGHT.wish);
  game.tamper((s) => (s.stats.bursts = 1));
  steps(game, 0.1);
  assert.deepEqual(only(events, 'wish').slice(2).map((e) => [e.id, e.granted, e.coins]), [['calm', false, 0]]);
  steps(game, 1);
  assert.equal(only(events, 'wish').length, 3);
  assert.deepEqual(game.night!.wishes.map((x) => x.state), ['granted', 'granted', 'lost']);
});

test('dawn: whoever is at a door may finish, then the apprentices pull the cord; on the road there is no other stop', () => {
  // Somebody is in: they are brought home.
  const game = open();
  letGoAt(game, game.breath.bar + 1 + 0.65);
  const events = record(game);
  game.tamper(() => (layer(game).night.left = 0.5));
  stepUntil(game, () => only(events, 'dawn').length > 0);
  assert.equal(only(events, 'hour').at(-1)!.hour, 6);
  assert.ok(game.night!.last! > NIGHT.grace - 1 && game.night!.result === null);
  stepUntil(game, () => only(events, 'nightOver').length > 0, NIGHT.grace + 30);
  assert.equal(only(events, 'paid').length, 1);
  const { result } = only(events, 'nightOver')[0]!;
  assert.deepEqual([result.home, result.trips, result.score], [game.night!.home, 1, game.state.stats.earned]);
  assert.ok(result.home > 0 && game.night!.result !== null && game.city!.district === null && game.city!.stage === 'over');
  assert.equal(only(events, 'ending').length, 0, 'nobody rolls the credits again');
  // Nothing more is asked of anybody.
  assert.equal(game.do({ type: 'pullAway' }), 'not-now');
  assert.equal(game.do({ type: 'beginShove' }), 'nobody');
  steps(game, 30);
  assert.equal(only(events, 'nightOver').length, 1);
  whole(game);

  // Nobody is.
  const idle = open();
  const told = record(idle);
  idle.tamper(() => (layer(idle).night.left = 0.1));
  stepUntil(idle, () => only(told, 'nightOver').length > 0, NIGHT.grace + 5);
  assert.deepEqual([only(told, 'paid').length, idle.bus.queue.length, only(told, 'nightOver')[0]!.result.home], [0, 0, 0]);
  whole(idle);

  // It dawns on the road.
  const road = open();
  letGoAt(road, road.breath.bar + 1 + 0.65);
  assert.equal(road.do({ type: 'pullAway' }), null);
  road.tamper(() => (layer(road).night.left = 0.1));
  const last = record(road);
  stepUntil(road, () => only(last, 'nightOver').length > 0, 20);
  assert.equal(only(last, 'district').length, 0);

  // And in a burst.
  const bang = open();
  letGoAt(bang, bang.breath.bar + 1 + 0.65);
  const boom = record(bang);
  bang.tamper(() => (layer(bang).night.left = 0.1));
  stepUntil(bang, () => (bang.tamper((s) => void (s.bus.scream === null && s.bus.phase === 'board' && only(boom, 'burst').length === 0 && (s.bus.shock['wasp'] = 3))), only(boom, 'nightOver').length > 0), 30);
  assert.equal(only(boom, 'nightOver')[0]!.result.home, 0);
  whole(bang);
});

test('saved and loaded at any moment, the night goes on as if nothing had happened', () => {
  const seen = new Set<string>();
  for (let n = 1; n <= 8; n++) {
    const game = startNight(nightSeed(n));
    play(game, new SteadyHand(n), { most: 40 + n * 23, until: n % 2 ? undefined : () => game.state.time > 25 && game.city!.choosing !== null });
    seen.add(game.city!.choosing !== null ? 'road' : game.bus.phase);
    const read = loadNight(game.save());
    assert.ok(read.ok, read.ok ? '' : read.detail);
    const copy = read.game;
    assert.deepEqual(copy.state, game.state);
    assert.deepEqual([copy.night, copy.city], [game.night, game.city]);
    const [a, b] = [record(game), record(copy)];
    for (const g of [game, copy]) play(g, new SteadyHand(5), { most: 60 });
    assert.deepEqual(b, a);
    assert.equal(copy.save(), game.save());
  }
  assert.ok(seen.has('road') && seen.has('board'), [...seen].join());
});

test('30,000 steps of random commands at night: never an impossible state, and always an end', () => {
  const dice = new Rng(12);
  const told = new Set<GameEvent['type']>();
  for (let n = 1; n <= 6; n++) {
    const game = startNight(nightSeed(100 + n));
    game.watch((e) => told.add(e.type));
    game.tamper((s) => ([s.money, layer(game).night.left] = [n * 30_000, 150]));
    for (let i = 0; i < 5000; i++) {
      if (dice.chance(0.25)) {
        const c = dice.pick<() => Command>([
          () => ({ type: 'beginShove' }), () => ({ type: 'beginShove' }), () => ({ type: 'endShove' }), () => ({ type: 'endShove' }), () => (dice.chance(0.1) ? { type: 'pullAway' } : { type: 'aim', opening: dice.pick([null, 'door', 'hatch']) }), () => ({ type: 'rush' }),
          () => ({ type: 'go', district: dice.pick(DISTRICTS).id }), () => ({ type: 'stamp', u: dice.next(), v: dice.next() }), () => ({ type: 'fold' }), () => ({ type: 'buy', part: game.wall.offers[0]?.part.id ?? 'x' }), () => ({ type: 'dive', to: dice.int(2) }),
          () => ({ type: 'use', part: dice.pick(['hooter', 'megaphone', 'tube']) }), () => ({ type: 'knead', x: dice.next(), y: dice.next() }), () => ({ type: 'lift' }),
        ])();
        game.do(c);
      }
      game.step(0.05);
      whole(game);
    }
    assert.ok(game.night!.result, `night ${n} has no end`);
  }
  for (const type of ['offers', 'homeward', 'hour', 'dawn', 'nightOver', 'swallowed', 'burst', 'stamped'] as const) assert.ok(told.has(type), type);
  assert.ok(!told.has('jam') && !told.has('milestone') && !told.has('ending') && !told.has('emptied'));
});

test('the stamps of the story stay with it: none is won twice at night, and one of the city can still be won here', () => {
  const night = startNight(nightSeed(1), { hello: 5 });
  const events = record(night);
  play(night, new SteadyHand(1), { most: 60 });
  assert.ok(!only(events, 'stamp').some((e) => e.id === 'hello') && night.state.album.won['hello'] === 5);
  night.tamper((_s, w) => w.emit({ type: 'gesture', level: 0, what: 'rug', n: 0 }));
  assert.ok('rug' in night.state.album.won);
});

test('what a night has won goes into the album of the story, and nothing else does', () => {
  const story = cityScene({ at: 'high-rise' });
  const before = story.save();
  const night = startNight(nightSeed(1), story.state.album.won);
  steps(night, 5);
  assert.equal(bringStamps(story, night.state.album.won), false);
  assert.equal(story.save(), before, 'nothing new: not a letter has changed');
  night.tamper((_s, w) => w.emit({ type: 'gesture', level: 0, what: 'rug', n: 0 }));
  assert.equal(bringStamps(story, night.state.album.won), true);
  const got = Game.load(story.save(), WHOLE);
  assert.ok(got.ok && got.game.state.album.won['rug'] === story.state.time, 'by the clock of the story');
  assert.equal(bringStamps(story, night.state.album.won), false, 'once');
  story.tamper((s) => void delete s.album.won['rug']);
  assert.equal(story.save(), before);
});

test('the book of nights: the best one, how many, and whom one has met; what cannot be read is an empty book', () => {
  const result = { seed: 9, score: 500, home: 70, trips: 3, bursts: 0, wishes: [true, false, true], title: 'x', met: ['form'] };
  const one = enterNight(NO_NIGHTS, result);
  assert.deepEqual([one.nights, one.best, one.bestSeed, one.home, one.wishes, one.full, one.met, one.record], [1, 500, 9, 70, 2, 0, { form: 1 }, true]);
  const two = enterNight(one, { ...result, seed: 10, score: 400, wishes: [true, true, true], met: ['form', 'fog'] });
  assert.deepEqual([two.nights, two.best, two.bestSeed, two.full, two.met, two.last, two.record], [2, 500, 9, 1, { form: 2, fog: 1 }, [500, 400], false]);
  assert.deepEqual(unpackNights(packNights(two)), two);
  for (const text of [null, undefined, '', 'x', 'OMN.1.zzz', packNights({ ...two, best: -1 })]) assert.deepEqual(unpackNights(text), NO_NIGHTS);
  assert.equal(NO_NIGHTS.nights, 0);
});

test('the words of the night fit where they go, and nothing is missing', () => {
  assert.ok(NIGHT_BOOK.parts.size > 40 && NIGHT_CONTENT.parts.length === 13);
  for (const rule of Object.keys(CITY_RULES) as RuleId[]) assert.ok(GUEST_SIGN[rule].length <= 28 && WITH[rule].includes('{}') && GUESTS[rule].length > 0);
  for (const d of DISTRICTS) assert.ok(NOUNS[d.kind] && VISITORS.filter((v) => v.kind === d.kind).length === 2);
  for (const v of VISITORS) assert.ok(v.name.length <= 24 && v.about.length <= 40, v.name);
  for (const [a, b] of PAIRS) assert.ok(a !== b);
  for (const [i, t] of TITLES.entries()) assert.ok(t.name.length <= 24 && (i === 0 || t.from > TITLES[i - 1]!.from));
  const all = JSON.stringify([NIGHT_TALK, VISITORS, WISHES, TITLES, GUEST_SIGN]);
  assert.doesNotMatch(all, /\p{Extended_Pictographic}/u);
  assert.equal(NIGHT_TALK.hours.length, NIGHT.hours + 1);
});
