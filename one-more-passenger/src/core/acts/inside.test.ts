import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Rng } from '../../engine/rng.ts';
import { ACT3, CALLS, FOLD } from '../data/act3.ts';
import type { GameEvent } from '../events.ts';
import { Game, WHOLE } from '../game.ts';
import { play } from '../play/player.ts';
import { SteadyHand } from '../play/steady.ts';
import { faults } from '../save/faults.ts';
import { BEAT, crowded, DT, FULL, headcount, insideLayer, insideScene, only, record, shove, stepUntil } from '../testing.ts';

const steps = (game: Game, seconds: number): void => {
  for (let t = 0; t < seconds; t += DT) game.step(DT);
};
const small = (game: Game, level = 1) => game.inside!.buses[level - 1]!;
const dive = (game: Game, to = 1): void => {
  assert.equal(game.do({ type: 'dive', to }), null);
  stepUntil(game, () => game.bus.phase === 'board' && game.bus.next === 0);
};
/** A load of so many shoves, folded. Returns what was told of it. */
const load = (game: Game, shoves = 8) => {
  const events = record(game);
  const { level } = game.bus;
  for (let i = 0; i < shoves; i++) shove(game);
  assert.equal(game.do({ type: 'pullAway' }), null);
  stepUntil(game, () => only(events, 'folded').some((e) => e.level === level));
  return { folding: only(events, 'folding').find((e) => e.level === level)!, folded: only(events, 'folded').find((e) => e.level === level)! };
};
const sound = (game: Game): void => {
  assert.equal(headcount(game), crowded(game));
  game.tamper((_s, w) => assert.deepEqual(faults(w), []));
};
const evening = (): Game => {
  const read = Game.load(readFileSync('src/core/save/old/v3-at-2000.txt', 'utf8'), WHOLE);
  assert.ok(read.ok);
  play(read.game, new SteadyHand(4), { until: (g) => g.state.act === 'inside' && g.bus.phase === 'board', most: 600 });
  assert.equal(read.game.state.act, 'inside');
  return read.game;
};
/** Plays on, and counts everybody after every single step. */
const counted = (game: Game, hand: SteadyHand, seconds: number, dt = 1 / 40): void => {
  play(game, hand, { most: seconds, dt, until: () => (assert.equal(headcount(game), crowded(game)), false) });
  sound(game);
};

// In and out

test('somebody calls from inside once the bus is half full, and then one can go in: to the bus of Act I, with the crowd out here around it', () => {
  const early = insideScene({ fill: 0.2, guide: true });
  assert.deepEqual([early.inside!.deepest, early.do({ type: 'dive', to: 1 })], [0, 'not-now']);
  const game = insideScene({ guide: true });
  assert.equal(game.inside!.guide, 'dive');
  const events = record(game);
  const before = crowded(game);
  assert.equal(game.do({ type: 'dive', to: 1 }), null);
  const [dived] = only(events, 'dived');
  assert.deepEqual([dived!.from, dived!.to, dived!.by, dived!.seconds > 0.5], [0, 1, 'you', true]);
  assert.equal(game.bus.level, 1);
  stepUntil(game, () => game.bus.phase === 'board');
  assert.ok(game.bus.queue.length >= 3 && game.bus.queue.every((p) => p.people === small(game).size));
  assert.ok(game.live().openings.includes('window') && game.live().sheet.tempo !== game.live(game.state.bus).sheet.tempo);
  assert.equal(crowded(game), before, 'whoever is in there is still aboard');
  sound(game);
});

