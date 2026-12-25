/** What lies about in cars without belonging to them, and what a mechanic can leave behind. */
import type { ThingSpec } from '../sim/car/types.ts';

export const things: Record<string, ThingSpec> = {
  bottle: { name: 'a glass bottle', kg: 0.9, drag: 0.02, hard: 0.9, across: 0.07 },
  melon: { name: 'a melon', kg: 5, drag: 0.03, hard: 0.42, across: 0.22 },
  marble: { name: 'a big glass marble', kg: 0.035, drag: 0.012, hard: 1, across: 0.03 },
  tin_can: { name: 'a tin of paint', kg: 1.4, drag: 0.02, hard: 0.72, across: 0.1 },
  spanner: { name: 'a spanner', kg: 0.22, drag: 0.22, hard: 0.95, across: 0, signed: true },
  screwdriver: { name: 'a screwdriver', kg: 0.12, drag: 0.16, hard: 0.8, across: 0, signed: true },
  bolt: { name: 'a loose bolt', kg: 0.05, drag: 0.15, hard: 1, across: 0 },
  tins: { name: 'five tins on strings', kg: 0.6, drag: 0.3, hard: 0.85, across: 0, trails: 5 },
  rag: { name: 'a rag', kg: 0.08, drag: 0.6, hard: 0, across: 0 },
};
