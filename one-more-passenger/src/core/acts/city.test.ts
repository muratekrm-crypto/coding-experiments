import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { EXHALE } from '../breath.ts';
import type { GameEvent } from '../events.ts';
import { CITY, DISTRICTS, ENDING, EVERYBODY, JAM, RULE } from '../data/act4.ts';
import { Game, WHOLE } from '../game.ts';
import { play } from '../play/player.ts';
import { SteadyHand } from '../play/steady.ts';
import { cityLayer, cityScene, crowded, DT, insideLayer, letGoAt, only, record, shove, sound, stepUntil } from '../testing.ts';
import { heldAt, peopleIn, type Gesture } from './cityrules.ts';

const steps = (game: Game, seconds: number): void => {
  for (let t = 0; t < seconds; t += DT) game.step(DT);
};
const bar = (game: Game): number => game.breath.bar;
/** A little after the long beat. */
const BEAT = EXHALE + 0.02;
/** A bar from now on that leaves the hand enough time, and that is even or odd if it matters. */
const soon = (game: Game, odd?: 0 | 1): number => {
  const n = bar(game) + (game.breath.phase > 0.3 ? 1 : 0);
  return odd === undefined || n % 2 === odd ? n : n + 1;
};
const onBeat = (game: Game, odd?: 0 | 1) => letGoAt(game, soon(game, odd) + BEAT)!;
/** Held for no time at all, at any place. */
const tap = (game: Game) => {
  const [n, off] = [[] as number[], game.events.on('shoved', (e) => void (e.shove.by === 'you' && n.push(e.shove.parties[0]!.people)))];
  stepUntil(game, () => game.bus.next === 0);
  assert.equal(game.do({ type: 'beginShove' }), null);
  game.do({ type: 'endShove' });
  stepUntil(game, () => game.bus.hand === null);
  off();
  return n[0] ?? 0;
};
const size = (s: { parties: readonly { people: number }[] }): number => s.parties[0]!.people;
const did = (events: readonly GameEvent[], what: Gesture) => only(events, 'gesture').filter((e) => e.what === what);
const waitFor = (game: Game, phase: number): void => stepUntil(game, () => game.breath.phase >= phase && game.breath.phase < phase + 0.03);
/** Fewer than so many of the giant at the door are left, all others of it stand about. */
const nearlyIn = (game: Game, left: number): void => game.tamper((s, w) => {
  const giant = s.bus.queue[0]!;
  const n = giant.people - left;
  s.bus.riders.push({ ...giant, id: s.nextId++, people: n, load: 0, fare: n });
  Object.assign(giant, { people: left, load: left, fare: left });
  w.touch();
});
const copyOf = (game: Game): Game => {
  const read = Game.load(game.save(), WHOLE);
  assert.ok(read.ok, read.ok ? '' : `${read.why}: ${read.detail}`);
  return read.game;
};
/** Far too much, and nothing that helps: neither a charm nor a parcel that is folded just in time. */
const blowUp = (game: Game): void => {
  game.tamper((s) => {
    delete s.parts['evil-eye'];
    cityLayer(game).folding = null;
    s.bus.shock['shove'] = 5;
  });
  stepUntil(game, () => game.bus.phase === 'burst');
};

// The million

test('one million people live here, the driver included: fifty thousand are aboard, and the districts bring the others, all but one', () => {
  const all = DISTRICTS.reduce((n, d) => n + peopleIn(d), 0);
  assert.deepEqual([EVERYBODY, CITY.start, all], [1_000_000, 50_000, 949_999]);
  for (const d of DISTRICTS) {
    assert.ok(WHOLE.kinds.has(d.kind), d.id);
    const sizes = d.giants.map((g) => g.people);
    // Every giant can be folded in goes that fit into a bus without any parts of this act, or nearly so.
    for (const g of d.giants) assert.ok(g.people / ('goes' in g ? g.goes : 1) <= 6.5 * CITY.space, g.name);
    assert.ok(sizes.every((n) => Number.isInteger(n) && n >= 5000));
  }
  assert.deepEqual(DISTRICTS.map((d) => d.after).filter((n, i) => n > i), [], 'there is always somewhere to go');
});

test('the act begins at fifty thousand, whatever the bus was doing, and they are all still there', () => {
  for (const name of ['v4-at-50000', 'v4-at-50000-b', 'v4-at-50000-c']) {
    const read = Game.load(readFileSync(`src/core/save/old/${name}.txt`, 'utf8'), WHOLE);
    assert.ok(read.ok);
    const { game } = read;
    game.tamper((s) => ([s.bus.scream, s.bus.shock] = [null, { shove: 3 }]));
    // A burst right before it: the parcels of Act III wait on the pavement, and are not counted twice.
    play(game, new SteadyHand(1), { until: (g) => g.state.act === 'city', most: 400 });
    sound(game);
    assert.deepEqual([game.city!.stage, game.city!.outside, insideLayer(game).saved], ['work', EVERYBODY - CITY.start, []], name);
    stepUntil(game, () => game.bus.phase === 'board');
    assert.deepEqual([crowded(game), game.city!.district, game.city!.giant!.name], [CITY.start, 'pier', 'The 8:15']);
    sound(game);
  }
});

// The map