test('the first time: go in, shove, pull away, watch, come out; and the conductors wait, but not for ever', () => {
  const game = insideScene({ guide: true, fill: 0.6 });
  const events = record(game);
  dive(game);
  assert.ok(game.inside!.resting);
  load(game);
  assert.equal(game.do({ type: 'dive', to: 0 }), null);
  steps(game, 0.1);
  assert.deepEqual(only(events, 'guide').map((e) => e.step), ['shove', 'leave', 'watch', 'surface', null]);
  assert.ok(!game.inside!.resting);
  const lost = insideScene({ guide: true, fill: 0.6 });
  dive(lost);
  steps(lost, 80);
  assert.ok(!lost.inside!.resting && lost.inside!.depth === 1, 'whoever stays in there does not stop the world');
});

test('coming out again: the load goes on without a driver, or is given back; whoever is in the hand goes back to the queue', () => {
  const game = insideScene();
  dive(game);
  game.do({ type: 'beginShove' });
  assert.equal(game.do({ type: 'dive', to: 0 }), null);
  assert.deepEqual([game.bus.level, small(game).bus.hand, game.do({ type: 'dive', to: 0 }), game.do({ type: 'dive', to: 3 })], [0, null, 'not-now', 'not-now']);
  steps(game, 1);
  assert.ok(small(game).away);
  sound(game);
});

// Folding

test('a load is folded: they take much less room, all of them are still there, and they pay more', () => {
  const game = insideScene();
  const { fill, people } = game.live(game.state.bus);
  const { plain } = game.worth;
  dive(game);
  const { folding, folded } = load(game, 10);
  assert.equal(folding.seconds, FOLD.pop);
  assert.ok(folded.parcel.people > 0.2 * people, `${folded.parcel.people} of ${people}`);
  assert.ok(folded.flat < 0.75 && folded.room > 0.05, `${folded.flat}, ${folded.room}`);
  assert.ok(game.live(game.state.bus).fill < fill - 0.05);
  assert.ok(folded.parcel.fare > 3 * folded.parcel.people);
  assert.equal(small(game).parcels, 1);
  sound(game);
  game.do({ type: 'dive', to: 0 });
  steps(game, 1);
  assert.ok(game.worth.plain > 1.5 * plain);
  const { worth } = game;
  const events = record(game);
  game.do({ type: 'pullAway' });
  assert.equal(only(events, 'paid')[0]!.receipt.total, worth.total, 'worth is what is paid');
  steps(game, 6);
  sound(game);
});

test('the tighter in there, the flatter the parcel, and the more it pays for each', () => {
  const [few, many] = [4, 11].map((n) => {
    const game = insideScene({ fill: 0.75 });
    dive(game);
    const { folding, folded } = load(game, n);
    return { cram: folding.receipt.cram, flat: folded.flat, each: folded.parcel.fare / folded.parcel.people };
  }) as [{ cram: number; flat: number; each: number }, { cram: number; flat: number; each: number }];
  assert.ok(many.cram > few.cram + 0.3 && many.flat < few.flat - 0.03 && many.each > few.each * 1.05, JSON.stringify([few, many]));
});

test('the picture folds as long as the rules do', () => {
  const art = readFileSync('src/render/interior/fold.ts', 'utf8');
  const number = (name: string): number => Number(new RegExp(`${name} = ([\\d.]+)`).exec(art)![1]);
  assert.ok(Math.abs(number('FOLD_SECONDS') * number('POP') - FOLD.pop) < 0.001);
});

test('just in time: a parcel stops the scream outside, which one hears for longer in there', () => {
  const game = insideScene({ fill: 0.9 });
  dive(game);
  for (let i = 0; i < 9; i++) shove(game);
  game.do({ type: 'pullAway' });
  const events = record(game);
  game.tamper((s) => (s.bus.shock['wasp'] = 1.2));
  stepUntil(game, () => only(events, 'scream').some((e) => e.level === 0));
  const [scream] = only(events, 'scream');
  assert.equal(scream!.cause.tip, 'away');
  assert.ok(game.live(game.state.bus).sheet.scream > 2);
  game.tamper((s) => (s.bus.shock = {}));
  stepUntil(game, () => only(events, 'folded').length > 0);
  steps(game, 0.1);
  assert.equal(game.state.bus.scream, null);
  assert.deepEqual(only(events, 'rescued').map((e) => [e.level, e.part]), [[0, 'inside']]);
});

