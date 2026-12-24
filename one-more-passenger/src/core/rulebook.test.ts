import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Anchor } from '../render/bus.ts';
import type { Kind } from '../render/people.ts';
import type { KindDef, PartDef, Slot } from './content.ts';
import { SHOWN } from './acts/index.ts';
import { ACT1 } from './data/act1.ts';
import { ACT2 } from './data/act2.ts';
import { ACT3 } from './data/act3.ts';
import { ACT4, EVERYBODY } from './data/act4.ts';
import type { Effect } from './effects.ts';
import { BOOK, WHOLE } from './game.ts';
import type { KindId } from './index.ts';
import { bookWith } from './testing.ts';

type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : never) : never;
// The core knows nothing of the art, but both must know the same people and the same places on the bus.
const sameSlots: Same<Slot, Anchor | 'body' | 'hand'> = true;
// The driver has a face, but does not stand in line before the very end.
const samePeople: Same<KindId | 'driver', Kind> = true;

test('the core and the art agree', () => assert.ok(sameSlots && samePeople));

test('data that could break a game later is refused at once', () => {
  const kind = (o: Partial<KindDef> = {}): KindDef => ({ id: 'regular', name: 'R', about: '', weight: 1, ...o });
  const part = (o: Partial<PartDef> = {}): PartDef => ({ id: 'p', name: 'P', about: '', price: [10], slot: 'body', effects: [], ...o });
  const refused: [Parameters<typeof bookWith>[0], RegExp][] = [
    [{ kinds: [kind(), kind()] }, /'regular' is used twice/],
    [{ parts: [part({ id: 'cat' })] }, /'cat' is used twice/],
    [{ kinds: [], parts: [part()] }, /kind 'regular'/],
    [{ parts: [part({ needs: ['q'] }), part({ id: 'q' })] }, /needs 'q', which does not come before/],
    [{ parts: [part({ price: [] })] }, /prices of 'p'/],
    [{ parts: [part({ price: [10, 10] })] }, /prices of 'p'/],
    [{ parts: [part({ more: 1 })] }, /dearer/],
    [{ parts: [part({ effects: [{ type: 'fly' } as unknown as Effect] })] }, /unknown type 'fly'/],
    [{ parts: [part({ effects: [{ type: 'sigh', longer: 2 }] })] }, /what sets off its 'sigh'/],
    [{ parts: [part({ effects: [{ type: 'mod', stat: 'fare', times: 2, with: 'dragon' }] })] }, /does not exist/],
    [{ milestones: [] }, /has no goal/],
    [{ milestones: [{ id: 'a', at: 20, name: '' }, { id: 'b', at: 20, name: '' }] }, /higher than the one before/],
    [{ openings: [] }, /needs a door/],
  ];
  for (const [content, why] of refused) assert.throws(() => bookWith(content), why);
  bookWith({ kinds: [kind()], parts: [part()] });
});

test('whatever waits for a number of people waits at a milestone, so that the road sign can promise it', () => {
  const at = new Set<number>(ACT1.milestones.map((m) => m.at));
  const kinds: readonly KindDef[] = ACT1.kinds;
  const parts: readonly PartDef[] = ACT1.parts;
  for (const { id, meet } of kinds) assert.ok(id === 'regular' || at.has(meet!.best!), id);
  for (const { id, shown } of parts) assert.ok(shown?.best === undefined || at.has(shown.best), id);
  // The game that is played ends with the last act that the picture can show; the rules know them all.
  assert.equal(BOOK.milestones.at(-1)!.at, [100, 2000, 50_000, EVERYBODY][SHOWN - 1]);
  assert.equal(WHOLE.milestones.at(-1)!.at, EVERYBODY);
  const fourth = new Set<number>(ACT4.milestones.map((m) => m.at));
  for (const p of ACT4.parts as readonly PartDef[]) assert.ok(p.shown?.best === undefined || fourth.has(p.shown.best), p.id);
  const third = new Set<number>(ACT3.milestones.map((m) => m.at));
  for (const { id, meet } of ACT3.moods) assert.ok(third.has(meet.best), id);
  for (const p of ACT3.parts as readonly PartDef[]) assert.ok(p.shown?.best === undefined || third.has(p.shown.best), p.id);
  const second = new Set<number>(ACT2.milestones.map((m) => m.at));
  for (const { id, meet } of [...ACT2.kinds, ...ACT2.moods]) assert.ok(second.has(meet.best), id);
});