test('the map: the waterfront first, then whatever is open and was pointed at; there is time to look at it on the road, but nobody waits', () => {
  const game = cityScene({ aboard: peopleIn(DISTRICTS[0]) - 5 });
  const events = record(game);
  const state = (id: string) => game.city!.map.find((p) => p.id === id)!.state;
  assert.deepEqual(game.city!.map.map((p) => p.state), ['here', ...DISTRICTS.slice(1).map((d) => (d.after === 0 ? 'open' : 'locked'))]);
  assert.equal(game.do({ type: 'go', district: 'campus' }), 'not-now');
  assert.equal(game.do({ type: 'go', district: 'atlantis' }), 'not-now');
  onBeat(game);
  assert.equal(game.city!.giant, null);
  assert.equal(game.do({ type: 'pullAway' }), null);
  stepUntil(game, () => only(events, 'emptied').length > 0);
  assert.deepEqual(only(events, 'emptied').map((e) => [e.district, e.people, e.left]), [['pier', 52_000, 9]]);
  assert.deepEqual([state('pier'), game.city!.district, state('campus'), state('stadium'), game.bus.phase], ['empty', null, 'open', 'locked', 'ride']);
  sound(game);
  const looks = copyOf(game);
  const [silent, hasty] = [copyOf(game), copyOf(game)];
  steps(looks, 4);
  assert.ok(looks.city!.choosing! < CITY.road - 3.9 && looks.bus.phase === 'ride' && looks.bus.queue.length === 0);
  assert.equal(looks.do({ type: 'go', district: 'campus' }), null);
  steps(looks, 0.05);
  assert.deepEqual([looks.city!.choosing, looks.city!.district, looks.bus.queue[0]!.kind], [null, 'campus', 'campus']);
  stepUntil(looks, () => looks.bus.phase === 'board', 5);
  // Whoever says nothing goes to the first one, after a while; whoever cannot wait, at once.
  assert.equal(hasty.do({ type: 'rush' }), null);
  steps(hasty, 0.05);
  stepUntil(silent, () => silent.city!.choosing === null, CITY.road + 0.1);
  assert.deepEqual([hasty.city!.district, silent.city!.district], ['bazaar', 'bazaar']);
  sound(silent);
  assert.equal(game.do({ type: 'go', district: 'bazaar' }), null);
  stepUntil(game, () => game.bus.phase === 'board');
  // Here nobody minds whether one changes one's mind.
  assert.equal(game.do({ type: 'go', district: 'campus' }), null);
  assert.equal(game.do({ type: 'go', district: 'wedding-street' }), null);
  assert.equal(game.do({ type: 'go', district: 'wedding-street' }), null);
  assert.deepEqual([game.city!.next, only(events, 'planned').map((e) => e.district)], ['wedding-street', ['bazaar', 'campus', 'wedding-street']]);
  assert.equal(game.do({ type: 'go', district: 'pier' }), 'not-now');
  game.tamper((_s, w) => {
    const s = cityLayer(game);
    [s.settled, s.rest, w.state.bus.queue] = [peopleIn(DISTRICTS[1]), 0, []];
    w.touch();
  });
  stepUntil(game, () => game.bus.phase === 'board' && game.mayPullAway);
  assert.equal(game.do({ type: 'pullAway' }), null);
  // This time the bus knows where to go, and does not ask.
  stepUntil(game, () => only(events, 'district').length > 1, 1);
  assert.equal(game.city!.district, 'wedding-street');
  assert.ok(game.city!.map.filter((p) => p.part).length >= 8, 'what hangs in the garage for it');
  sound(game);
});

// What the hand does

test('a giant goes in bit by bit: a tap moves little of it, an armful on the beat much; a burst makes the next try easier', () => {
  const [short, long, worn] = [cityScene(), cityScene(), cityScene()];
  cityLayer(worn).worn = 2;
  const [a, b, c] = [short, long, worn].map((g, i) => (i === 0 ? tap(g) : size(onBeat(g, 1))));
  assert.ok(b! > 2.5 * a!, `${a} and ${b}`);
  assert.ok(c! > 1.3 * b!, `${c} and ${b}`);
  const giant = long.city!.giant!;
  assert.deepEqual([giant.left, long.city!.map[0]!.aboard, crowded(long)], [giant.people - b!, b!, CITY.start + b!]);
  sound(long);
  const live = long.live();
  assert.ok(live.unit > 0.025 * live.sheet.room && live.unit < 0.05 * live.sheet.room, 'a few dozen of them fill the bus');
});

test('a hand does not get tired of a building as soon as of a neighbour', () => {
  const game = cityScene({ at: 'stadium' });
  assert.equal(game.do({ type: 'beginShove' }), null);
  steps(game, 15);
  assert.ok(game.bus.hand);
  steps(game, 12);
  assert.equal(game.bus.hand, null);
});

test('the waterfront: they sway to the door and away from it, and each good shove with it makes the next one better', () => {
  const game = cityScene();
  const events = record(game);
  // The crowd leans this way at the long beat of the even bars.
  const with_ = [0, 0, 0].map(() => size(onBeat(game, 0)));
  assert.ok(with_[1]! > with_[0]! * 1.3 && with_[2]! > with_[1]! * 1.15, with_.join());
  assert.deepEqual(did(events, 'sways').map((e) => Math.round(3 * e.n)), [1, 2, 3]);
  assert.equal(game.city!.rule.sway, 1);
  const against = size(onBeat(game, 1));
  assert.ok(against < with_[0]! / 2, `${against}`);
  assert.deepEqual([did(events, 'rolls').length, game.city!.rule.sway], [1, 0]);
});

