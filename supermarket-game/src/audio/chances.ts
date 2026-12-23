/** When the things happen that nobody does: a gull, a board at night. Knows no clock but the seconds it is given. */
import type { Ctx } from '../app';
import { createRng, random } from '../shared/rng';
import type { Chance, Hit } from './rules';

export interface Chances {
  /** So many seconds have passed. Returns what is heard now, with the name of the chance it comes from. */
  pass(ctx: Ctx, seconds: number): { name: string; hits: readonly Hit[] }[];
}

export function createChances(list: readonly Chance[], seed: number): Chances {
  const rng = createRng(seed, 'audio.chances');
  const rolled = () => random(rng);
  /** Seconds left, or null while it cannot happen. */
  const waiting = list.map((chance) => ({ chance, left: null as number | null }));

  return {
    pass: (ctx, seconds) =>
      waiting.flatMap((one) => {
        const span = one.chance.every(ctx);
        if (!span) {
          one.left = null;
          return [];
        }
        const [least, most] = span;
        // The first one comes at any time: a world does not begin with everything at once, nor with a pause.
        one.left ??= rolled() * most;
        // What takes shorter from now on does not wait for what was rolled before.
        one.left = Math.min(one.left - seconds, most);
        if (one.left > 0) return [];
        one.left = least + (most - least) * rolled();
        const hits = one.chance.play(ctx, rolled);
        return hits ? [{ name: one.chance.name, hits: Array.isArray(hits) ? hits : [hits as Hit] }] : [];
      }),
  };
}