// Bursts

test('a burst inside gives everybody back and shakes the bus around; a mattress helps', () => {
  const shock = (parts: Record<string, number>): number => {
    const game = insideScene({ parts });
    const events = record(game);
    dive(game);
    const people = crowded(game);
    for (let i = 0; i < 5; i++) shove(game);
    game.tamper((_s, w) => (w.focus.shock['wasp'] = 3));
    stepUntil(game, () => only(events, 'shaken').length > 0);
    assert.equal(only(events, 'burst')[0]!.level, 1);
    assert.equal(game.state.stats.bursts, 0, 'it is not one of the street');
    assert.ok(crowded(game) >= people);
    assert.equal(only(events, 'folded').length, 0);
    sound(game);
    return only(events, 'shaken')[0]!.shock;
  };
  const [bare, soft] = [shock({}), shock({ mattress: 1 })];
  assert.ok(bare > 0.05 && Math.abs(soft / bare - 0.35) < 0.05, `${bare}, ${soft}`);
});

test('near the limit a burst inside sets off the one outside; the hand is thrown out, and half of the parcels are carried back in', () => {
  const lost = (parts: Record<string, number>) => {
    const game = insideScene({ fill: 0.8, parts });
    dive(game);
    load(game, 5);
    stepUntil(game, () => game.bus.phase === 'board' && game.bus.next === 0);
    load(game, 5);
    const events = record(game);
    // Once the evil eye has held it, and then it goes.
    stepUntil(game, () => (game.tamper((s) => (s.bus.shock['wasp'] = 3)), only(events, 'burst').some((e) => e.level === 0)));
    assert.deepEqual(only(events, 'dived').map((e) => [e.to, e.by]), [[0, 'burst']]);
    const [e] = only(events, 'rescuedParcels');
    assert.ok(only(events, 'burst')[0]!.coins >= 0 && small(game).away);
    game.tamper((_s, w) => assert.deepEqual(faults(w), []));
    stepUntil(game, () => game.bus.phase === 'board');
    assert.equal(small(game).parcels, e!.parcels.length, 'they are there at the next door');
    sound(game);
    return [e!.parcels.length, e!.lost];
  };
  assert.deepEqual(lost({}), [1, 1]);
  assert.deepEqual(lost({ wax: 1 }), [2, 0]);
});

test('what is tight outside presses on the bus inside', () => {
  const press = (fill: number): number => {
    const game = insideScene({ fill });
    dive(game);
    return small(game).press;
  };
  assert.equal(press(0.5), 0);
  assert.ok(press(0.93) > 0.03);
});

// Nobody gets lost

test('everybody is somewhere, after every single step of three evenings, with three levels and all the parts', () => {
  const parts = Object.fromEntries(ACT3.parts.map((p) => [p.id, p.price.length]));
  counted(evening(), new SteadyHand(3, { nerve: 1 }), 200);
  const deep = insideScene({ best: 16_000, parts, fill: 0.6, crew: true });
  const events = record(deep);
  counted(deep, new SteadyHand(8, { nerve: 0.95 }), 300);
  assert.ok(only(events, 'folded').some((e) => e.level === 2) && only(events, 'folded').some((e) => e.level === 1), 'both levels');
  const wild = insideScene({ best: 16_000, seed: 4, crew: true });
  const boom = record(wild);
  counted(wild, new SteadyHand(9, { nerve: 9, startled: 9 }), 250);
  assert.ok(only(boom, 'burst').some((e) => e.level === 0) && only(boom, 'burst').some((e) => e.level === 1));
});

// The third level, and those who drive it

