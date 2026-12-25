/**
 * From the numbers of a pose to the joints: the back, two bones of every leg that reach for a paw, a tail that lies along a
 * line. The same as stand() in art/cat/poses.py; a test compares the two. It runs anew for every picture, so whatever the cat
 * does with its back or its head, its paws stay where they stand.
 */
import { CHANNELS, type CatMeta, type Channel } from './pack';
import { add, apply, between, columns, cross, dot, euler, length, minus, mul, NONE, times, turned, unit, type M3, type V3 } from './turns';

/** All channels of a pose in one row. */
export type Row = Float64Array;

/** Where each channel begins in a row, and how long it is. */
export interface Layout {
  readonly size: number;
  readonly at: Readonly<Record<Channel, number>>;
  readonly width: Readonly<Record<Channel, number>>;
}

export function layoutOf(channels: CatMeta['channels']): Layout {
  const at = {} as Record<Channel, number>;
  const width = {} as Record<Channel, number>;
  let size = 0;
  for (const [name, wide] of channels) {
    [at[name], width[name]] = [size, wide];
    size += wide;
  }
  for (const name of CHANNELS) if (!(name in at)) throw new Error(`The cat has no channel "${name}"`);
  return { size, at, width };
}

export const three = (row: Row, at: number): V3 => [row[at] as number, row[at + 1] as number, row[at + 2] as number];

const TAIL = 8;
const POINTS = 7;
/** Steps between two points of the line a tail lies on. */
const FINE = 24;

type Side = 'l' | 'r';
interface Limb {
  bones: readonly [number, number, number, number];
  /** Metres of the two long bones. */
  long: readonly [number, number];
  /** 1 for a hind leg, whose knee points forward, -1 for a front leg. */
  way: 1 | -1;
  foot: Channel;
  turn: Channel;
  toes: Channel;
  pole: Channel;
}

export interface Skeleton {
  readonly names: readonly string[];
  readonly rest: readonly V3[];
  /** Turns and places of all joints, of the last pose. The root is hips. */
  readonly turns: M3[];
  readonly places: V3[];
  readonly layout: Layout;
  index(name: string): number;
  stand(row: Row): void;
}

