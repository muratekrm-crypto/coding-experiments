/** Work makes hands black: a little with every bolt, more with a belt, most with what one has to take hold of with all of them. */
import { soil } from './days.ts';
import type { Soil } from './days.ts';
import type { SkinPlace, Wear } from './skin.ts';

const [TIPS, GRASP, ALL] = [['thumb', 'index', 'middle'], ['thumb', 'index', 'middle', 'ring', 'palm'], ['thumb', 'index', 'middle', 'ring', 'little', 'palm']] as const;

/** By what `work.ts` and its jobs note: which parts of the hand, how much, and of what. */
const LEAVES: Readonly<Record<string, readonly (readonly [places: readonly SkinPlace[], much: number, kind: Soil])[]>> = {
  contact: [[GRASP, 0.07, 'oil'], [['back'], 0.03, 'soot']],
  crack: [[TIPS, 0.15, 'soot'], [['back'], 0.2, 'soot'], [['palm', 'ring'], 0.08, 'soot']],
  picked: [[TIPS, 0.16, 'oil']],
  touch: [[['index'], 0.2, 'soot']],
  pop: [[ALL, 0.22, 'soot'], [['back'], 0.12, 'soot']],
  laid: [[ALL, 0.15, 'oil']],
  slipped: [[ALL, 0.2, 'soot'], [['back'], 0.12, 'soot'], [TIPS, 0.15, 'oil']],
  touched: [[['index'], 0.08, 'soot']],
};

/** What one touch leaves on a hand. */
export function smudge(wear: Wear, note: string): void {
  for (const [places, much, kind] of LEAVES[note] ?? []) soil(wear, places, much, kind);
}