test('one more level opens in the bus inside, once there are enough people', () => {
  const calls = (best: number): number => {
    const game = insideScene({ best });
    dive(game);
    for (let i = 0; i < 7; i++) shove(game);
    steps(game, 0.1);
    return game.inside!.deepest;
  };
  assert.equal(calls(CALLS.third - 1), 1);
  assert.equal(calls(CALLS.third), 2);
  const game = insideScene({ best: CALLS.third });
  dive(game);
  for (let i = 0; i < 7; i++) shove(game);
  dive(game, 2);
  assert.equal(game.bus.level, 2);
  const { fill } = small(game).bus.riders.length > 0 ? game.live(small(game).bus) : { fill: 0 };
  const { folded } = load(game, 4);
  assert.equal(folded.level, 2);
  assert.ok(game.live(small(game).bus).fill < fill);
  sound(game);
});

test('the apprentice drives while you are elsewhere, learns by watching, and never as well as you', () => {
  const alone = insideScene({ parts: { apprentice: 4 }, fill: 0.55 });
  const events = record(alone);
  assert.equal(small(alone).driver, 'apprentice');
  const before = small(alone).helper!.skill;
  stepUntil(alone, () => only(events, 'folded').length > 0, 60);
  assert.equal(only(events, 'folding')[0]!.by, 'apprentice');
  assert.equal(small(alone).helper!.skill, before, 'nobody has shown him anything');
  const game = insideScene({ parts: { apprentice: 4 } });
  dive(game);
  assert.equal(small(game).driver, 'you');
  const heard = record(game);
  load(game, 10);
  assert.ok(only(heard, 'learnt').length === 1 && small(game).helper!.skill > before);
  assert.ok(small(insideScene({ parts: { apprentice: 1 } })).helper!.can < 0.5);
});

// Parts

test('what the parts say is what they do', () => {
  const folded = (parts: Record<string, number>, shoves = 9) => {
    const game = insideScene({ parts });
    dive(game);
    return { game, ...load(game, shoves) };
  };
  const plain = folded({});
  assert.ok(folded({ string: 1 }).folded.flat < plain.folded.flat * 0.93);
  assert.ok(folded({ 'parcel-press': 1 }).folded.flat < plain.folded.flat * 0.95);
  assert.equal(folded({ 'false-floor': 1 }).folded.parcel.load, 0);
  assert.ok(plain.folded.coins === 0 && folded({ postage: 1 }).folded.coins > 0);
  const seconds = (parts: Record<string, number>): number => {
    const game = insideScene({ parts });
    const events = record(game);
    game.do({ type: 'dive', to: 1 });
    return only(events, 'dived')[0]!.seconds;
  };
  assert.ok(Math.abs(seconds({ slide: 1 }) - seconds({}) / 2) < 1e-9);

  const swan = insideScene({ parts: { origami: 1 }, fill: 0.8 });
  dive(swan);
  load(swan, 6);
  const [first] = swan.state.bus.riders.filter((p) => p.kind === 'parcel');
  stepUntil(swan, () => swan.bus.phase === 'board' && swan.bus.next === 0);
  load(swan, 6);
  assert.ok(swan.state.bus.riders.find((p) => p.id === first!.id)!.load < first!.load);

  const tube = insideScene({ parts: { tube: 1 } });
  dive(tube);
  const events = record(tube);
  assert.equal(tube.do({ type: 'use', part: 'tube' }), null);
  steps(tube, 0.1);
  assert.ok(only(events, 'tube').length === 1 && only(events, 'paid').length === 1);
  sound(tube);

  const bell = insideScene({ parts: { doorbell: 1 } });
  dive(bell);
  const rings = record(bell);
  bell.tamper((s) => (s.bus.shock['wasp'] = 0.5));
  steps(bell, 0.1);
  assert.ok(only(rings, 'bell').length === 1 && bell.inside!.resting);
});

// Stops inside

