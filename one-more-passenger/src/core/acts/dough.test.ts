import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { KindDef, PartDef } from '../content.ts';
import { ACT1 } from '../data/act1.ts';
import { ACT2, AIR } from '../data/act2.ts';
import { Game, WHOLE } from '../game.ts';
import { play } from '../play/player.ts';
import { SteadyHand } from '../play/steady.ts';
import { makeParty, refill } from '../queue.ts';
import { makeRulebook } from '../rulebook.ts';
import { faults } from '../save/faults.ts';
import { levelsOf } from '../shop.ts';
import { BEAT, doughScene, DT, FULL, GOOD, layerOf, only, record, scene, shove, stepUntil, streetBus, stroke } from '../testing.ts';
import { apart } from './air.ts';
import { dough, flowOf } from './dough.ts';
import { stop } from './stop.ts';

const line = Array.from({ length: 8 }, () => 'regular');
const steps = (game: Game, seconds: number): void => {
  for (let t = 0; t < seconds; t += DT) game.step(DT);
};
const onlyPocket = (game: Game) => {
  const { pockets } = game.belly!;
  assert.equal(pockets.length, 1);
  return pockets[0]!;
};
const INHALE = 0.08;
const EXHALING = 0.72;

// Air

test('every shove drags air in, a badly timed one more; it takes room and strains the bus, and nobody pays for it', () => {
  const after = (at: number) => {
    const game = doughScene({ aboard: { regular: 6 }, line });
    const events = record(game);
    shove(game, at);
    assert.equal(only(events, 'air').length, 1);
    const { fill, packed, load, people } = game.live();
    assert.ok(fill > packed && load > people);
    assert.ok(game.strainParts().acts['dough']! > 0, 'its room is on its own account');
    return game.belly!.air;
  };
  const [good, bad] = [after(BEAT), after(FULL)];
  assert.ok(good > 0.02 && bad > good * 1.15, `${good}, ${bad}`);

  const pays = (pockets: { x: number; y: number; share: number }[]) => doughScene({ aboard: { regular: 13 }, line, pockets }).worth;
  assert.deepEqual(pays([{ x: 0.5, y: 0.5, share: 0.1 }]), pays([]));
  assert.equal(doughScene().live().sheet.room, scene().live().sheet.room, 'and Act I is as it was');
});

test('what the hand feels before it lets go counts the air that would come along', () => {
  const game = doughScene({ aboard: { regular: 10 }, line });
  stepUntil(game, () => game.breath.phase > GOOD - 0.1 && game.breath.phase < GOOD);
  game.do({ type: 'beginShove' });
  stepUntil(game, () => game.bus.hand!.reach === 0 && game.breath.phase > GOOD);
  const { risk } = game;
  game.do({ type: 'endShove' });
  assert.ok(Math.abs(game.strain() - risk) < 0.02, `${risk} and then ${game.strain()}`);
});

test('at most six pockets, and nothing of the air is lost', () => {
  const game = doughScene({ parts: { weld: 9 }, line });
  let came = 0;
  game.watch((e) => e.type === 'shoved' && (came += e.shove.parties.length));
  const held = (): number => layerOf(game).pockets.reduce((n, p) => n + p.size, 0) + layerOf(game).leaving.reduce((n, l) => n + l.left, 0);
  let most = 0;
  let before = held();
  for (let i = 0; i < 14; i++) {
    shove(game, i % 2 ? GOOD : FULL);
    most = Math.max(most, layerOf(game).pockets.length);
    assert.ok(held() > before - 1.2, 'it only gets less by going out');
    before = held();
  }
  assert.ok(came >= 14 && most > 1 && most <= AIR.most, `${most}`);
});

test('two that touch are one: the larger keeps its name, and it is as big as both', () => {
  const game = doughScene({ pockets: [{ x: 0.5, y: 0.5, share: 0.02 }, { x: 0.52, y: 0.5, share: 0.05 }, { x: 0.1, y: 0.3, share: 0.02 }] });
  const events = record(game);
  const [small, large] = game.belly!.pockets.map((p) => p.id);
  game.step(DT);
  const [e] = only(events, 'merged');
  assert.deepEqual([e!.pocket, e!.gone], [large, small]);
  assert.equal(game.belly!.pockets.length, 2);
  assert.ok(Math.abs(game.belly!.pockets.find((p) => p.id === large)!.share - 0.07) < 1e-9);
  // Tighter in one than in two: that is the price of waiting for a big one.
  const strain = (...shares: number[]): number =>
    doughScene({ aboard: { regular: 8 }, pockets: shares.map((share, i) => ({ x: 0.15 + 0.35 * i, y: 0.5, share })) }).strain();
  assert.ok(strain(0.12) > strain(0.06, 0.06) + 0.03);
});

