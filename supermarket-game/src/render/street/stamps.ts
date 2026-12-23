/** Shapes of a pack as they are written into the mesh of a house: names over doors, brackets, washing. */
import type { Shapes } from '../solids/shapes';
import type { Stamp } from './writer';
import { nth } from './nth';

/** A shape without what moves on it: its near version, or the one for afar. */
export function stampFrom(shapes: Shapes, name: string, isFar = false): Stamp {
  const { geometry } = shapes;
  const { lods } = shapes.get(name);
  const { solid } = nth(lods, isFar ? lods.length - 1 : 0);
  const all = geometry.getIndex()?.array;
  if (!all) throw new Error(`The shape ${name} has no triangles`);
  const used = new Map<number, number>();
  const index = Array.from({ length: solid.count }, (_, i) => {
    const vertex = nth(all, solid.first + i);
    const known = used.get(vertex) ?? used.size;
    used.set(vertex, known);
    return known;
  });
  const pick = (attribute: string, size: number): number[] => {
    const { array } = geometry.getAttribute(attribute);
    return [...used.keys()].flatMap((vertex) => Array.from(array.slice(vertex * size, (vertex + 1) * size)));
  };
  return { position: pick('position', 3), normal: pick('normal', 4), uv: pick('uv', 2), mat: pick('mat', 4), index };
}
