/**
 * What a belt is made of. The model only says what it looks like cut through: its corners all round
 * would lie dense where its pulleys were and sparse in between, and as soon as it travels the sparse
 * ones cut straight across a pulley. So the cut is pushed along evenly spaced rings instead.
 */
import { BufferAttribute, BufferGeometry } from 'three';
import { colourIndex, craftIndex } from '../render/vertex.ts';
import { chance } from './sums.ts';

/** Metres from ring to ring. On a small pulley of a car, 12 degrees. */
const APART = 0.007;
const THREADS = 26;
/** Corners of the model this close together are the same corner of the cut. */
const SAME = 0.0008;

/** A corner of the cut: how far out and how deep it lies, which way it looks, what it is made of. */
export interface Edge {
  out: number;
  deep: number;
  /** Outward and deep. */
  looks: [number, number];
  mat: number[];
  mask: number[];
}

/** A thread at the edge that nobody sees until it comes loose. One of its six corners each. */
export interface Thread {
  /** How far round the belt, 0 to 1. */
  where: number;
  deep: number;
  side: number;
  /** What it stands off once it is loose: along, outward, deep. */
  off: [number, number, number];
  /** How frayed the belt has to be. */
  rank: number;
}

export interface Strap {
  geometry: BufferGeometry;
  /** Rings all round, and corners of each. One more ring than that lies on the first, for the pattern. */
  rings: number;
  cut: readonly Edge[];
  threads: readonly Thread[];
  /** Corners to draw without its threads. */
  clean: number;
}

/** Where a corner of the model lies: outward from the line that runs round the pulleys, and which way is out there. */
export type Out = (x: number, y: number) => { away: number; x: number; y: number };

export function strapOf(from: BufferGeometry, out: Out, length: number): Strap {
  const { cut, sides } = cutOf(from, out);
  const rings = Math.ceil(length / APART);
  const threads = threadsOf(cut, length);
  const [round, all] = [(rings + 1) * cut.length, (rings + 1) * cut.length + threads.length];
  const uv = new Float32Array(all * 2);
  const mat = new Uint8Array(all * 4);
  const mask = new Uint8Array(all * 4);
  for (let v = 0; v < round; v++) {
    const edge = cut[v % cut.length] as Edge;
    // Flanks are measured outward, back and belly across, all of them in metres.
    uv.set([Math.abs(edge.looks[1]) > Math.abs(edge.looks[0]) ? edge.out : edge.deep, (Math.floor(v / cut.length) / rings) * length], v * 2);
    mat.set(edge.mat, v * 4);
    mask.set(edge.mask, v * 4);
  }
  const index: number[] = [];
  for (let ring = 0; ring < rings; ring++) {
    for (const [a, b] of sides) {
      const [k, n] = [ring * cut.length, (ring + 1) * cut.length];
      index.push(k + a, k + b, n + a, k + b, n + b, n + a);
    }
  }
  const clean = index.length;
  for (let v = round; v < all; v += 6) {
    const pale = colourIndex(chance('pale', (v - round) / 6) < 0.6 ? 'wool_cream' : 'wool_grey');
    for (let c = 0; c < 6; c++) {
      mat.set([craftIndex('rope'), pale, 110, 0], (v + c) * 4);
      mask.set([210, 0, 60, 0], (v + c) * 4);
    }
    // From both sides: a thread has no back.
    for (const a of [v, v + 2]) index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2, a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(all * 3), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Int8Array(all * 4), 4, true));
  geometry.setAttribute('uv', new BufferAttribute(uv, 2));
  geometry.setAttribute('mat', new BufferAttribute(mat, 4));
  geometry.setAttribute('mask', new BufferAttribute(mask, 4, true));
  geometry.setIndex(new BufferAttribute(new Uint16Array(index), 1));
  return { geometry, rings, cut, threads, clean };
}