test('stops inside: lost property is picked up, the cat is walked round, and light is made by ear', () => {
  const at = (mood: string): { game: Game; events: GameEvent[] } => {
    const game = insideScene({ best: 16_000 });
    game.tamper((s) => {
      s.moods.seen = Object.fromEntries([...WHOLE.moods.keys()].filter((id) => id !== mood).map((id) => [id, 1]));
      insideLayer(game).turn = { last: null, wait: 0 };
    });
    const events = record(game);
    dive(game);
    assert.equal(game.mood?.id, mood);
    return { game, events };
  };
  const lost = at('lost-property');
  for (let i = 0; i < 9 && !lost.game.mood!.pick; i++) shove(lost.game, BEAT);
  assert.ok(lost.game.mood!.pick);
  assert.equal(lost.game.do({ type: 'use', part: 'lost-property' }), null);
  assert.ok(!lost.game.mood!.pick && lost.game.worth.mood > 0);

  const cat = at('cats-door');
  const { taken } = cat.game.mood!;
  assert.ok(cat.game.live().openings.includes(taken!));
  shove(cat.game, BEAT, { opening: cat.game.live().openings.find((o) => o !== taken)! });
  const won = cat.game.worth.mood;
  assert.ok(won > 0);
  shove(cat.game, BEAT, { opening: cat.game.mood!.taken! });
  assert.ok(cat.game.worth.mood < won && only(cat.events, 'antic').some((e) => e.what === 'wakes'));

  const dark = at('blackout');
  assert.ok(dark.game.mood!.dark);
  shove(dark.game, FULL);
  assert.equal(dark.game.worth.mood, 0);
  shove(dark.game, BEAT);
  assert.ok(!dark.game.mood!.dark && dark.game.worth.mood > 0);
});

// From act to act, and the save

test('at two thousand the act changes: the old wall is bolted on, somebody calls, and it ends at fifty thousand', () => {
  const game = evening();
  assert.equal(game.state.parts['crew'], 5);
  assert.ok(game.wall.offers.every((o) => ACT3.parts.some((p) => p.id === o.part.id)) && game.wall.offers.length > 0);
  const events = record(game);
  play(game, new SteadyHand(2), { until: () => only(events, 'dived').length > 0, most: 200 });
  assert.ok(only(events, 'calls')[0]!.first);
  game.tamper((s, w) => {
    s.bus.riders.push({ id: s.nextId++, kind: 'regular', people: 50_000, load: 5, fare: 5, season: false });
    w.touch();
  });
  game.do({ type: 'dive', to: 0 });
  shove(game);
  game.do({ type: 'pullAway' });
  stepUntil(game, () => only(events, 'actDone').length > 0);
  assert.equal(only(events, 'actDone')[0]!.act, 'inside');
});

test('saved at any moment in there, the game goes on as if nothing had happened', () => {
  const dice = new Rng(3);
  const seen = new Set<string>();
  for (let round = 0; round < 10; round++) {
    const game = insideScene({ best: 16_000, seed: round + 1, fill: 0.6, crew: true, parts: round % 2 ? { apprentice: 3, cousin: 1, conveyor: 1, 'second-small': 1 } : {} });
    play(game, new SteadyHand(round, { nerve: 1.1 }), { most: dice.range(3, 60) });
    const wanted = (['fold', 'deep', 'hand', 'inside', 'apprentice'] as const)[round % 5]!;
    const there = (): boolean => {
      const { depth, buses } = game.inside!;
      if (wanted === 'fold') return buses.some((b) => b.folding !== null);
      if (wanted === 'deep') return depth === 2;
      if (wanted === 'hand') return depth > 0 && game.bus.hand !== null;
      return wanted === 'inside' ? depth === 1 : round % 2 === 0 || buses.some((b) => b.driver === 'apprentice' && b.bus.riders.length > 0);
    };
    play(game, new SteadyHand(round), { until: there, most: 400 });
    if (there()) seen.add(wanted);
    const loaded = Game.load(game.save(), WHOLE);
    assert.ok(loaded.ok, loaded.ok ? '' : loaded.detail);
    const copy = loaded.game;
    assert.deepEqual(copy.state, game.state);
    assert.deepEqual([copy.inside, copy.strain(), copy.live().sheet], [game.inside, game.strain(), game.live().sheet]);
    const [a, b] = [record(game), record(copy)];
    for (const g of [game, copy]) play(g, new SteadyHand(3, { nerve: 1 }), { most: 30, dt: 1 / 50 });
    assert.deepEqual(b, a);
    assert.equal(copy.save(), game.save());
  }
  assert.equal(seen.size, 5, [...seen].join());
});