export function createSkeleton({ joints, channels }: Pick<CatMeta, 'joints' | 'channels'>): Skeleton {
  const layout = layoutOf(channels);
  const { at } = layout;
  const { names, parents } = joints;
  const rest: V3[] = joints.at.map(([x, y, z]) => [x, y, z]);
  const turns: M3[] = names.map(() => NONE);
  const places: V3[] = [...rest];
  const numbers = new Map(names.map((name, i) => [name, i]));
  const index = (name: string): number => {
    const found = numbers.get(name);
    if (found === undefined) throw new Error(`The cat has no joint "${name}"`);
    return found;
  };
  const restOf = (i: number): V3 => rest[i] as V3;
  /** From a joint to its parent, at rest. */
  const offsets = rest.map((place, i): V3 => ((parents[i] as number) < 0 ? place : minus(place, restOf(parents[i] as number))));
  const far = (a: number, b: number): number => length(minus(restOf(b), restOf(a)));

  const limb = (names4: readonly [string, string, string, string], paw: 'fore' | 'hind', pole: 'elbow' | 'knee', s: Side, way: 1 | -1): Limb => {
    const [a, b, c, d] = names4;
    const bones = [index(`${a}_${s}`), index(`${b}_${s}`), index(`${c}_${s}`), index(`${d}_${s}`)] as const;
    return { bones, long: [far(bones[0], bones[1]), far(bones[1], bones[2])], way, foot: `${paw}_${s}`, turn: `${paw}_${s}_turn`, toes: `${paw}_${s}_toes`, pole: `${pole}_${s}` };
  };
  const sides = (['l', 'r'] as const).map((s) => ({
    s,
    ear: index(`ear_${s}`), eyes: [index(`eye_${s}`), index(`lid_${s}`), index(`under_${s}`)],
    blade: index(`blade_${s}`), arm: index(`arm_${s}`), thigh: index(`thigh_${s}`),
    front: limb(['arm', 'fore', 'paw', 'toes'], 'fore', 'elbow', s, -1),
    hind: limb(['thigh', 'shin', 'heel', 'tips'], 'hind', 'knee', s, 1),
  }));
  const [hips, neck, head, jaw, tongue, chest, tail] = ['hips', 'neck', 'head', 'jaw', 'tongue', 'chest', 'tail_1'].map(index) as [number, number, number, number, number, number, number];
  const back = (['spine_1', 'spine_2', 'chest'] as const).map((name) => ({ name, joint: index(name) }));
  const link = far(tail, tail + 1);

  const turnOf = (row: Row, channel: Channel): M3 => euler(...three(row, at[channel]));

  /** Hangs a joint on its parent. */
  function follow(i: number, turn?: M3, shift?: V3): void {
    const up = parents[i] as number;
    const held = turns[up] as M3;
    const offset = offsets[i] as V3;
    places[i] = add(places[up] as V3, apply(held, shift ? add(offset, shift) : offset));
    turns[i] = turn ? mul(held, turn) : held;
  }

  /** Two long bones reach for the paw, which stands where it is told to. */
  function reach(row: Row, { bones: [i, j, k, l], long, way, foot, turn, toes, pole }: Limb): void {
    const footTurn = turnOf(row, turn);
    const toe = apply(footTurn, minus(restOf(l), restOf(k)));
    const goal = minus(three(row, at[foot]), toe);
    const from = places[i] as V3;
    const bend = three(row, at[pole]);
    const [joint, end] = twoBones(from, goal, long, bend);
    // The plane of the leg gives its left side.
    const side = times(cross(bend, minus(goal, from)), way);
    const flat = cross([0, 0, 1], minus(restOf(k), restOf(i)));
    turns[i] = aim(minus(restOf(j), restOf(i)), minus(joint, from), side, flat);
    places[j] = joint;
    turns[j] = aim(minus(restOf(k), restOf(j)), minus(end, joint), side, flat);
    places[k] = end;
    turns[k] = footTurn;
    places[l] = add(end, toe);
    turns[l] = turnOf(row, toes);
  }

  const line = new Float64Array((FINE * (POINTS - 1) + 1) * 3);
  /** Lays the tail along its line. It has its length, whatever the length of the line. */
  function layTail(row: Row): void {
    follow(tail);
    const root = places[tail] as V3;
    const points: V3[] = Array.from({ length: POINTS }, (_, i) => three(row, at.tail + i * 3));
    const first = points[0] as V3;
    const off = minus(root, first);
    if (length(off) > 0.03) points.forEach((point, i) => (points[i] = add(point, off)));
    else points[0] = root;
    curve(points, line);
    const count = line.length / 3;
    const on = (k: number): V3 => [line[k * 3] as number, line[k * 3 + 1] as number, line[k * 3 + 2] as number];
    let here = root;
    let k = 0;
    let before: V3 = [0, 0, -1];
    const held = turns[hips] as M3;
    let up: V3 = [held[1], held[4], held[7]];
    for (let i = 0; i < TAIL; i++) {
      places[tail + i] = here;
      while (k < count && length(minus(on(k), here)) < link) k++;
      let way = before;
      if (k < count) {
        const [a, b] = [on(Math.max(k - 1, 0)), on(k)];
        let [low, high] = [0, 1];
        for (let n = 0; n < 14; n++) {
          const middle = (low + high) / 2;
          if (length(minus(add(a, times(minus(b, a), middle)), here)) < link) low = middle;
          else high = middle;
        }
        way = unit(minus(add(a, times(minus(b, a), high)), here));
      }
      const z = times(way, -1);
      const x = unit(cross(Math.abs(dot(up, z)) < 0.98 ? up : add(up, [0, 0, 0.3]), z));
      const y = cross(z, x);
      turns[tail + i] = columns(x, y, z);
      up = y;
      here = add(here, times(way, link));
      before = way;
    }
  }

  return {
    names, rest, turns, places, layout, index,
    stand(row) {
      places[hips] = three(row, at.hips);
      turns[hips] = turnOf(row, 'hips_turn');
      for (const { name, joint } of back) follow(joint, turnOf(row, name));
      const looks = turnOf(row, 'head');
      follow(neck);
      turns[neck] = mul(between(turns[chest] as M3, looks, row[at.neck] as number), turnOf(row, 'neck_turn'));
      follow(head, undefined, three(row, at.head_shift));
      turns[head] = looks;
      follow(jaw, euler(row[at.jaw] as number, 0, 0));
      follow(tongue, euler(row[at.tongue + 1] as number, 0, 0), [0, 0, row[at.tongue] as number]);
      for (const { s, ear, eyes, blade, arm, thigh, front, hind } of sides) {
        follow(ear, turnOf(row, `ear_${s}`));
        for (const eye of eyes) follow(eye);
        follow(blade, undefined, three(row, at[`blade_${s}`]));
        follow(arm);
        reach(row, front);
        follow(thigh);
        reach(row, hind);
      }
      layTail(row);
    },
  };
}