/** The belt cut through, and which corners of the cut have a side between them. */
function cutOf(from: BufferGeometry, out: Out): { cut: Edge[]; sides: [number, number][] } {
  const [position, normal, mat, mask] = ['position', 'normal', 'mat', 'mask'].map((name) => from.getAttribute(name)) as [BufferAttribute, BufferAttribute, BufferAttribute, BufferAttribute];
  const found: (Edge & { n: number })[] = [];
  const which = Array.from({ length: position.count }, (_, i) => {
    const there = out(position.getX(i), position.getY(i));
    const across = normal.getX(i) * there.x + normal.getY(i) * there.y;
    const long = Math.hypot(across, normal.getZ(i));
    const one = { out: there.away, deep: position.getZ(i), looks: [across / long, normal.getZ(i) / long] as [number, number], mat: [...mat.array.slice(i * 4, i * 4 + 4)], mask: [...mask.array.slice(i * 4, i * 4 + 4)] };
    const same = found.findIndex((other) => Math.abs(other.out - one.out) < SAME && Math.abs(other.deep - one.deep) < SAME
      && other.looks[0] * one.looks[0] + other.looks[1] * one.looks[1] > 0.7 && other.mat[0] === one.mat[0] && other.mat[1] === one.mat[1]);
    if (same < 0) return found.push({ ...one, n: 1 }) - 1;
    const edge = found[same] as Edge & { n: number };
    const share = 1 / ++edge.n;
    edge.out += (one.out - edge.out) * share;
    edge.deep += (one.deep - edge.deep) * share;
    edge.looks = edge.looks.map((x, k) => x + ((one.looks[k] as number) - x) * share) as [number, number];
    edge.mask = edge.mask.map((x, k) => x + ((one.mask[k] as number) - x) * share);
    return same;
  });
  // A side of the belt is made of triangles that have two corners on one of its edges and the third on the next.
  const index = from.index as BufferAttribute;
  const votes = new Map<string, number>();
  for (let c = 0; c < index.count; c += 3) {
    const pair = [...new Set([0, 1, 2].map((k) => which[index.getX(c + k)] as number))].sort((a, b) => a - b);
    if (pair.length === 2) votes.set(pair.join(), (votes.get(pair.join()) ?? 0) + 1);
  }
  const most = Math.max(...votes.values());
  const sides = [...votes].filter(([, n]) => n > most / 4).map(([pair]) => {
    const [a, b] = pair.split(',').map(Number) as [number, number];
    const [p, q] = [found[a], found[b]] as [Edge, Edge];
    const outward = (p.deep - q.deep) * (p.looks[0] + q.looks[0]) + (q.out - p.out) * (p.looks[1] + q.looks[1]) > 0;
    return (outward ? [a, b] : [b, a]) as [number, number];
  });
  const used = [...new Set(sides.flat())];
  return { cut: used.map((one) => found[one] as Edge), sides: sides.map(([a, b]) => [used.indexOf(a), used.indexOf(b)]) };
}

function threadsOf(cut: readonly Edge[], length: number): Thread[] {
  const depths = cut.map(({ deep }) => deep);
  const [half, middle] = [(Math.max(...depths) - Math.min(...depths)) / 2, (Math.max(...depths) + Math.min(...depths)) / 2];
  return Array.from({ length: THREADS }, (_, k) => {
    const [where, side, long, back] = [chance('thread', k), chance('side', k) < 0.62 ? -1 : 1, 0.006 + 0.02 * chance('long', k) ** 2, chance('back', k)];
    return [0, 0, 1, 1, 2, 2].map((j, c): Thread => {
      const t = (j / 2) * long;
      return {
        where: where + ((c % 2) * 0.0011) / length,
        deep: middle + side * half * 0.96,
        side,
        off: [-t * (0.4 + back), t * (0.35 + 0.5 * chance('out', k)) - t * (j / 2) * 0.3, side * (0.0006 + t * 0.55)],
        rank: 0.12 + 0.85 * chance('rank', k),
      };
    });
  }).flat();
}