// The hand

test('the dough gives way while they breathe in; while they breathe out it hardly does, and the bus shakes', () => {
  const push = (from: number) => {
    const game = doughScene({ aboard: { regular: 8 }, parts: {}, pockets: [{ x: 0.5, y: 0.5, share: 0.03 }] });
    let shock = 0;
    stepUntil(game, () => game.breath.phase >= from && game.breath.phase < from + 0.05);
    const { x } = onlyPocket(game);
    game.do({ type: 'knead', x: x + 0.09, y: 0.5 });
    for (let t = 0; t < 0.55; t += DT) {
      game.step(DT);
      shock = Math.max(shock, game.bus.shock['knead'] ?? 0);
    }
    return { moved: x - onlyPocket(game).x, shock };
  };
  const [good, bad] = [push(INHALE), push(EXHALING)];
  assert.ok(good.moved > 0.05, `${good.moved}`);
  assert.ok(good.moved > 2.5 * bad.moved && bad.moved > 0, `${good.moved}, ${bad.moved}`);
  assert.ok(good.shock < 0.001 && bad.shock > 0.02, `${good.shock}, ${bad.shock}`);
});

test('a big pocket is heavier and starts later than a small one, and all of them slide on after the hand has gone', () => {
  const way = (share: number) => {
    const game = doughScene({ pockets: [{ x: 0.6, y: 0.5, share }] });
    stepUntil(game, () => game.breath.phase >= INHALE && game.breath.phase < 0.12);
    game.do({ type: 'knead', x: 0.7, y: 0.5 });
    steps(game, 0.25);
    const at = onlyPocket(game).x;
    game.do({ type: 'lift' });
    steps(game, 0.4);
    return { pressed: 0.6 - at, slid: at - onlyPocket(game).x };
  };
  const [small, big] = [way(0.015), way(0.09)];
  assert.ok(small.pressed > big.pressed * 1.3, `${small.pressed}, ${big.pressed}`);
  assert.ok(small.slid > 0.01 && big.slid > 0.005);
});

test('one hand: it holds somebody at the door, or it is in the dough', () => {
  const game = doughScene({ aboard: { regular: 5 }, line, pockets: [{ x: 0.5, y: 0.5, share: 0.03 }] });
  stepUntil(game, () => game.bus.next === 0);
  assert.equal(game.do({ type: 'lift' }), 'hand-empty');
  assert.equal(game.do({ type: 'beginShove' }), null);
  assert.equal(game.do({ type: 'knead', x: 0.5, y: 0.5 }), 'hand-full');
  assert.equal(game.do({ type: 'aim', opening: null }), null);
  assert.equal(game.do({ type: 'endShove' }), null);
  assert.equal(game.do({ type: 'knead', x: 0.5, y: 0.5 }), null);
  steps(game, 0.2);
  assert.ok(game.belly!.hand!.press > 0.5);
  stepUntil(game, () => game.bus.next === 0);
  assert.equal(game.do({ type: 'beginShove' }), null);
  game.step(DT);
  assert.equal(game.belly!.hand, null);
});

test('it cannot knead what is not there', () => {
  const game = doughScene({ aboard: { regular: 9 }, line });
  for (const [x, y, force] of [[-0.1, 0.5], [0.5, 1.01], [NaN, 0.5], [0.5, 0.5, 2], [0.5, 0.5, NaN]] as const) {
    assert.equal(game.do({ type: 'knead', x, y, ...(force !== undefined && { force }) }), 'out-of-reach');
  }
  shove(game);
  assert.equal(game.do({ type: 'pullAway' }), null);
  assert.equal(game.do({ type: 'knead', x: 0.5, y: 0.5 }), 'not-now');
  assert.equal(scene({ line, book: WHOLE }).do({ type: 'knead', x: 0.5, y: 0.5 }), 'no-such-command', 'nor in Act I');
});

