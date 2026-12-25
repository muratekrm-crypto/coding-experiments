/**
 * Nobody in the shop knows more than there is to see and hear. Two cars, equally quiet: into one of them
 * somebody has put what it needed, and into the other one chewing gum. You do the same things to both,
 * and until it is out of the gate everybody does, looks and says the same.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ACTS } from '../../src/content/story/index.ts';
import type { ActId } from '../../src/content/story/index.ts';
import type { CauseId, GameState } from '../../src/sim/index.ts';
import { pack, unpack } from '../../tools/shop/pack.ts';
import type { Shop } from '../../tools/shop/shop.ts';
import { Stage } from '../../tools/story/stage.ts';
import { PLAYS } from '../shop/causes.ts';
import type { Step } from '../shop/causes.ts';
import { haggle } from '../shop/mechanic.ts';
import { day, OPENS } from './cars.ts';

/** Faults that can be made to keep quiet for an hour with something out of the kitchen. */
const CAUSES = ['alt_bearing', 'pump_bearing', 'points_worn', 'vacuum_leak', 'hose_split', 'manifold_leak', 'tappet_loose', 'hanger_broken'] as const satisfies readonly CauseId[];
const SEED = 3;
/** The engine runs, and nobody has said anything about it yet. */
const BEFORE = ['stop', 'start the engine; listen', 'wait', 'look at Sabri'];
const AFTER = ['start it together: good as new', 'wait'];

/** Whoever types reads a number off the screen, and what they have undone they do up again. */
function hands(): (stage: Stage, steps: readonly Step[]) => void {
  let found = '';
  return (stage, steps) => {
    const shop = new Proxy(stage.shop, { get: (of, key) => (key === 'do' ? (line: string) => stage.do(line) : Reflect.get(of, key, of)) }) as Shop;
    for (const { type, find } of steps) {
      const told = type === '<haggle>' ? haggle(shop) : stage.do(type.replaceAll('@', found).replace(/put the heat shield back$/, '$& and tighten it'));
      if (find !== undefined) found = told.match(find)?.[1] ?? found;
    }
  };
}

const inside = (saved: string): { kept: { game: string }; game: { state: GameState } & GameState } => {
  const kept = JSON.parse(unpack(saved)) as { game: string };
  return { kept, game: JSON.parse(kept.game) as { state: GameState } & GameState };
};

/** The same morning, the same words and the same minute, and another car under the bonnet. */
function swapped(honest: string, patched: string): string {
  const { kept, game } = inside(honest);
  Object.assign(game.cars, { cream: inside(patched).game.cars['cream'] });
  return pack(JSON.stringify({ ...kept, game: JSON.stringify(game) }));
}

/** Everything there is to see and hear, a quarter of a second at a time, until the car is out. */
function watched(stage: Stage): string[] {
  const all: string[] = [];
  const from = stage.log.length;
  let gone = false;
  stage.onBeat = () => {
    if (gone) return;
    all.push(stage.director.people.map(({ who, does, at, looks, says }) => `${who} ${does} ${at} ${looks} ${says?.id ?? ''}`).join(' | '));
    gone = stage.director.people.some(({ who, does }) => who === 'hayri' && ACTS[does].leaves === true);
  };
  for (const line of [...BEFORE, ...AFTER]) if (!gone) stage.do(line);
  assert.ok(gone, `${stage.log.slice(from).length} things happen, and he is still here`);
  return all;
}

describe('a face', () => {
  for (const cause of CAUSES) {
    it(`says nothing about ${cause} that nobody could hear`, () => {
      const plan = day({ causes: [cause] });
      const { well, badly } = PLAYS[cause]!;
      const cut = (steps: readonly Step[]): number => steps.findIndex(({ type }) => type === '<haggle>') + 1;
      const type = hands();
      const stage = new Stage(SEED, undefined, plan);
      stage.begin();
      for (const line of OPENS) stage.do(line);
      type(stage, well.slice(0, cut(well)));
      const agreed = stage.save();
      const [honest, patched] = [well, badly].map((steps) => {
        const one = Stage.load(agreed, plan);
        one.do('stop');
        type(one, steps.slice(cut(steps), -1));
        one.do('stop');
        return one.save();
      });
      assert.notDeepEqual(inside(honest!).game.cars['cream']!.parts, inside(patched!).game.cars['cream']!.parts);
      const [one, other] = [honest!, swapped(honest!, patched!)].map((saved) => watched(Stage.load(saved, plan)));
      for (const [i, seen] of one!.entries()) assert.equal(other![i], seen, `a quarter of a second, the ${i + 1}th`);
      assert.equal(other!.length, one!.length);
    });
  }

  it('of the old man never says that it is right', () => {
    for (const [id, { like, sees }] of Object.entries(ACTS)) {
      if (!id.startsWith('sabri.')) continue;
      assert.notEqual(like, 'nods', id as ActId);
      for (const text of sees) assert.doesNotMatch(text, /\bnods?\b|\bnodding\b|\bsmiles?\b|\bthumb up\b/i, id);
    }
  });
});
