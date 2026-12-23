/** Somebody who plays without any sense, but by the rules: picks one of the things that can be done now. */
import { FIELDS, HEADINGS, pairOf, sideOf } from '../../src/story/book.ts';
import type { Story } from '../../src/story/engine.ts';
import { allSpots, around } from '../../src/story/look.ts';
import type { Action, Field, Grounds, Ref } from '../../src/story/types.ts';

/** A small generator with a seed: numbers from 0 to 1, always the same ones. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Now and then even such a player has an idea: an accepted pair, if both halves of it are already known, or the other verdict. */
function idea(story: Story, r: () => number): Action[] | undefined {
  const { ix, save } = story, refs: Ref[] = [...save.notes.map(n => n.id), ...save.said.map(s => `line:${s.key}`)];
  const pick = <T>(l: readonly T[]): T | undefined => l[Math.floor(r() * l.length)];
  const find = (all: Grounds[]): [Ref, Ref] | undefined => {
    const g = pick(all); if (!g) return undefined;
    const [a, b] = pairOf(g).map(side => refs.find(x => ix.carried(save, x).live.some(f => sideOf(side).includes(f))));
    return a !== undefined && b !== undefined ? [a, b] : undefined;
  };
  if (!save.now) return [{ do: 'next' }];
  const c = ix.cases.get(save.now.slice(5));
  if (c?.hand && r() < 0.3) { const [thing, who] = pick(Object.entries(c.hand))!; return [{ do: 'handover', thing, who }]; }
  if (r() < 0.3) {
    const [field, x] = pick(Object.entries(ix.finds.get('find.beater')!.fields))!, v = pick(x.values)!, pair = find(v.pairs);
    return pair && [{ do: 'register', thing: 'find.beater', field: field as Field, value: v.value, pair }];
  }
  const slip = pick(around(story).slips); if (!slip) return undefined;
  const d = ix.slips.get(slip)!, right = d.released.length ? 'released' : 'refused', pair = find(d[right]);
  return pair && [{ do: 'frame', slip, slot: 0, note: pair[0] }, { do: 'frame', slip, slot: 1, note: pair[1] }, { do: 'stamp', slip, verdict: r() < 0.8 ? right : right === 'released' ? 'refused' : 'released' }];
}

export function randomActions(story: Story, r: () => number): Action[] {
  return (r() < 0.12 && !story.save.unplayed.length && idea(story, r)) || [randomAction(story, r)];
}

function randomAction(story: Story, r: () => number): Action {
  const { ix, save } = story, pick = <T>(l: readonly T[]): T | undefined => l[Math.floor(r() * l.length)];
  if (save.unplayed.length && r() < 0.9) return { do: 'next' };
  const a = around(story), who = pick([...(a.hatch ? [a.hatch, a.hatch, a.hatch] : []), ...a.others]) ?? 'tripp', bench = pick(a.others) ?? who;
  const ref = (): Ref => pick<Ref>([...save.notes.map(n => n.id), ...save.said.slice(-12).map(s => `line:${s.key}`)]) ?? 1;
  const thing = (): string => pick([...a.desk, ...a.shelf]) ?? 't01.coat', slip = (): string => pick(a.slips) ?? 't01.tripp', slot = r() < 0.5 ? 0 : 1;
  const parts = [...a.desk, ...a.shelf].flatMap(t => Object.keys(ix.things.get(t)?.parts ?? {}).map(part => ({ thing: t, part }))), part = pick(parts);
  const does: [number, () => Action][] = [
    [6, () => ({ do: 'ask', who, heading: pick(HEADINGS)! })],
    [5, () => ({ do: 'note', src: pick(save.tried.length && r() < 0.2 ? save.tried : allSpots(story).map(s => s.src)) ?? 'room#clock', low: r() < 0.4, view: { x: Math.floor(r() * 9) } })],
    [4, () => ({ do: 'show', who, note: ref() })],
    [2, () => ({ do: 'try', who, thing: thing() })],
    [2, () => ({ do: 'call', who: bench })],
    [2, () => ({ do: 'open', thing: part?.thing ?? 'x', part: part?.part ?? 'x', to: r() < 0.6 })],
    [6, () => ({ do: 'frame', slip: slip(), slot, note: r() < 0.08 ? null : ref() })],
    [4, () => ({ do: 'stamp', slip: slip(), verdict: r() < 0.5 ? 'released' : 'refused' })],
    [2, () => ({ do: 'handover', thing: thing(), who: r() < 0.1 ? null : who })],
    [1, () => ({ do: 'drawer', slip: pick(Object.keys(save.slips)) ?? 'x', letter: pick(['T', 'N', 't'])! })],
    [1, () => ({ do: 'give', who, thing: pick(ix.shelf)! })],
    [2, () => ({ do: 'register', thing: 'find.beater', field: pick(FIELDS)!, value: pick(['tripp', 'mother', '10-02', 'ditto'])!, pair: r() < 0.1 ? null : [ref(), ref()] })],
    [1, () => ({ do: 'form9', who, thing: thing(), because: r() < 0.2 ? null : ref() })],
    [1, () => ({ do: 'ring', number: pick(['214', '31', '7'])!, ...(r() < 0.5 ? { topic: pick(story.topics())?.id ?? 'x' } : {}) })],
    [1, () => ({ do: 'word', note: pick(save.notes)?.id ?? 1, text: pick(['wool', '', 'left?'])! })],
    [3, () => ({ do: 'next', ...(r() < 0.1 ? { leave: true as const } : {}) })],
    [1, () => ({ do: 'lampoff' })],
  ];
  let n = r() * does.reduce((s, [w]) => s + w, 0);
  for (const [w, make] of does) if ((n -= w) < 0) return make();
  return { do: 'next' };
}
