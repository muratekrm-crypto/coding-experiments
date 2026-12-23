/** Which units of a pour make something whole: a row from side to side, or everything that fits. */
import type { Packing } from '../../shared/packing';

export type Whole = 'row' | 'slot' | null;

/** `places` in the order of pouring; `total` stand there after the last of them. */
export function wholeAt({ columns, layers, capacity }: Packing, places: readonly number[], total: number, n: number): Whole {
  if (total - places.length + n + 1 === capacity) return 'slot';
  const row = columns * layers;
  // The last column, on top of the others.
  return (places[n] as number) % row === row - layers ? 'row' : null;
}

/** How much a row is, from 0 to 1: two bags of crisps make less of it than ten tins. */
export const sizeOf = ({ columns, layers }: Packing): number => Math.min(1, (columns * layers) / 10);