test('one stroke presses it out through the door, or through a vent if there is one near: pfffft, and the room comes back while it flows', () => {
  for (const [parts, pocket, path, via] of [
    [{}, { x: 0.78, y: 0.4, share: 0.05 }, [{ x: 0.7, y: 0.4 }, { x: 0.85, y: 0.4 }], null],
    [{ vent: 1 }, { x: 0.62, y: 0.6, share: 0.05 }, [{ x: 0.62, y: 0.45 }, { x: 0.62, y: 0.7 }], 0],
  ] as const) {
    const game = doughScene({ aboard: { regular: 9 }, parts, pockets: [pocket] });
    const events = record(game);
    const { fill } = game.live();
    stroke(game, INHALE, path, 0.6);
    const [e] = only(events, 'pfft');
    assert.ok(e, 'it is out');
    assert.equal(e.vent, via);
    assert.ok(e.mine && e.coins > 0 && e.size > 0.4);
    // (A stroke begins with a hand that lies on it, and that has squeezed a breath of it out already.)
    assert.ok(e.seconds <= flowOf(0.05) && e.seconds > flowOf(0.05) - 0.03);
    const now = game.live().fill;
    assert.ok(now < fill && now > game.live().packed, 'not all at once');
    stepUntil(game, () => only(events, 'aired').length === 1);
    assert.equal(only(events, 'aired')[0]!.pocket, e.pocket);
    assert.ok(Math.abs(game.live().fill - game.live().packed) < 1e-9 && game.belly!.leaving.length === 0);
    // It is paid with the fares.
    assert.ok(Math.abs(game.worth.tips - e.coins) <= 1, `${game.worth.tips}, ${e.coins}`);
  }
});

test('however large it is, a pocket that lies against the door goes out through it', () => {
  for (const share of [0.03, 0.1, 0.15, 0.22]) {
    const game = doughScene({ pockets: [{ x: 0.7, y: 0.4, share }] });
    const events = record(game);
    for (let i = 0; i < 4 && only(events, 'pfft').length === 0; i++) stroke(game, INHALE, [{ x: 0.55, y: 0.4 }, { x: 0.7, y: 0.4 }, { x: 0.9, y: 0.4 }], 0.8);
    assert.equal(only(events, 'pfft')[0]?.vent, null, `${share} of the room`);
  }
});

test('a big one pays more than two halves, and one that goes by itself next to nothing', () => {
  const out = (share: number, mine: boolean): number => {
    const game = doughScene({ parts: { weld: 9, benches: 1 }, aboard: { regular: 12 }, pockets: [{ x: 0.99, y: 0.5, share }] });
    layerOf(game).pockets[0]!.mine = mine;
    const events = record(game);
    game.step(DT);
    return only(events, 'pfft')[0]!.coins;
  };
  assert.ok(out(0.1, true) > 2.4 * out(0.05, true));
  assert.ok(out(0.1, false) < 0.25 * out(0.1, true));
  assert.ok(flowOf(0.01) < 0.7 && flowOf(0.1) === AIR.flow[1]);
});

test('vents can be moved along the roof, not onto each other', () => {
  const game = doughScene({ parts: { vent: 2 } });
  assert.deepEqual(game.belly!.vents, AIR.vents.slice(0, 2));
  assert.equal(game.do({ type: 'place', vent: 1, x: 0.2 }), null);
  assert.deepEqual(game.belly!.vents, [AIR.vents[0], 0.2]);
  assert.equal(game.do({ type: 'place', vent: 2, x: 0.5 }), 'nothing-to-use');
  assert.equal(game.do({ type: 'place', vent: 1, x: 1 }), 'out-of-reach');
  assert.equal(game.do({ type: 'place', vent: 1, x: AIR.vents[0] + 0.02 }), 'no-such-opening');
  game.tamper((s, w) => (s.parts['vent'] = 3, w.touch()));
  assert.deepEqual(game.belly!.vents, [AIR.vents[0], 0.2, AIR.vents[2]], 'the third where the welder has left it');
});

// Conductors