test('the bazaar: whoever comes right behind a good shove rides in on its carpet; whoever comes a little later goes down with it', () => {
  const quick = (late: number) => {
    const game = cityScene({ at: 'bazaar' });
    const events = record(game);
    const first = size(onBeat(game));
    assert.ok(game.city!.rule.carpet! > 0.9);
    const second = size(letGoAt(game, bar(game) + game.breath.phase + late)!);
    return { first, second, events, game };
  };
  const [rides, falls, walks] = [quick(0.25), quick(0.55), quick(0.9)];
  assert.ok(rides.second > 1.5 * rides.first && falls.second < 0.6 * falls.first, `${rides.second} of ${rides.first}, ${falls.second} of ${falls.first}`);
  assert.deepEqual([did(rides.events, 'glides').length, did(falls.events, 'rug').length, did(walks.events, 'rug').length + did(walks.events, 'glides').length], [1, 1, 0]);
  assert.equal(rides.game.city!.rule.carpet, 0, 'it has gone in with them');
});

test('wedding street: one on every drum makes the band faster and the bites bigger; whatever comes in between trips it up', () => {
  const game = cityScene({ at: 'wedding-street' });
  const events = record(game);
  const { tempo } = game.live().sheet;
  const dance = Array.from({ length: 4 }, () => size(onBeat(game)));
  assert.ok(dance.every((n, i) => i === 0 || n > dance[i - 1]!), dance.join());
  assert.ok(game.live().sheet.tempo > 1.4 * tempo);
  assert.deepEqual(did(events, 'faster').map((e) => Math.round(8 * e.n)), [1, 2, 3, 4]);
  letGoAt(game, bar(game) + 1.35);
  assert.deepEqual([game.city!.rule.band, did(events, 'stumbles').length], [0.25, 1], 'half as fast');
  // The quick one after the drum is a good shove anywhere else.
  onBeat(game);
  letGoAt(game, soon(game) + EXHALE + 0.22);
  assert.deepEqual([game.city!.rule.band, did(events, 'stumbles').length], [0.125, 2]);
  assert.ok(game.live().sheet.tempo < 1.2 * tempo);
  // Without a guest it plays slower by itself.
  onBeat(game);
  const { band } = game.city!.rule;
  steps(game, 4 * game.breath.period);
  assert.ok(game.city!.rule.band! < band!);
});

test('the campus: a tap brings more than a push, and hardly a sound; noise adds up and is forgotten; whoever wakes them has them awake, holding their breath', () => {
  const game = cityScene({ at: 'campus' });
  const events = record(game);
  waitFor(game, BEAT);
  const quiet = tap(game);
  const { noise, listens } = game.city!.rule;
  assert.ok(noise! > 0 && noise! < 0.1 && listens, 'a pause is wanted before the next one');
  const [hard, quick] = [cityScene({ at: 'campus' }), cityScene({ at: 'campus' })];
  const heavy = size(onBeat(hard));
  assert.ok(heavy < quiet && hard.city!.rule.noise! > 4 * noise!, `somebody has leant on them: ${heavy} against ${quiet}, ${hard.city!.rule.noise} against ${noise}`);
  waitFor(quick, BEAT);
  for (let i = 0; i < 3; i++) tap(quick);
  assert.ok(quick.city!.rule.noise! > 8 * noise!, 'taptaptap');
  const { exhale } = game.live().sheet;
  for (let i = 0; i < 8 && !game.city!.rule.awake; i++) letGoAt(game, Math.max(bar(game), bar(game) + game.breath.phase + 0.2 - 0.4) + 0.5);
  assert.deepEqual([did(events, 'wakes').length, game.city!.rule.awake], [1, RULE.asleep.bars]);
  assert.ok(game.live().sheet.exhale < exhale / 2);
  waitFor(game, BEAT);
  assert.ok(tap(game) < 0.8 * quiet, 'and hold on to their desks');
  steps(game, 5 * game.breath.period);
  assert.deepEqual([did(events, 'dozes').length, game.city!.rule.awake, game.live().sheet.exhale], [1, 0, exhale]);
  steps(game, 5 * game.breath.period);
  assert.equal(game.city!.rule.noise, 0);
});

test('the campus and a horn: everybody breathes out, and everybody is awake; elsewhere nobody minds', () => {
  for (const part of ['megaphone', 'hooter']) {
    const game = cityScene({ at: 'campus', parts: { [part]: 1 } });
    const events = record(game);
    waitFor(game, 0.2);
    assert.equal(game.do({ type: 'use', part }), null);
    assert.deepEqual([did(events, 'wakes').length, game.city!.rule.awake], [1, RULE.asleep.bars]);
    assert.equal(only(events, 'cue').filter((e) => e.cue === 'shout').length, 1, 'and they do breathe out');
  }
  const pier = cityScene({ at: 'pier', parts: { megaphone: 1 } });
  const events = record(pier);
  waitFor(pier, 0.2);
  assert.equal(pier.do({ type: 'use', part: 'megaphone' }), null);
  assert.equal(did(events, 'wakes').length, 0);
});

