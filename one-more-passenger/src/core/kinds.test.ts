import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ACT1 } from './data/act1.ts';
import { FEEL } from './data/feel.ts';
import type { KindId } from './index.ts';
import { DT, FULL, GOOD, only, record, scene, shove, stepUntil } from './testing.ts';

const next = (kind: string): string[] => [kind, 'regular', 'regular', 'regular'];
const crowd = { regular: 9 };
/** Two buses that are the same but for the one who has just come in. */
const both = (kind: string) => [scene({ aboard: crowd, line: next(kind) }), scene({ aboard: crowd, line: next('regular') })] as const;
const near = (a: number, b: number, by = 1e-6): void => assert.ok(Math.abs(a - b) < by, `${a} is not ${b}`);

/** What design.md §5 promises for each kind. A new one needs an entry here. */
const PROMISES: Record<KindId, () => void> = {
  regular() {
    const game = scene({ line: next('regular') });
    shove(game);
    assert.equal(game.live().people, 1);
    assert.equal(game.live().load, 1);
    assert.equal(game.worth.total, 5);
  },

  student() {
    const [game, usual] = both('student');
    shove(game);
    shove(usual);
    assert.equal(game.live().people, 10);
    assert.ok(game.live().load < usual.live().load - 0.2);
    assert.ok(game.worth.total < usual.worth.total);
  },

  auntie() {
    const [game, usual] = both('auntie');
    for (const g of [game, usual]) g.tamper((s) => (s.bus.shock['shove'] = 0.3));
    const events = record(game);
    shove(game, FULL);
    shove(usual, FULL);
    assert.ok(game.live().load > usual.live().load + 0.9);
    assert.ok(game.worth.fares.at(-1)!.coins >= 3 * usual.worth.fares.at(-1)!.coins);
    assert.ok(game.strainParts().shock['shove']! < usual.strainParts().shock['shove']! * 0.5, 'they behave');
    assert.equal(only(events, 'cue').filter((e) => e.cue === 'soothe' && e.party?.kind === 'auntie').length, 1);
  },

  sleeper() {
    const [game, usual] = both('sleeper');
    assert.equal(shove(game, FULL).shock, 0);
    shove(usual, FULL);
    assert.ok(game.live().sheet.tempo < usual.live().sheet.tempo);
  },

  baker() {
    const [game, usual] = both('baker');
    for (const g of [game, usual]) {
      shove(g, 0.3);
      stepUntil(g, () => g.breath.phase > 0.7);
    }
    assert.ok(game.breath.period > usual.breath.period * 1.5);
  },

  wrestler() {
    const [game, usual] = both('wrestler');
    const rough = [shove(game).shock, shove(usual).shock];
    assert.ok(rough[0]! > rough[1]! && game.live().load > usual.live().load + 1);
    const after = Array.from({ length: 4 }, () => shove(game).shock);
    assert.ok(Math.max(...after.slice(0, 3)) < after[3]! * 0.5, 'three slide in, the fourth does not');
  },

  musician() {
    const [game, usual] = both('musician');
    shove(game);
    shove(usual);
    assert.ok(game.live().sheet.tempo > usual.live().sheet.tempo && game.live().sheet.fare > usual.live().sheet.fare);
  },

  hiccupper() {
    const [game] = both('hiccupper');
    const events = record(game);
    shove(game);
    assert.ok(game.worth.fares.at(-1)!.coins >= 3 * game.worth.fares[0]!.coins);
    const at: number[] = [];
    game.events.on('cue', (e) => void (e.cue === 'hiccup' && at.push(game.breath.bar + game.breath.phase)));
    let jolts = 0;
    for (let i = 0; i < 24 / DT; i++) {
      const before = game.strainParts().shock['hiccupper'] ?? 0;
      game.step(DT);
      if ((game.strainParts().shock['hiccupper'] ?? 0) > before) jolts++;
    }
    assert.ok(jolts >= 2 && jolts === at.length);
    for (const [i, t] of at.entries()) near(t - at[0]!, i * (at[1]! - at[0]!), 0.02);
    assert.ok(only(events, 'cue').every((e) => e.cue !== 'hiccup' || e.from === 'hiccupper'));
  },

  balloons() {
    const [game, usual] = both('balloons');
    shove(game);
    shove(usual);
    assert.ok(game.live().sheet.room > usual.live().sheet.room);
    assert.ok(shove(game).shock > shove(usual).shock * 1.15);
  },

  cat() {
    const [game, usual] = both('cat');
    const { people, load } = game.live();
    shove(game);
    assert.equal(game.live().people, people);
    assert.equal(game.live().load, load);
    assert.ok(game.live().sheet.room > usual.live().sheet.room && game.live().fill < usual.live().fill, 'everyone makes room');
    assert.ok(!game.worth.fares.some((f) => f.kind === 'cat'));
  },
};

for (const { id } of ACT1.kinds) test(`${id}: keeps the promise of the design`, () => PROMISES[id]());

test('more of a kind do more, up to a limit, and only while they are aboard', () => {
  const tempo = (n: number): number => scene({ aboard: { sleeper: n } }).live().sheet.tempo;
  assert.ok(tempo(2) < tempo(1) && tempo(3) < tempo(2));
  assert.equal(tempo(4), tempo(3));
  const game = scene({ aboard: { sleeper: 3 }, line: next('regular') });
  shove(game);
  game.do({ type: 'pullAway' });
  assert.ok(game.live().sheet.tempo < 1);
  stepUntil(game, () => game.bus.phase === 'arrive');
  assert.equal(game.live().sheet.tempo, 1);
});

test('two hiccuppers take turns: twice as often, not twice as hard', () => {
  const jolts = (n: number): number[] => {
    const game = scene({ aboard: { hiccupper: n } });
    const list: number[] = [];
    game.events.on('cue', () => list.push(game.strainParts().shock['hiccupper']!));
    for (let i = 0; i < (18 * FEEL.breath.bar) / DT; i++) game.step(DT);
    return list;
  };
  const [one, two] = [jolts(1), jolts(2)];
  assert.equal(two.length, one.length * 2);
  assert.ok(Math.max(...two) < Math.max(...one) * 1.6);
});

test('good timing matters for everybody but the limp', () => {
  for (const { id } of ACT1.kinds) {
    const at = (phase: number): number => shove(scene({ aboard: crowd, line: next(id) }), phase).shock;
    if (id !== 'sleeper') assert.ok(at(FULL) > 3 * at(GOOD), id);
  }
});