test('conductors shove by themselves, each in a rhythm of their own, with people from further back, and leave the end to you', () => {
  const game = doughScene({ parts: { crew: 3, weld: 9 }, line });
  const events = record(game);
  const queue = game.bus.queue.map((p) => p.id);
  assert.equal(game.belly!.crew.length, 3);
  assert.ok(game.belly!.crew.every((c) => c.inBars !== null && c.inBars > 0));
  steps(game, 90);
  const crew = only(events, 'crew');
  assert.ok(crew.length > 10);
  assert.deepEqual([...new Set(crew.map((e) => e.who))].sort(), [0, 1, 2]);
  assert.ok(new Set(crew.map((e) => Math.round(e.shove.phase * 9))).size >= 2, 'not on the same beat');
  assert.ok(crew.every((e) => e.shove.by === 'crew' && e.shove.grade !== 'perfect'));
  assert.deepEqual(game.bus.queue.map((p) => p.id), queue, 'yours are still yours');
  assert.equal(game.bus.trip.shoves, 0);
  const { fill } = game.live();
  assert.ok(fill > 0.75 && fill < 1 && game.bus.phase === 'board', `${fill}`);
  assert.ok(game.belly!.crew.every((c) => c.inBars === null), 'they rest');
});

test('a pea in the whistle: all at once, on the long beat of every second bar', () => {
  const game = doughScene({ parts: { crew: 3, pea: 1, weld: 9 }, line });
  const events = record(game);
  steps(game, 20);
  const crew = only(events, 'crew');
  assert.ok(crew.length >= 6 && crew.length % 3 === 0 && crew.every((e) => e.together && e.shove.quality > 0.8));
  assert.ok(crew.every((e) => Math.abs(e.shove.phase - 6 / 9) < 0.02));
});

// Groups

test('a family goes into the nearest pocket, a team pushes all air on, a wedding pays and swings, a band makes every pfffft worth double', () => {
  const with1 = (kind: string, pockets = [{ x: 0.5, y: 0.5, share: 0.04 }, { x: 0.2, y: 0.5, share: 0.04 }]) => {
    const game = doughScene({ parts: { weld: 9, vent: 1 }, aboard: { regular: 12 }, line: [kind, ...line], met: ['regular', kind], pockets });
    const events = record(game);
    const before = game.live().sheet;
    const at = game.belly!.pockets.map((p) => ({ ...p }));
    shove(game, BEAT);
    return { game, events, before, at };
  };
  const family = with1('family');
  const [e] = only(family.events, 'plugged');
  assert.equal(e!.party!.kind, 'family');

  const team = with1('team');
  steps(team.game, 0.5);
  assert.equal(only(team.events, 'scrum').length, 1);
  const [a, b] = [team.at[0]!, team.game.belly!.pockets.find((p) => p.id === team.at[0]!.id)!];
  assert.ok(apart(b.x, b.y, AIR.vents[0], 1) < apart(a.x, a.y, AIR.vents[0], 1) - 0.03);

  const party = with1('party');
  const sheet = party.game.live().sheet;
  assert.ok(sheet.swing > party.before.swing && sheet.fare > party.before.fare);
  assert.equal(party.game.live().people, 12 + 25);

  const coins = (kind: string): number => {
    const game = doughScene({ parts: { weld: 9 }, aboard: { regular: 5, [kind]: 1 }, pockets: [{ x: 0.99, y: 0.5, share: 0.05 }] });
    const events = record(game);
    game.step(DT);
    return only(events, 'pfft')[0]!.coins;
  };
  assert.ok(Math.abs(coins('brass') / coins('auntie') - 2) < 0.1);
});

test('groups come as they are, however many hands there are', () => {
  const game = doughScene({ parts: { revolving: 2, crew: 1 } });
  game.tamper((_s, w) => {
    const { bundle } = w.live(streetBus(game)).sheet;
    assert.equal(bundle, 5);
    for (const k of ACT2.kinds) assert.deepEqual([k.id, makeParty(w, w.book.kinds.get(k.id)!, bundle).people], [k.id, k.people]);
    assert.equal(makeParty(w, w.book.kinds.get('student')!, bundle).people, 5, 'and the others by the armful');
  });
});

// Parts

test('every part of Act II does something, at most a fifth of them are plain percentages, and all of them wait at a milestone', () => {
  const parts: readonly PartDef[] = ACT2.parts;
  const kinds: readonly KindDef[] = ACT2.kinds;
  const at = new Set<number>(ACT2.milestones.map((m) => m.at));
  const aboard = { regular: 5, team: 1 };
  const plain = doughScene({ aboard }).live();
  let dull = 0;
  for (const { id, effects, shown } of parts) {
    const live = doughScene({ aboard, parts: { vent: 1, [id]: 1 } }).live();
    assert.ok(JSON.stringify(live.sheet) !== JSON.stringify(plain.sheet), id);
    if (effects.every((e) => e.type === 'mod' && !e.with && (e.stat === 'room' || e.stat === 'fare'))) dull++;
    assert.ok(shown?.best === undefined || at.has(shown.best), id);
  }
  assert.ok(dull <= parts.length / 5 && parts.length >= 18, `${dull} of ${parts.length}`);
  for (const { id, meet } of kinds) assert.ok(at.has(meet!.best!), id);
});