test('the bathhouse: let go as they breathe out and they are out again; held until they are full of air they are wedged', () => {
  const game = cityScene({ at: 'bathhouse' });
  const events = record(game);
  const slips = size(onBeat(game));
  assert.ok(did(events, 'slipped').length === 1 && game.city!.rule.dry! > 0);
  const n = soon(game);
  const stays = letGoAt(game, n + 1.4)!;
  assert.ok(size(stays) > 3 * slips && stays.grade === 'perfect', `${size(stays)} and ${slips}`);
  assert.equal(did(events, 'held').length, 1);
  // Taken hold of too late: not all of the breath out was in it.
  stepUntil(game, () => game.breath.phase > 0.9 && game.bus.next === 0);
  letGoAt(game, bar(game) + 1.4);
  assert.equal(did(events, 'slipped').length, 2);
});

test('the stadium: the wave goes round once a bar, and all of its laps go in with whoever lets go as it passes the door', () => {
  const laps = (n: number, at = BEAT) => {
    const game = cityScene({ at: 'stadium' });
    const events = record(game);
    const from = soon(game);
    const shoved = letGoAt(game, from + n - 1 + at)!;
    return { n: size(shoved), events, tempo: game.live().sheet.tempo };
  };
  const ridden = [1, 2, 3, 4].map((n) => laps(n));
  assert.ok(ridden.every((r, i) => i === 0 || r.n > 1.5 * ridden[i - 1]!.n), ridden.map((r) => r.n).join());
  assert.ok(ridden[3]!.n > 4 * 1.5 * ridden[0]!.n, 'four laps bring more than four shoves');
  assert.deepEqual(did(ridden[2]!.events, 'lap').map((e) => e.n), [1, 2, 3]);
  assert.deepEqual(did(ridden[2]!.events, 'crest').map((e) => e.n), [3]);
  const broken = laps(3, 0.4);
  assert.ok(broken.n < ridden[0]!.n && did(broken.events, 'breaks').length === 1);
});

test('the factory: they stand in the doorway, load after load, until the whistle sends them all in', () => {
  const game = cityScene({ at: 'factory' });
  const events = record(game);
  stepUntil(game, () => game.city!.rule.whistle! > 2.5);
  events.length = 0;
  const before = crowded(game);
  for (let i = 0; i < 6; i++) tap(game);
  const { stacked, stack } = game.city!.rule;
  assert.deepEqual([crowded(game), only(events, 'shoved').length, did(events, 'stacks').length, Math.round(10 * stack!)], [before, 0, 6, 6]);
  assert.ok(stacked! > 0);
  sound(game);
  stepUntil(game, () => did(events, 'whistle').length > 0);
  assert.deepEqual([crowded(game) - before, game.city!.rule.stacked, did(events, 'whistle')[0]!.people], [stacked, 0, stacked]);
  const [all] = only(events, 'shoved');
  assert.deepEqual([all!.shove.by, all!.shove.grade], ['you', 'perfect']);
  // There is only so much room in a doorway.
  stepUntil(game, () => game.city!.rule.whistle! > 2.5);
  game.tamper((_s, w) => (w.state.layers['city'] as { memo: Record<string, number> }).memo['loads'] = 10);
  tap(game);
  assert.equal(did(events, 'crowded').length, 1);
  assert.equal((game.state as unknown as { layers: { city: { memo: Record<string, number> } } }).layers.city.memo['loads'], 8, 'two loads are out in the street again');
  sound(game);
  // And whoever leaves without the whistle leaves half of them behind.
  game.tamper((_s, w) => (w.state.layers['city'] as { memo: Record<string, number> }).memo['loads'] = 0);
  tap(game);
  const waiting = game.city!.rule.stacked!;
  const inside = crowded(game);
  assert.equal(game.do({ type: 'pullAway' }), null);
  assert.equal(crowded(game), inside + Math.ceil(waiting / 2));
  sound(game);
});

test('the ministry: nobody boards with fewer than three stamps, and none is lost by trying; each is a bite more, on the beat it counts twice; the clerk is slow', () => {
  const game = cityScene({ at: 'ministry' });
  const events = record(game);
  waitFor(game, 0.05);
  game.tamper((_s, w) => delete (w.state.layers['city'] as { memo: Record<string, number> }).memo['ready']);
  assert.equal(letGoAt(game, bar(game) + 0.4), null);
  assert.equal(did(events, 'unstamped').length, 1);
  assert.equal(game.do({ type: 'stamp', u: 1.2, v: 0.5 }), 'out-of-reach');
  waitFor(game, 0.55);
  assert.equal(game.do({ type: 'stamp', u: 0.4, v: 0.5 }), null);
  assert.equal(game.do({ type: 'stamp', u: 0.5, v: 0.5 }), 'used-up', 'the ink');
  const { stamps, needs } = game.city!.rule;
  assert.deepEqual([needs, stamps! < needs!, letGoAt(game, bar(game) + BEAT), did(events, 'unstamped').length, game.city!.rule.stamps], [3, true, null, 2, stamps]);
  waitFor(game, 0.995);
  assert.equal(game.do({ type: 'stamp', u: 0.4, v: 0.5 }), null);
  waitFor(game, 2 / 9);
  assert.equal(game.do({ type: 'stamp', u: 0.6, v: 0.5 }), null);
  assert.deepEqual(only(events, 'stamped').map((e) => e.on), [false, true, true]);
  const ready = game.city!.rule.stamps!;
  assert.ok(ready >= 5);
  const many = size(letGoAt(game, bar(game) + BEAT)!);
  assert.ok(many > 1.5 * game.live().unit, `${many}`);
  assert.equal(game.city!.rule.stamps, 0);
  steps(game, 3 * game.breath.period);
  assert.ok(game.city!.rule.stamps! >= 2 && did(events, 'clerk').length >= 2, 'whoever waits gets there, too');
  assert.equal(game.do({ type: 'fold' }), 'nothing-to-use');
});

