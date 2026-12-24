/**
 * An object of numbers that may be written a thousand times a frame. A plain object makes a new
 * number on every such write, and the garbage collector comes by for them in the middle of a shake.
 */
export type Ledger<K extends string> = Record<K, number> & {
  /** All of them, in the order of the names. */
  readonly all: Float64Array;
};

export function ledger<const K extends string>(names: readonly K[]): Ledger<K> {
  const all = new Float64Array(names.length);
  const made = { all };
  names.forEach((name, i) => Object.defineProperty(made, name, {
    enumerable: true, get: () => all[i], set: (to: number) => { all[i] = to; },
  }));
  return made as Ledger<K>;
}