test('an impossible bus inside is refused', () => {
  const game = insideScene();
  dive(game);
  shove(game);
  const text = (change: (d: any) => void): boolean => {
    const twin = Game.load(game.save(), WHOLE);
    assert.ok(twin.ok);
    let bad: string[] = [];
    twin.game.tamper((s, w) => {
      change(s.layers['inside']);
      w.touch();
      bad = faults(w);
    });
    return bad.length > 0 || !Game.load(twin.game.save(), WHOLE).ok;
  };
  assert.ok(!text(() => {}));
  for (const [i, change] of [
    (d: any) => (d.depth = 2), (d: any) => (d.decks[0].size = 0), (d: any) => (d.decks[0].bus.level = 2), (d: any) => (d.decks[0].fold = { left: 1, cram: 2, pays: 3 }), (d: any) => (d.guide = 9),
    (d: any) => (d.saved = [{ ...d.decks[0].bus.riders[0] }]), (d: any) => (d.decks = []),
  ].entries()) assert.ok(text(change), `number ${i}`);
});

test('whoever does nothing at all is driven by the conductors, out here and in there, and nothing bursts', () => {
  for (const depth of [0, 1]) {
    const game = insideScene({ parts: { cord: 1 } });
    if (depth > 0) dive(game);
    const events = record(game);
    for (let i = 0; i < 150 * 30; i++) game.step(DT);
    assert.equal(only(events, 'burst').filter((e) => e.level === 0).length, 0, `depth ${depth}`);
    assert.ok(only(events, 'relief').length >= 1, `depth ${depth}`);
    assert.equal(game.inside!.depth, depth);
    sound(game);
  }
});

test('where somebody counts heads the conductors stop, but not for ever: with the only one who can count in there, the street in the belly would run dry', () => {
  /** The most who were aboard at this stop, and how many were wanted. */
  const at = (inside: boolean): [number, number] => {
    const game = insideScene({ fill: 0.5, crew: true, parts: { crew: 3 } });
    game.tamper((s, w) => {
      s.bus.trip.mood = 'photo';
      w.touch(s.bus);
      for (const x of w.live(s.bus).effects) if (x.from === 'photo') x.rule.ready?.(x.effect, x, w, s.bus);
    });
    // Few enough that the room is not the end of it.
    const { used } = game.state.bus.trip;
    const exactly = crowded(game) + 120;
    game.tamper((s, w) => {
      s.bus.trip.used[Object.keys(used).find((k) => used[k] === game.mood!.exactly)!] = exactly;
      w.touch(s.bus);
    });
    assert.equal(game.mood!.exactly, exactly);
    if (inside) dive(game);
    const { place } = game.state.bus;
    let most = 0;
    for (let t = 0; t < 200 && game.state.bus.phase === 'board' && game.state.bus.place === place; t += DT) {
      // Somebody is there, or the conductors would drive.
      game.do({ type: 'here' });
      game.step(DT);
      most = Math.max(most, crowded(game));
    }
    return [most, exactly];
  };
  const [out, wanted] = at(false);
  assert.ok(out <= wanted, `outside ${out} of ${wanted}`);
  const [down, same] = at(true);
  assert.ok(down > same, `inside ${down} of ${same}`);
});