test('the airport: they breathe by another clock, and every shove on their beat brings them nearer to ours', () => {
  const game = cityScene({ at: 'airport' });
  const events = record(game);
  assert.equal(game.city!.rule.lag, 12);
  const ours = onBeat(game);
  assert.deepEqual([ours.grade, game.city!.rule.lag], ['good', 12], 'our beat will do, but it brings them no nearer');
  const theirs = (): number => {
    const place = (EXHALE + 0.02 - game.city!.rule.lag! / 24 + 1) % 1;
    const soonest = bar(game) + game.breath.phase + 0.25;
    return Math.ceil(soonest - place) + place;
  };
  const first = letGoAt(game, theirs())!;
  assert.equal(first.grade, 'perfect');
  while (game.city!.rule.lag! > 0) letGoAt(game, theirs());
  const home = letGoAt(game, theirs())!;
  assert.ok(size(home) > 2 * size(first));
  assert.deepEqual([did(events, 'nearer').length, game.city!.rule.phase], [6, game.breath.phase]);
});

test('the last few of the city wait for the hand: left alone, ball, mill and rope stop short of them', () => {
  const all = peopleIn(DISTRICTS.at(-1)!);
  const game = cityScene({ at: 'high-rise', aboard: all - 5000, parts: { 'wrecking-ball': 3, windmill: 2, 'soap-bucket': 2, 'tow-rope': 2, cork: 1 } });
  steps(game, 400);
  const { left } = game.city!.giant!;
  assert.ok(left > 0 && left < 1200, `${left}`);
  sound(game);
  let shoves = 0;
  for (; game.city!.giant; shoves++) onBeat(game);
  assert.ok(shoves >= 3 && shoves <= 20, `${shoves}`);
  assert.equal(crowded(game), 999_999);
});

test('high-rise: folded floor by floor while they breathe out, and then the whole block at once; one floor too many and it is up again', () => {
  const game = cityScene({ at: 'high-rise' });
  const events = record(game);
  const fold = (n: number): void => {
    for (let i = 0; i < n; i++) {
      stepUntil(game, () => (game.breath.phase > EXHALE && game.breath.phase < 0.97) && game.bus.next === 0);
      assert.equal(game.do({ type: 'fold' }), null);
      steps(game, 0.11 * game.breath.period);
    }
  };
  const tall = size(onBeat(game));
  fold(4);
  assert.equal(game.city!.rule.floors, 4);
  const folded = size(onBeat(game));
  assert.ok(folded > 4 * tall, `${folded} and ${tall}`);
  assert.equal(game.city!.rule.floors, 0);
  fold(2);
  waitFor(game, 0.3);
  assert.equal(game.do({ type: 'fold' }), null);
  assert.deepEqual([did(events, 'puffs').length, game.city!.rule.floors], [1, 1], 'full of air it does not stay folded');
  fold(6);
  const strain = game.strain();
  fold(1);
  assert.deepEqual([did(events, 'springs').length, game.city!.rule.floors], [1, 0]);
  assert.ok(game.strain() > strain);
  fold(2);
  steps(game, 4 * game.breath.period);
  assert.ok(did(events, 'opens').length > 0 && game.city!.rule.floors! < 2, 'it does not wait for ever');
  assert.equal(game.do({ type: 'stamp', u: 0.5, v: 0.5 }), 'nothing-to-use');
});

test('some giants bring something from a district that is empty already, and only then', () => {
  const guests = DISTRICTS.flatMap((d) => d.giants.flatMap((g, i) => ('guest' in g ? [{ d, g, i }] : [])));
  assert.ok(guests.length >= 5);
  for (const { d, g, i } of guests) {
    const from = d.giants.slice(0, i).reduce((n, x) => n + x.people, 0) + ('from' in g ? ((g.from as number) * g.people) / (g as unknown as { goes: number }).goes : 0);
    const game = cityScene({ at: d.id, aboard: from });
    assert.deepEqual(game.city!.rules, [d.rule, g.guest], g.name);
    const home = DISTRICTS.find((x) => x.rule === g.guest)!;
    if (home.after < d.after) continue;
    game.tamper(() => (cityLayer(game).done = cityLayer(game).done.filter((id) => id !== home.id)));
    assert.deepEqual(game.city!.rules, [d.rule]);
  }
});

// Folding, jams, bursts

test('all of a giant is in: they fold it, everybody sighs, there is room again, and the next one rolls up', () => {
  const game = cityScene();
  const events = record(game);
  nearlyIn(game, 30);
  const { money } = game.state;
  onBeat(game);
  const [all] = only(events, 'swallowed');
  assert.deepEqual([all!.kind, all!.index, all!.go, all!.goes, all!.whole, all!.clean, all!.last], ['ferry', 0, 1, 1, true, true, false]);
  assert.equal(game.state.money, money + all!.coins);
  assert.ok(all!.coins > 0 && game.city!.folding);
  assert.deepEqual([game.city!.giant!.name, game.city!.giant!.index, game.state.stats.giants], ['The 8:35', 1, 1]);
  const { load } = game.live();
  stepUntil(game, () => only(events, 'packed').length > 0);
  const [{ parcel }] = only(events, 'packed') as [Extract<GameEvent, { type: 'packed' }>];
  assert.deepEqual([parcel.kind, parcel.people, game.live().load < load], ['parcel', 5200, true]);
  sound(game);
});

