/** The Registry: does this pair hold, and if not, which remark comes back? */
import { type Carried, pairOf, sideOf } from './book.ts';
import type { FactId, Grounds, Key, Pair, Trap, Verdict, Why } from './types.ts';

export interface Question {
  /** Pairs that are accepted for what the player wrote. */
  accepted: Grounds[];
  /** Pairs that would be right for the opposite verdict, or for another value of the same field. */
  other: Grounds[];
  /** For the first query only those that say `first`. */
  traps: Trap[];
  who?: string; verdict?: Verdict; value?: string;
}
export type Answer = { filed: true; as?: string; used: FactId[] } | { filed: false; why: Why; say?: Key };

/** The facts with which two notes meet a pair, or undefined. Order does not matter. */
export function meet(p: Pair, a: FactId[], b: FactId[]): FactId[] | undefined {
  for (const [x, y] of [[a, b], [b, a]] as const) {
    const one = sideOf(p[0]).filter(f => x.includes(f)), two = sideOf(p[1]).filter(f => y.includes(f));
    if (one.length && two.length) return [...new Set([...one, ...two])];
  }
  return undefined;
}

/** The order of the remarks is part of the design: trap, spoiled, wrong light, opposite, apart, one of them, none. */
export function judge(q: Question, a: Carried, b: Carried): Answer {
  for (const g of q.accepted) {
    const used = meet(pairOf(g), a.live, b.live);
    if (used) return Array.isArray(g) ? { filed: true, used } : { filed: true, used, as: g.as };
  }
  // A trap is a mistake whether or not the line was spoiled.
  const all: [FactId[], FactId[]] = [[...a.live, ...a.dead], [...b.live, ...b.dead]], has = (f: FactId): boolean => all[0].includes(f) || all[1].includes(f);
  const trap = q.traps.find(t => (t.who ?? q.who) === q.who && (t.verdict ?? q.verdict) === q.verdict && (t.value ?? q.value) === q.value
    && (!t.pair || meet(t.pair, all[0], all[1])) && (!t.fact || sideOf(t.fact).some(has)));
  if (trap) return { filed: false, why: 'trap', say: trap.say };

  // A note bears on the slip if one of its facts is used in any accepted pair, for either verdict.
  const matter = new Set([...q.accepted, ...q.other].flatMap(g => pairOf(g).flatMap(sideOf))), bears = (facts: FactId[]): boolean => facts.some(f => matter.has(f));
  if (bears(a.dead) || bears(b.dead)) return { filed: false, why: 'spoiled' };
  if (bears(a.dim) || bears(b.dim)) return { filed: false, why: 'light' };
  if (q.other.some(g => meet(pairOf(g), a.live, b.live))) return { filed: false, why: 'opposite' };
  const first = bears(a.live), second = bears(b.live);
  return { filed: false, why: first && second ? 'apart' : first ? 'ground2' : second ? 'ground1' : 'none' };
}