/** Where the joint between two bones is when they reach from a to the goal. `pole`: the side it bends to. */
function twoBones(a: V3, goal: V3, [first, second]: readonly [number, number], pole: V3): [joint: V3, end: V3] {
  const d = minus(goal, a);
  const far = length(d);
  const reach = Math.min(Math.max(far, Math.abs(first - second) + 1e-4), (first + second) * 0.9995);
  const u = times(d, 1 / Math.max(far, 1e-9));
  const along = (first ** 2 - second ** 2 + reach ** 2) / (2 * reach);
  const out = Math.sqrt(Math.max(first ** 2 - along ** 2, 0));
  const side = unit(minus(pole, times(u, dot(pole, u))));
  return [add(add(a, times(u, along)), times(side, out)), add(a, times(u, reach))];
}

/** A turn whose third column looks along z, with the first near x. */
function frame(z: V3, x: V3): M3 {
  const ahead = unit(z);
  const side = unit(minus(x, times(ahead, dot(x, ahead))));
  return columns(side, cross(ahead, side), ahead);
}

/** The turn that takes a bone from its direction at rest to another, with its side at rest to another side. */
const aim = (rest: V3, along: V3, side: V3, sideAtRest: V3): M3 => mul(frame(along, side), turned(frame(rest, sideAtRest)));

/** A smooth line through points, bent as little as possible: a natural spline over the roots of their distances. */
function curve(points: readonly V3[], out: Float64Array): void {
  const n = points.length;
  const t = [0];
  for (let i = 1; i < n; i++) t.push((t[i - 1] as number) + Math.sqrt(Math.max(length(minus(points[i] as V3, points[i - 1] as V3)), 1e-9)));
  const gap = (i: number): number => (t[i + 1] as number) - (t[i] as number);
  const total = t[n - 1] as number;
  for (let axis = 0; axis < 3; axis++) {
    const y = (i: number): number => (points[i] as V3)[axis as 0 | 1 | 2];
    // The second slopes at the points, from the usual three-band system.
    const [m, c, d] = [new Float64Array(n), new Float64Array(n), new Float64Array(n)];
    for (let i = 1; i < n - 1; i++) {
      const [before, after] = [gap(i - 1), gap(i)];
      const right = 6 * ((y(i + 1) - y(i)) / after - (y(i) - y(i - 1)) / before);
      const pivot = 2 * (before + after) - before * (c[i - 1] as number);
      c[i] = after / pivot;
      d[i] = (right - before * (d[i - 1] as number)) / pivot;
    }
    for (let i = n - 2; i > 0; i--) m[i] = (d[i] as number) - (c[i] as number) * (m[i + 1] as number);
    const count = out.length / 3;
    let i = 0;
    for (let k = 0; k < count; k++) {
      const at = (total * k) / (count - 1);
      while (i < n - 2 && at > (t[i + 1] as number)) i++;
      const h = gap(i);
      const [a, b] = [((t[i + 1] as number) - at) / h, (at - (t[i] as number)) / h];
      out[k * 3 + axis] = a * y(i) + b * y(i + 1) + (((a ** 3 - a) * (m[i] as number) + (b ** 3 - b) * (m[i + 1] as number)) * h * h) / 6;
    }
  }
}