test('now and then something jams: nothing is folded until one load has been driven in there, or the bus has left', () => {
  const jammed = (): { game: Game; events: GameEvent[] } => {
    const game = cityScene();
    const events = record(game);
    cityLayer(game).clean = JAM.every - 1;
    nearlyIn(game, 30);
    onBeat(game);
    assert.deepEqual([only(events, 'jam').length, only(events, 'swallowed')[0]!.clean, game.city!.jam], [1, false, true]);
    steps(game, 2);
    assert.equal(only(events, 'packed').length, 0);
    return { game, events };
  };
  assert.equal(cityScene().do({ type: 'dive', to: 1 }), 'not-now', 'the apprentices manage');
  const { game, events } = jammed();
  assert.equal(game.do({ type: 'dive', to: 1 }), null);
  stepUntil(game, () => game.bus.level === 1 && game.bus.phase === 'board' && game.bus.next === 0);
  assert.equal(game.do({ type: 'dive', to: 2 }), 'not-now');
  assert.deepEqual(game.live().openings.length > 1, true, 'the bus of Act I, with its windows');
  for (let i = 0; i < 3; i++) shove(game);
  assert.equal(game.do({ type: 'pullAway' }), null);
  stepUntil(game, () => only(events, 'unjammed').length > 0);
  assert.equal(only(events, 'unjammed')[0]!.by, 'you');
  steps(game, 0.05);
  assert.equal(game.bus.level, 0, 'and the hand is up again to see it');
  stepUntil(game, () => only(events, 'packed').length > 0);
  sound(game);

  // Whoever blows the small bus up has solved it, too.
  const bang = jammed();
  assert.equal(bang.game.do({ type: 'dive', to: 1 }), null);
  stepUntil(bang.game, () => bang.game.bus.phase === 'board');
  shove(bang.game);
  bang.game.tamper((_s, w) => (w.focus.shock['shove'] = 5));
  stepUntil(bang.game, () => only(bang.events, 'packed').length > 0);
  assert.deepEqual([only(bang.events, 'unjammed')[0]!.by, bang.game.bus.level], ['bang', 0]);
  sound(bang.game);

  // And whoever does not feel like it leaves.
  const road = jammed();
  assert.equal(road.game.do({ type: 'pullAway' }), null);
  assert.deepEqual(only(road.events, 'unjammed').map((e) => e.by), ['road']);
  stepUntil(road.game, () => road.game.bus.phase === 'board');
  sound(road.game);
});

test('a burst spits out the people of this district and nobody else; a third of them comes back by itself, and the giant at the door is a step further out', () => {
  for (const [at, before] of [['pier', 21_000], ['bazaar', 21_000], ['factory', 30_000]] as const) {
    const game = cityScene({ at, aboard: before });
    const events = record(game);
    const { kept } = cityLayer(game);
    onBeat(game);
    // Whoever stands in the doorway is not aboard.
    if (at === 'factory') stepUntil(game, () => did(events, 'whistle').some((e) => e.people! > 0));
    const aboard = crowded(game) - kept;
    assert.ok(aboard > before);
    blowUp(game);
    sound(game);
    const [spat] = only(events, 'spatOut');
    assert.equal(spat!.people, aboard);
    const held = heldAt(DISTRICTS.find((d) => d.id === at)!, aboard);
    assert.ok(held < aboard);
    assert.ok(Math.abs(spat!.back - Math.min(held, before + CITY.back * (aboard - before))) < 2, 'whoever was settled comes back, and a third of the others, but no more than have held');
    stepUntil(game, () => game.bus.phase === 'board');
    assert.equal(crowded(game), kept + spat!.back);
    assert.deepEqual(only(events, 'walkedBack').map((e) => e.people), [spat!.back]);
    sound(game);
    assert.ok(game.city!.giant!.left > 0);
  }
});

// To be bought

