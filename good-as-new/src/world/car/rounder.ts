/**
 * Makes a hose rounder than its model. Twelve sides are plenty for a part one looks past, and too few
 * for one a hand reaches for: this divides every side of its skin in two, along and around, and lets
 * the new corners bulge out to where the shading says the skin runs. Lumps of crust stay as they are.
 */
import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import { netOf } from './tube.ts';

/** How much two normals have to agree, as the cosine between them: six sides of a lead still do. */
const FOLD = 0.45;

/** An edge between two corners, whichever comes first. */
const edge = (a: number, b: number): number => (a < b ? a * 2 ** 26 + b : b * 2 ** 26 + a);

/** `error` is how many metres the model was off. */
export function rounder(from: BufferGeometry): { geometry: BufferGeometry; error: number } {
  const { whose } = netOf(from);
  const [position, normal, mat] = [from.getAttribute('position'), from.getAttribute('normal'), from.getAttribute('mat')];
  const { array: list } = from.index as BufferAttribute;
  const skin = mostOf(from);
  const bulges = new Map<number, Vector3>();
  const flat = new Set<number>();
  const eachSide = (visit: (a: number, b: number, d: number) => void) => {
    for (let c = 0; c < list.length; c += 3) {
      if (mat.getX(list[c] as number) !== skin) continue;
      for (let k = 0; k < 3; k++) visit(list[c + k] as number, list[c + ((k + 1) % 3)] as number, list[c + ((k + 2) % 3)] as number);
    }
  };
  eachSide((a, b, d) => {
    // The middle of the bow that leaves both corners at right angles to their normals.
    along.fromBufferAttribute(position, b).sub(p.fromBufferAttribute(position, a));
    const [m, n] = [new Vector3().fromBufferAttribute(normal, a).normalize(), new Vector3().fromBufferAttribute(normal, b).normalize()];
    const agree = m.dot(n);
    const bulge = m.multiplyScalar(-along.dot(m) / 8).addScaledVector(n, along.dot(n) / 8);
    // At the rim of its mouth the round side knows more than the flat one, and both have to end up in one place.
    const name = edge(whose[a] as number, whose[b] as number);
    if (bulge.lengthSq() >= (bulges.get(name)?.lengthSq() ?? 0)) bulges.set(name, bulge);
    // Across a sharp fold there is no bow, and a splinter would be turned inside out by one.
    const high = n.fromBufferAttribute(position, d).sub(p).cross(along).length() / along.length();
    if (agree < FOLD || bulge.length() > high * 0.5) flat.add(name);
  });
  for (const name of flat) bulges.set(name, new Vector3());

  const middles = new Map<number, number>();
  const pairs: [number, number][] = [];
  eachSide((a, b) => {
    if (middles.has(edge(a, b))) return;
    middles.set(edge(a, b), position.count + pairs.length);
    pairs.push([a, b]);
  });
  const out = new BufferGeometry();
  for (const [name, attribute] of Object.entries(from.attributes) as [string, BufferAttribute][]) {
    const { array, itemSize, normalized, count } = attribute;
    const grown = new (array.constructor as Float32ArrayConstructor)((count + pairs.length) * itemSize);
    grown.set(array);
    pairs.forEach(([a, b], i) => {
      for (let k = 0; k < itemSize; k++) {
        const [x, y] = [array[a * itemSize + k] as number, array[b * itemSize + k] as number];
        // Craft and colour are names, not amounts.
        grown[(count + i) * itemSize + k] = name === 'mat' ? x : (x + y) / 2;
      }
    });
    out.setAttribute(name, new BufferAttribute(grown, itemSize, normalized));
  }
  const [to, ways] = [out.getAttribute('position') as BufferAttribute, out.getAttribute('normal') as BufferAttribute];
  pairs.forEach(([a, b], i) => {
    const v = position.count + i;
    p.fromBufferAttribute(to, v).add(bulges.get(edge(whose[a] as number, whose[b] as number)) as Vector3);
    to.setXYZ(v, p.x, p.y, p.z);
    p.fromBufferAttribute(normal, a).normalize().add(along.fromBufferAttribute(normal, b).normalize()).normalize();
    ways.setXYZ(v, p.x, p.y, p.z);
  });
  const index: number[] = [];
  for (let c = 0; c < list.length; c += 3) {
    const [a, b, d] = [list[c], list[c + 1], list[c + 2]] as [number, number, number];
    const [ab, bd, da] = [middles.get(edge(a, b)), middles.get(edge(b, d)), middles.get(edge(d, a))];
    if (mat.getX(a) !== skin || ab === undefined || bd === undefined || da === undefined) index.push(a, b, d);
    else index.push(a, ab, da, ab, b, bd, da, bd, d, ab, bd, da);
  }
  out.setIndex(new BufferAttribute(Uint32Array.from(index), 1));
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return { geometry: out, error: Math.max(0, ...[...bulges.values()].map((one) => one.length())) };
}

const p = new Vector3();
const along = new Vector3();

/** The craft that covers most of it. */
function mostOf(geometry: BufferGeometry): number {
  const [position, mat, index] = [geometry.getAttribute('position'), geometry.getAttribute('mat'), geometry.index as BufferAttribute];
  const seen = new Map<number, number>();
  for (let c = 0; c < index.count; c += 3) {
    const [a, b, d] = [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(position, index.getX(c + k))) as [Vector3, Vector3, Vector3];
    const craft = mat.getX(index.getX(c));
    seen.set(craft, (seen.get(craft) ?? 0) + b.sub(a).cross(d.sub(a)).length());
  }
  return ([...seen].sort((a, b) => b[1] - a[1])[0] as [number, number])[0];
}
