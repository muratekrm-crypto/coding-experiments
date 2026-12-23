import { town } from '../../data/index';
import type { Ink } from '../../data/types';

/** The colours of a shape of the pack `street`: those of its own record first, then those it usually has. */
export function paintOf(shape: string, own: readonly (Ink | null)[] = []): (Ink | null)[] {
  const usual = town.paints[shape] ?? [];
  return [0, 1, 2].map((slot) => own[slot] ?? usual[slot] ?? null);
}