test('the parts of the city do what their tags say', () => {
  const own = (parts: Record<string, number>, at = 'pier'): { game: Game; events: GameEvent[] } => {
    const game = cityScene({ at, parts });
    return { game, events: record(game) };
  };
  const plain = own({});
  const bite = size(onBeat(plain.game, 1));
  assert.ok(size(onBeat(own({ hangar: 2 }).game, 1)) > 1.2 * bite);
  assert.ok(size(onBeat(own({ 'red-carpet': 1 }).game, 1)) > 1.5 * bite);
  assert.ok(own({ steamroller: 3 }).game.live().sheet.room > 1.24 * plain.game.live().sheet.room);
  assert.ok(own({ lane: 4 }).game.live().sheet.room > 1.14 * plain.game.live().sheet.room);

  const crane = own({ crane: 1 });
  onBeat(crane.game, 0);
  assert.ok(did(crane.events, 'lifts')[0]!.people! > 0.2 * bite);

  const ball = own({ 'wrecking-ball': 2 });
  steps(ball.game, 9 * ball.game.breath.period);
  assert.ok(did(ball.events, 'knocks').length >= 2);

  const mill = own({ windmill: 1 });
  onBeat(mill.game);
  mill.game.tamper((s) => ((s.layers['dough'] as unknown as { pockets: unknown[] }).pockets.push({ id: s.nextId++, x: 0.05, y: 0.5, vx: 0, vy: 0, size: 300, mine: true })));
  stepUntil(mill.game, () => did(mill.events, 'winds').length > 0 || mill.game.state.time > 40, 60);
  assert.ok(did(mill.events, 'winds').length > 0);

  const soap = own({ 'soap-bucket': 1 });
  nearlyIn(soap.game, 600);
  onBeat(soap.game, 1);
  assert.equal(did(soap.events, 'slides').length, 1);
  assert.equal(soap.game.state.stats.giants, 1);

  const cannon = own({ confetti: 1 });
  nearlyIn(cannon.game, 30);
  onBeat(cannon.game);
  assert.ok(cannon.game.state.breath.sigh >= 1.8);

  const flat = (parts: Record<string, number>): number => {
    const { game, events } = own(parts);
    game.tamper((s, w) => (s.bus.riders.push({ id: s.nextId++, kind: 'ferry', people: 100, load: 2000, fare: 100, season: false }), (cityLayer(game).rest -= 100), w.touch()));
    game.tamper(() => (cityLayer(game).folding = 0.1));
    stepUntil(game, () => only(events, 'packed').length > 0);
    return only(events, 'packed')[0]!.parcel.load;
  };
  assert.ok(Math.abs(flat({ 'coffee-urn': 1 }) / flat({}) - 0.8) < 0.01);

  const rope = own({ 'tow-rope': 1 });
  onBeat(rope.game);
  assert.equal(rope.game.do({ type: 'pullAway' }), null);
  stepUntil(rope.game, () => did(rope.events, 'tows').length > 0);
  sound(rope.game);

  const toll = own({ turnstile: 1 });
  onBeat(toll.game);
  assert.equal(toll.game.do({ type: 'pullAway' }), null);
  assert.ok(only(toll.events, 'paid')[0]!.receipt.tips > 0);

  const [none, back] = [own({}), own({ 'return-tickets': 1 })].map(({ game, events }) => {
    const { kept } = cityLayer(game);
    for (let i = 0; i < 40 && crowded(game) - kept < 2800; i++) onBeat(game);
    blowUp(game);
    const [spat] = only(events, 'spatOut');
    return spat!.back / spat!.people;
  });
  assert.ok(none! < 0.4 && back! > 0.6);

  const bag = own({ 'air-bag': 1 });
  onBeat(bag.game);
  bag.game.tamper((s) => ((s.bus.shock['shove'] = 5), delete s.parts['evil-eye']));
  stepUntil(bag.game, () => only(bag.events, 'rescued').length > 0);
  assert.ok(did(bag.events, 'pops')[0]!.people! > 0 && bag.game.bus.scream === null);
  sound(bag.game);

  const coins = (parts: Record<string, number>): number => {
    const { game, events } = own(parts);
    nearlyIn(game, 30);
    onBeat(game);
    return only(events, 'swallowed')[0]!.coins;
  };
  assert.ok(Math.abs(coins({ triplicate: 1 }) / coins({}) - 3) < 0.01);
});

// The end

const lastGiant = (): Game => {
  const all = peopleIn(DISTRICTS.at(-1)!);
  const game = cityScene({ at: 'high-rise', aboard: all - 40 });
  return game;
};

test('999,999: the street is empty, nobody comes, the driver climbs down, queues, and is shoved: exactly one million', () => {
  const game = lastGiant();
  const events = record(game);
  onBeat(game);
  assert.deepEqual([crowded(game), game.state.best, game.city!.outside], [999_999, 999_999, 1]);
  assert.equal(game.do({ type: 'pullAway' }), null);
  stepUntil(game, () => game.bus.phase === 'board');
  assert.deepEqual(only(events, 'emptied').map((e) => [e.district, e.left]), [['high-rise', 0]]);
  assert.deepEqual([game.city!.stage, game.city!.district, game.bus.queue.length, crowded(game)], ['empty', null, 0, 999_999]);
  // Nobody to shove, and the cord does not help.
  assert.equal(game.do({ type: 'beginShove' }), 'nobody');
  assert.deepEqual([game.mayPullAway, game.do({ type: 'pullAway' })], [false, 'not-now']);
  steps(game, ENDING.empty + 0.1);
  assert.equal(game.city!.stage, 'walk');
  steps(game, ENDING.walk + 0.1);
  assert.equal(game.city!.stage, 'queue');
  assert.deepEqual(game.bus.queue.map((p) => [p.kind, p.people]), [['driver', 1]]);
  sound(game);
  steps(game, 30);
  assert.equal(game.city!.stage, 'queue', 'the driver has time');
  let done = 0;
  game.events.on('actDone', (e) => void (done += e.act === 'city' ? 1 : 9));
  const last = shove(game);
  assert.deepEqual([last.parties.map((p) => p.kind), crowded(game), game.state.best, game.city!.outside], [['driver'], EVERYBODY, EVERYBODY, 0]);
  assert.deepEqual(only(events, 'ending').map((e) => e.stage), ['empty', 'walk', 'queue', 'over']);
  assert.deepEqual([done, only(events, 'milestone').at(-1)!.id, game.goal, only(events, 'save').at(-1)!.why], [1, 'million', null, 'act']);
  sound(game);
  // And then nothing more is asked of anybody.
  assert.equal(game.do({ type: 'pullAway' }), 'not-now');
  steps(game, 20);
  assert.deepEqual([crowded(game), game.bus.scream, done], [EVERYBODY, null, 1]);
});

