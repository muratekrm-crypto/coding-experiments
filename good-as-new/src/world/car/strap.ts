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
/** Where its edge has come apart threads stand off it in tufts, so many together. */
const [TUFTS, IN_TUFT] = [17, 7];
/** Splits across its inside, where it bends, and up one flank. */
const SPLITS = 34;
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

/** A thread at the edge that nobody sees until it comes loose, or a split that is shut until then. One of its six corners each. */
export interface Loose {
  /** How far round the belt, 0 to 1. */
  where: number;
  out: number;
  deep: number;
  /** Outward and deep. */
  looks: [number, number];
  /** Where it goes from there as it opens: along, outward, deep. */
  off: [number, number, number];
  /** How frayed the belt has to be. */
  rank: number;
}

export interface Strap {
  geometry: BufferGeometry;
  /** Rings all round, and corners of each. One more ring than that lies on the first, for the pattern. */
  rings: number;
  cut: readonly Edge[];
  loose: readonly Loose[];
  /** Corners to draw while nothing is. */
  clean: number;
}

/** Where a corner of the model lies: outward from the line that runs round the pulleys, and which way is out there. */
export type Out = (x: number, y: number) => { away: number; x: number; y: number };

export function strapOf(from: BufferGeometry, out: Out, length: number): Strap {
  const { cut, sides } = cutOf(from, out);
  const rings = Math.ceil(length / APART);
  const [threads, splits] = [threadsOf(cut, length), splitsOf(cut, length)];
  const loose = [...threads, ...splits];
  const [round, all] = [(rings + 1) * cut.length, (rings + 1) * cut.length + loose.length];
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
    const split = v >= round + threads.length;
    const pale = colourIndex(chance('pale', (v - round) / 6) < 0.6 ? 'wool_cream' : 'wool_grey');
    for (let c = 0; c < 6; c++) {
      mat.set(split ? [craftIndex('felt'), colourIndex('soot'), 60, 0] : [craftIndex('rope'), pale, 110, 0], (v + c) * 4);
      mask.set(split ? [40, 0, 0, 0] : [210, 0, 60, 0], (v + c) * 4);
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
  return { geometry, rings, cut, loose, clean };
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

function threadsOf(cut: readonly Edge[], length: number): Loose[] {
  const depths = cut.map(({ deep }) => deep);
  const [half, middle] = [(Math.max(...depths) - Math.min(...depths)) / 2, (Math.max(...depths) + Math.min(...depths)) / 2];
  return Array.from({ length: TUFTS * IN_TUFT }, (_, k) => {
    const tuft = Math.floor(k / IN_TUFT);
    const side = chance('side', tuft) < 0.66 ? -1 : 1;
    const where = (tuft + 0.7 * chance('tuft', tuft)) / TUFTS + ((chance('thread', k) - 0.5) * 0.012) / length;
    // Long ones and stumps, all combed one way by the wind of the run, each with a mind of its own.
    const [long, back, up] = [0.004 + 0.017 * chance('long', k) ** 1.6 * (0.5 + 0.8 * chance('size', tuft)), 0.2 + 0.9 * chance('back', k), chance('out', k) - 0.25];
    return [0, 0, 1, 1, 2, 2].map((j, c): Loose => {
      const t = (j / 2) * long;
      return {
        where: where + ((c % 2) * (0.0011 - 0.0003 * j)) / length,
        out: 0.0005,
        deep: middle + side * half * 0.96,
        looks: [0.65, side * 0.75],
        off: [-t * back, t * up * (1 - 0.4 * j), side * (0.0004 + t * (0.75 - 0.15 * j))],
        rank: 0.12 + 0.62 * chance('rank', tuft) + 0.2 * chance('rank of one', k),
      };
    });
  }).flat();
}

/** Each from half way up a flank down over its edge and across the belly, wider where it bends most. */
function splitsOf(cut: readonly Edge[], length: number): Loose[] {
  const inside = Math.min(...cut.map(({ out }) => out));
  const flank = (side: number, inner: boolean): Edge => cut.filter(({ deep, out }) => Math.sign(deep) === side && (Math.abs(out - inside) < SAME) === inner)
    .reduce((one, other) => (Math.abs(other.deep) > Math.abs(one.deep) ? other : one));
  return Array.from({ length: SPLITS }, (_, k) => {
    const side = chance('split side', k) < 0.7 ? -1 : 1;
    const [low, far, high] = [flank(side, true), flank(-side, true), flank(side, false)];
    const up = 0.25 + 0.5 * chance('split up', k);
    const where = (k + 0.8 * chance('split', k)) / SPLITS;
    const [wide, slant] = [0.0007 + 0.0011 * chance('split wide', k), (chance('slant', k) - 0.5) * 0.004];
    const reach = 0.3 + 0.7 * chance('split far', k);
    const line: { out: number; deep: number; looks: [number, number]; wide: number }[] = [
      { out: low.out + (high.out - low.out) * up, deep: low.deep + (high.deep - low.deep) * up + side * 0.0002, looks: [-0.35, side * 0.93], wide: 0.15 },
      { out: low.out - 0.0002, deep: low.deep + side * 0.0001, looks: [-0.7, side * 0.7], wide: 1 },
      { out: low.out - 0.0002, deep: low.deep + (far.deep - low.deep) * reach, looks: [-1, 0], wide: reach > 0.9 ? 0.7 : 0.2 },
    ];
    return line.flatMap((one, j) => [-1, 1].map((edge): Loose => ({
      where: where + (slant * j) / length, out: one.out, deep: one.deep, looks: one.looks, off: [(edge * wide * one.wide) / 2, 0, 0], rank: 0.08 + 0.75 * chance('split rank', k),
    })));
  }).flat();
}
