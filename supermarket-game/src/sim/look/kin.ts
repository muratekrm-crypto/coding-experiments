/** What a shelf is for: which goods stand together because people look for them in the same place, or use them together. */
import { appetite, pairs } from '../../data/attention';
import { groups } from '../../data/index';
import { aisles } from '../../data/wants';
import type { World } from './heights';
import { facesIn, groupNumber, shelvesOf } from './shelves';

/** For each group, by its number: 1 for every group that belongs with it, itself included. */
const kin = groups.all.map(({ id }) => {
  const one = new Uint8Array(groups.all.length);
  const together = [[id], ...Object.values(aisles), ...pairs].filter((some) => some.includes(id));
  for (const other of together.flat()) one[groupNumber(other)] = 1;
  return one;
});

const none = new Uint8Array(groups.all.length);

/** All that belongs with one of these groups. */
export function kinOf(wanted: readonly number[]): Uint8Array {
  const [first, ...others] = wanted.map((group) => kin[group] ?? none);
  if (!first || others.length === 0) return first ?? none;
  return first.map((value, group) => (value === 1 || others.some((one) => one[group] === 1) ? 1 : 0));
}

/** What part of the goods on a side of a piece of furniture belongs with them, 0 to 1. */
export function partOf(world: World, side: number, wanted: Uint8Array): number {
  let [all, many] = [0, 0];
  for (const row of shelvesOf(world).boards.get(side) ?? []) {
    const faces = facesIn(world, row);
    for (const shelf of row.shelves) {
      const face = shelf.side === side ? faces[shelf.at] : null;
      if (!face) continue;
      all++;
      many += wanted[face.group] ?? 0;
    }
  }
  return many / Math.max(1, all);
}

/** For those who look for it: 1 for goods that stand among their own kind, less for every other kind on the same side. In a jumble they are easily missed. */
export function clearFactor(world: World, side: number, group: number): number {
  return Math.max(appetite.atLeast, 1 - appetite.jumble * strangersOn(world, side, group));
}

/** How many other kinds of goods stand on the same side that have nothing to do with this one. */
function strangersOn(world: World, side: number, group: number): number {
  const belongs = kin[group] ?? none;
  const strangers: number[] = [];
  for (const row of shelvesOf(world).boards.get(side) ?? []) {
    const faces = facesIn(world, row);
    for (const shelf of row.shelves) {
      const face = shelf.side === side ? faces[shelf.at] : null;
      if (face && belongs[face.group] !== 1 && !strangers.includes(face.group)) strangers.push(face.group);
    }
  }
  return strangers.length;
}