test('what the parts do to the air', () => {
  const pocket = (parts: Record<string, number>, seconds: number, at = { x: 0.3, y: 0.5, share: 0.03 }) => {
    const game = doughScene({ parts, pockets: [at] });
    const events = record(game);
    steps(game, seconds);
    return { game, events, p: game.belly!.pockets[0] };
  };
  const still = pocket({}, 6).p!;
  assert.ok(Math.abs(still.x - 0.3) < 0.01 && still.y > 0.5, 'left alone it only rises, slowly');
  assert.ok(pocket({ corset: 1 }, 6).p!.x > 0.4, 'the corset draws it to the middle');
  assert.equal(only(pocket({ vent: 1, bellows: 1 }, 12, { x: 0.55, y: 0.6, share: 0.03 }).events, 'pfft').length, 1, 'the bellows draw it out');
  assert.equal(only(pocket({ vent: 1 }, 12, { x: 0.55, y: 0.6, share: 0.03 }).events, 'pfft').length, 0);
  const piston = pocket({ piston: 1 }, 12, { x: 0.6, y: 0.5, share: 0.03 });
  assert.ok(only(piston.events, 'piston').length >= 1);
  assert.equal(only(piston.events, 'pfft').length, 1, 'the piston knocks it out');

  // The rolling pin takes along what is beside the hand, and with oil it slides further.
  const moved = (parts: Record<string, number>): number => {
    const game = doughScene({ parts, pockets: [{ x: 0.5, y: 0.75, share: 0.02 }] });
    stroke(game, INHALE, [{ x: 0.62, y: 0.35 }, { x: 0.5, y: 0.35 }], 0.4);
    steps(game, 0.6);
    return Math.abs(game.belly!.pockets[0]!.x - 0.5) + Math.abs(game.belly!.pockets[0]!.y - 0.75);
  };
  assert.ok(moved({ pin: 1 }) > moved({}) + 0.02);
  assert.ok(moved({ pin: 1, hose: 1 }) > moved({ pin: 1 }) + 0.02);

  const drag = (parts: Record<string, number>): number => {
    const game = doughScene({ parts: { weld: 9, ...parts }, aboard: { regular: 5 }, line });
    shove(game, FULL);
    return layerOf(game).pockets[0]!.size;
  };
  assert.ok(Math.abs(drag({ snorkels: 1 }) / drag({}) - 0.75) < 0.01);

  const sung = (parts: Record<string, number>): number => {
    const game = doughScene({ parts: { vent: 1, ...parts }, pockets: [{ x: 0.62, y: 0.95, share: 0.08 }] });
    const events = record(game);
    game.step(DT);
    return only(events, 'pfft')[0]!.coins;
  };
  assert.ok(sung({ organ: 1 }) > 1.5 * sung({}), 'organ pipes');
});

test('the safety pin: once a trip the biggest pocket bursts instead of the bus', () => {
  const game = doughScene({ aboard: { regular: 16 }, parts: { 'safety-pin': 1 }, pockets: [{ x: 0.2, y: 0.5, share: 0.06 }, { x: 0.7, y: 0.5, share: 0.1 }] });
  const events = record(game);
  const [small, big] = game.belly!.pockets.map((p) => p.id);
  stepUntil(game, () => only(events, 'pinned').length + only(events, 'burst').length > 0);
  assert.equal(only(events, 'pinned')[0]!.pocket, big);
  assert.equal(only(events, 'rescued')[0]!.part, 'safety-pin');
  assert.deepEqual(game.belly!.pockets.map((p) => p.id), [small]);
  game.tamper((s, w) => (s.bus.riders[0]!.load = 9, w.touch()));
  stepUntil(game, () => game.bus.phase === 'burst');
  assert.equal(only(events, 'pinned').length, 1);
  assert.equal(game.belly!.air, 0, 'and with the bus all air is gone');
});

test('the yoga teacher: after a pfffft the next breath out is long', () => {
  const out = (parts: Record<string, number>): number => {
    const game = doughScene({ parts, pockets: [{ x: 0.99, y: 0.5, share: 0.05 }] });
    game.step(DT);
    return game.state.breath.sigh;
  };
  assert.ok(out({ yoga: 1 }) > out({}) * 1.3);
});