test('a burst at the very end takes nobody but the last few with it, and then it ends all the same', () => {
  const game = lastGiant();
  onBeat(game);
  blowUp(game);
  sound(game);
  stepUntil(game, () => game.bus.phase === 'board');
  assert.ok(game.city!.giant!.left > 0 && game.city!.giant!.left <= 40);
  play(game, new SteadyHand(1), { until: (g) => g.city!.stage === 'over', most: 300 });
  assert.equal(crowded(game), EVERYBODY);
  // Also with the driver in the queue, in the hand or aboard: they get up and queue again.
  const again = lastGiant();
  play(again, new SteadyHand(1), { until: (g) => g.city!.stage === 'queue' && g.bus.hand !== null, most: 300 });
  again.tamper((s) => (s.bus.shock['shove'] = 5));
  play(again, new SteadyHand(1), { until: (g) => g.city!.stage === 'over', most: 300 });
  sound(again);
});

// Saved at any moment

test('in every district: play, burst, save, load, and it goes on in the same way; nobody is lost at any moment', () => {
  DISTRICTS.forEach((d, i) => {
    const game = cityScene({ at: d.id, seed: i, money: 2e8, parts: { crane: 1, 'wrecking-ball': 1, windmill: 1, 'tow-rope': 1, 'return-tickets': 1, ...(i % 2 && { 'soap-bucket': 1, 'air-bag': 1 }) } });
    const count = { until: () => (sound(game), false), dt: 1 / 30 };
    play(game, new SteadyHand(i), { ...count, most: 25 + 3 * i });
    game.tamper((s) => (s.bus.shock['shove'] = 5));
    play(game, new SteadyHand(i, { startled: 9 }), { ...count, most: 6 + i });
    const copy = copyOf(game);
    assert.deepEqual([copy.state, copy.city, copy.live().sheet], [game.state, game.city, game.live().sheet]);
    const [a, b] = [record(game), record(copy)];
    for (const g of [game, copy]) play(g, new SteadyHand(3), { most: 45, dt: 1 / 40 });
    assert.ok(a.length > 30);
    assert.deepEqual(b, a, d.id);
    assert.equal(copy.save(), game.save());
    sound(game);
  });
});

test('saved in every stage of the end as well', () => {
  const game = lastGiant();
  onBeat(game);
  game.do({ type: 'pullAway' });
  for (const stage of ['work', 'empty', 'walk', 'queue', 'over'] as const) {
    play(game, new SteadyHand(1), { until: (g) => g.city!.stage === stage, most: 200 });
    if (stage !== 'over') steps(game, 1);
    const copy = copyOf(game);
    assert.deepEqual(copy.city, game.city);
    play(copy, new SteadyHand(2), { until: (g) => g.city!.stage === 'over', most: 200 });
    assert.deepEqual([crowded(copy), copy.city!.stage], [EVERYBODY, 'over'], stage);
    sound(copy);
  }
});

test('an impossible city is refused', () => {
  const game = cityScene({ at: 'high-rise' });
  onBeat(game);
  const why = (change: (s: Record<string, any>) => void): string => {
    const copy = copyOf(game);
    copy.tamper((s) => change(s.layers['city'] as Record<string, any>));
    const read = Game.load(copy.save(), WHOLE);
    return read.ok ? 'loaded' : read.why;
  };
  assert.equal(why(() => {}), 'loaded');
  const bad: ((s: Record<string, any>) => void)[] = [
    (s) => s.kept++, (s) => s.rest--, (s) => (s.back = 1), (s) => (s.stack = -1), (s) => s.done.pop(), (s) => (s.done[0] = s.done[1]), (s) => (s.at = 'atlantis'), (s) => (s.at = null), (s) => (s.stage = 'over'),
    (s) => (s.stage = 'party'), (s) => (s.memo = { floors: 12 }), (s) => (s.memo = { laps: -1 }), (s) => (s.folding = 'soon'), (s) => (s.jam = 1.5),
  ];
  for (const [i, change] of bad.entries()) assert.equal(why(change), 'invalid', `number ${i}: ${change}`);
});

test('the whole city with a steady hand: every district, the same seed the same game, and a million at the end', () => {
  // The second one only for a while: at the same moment it must be the same.
  const run = (most: number, look = most) => {
    const read = Game.load(readFileSync('src/core/save/old/v4-at-50000.txt', 'utf8'), WHOLE);
    assert.ok(read.ok);
    const { game } = read;
    const from = game.state.time;
    const emptied: string[] = [];
    game.events.on('emptied', (e) => emptied.push(e.district));
    let [i, save] = [0, ''];
    const until = (): boolean => {
      if (++i === look * 25) save = game.save();
      if (i % 50 === 0 && game.city) sound(game);
      return i > look * 25 && (most === look || game.city?.stage === 'over');
    };
    play(game, new SteadyHand(4), { most, dt: 1 / 25, until });
    return { game, emptied, save, minutes: (game.state.time - from) / 60 };
  };
  const [a, b] = [run(7200, 600), run(601, 600)];
  assert.deepEqual([crowded(a.game), a.emptied.length], [EVERYBODY, 10]);
  assert.ok(a.minutes > 40 && a.minutes < 95, `${a.minutes} minutes`);
  assert.ok(a.save !== '' && a.save === b.save);
});
