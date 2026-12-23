/**
 * Content that was in a published build and is gone from src/data. Ids are never used again; here stands what takes
 * their place in an old shop. A line stays for ever.
 */
import type { FurnitureKind } from '../data/types';

export interface Retired {
  /** What fills its slots and cartons now, or null: then the goods go back and are paid for. */
  products: Readonly<Record<string, string | null>>;
  /** Always something else of the same footprint: nobody wants to find a gap where a fridge stood. */
  furniture: Readonly<Record<string, FurnitureKind>>;
  /** Supplier lines, floors, wall finishes, shopfronts, departments, brands. */
  others: Readonly<Record<string, string>>;
}

export const retired: Retired = {
  products: {},
  furniture: {},
  others: {},
};