test('the second belly has a way in of its own, and its air comes in behind the cab', () => {
  const game = doughScene({ parts: { 'second-belly': 1 }, line });
  assert.ok(game.live().openings.includes('gangway'));
  const events = record(game);
  assert.equal(shove(game, GOOD, { opening: 'gangway' }).opening, 'gangway');
  assert.ok(only(events, 'air')[0]!.x < 0.3 && only(events, 'air')[0]!.opening === 'gangway');
});

// Stops

const at = (mood: string, more: Parameters<typeof doughScene>[0] = {}): Game => {
  const game = doughScene({ aboard: { regular: 9 }, line, ...more });
  game.tamper((s, w) => {
    s.bus.trip.mood = mood;
    w.touch();
    for (const x of w.live(streetBus(game)).effects) if (x.from === mood) x.rule.ready?.(x.effect, x, w, streetBus(game));
  });
  return game;
};

test('the wasp: pressing where it sits chases it away and pays; left alone it stings', () => {
  const calm = at('wasp');
  const events = record(calm);
  steps(calm, 9);
  assert.ok(only(events, 'antic').filter((e) => e.what === 'stings').length >= 2);
  assert.equal(calm.mood!.pot, 0);
  assert.ok((calm.bus.shock['wasp'] ?? 0) > 0);

  const chased = at('wasp');
  const told = record(chased);
  for (let i = 0; i < 40 * 60 && !only(told, 'antic').some((e) => e.what === 'out'); i++) {
    const { press } = chased.mood!;
    if (press) assert.equal(chased.do({ type: 'knead', ...press }), null);
    else if (chased.belly!.hand) chased.do({ type: 'lift' });
    chased.step(1 / 60);
  }
  const antics = only(told, 'antic').map((e) => e.what);
  assert.equal(antics.filter((x) => x === 'shooed').length, 4);
  assert.ok(antics.includes('out') && !antics.includes('stings'));
  assert.ok(chased.mood!.pot > 0 && chased.mood!.press === undefined);
});

test('the low bridge pays for a full bus without air, and presses the air down', () => {
  const pot = (aboard: number, share: number): number => at('bridge', { aboard: { regular: aboard }, pockets: share ? [{ x: 0.4, y: 0.5, share }] : [] }).mood!.pot;
  assert.ok(pot(14, 0) > pot(8, 0) && pot(14, 0) > 1.5 * pot(14, 0.04));
  assert.equal(pot(12, 0.1), 0);
  const y = (game: Game): number => (steps(game, 4), game.belly!.pockets[0]!.y);
  const pockets = [{ x: 0.4, y: 0.8, share: 0.02 }];
  assert.ok(y(at('bridge', { pockets })) < y(doughScene({ aboard: { regular: 9 }, pockets })) - 0.05);
});

test('in the tunnel each of your shoves comes again a bar later, by itself, and pays if it was good', () => {
  const game = at('tunnel', { aboard: { regular: 3 }, parts: { weld: 9 } });
  const events = record(game);
  const mine = shove(game, BEAT);
  assert.equal(game.mood!.echoes!.length, 1);
  assert.equal(game.mood!.pot, 0);
  const from = game.breath.bar + mine.phase;
  stepUntil(game, () => only(events, 'antic').length > 0);
  const [, echo] = only(events, 'shoved').map((e) => e.shove);
  assert.equal(echo!.by, 'tunnel');
  assert.ok(Math.abs(game.breath.bar + game.breath.phase - from - 1) < 0.02);
  assert.ok(game.mood!.pot > 0);
  steps(game, 8);
  assert.equal(only(events, 'shoved').length, 2, 'an echo has no echo');
});

test('the stops of Act I count by the dozen now: the photograph with some slack, and the conductors leave the last ones to you', () => {
  const game = at('photo', { aboard: { regular: 20 }, parts: { weld: 12, crew: 2, revolving: 1 }, met: ['regular', 'student', 'team'] });
  const { exactly, slack, prize } = game.mood!;
  const { unit } = game.live();
  assert.ok(slack! >= unit / 2 && slack! < unit && prize! > 0, `${slack}, ${unit}`);
  assert.ok(exactly! > 20 + 2 * unit);
  steps(game, 90);
  const { people } = game.live();
  assert.ok(people > 20 && people < exactly! - slack!, `${people} of ${exactly}`);
  assert.ok(game.belly!.crew.every((c) => c.inBars === null));

  const school = at('school', { aboard: { regular: 5 }, parts: { weld: 12 }, met: ['regular', 'team'] });
  school.tamper((s, w) => {
    s.bus.queue = [];
    refill(w, streetBus(school));
  });
  for (let i = 0; i < 6; i++) shove(school);
  const kinds = new Set(Object.keys(school.state.stats.shoved));
  assert.ok(kinds.has('pupil') && kinds.size > 1, 'and there are others between the pupils');
  // There is more to win, as there is more in every trip.
  assert.equal(at('rain').mood!.stake, Math.round(1.35 * game1('rain').mood!.stake));
});
const game1 = (mood: string): Game => {
  const game = scene({ aboard: { regular: 9 }, line });
  game.tamper((s, w) => (s.bus.trip.mood = mood, w.touch()));
  return game;
};

// From act to act

const OLD = (name: string): string => readFileSync(`src/core/save/old/v2-${name}.txt`, 'utf8');
const loaded = (text: string): Game => {
  const read = Game.load(text, WHOLE);
  assert.ok(read.ok, read.ok ? '' : `${read.why}: ${read.detail}`);
  return read.game;
};

test('at a hundred the belly begins: nothing is lost, the old wall is cleared, and the hundredth passenger stays as the first conductor', () => {
  const game = loaded(OLD('at-100'));
  const events = record(game);
  const { money, best, parts } = structuredClone(game.state) as { money: number; best: number; parts: Record<string, number> };
  // Without those who make room while they are aboard, and without the patches: they stay behind with the old body.
  const bare = (text: string): number => {
    const copy = loaded(text);
    copy.tamper((s, w) => {
      [s.bus.riders, s.bus.patches] = [[], 0];
      w.touch();
    });
    return copy.live().sheet.room;
  };
  const room = bare(OLD('at-100'));
  play(game, new SteadyHand(1), { until: (g) => g.state.act === 'dough', most: 400 });
  assert.equal(game.state.act, 'dough');
  const order = events.map((e) => e.type).filter((t) => t === 'gifts' || t === 'act');
  assert.deepEqual(order, ['gifts', 'act']);
  const [gifts] = only(events, 'gifts');
  for (const p of WHOLE.parts.values()) {
    if (WHOLE.actOf.get(p.id) !== 'stop' || p.more) continue;
    assert.equal(game.state.parts[p.id], levelsOf(p), p.id);
    assert.equal(gifts!.parts.includes(p.id), (parts[p.id] ?? 0) < levelsOf(p) && !only(events, 'bought').some((e) => e.part === p.id), p.id);
  }
  assert.equal(game.state.parts['weld'] ?? 0, parts['weld'] ?? 0);
  assert.equal(game.state.parts['crew'], 1);
  const spent = only(events, 'bought').reduce((n, e) => n + e.price, 0);
  assert.ok(game.state.money + spent >= money && game.state.best >= best, 'money and record');
  assert.ok(bare(game.save()) > room, `${room}, ${bare(game.save())}`);
  assert.equal(game.belly!.air, 0);
  // The garage sells rubber now, and no longer the endless weld of Act I.
  stepUntil(game, () => game.bus.phase === 'board');
  assert.ok(game.wall.offers.length > 0 && game.wall.offers.every((o) => WHOLE.actOf.get(o.part.id) === 'dough'));
  assert.ok(ACT1.kinds.every((k) => WHOLE.kinds.has(k.id)), 'the old people still come');
});

test('the act ends at two thousand', () => {
  const book = makeRulebook([stop, dough]);
  const game = doughScene({ aboard: { regular: 3 }, line, book });
  assert.equal(book.milestones.at(-1)!.at, 2000);
  const events = record(game);
  game.tamper((s, w) => {
    Object.assign(s.bus.riders[0]!, { people: 2000, load: 5 });
    w.touch();
  });
  shove(game);
  game.do({ type: 'pullAway' });
  stepUntil(game, () => only(events, 'actDone').length > 0);
  assert.equal(only(events, 'actDone')[0]!.act, 'dough');
  assert.equal(game.goal, null);
  steps(game, 20);
  assert.equal(game.state.act, 'dough', 'and goes on until there is a next one');
  game.tamper((_s, w) => assert.deepEqual(faults(w), []));
});
