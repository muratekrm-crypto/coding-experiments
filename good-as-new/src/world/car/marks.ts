/**
 * Small things that grow on a part when it is in a bad way and that no model brings along: the split
 * in a hose, a hairline crack, green fur on a clamp, the hole a lost bolt leaves. Each is a mesh of
 * its own in the batch, hidden until its time comes.
 */
import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import { colourIndex, craftIndex, STAYS_CLEAN } from '../render/vertex.ts';
import type { ColourName, CraftName } from '../render/vertex.ts';
import { only } from './coarse.ts';
import type { Steps } from './steps.ts';
import { chance, smooth, wander } from './sums.ts';
import { netOf } from './tube.ts';
import type { Tube } from './tube.ts';

/** Collects corners and triangles. */
class Clay {
  readonly #position: number[] = [];
  readonly #normal: number[] = [];
  readonly #uv: number[] = [];
  readonly #mat: number[] = [];
  readonly #mask: number[] = [];
  readonly #index: number[] = [];

  point(at: Vector3, normal: Vector3, [craft, colour, shine = 128]: readonly [CraftName, ColourName, number?], open = 1, flags = 0): number {
    this.#position.push(at.x, at.y, at.z);
    this.#normal.push(...normal.toArray().map((c) => Math.round(c * 127)), 0);
    this.#uv.push(at.x + at.y * 0.3, at.z + at.y * 0.7);
    this.#mat.push(craftIndex(craft), colourIndex(colour), shine, flags);
    this.#mask.push(Math.round(open * 255), 0, 0, 0);
    return this.#position.length / 3 - 1;
  }

  face(...corners: readonly number[]): void {
    this.#index.push(...corners);
  }

  done(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(this.#position), 3));
    geometry.setAttribute('normal', new BufferAttribute(new Int8Array(this.#normal), 4, true));
    geometry.setAttribute('uv', new BufferAttribute(new Float32Array(this.#uv), 2));
    geometry.setAttribute('mat', new BufferAttribute(new Uint8Array(this.#mat), 4));
    geometry.setAttribute('mask', new BufferAttribute(new Uint8Array(this.#mask), 4, true));
    geometry.setIndex(new BufferAttribute(new Uint16Array(this.#index), 1));
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }
}

/** Where along an ignition lead the current burns its way out: near the hot end, but clear of the cap on the plug. */
export const BURNS = 0.42;

/** Where on a hose it tears: outside its hardest bend, but on a side that can be seen. `burnt`: there, and on top. */
export function tearsAt(tube: Tube, up: Vector3, burnt?: number): { t: number; at: Vector3; way: Vector3; out: Vector3 } {
  const bend = tube.bend();
  const t = burnt ?? bend.t;
  const way = tube.way(t, new Vector3());
  const out = burnt === undefined ? bend.outside.clone().addScaledVector(up, 0.9) : up.clone();
  out.addScaledVector(way, -out.dot(way)).normalize();
  return { t, at: tube.at(t, new Vector3()).addScaledVector(out, tube.radius), way, out };
}

/** Steps along a split, and across it: skin, lip, edge, dark, edge, lip, skin. */
const ALONG = 13;
const ACROSS = [-1.9, -1.15, -0.72, 0, 0.72, 1.15, 1.9] as const;

/**
 * A split in a hose with lips that stand up. `open` 0 is a line, 1 a burst: the mesh is made for an
 * open one, `Split` closes it. One that is `burnt` stays as it is, and its lips are ash: black on black
 * nobody would find it.
 */
export function split(tube: Tube, up: Vector3, burnt?: number): BufferGeometry {
  const clay = new Clay();
  const place = tearsAt(tube, up, burnt);
  for (let i = 0; i < ALONG; i++) {
    for (const [k, x] of ACROSS.entries()) {
      const { at, normal } = splitPoint(tube, place, i, x, burnt === undefined ? 1 : 0.55, burnt);
      const dark = k === 3;
      const edge = k === 2 || k === 4;
      const skin: ColourName = burnt === undefined ? 'hose' : k === 1 || k === 5 ? 'grey_warm' : 'grey_dark';
      const rim: ColourName = burnt === undefined ? 'grey_warm' : 'chalk';
      // The sun shines into a gash as well, and dust must not lie on the dark in it.
      if (dark) clay.point(at, normal, ['plaster', 'soot', 26], 0.02, STAYS_CLEAN);
      else clay.point(at, normal, edge ? ['rubber', rim, 90] : ['rubber', skin], edge ? 0.55 : 0.9);
    }
  }
  const n = ACROSS.length;
  for (let i = 0; i + 1 < ALONG; i++) {
    for (let k = 0; k + 1 < n; k++) {
      const a = i * n + k;
      // The last corner of a triangle says what it is made of: on both sides of the dark that is the dark.
      if (k === 2) clay.face(a + n, a, a + 1, a + n, a + 1, a + n + 1);
      else clay.face(a, a + 1, a + n, a + 1, a + n + 1, a + n);
    }
  }
  return clay.done();
}

const around = new Vector3();
const normal = new Vector3();
const point = new Vector3();
/** One corner of a split that gapes `open` far. */
function splitPoint(tube: Tube, { t, out }: ReturnType<typeof tearsAt>, i: number, x: number, open: number, burnt?: number): { at: Vector3; normal: Vector3 } {
  const s = (i / (ALONG - 1)) * 2 - 1;
  const long = tube.radius * (0.55 + 0.75 * open) * (burnt === undefined ? 1 : 2.2);
  const wide = tube.radius * (0.055 + 0.36 * open) * Math.sqrt(Math.max(0, 1 - s * s)) * (0.8 + 0.4 * chance('ragged', i));
  const here = t + (s * long) / tube.length;
  tube.at(here, point);
  const way = tube.way(here, new Vector3());
  const o = out.clone().addScaledVector(way, -out.dot(way)).normalize();
  around.crossVectors(way, o);
  // The gash wanders a little to and fro.
  const lies = Math.abs(x) > 1.5 ? x * Math.max(wide, tube.radius * 0.11 * (1 - Math.abs(s) ** 3)) : x * wide;
  const angle = (lies + tube.radius * 0.07 * Math.sin(i * 1.7)) / tube.radius;
  normal.copy(o).multiplyScalar(Math.cos(angle)).addScaledVector(around, Math.sin(angle));
  const lip = Math.abs(x) > 1.5 ? 0.0001 : Math.abs(x) > 1 ? 0.0011 * (0.3 + open) : Math.abs(x) > 0.5 ? 0.0009 : 0.0003;
  return { at: point.clone().addScaledVector(normal, tube.skin(point, normal) + lip * Math.sqrt(Math.max(0, 1 - s * s)) + 0.0002), normal: normal.clone() };
}

/** All corners of a split that gapes `open` far, one after the other, for a mesh made by `split`. */
export function splitShape(tube: Tube, up: Vector3, open: number): Vector3[] {
  const all: Vector3[] = [];
  const place = tearsAt(tube, up);
  for (let i = 0; i < ALONG; i++) for (const x of ACROSS) all.push(splitPoint(tube, place, i, x, open).at);
  return all;
}

/** A line across the skin of a part, thin as a hair, that wanders from corner to corner of the mesh. */
export function crack(geometry: BufferGeometry, name: string, up: Vector3, wide = 0.0007): BufferGeometry | null {
  const { points, near } = netOf(geometry);
  const normals = skin(geometry);
  const box = geometry.boundingBox?.getSize(new Vector3()).length() ?? 0.05;
  const middle = geometry.boundingBox?.getCenter(new Vector3()) ?? new Vector3();
  // Begins somewhere on the upper outside, where somebody would see it.
  let at = -1;
  let best = -Infinity;
  points.forEach((p, i) => {
    const score = (normals[i] as Vector3).dot(up) + p.clone().sub(middle).dot(up) / box * 2 + chance(name, i) * 0.9;
    if (score > best) [best, at] = [score, i];
  });
  if (at < 0) return null;
  const way = new Vector3(chance(name, 1) - 0.5, chance(name, 2) - 0.7, chance(name, 3) - 0.5).normalize();
  const line = [at];
  let walked = 0;
  while (line.length < 22 && walked < box * 0.42) {
    const p = points[at] as Vector3;
    let [next, most] = [-1, -0.2];
    for (const other of near[at] as number[]) {
      if (line.includes(other)) continue;
      const step = (points[other] as Vector3).clone().sub(p);
      const score = step.normalize().dot(way) + (normals[other] as Vector3).dot(up) * 0.25 + chance(name, other) * 0.5;
      if (score > most) [most, next] = [score, other];
    }
    if (next < 0) break;
    walked += p.distanceTo(points[next] as Vector3);
    way.lerp((points[next] as Vector3).clone().sub(p).normalize(), 0.35).normalize();
    line.push(at = next);
  }
  if (line.length < 3) return null;
  const clay = new Clay();
  line.forEach((i, k) => {
    const [p, n] = [points[i], normals[i]] as [Vector3, Vector3];
    const [a, b] = [points[line[Math.max(0, k - 1)] as number], points[line[Math.min(line.length - 1, k + 1)] as number]] as [Vector3, Vector3];
    const side = b.clone().sub(a).cross(n).normalize();
    const w = wide * (0.4 + 0.9 * chance(name, k + 40)) * (k === 0 || k === line.length - 1 ? 0.15 : 1);
    for (const s of [-1, 1]) clay.point(p.clone().addScaledVector(n, 0.00025).addScaledVector(side, s * w), n, ['rubber', 'black', 40], 0.05);
    if (k > 0) clay.face(k * 2 - 2, k * 2, k * 2 - 1, k * 2 - 1, k * 2, k * 2 + 1, k * 2 - 2, k * 2 - 1, k * 2, k * 2 - 1, k * 2 + 1, k * 2);
  });
  return clay.done();
}

/** Which way the skin looks at each place, softly. */
function skin(geometry: BufferGeometry): Vector3[] {
  const { points, whose } = netOf(geometry);
  const normals = points.map(() => new Vector3());
  const attribute = geometry.getAttribute('normal');
  const n = new Vector3();
  whose.forEach((at, i) => (normals[at] as Vector3).add(n.fromBufferAttribute(attribute, i)));
  return normals.map((one) => (one.lengthSq() < 1e-8 ? one.set(0, 1, 0) : one.normalize()));
}

/** What grows on lead and copper: how many lumps, how big, and which of them come first. */
export interface Fur {
  geometry: BufferGeometry;
  /** Per corner, where its lump sits; per corner, from how much fur on it is there. */
  roots: Float32Array;
  ranks: Float32Array;
}

/** Lumps of salt on a part, thickest near `heart`. */
export function fur(geometry: BufferGeometry, name: string, heart: Vector3, reach: number, count: number): Fur {
  const { points } = netOf(geometry);
  const normals = skin(geometry);
  const clay = new Clay();
  const [roots, ranks]: [number[], number[]] = [[], []];
  const by = points.map((p, i) => ({ i, away: p.distanceTo(heart) / reach + chance(name, i) * 1.1 })).filter(({ away }) => away < 1.9).sort((a, b) => a.away - b.away);
  const [side, other, p, q] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  for (let k = 0; k < Math.min(count, by.length); k++) {
    const { i } = by[k] as { i: number };
    const [root, out] = [points[i], (normals[i] as Vector3).clone()] as [Vector3, Vector3];
    out.y += 0.35;
    out.normalize();
    const size = 0.0015 + 0.0036 * chance(name, k + 900) ** 1.6;
    side.set(out.z, 0.3, -out.x).cross(out).normalize();
    other.crossVectors(out, side);
    const tone = chance(name, k + 300);
    const colour: ColourName = tone < 0.4 ? 'turquoise' : tone < 0.66 ? 'plaster_green' : tone < 0.9 ? 'chalk' : 'white';
    const base = roots.length / 3;
    const ring = 6;
    for (let r = 0; r < 2; r++) {
      for (let a = 0; a < ring; a++) {
        const angle = ((a + r * 0.5) / ring) * 2 * Math.PI;
        const wide = size * (r === 0 ? 1.15 : 0.75) * (0.75 + 0.5 * chance(name, k * 31 + a + r * 7));
        q.copy(side).multiplyScalar(Math.cos(angle)).addScaledVector(other, Math.sin(angle));
        p.copy(root).addScaledVector(q, wide).addScaledVector(out, r === 0 ? -0.0004 : size * 0.75);
        clay.point(p, q.multiplyScalar(r === 0 ? 0.9 : 0.6).addScaledVector(out, r === 0 ? 0.4 : 0.8).normalize(), ['plaster', colour, 100], r === 0 ? 0.45 : 0.95);
      }
    }
    clay.point(p.copy(root).addScaledVector(out, size * 1.15), out, ['plaster', tone > 0.5 ? 'white' : colour, 100]);
    for (let a = 0; a < ring; a++) {
      const b = (a + 1) % ring;
      clay.face(base + a, base + b, base + ring + a, base + b, base + ring + b, base + ring + a, base + ring + a, base + ring + b, base + 2 * ring);
    }
    const rank = 0.12 + 0.8 * (k / count) ** 0.8;
    for (let v = 0; v < ring * 2 + 1; v++) {
      roots.push(root.x, root.y, root.z);
      ranks.push(rank);
    }
  }
  return { geometry: clay.done(), roots: new Float32Array(roots), ranks: new Float32Array(ranks) };
}

/** What is drawn less than this to where water comes from stays free of scale. */
const LEAST = 0.08;

/**
 * What water leaves where it dries: thin pale scales on the skin of a part, big and close together
 * at `heart`, smaller and rarer away from it, and furthest down in a run that gets narrower. `hidden`
 * metres round the heart lie under the leaking thing itself. A mesh with long triangles can't show a
 * hem in its corners. `big` times the size, on what is looked at from further off.
 */
export function* scale(geometry: BufferGeometry, name: string, heart: Vector3, down: Vector3, { reach, hidden, count, big = 1 }: { reach: number; hidden: number; count: number; big?: number }): Steps<Fur> {
  const position = geometry.getAttribute('position');
  const index = geometry.index as BufferAttribute;
  const [a, b, c, p, q, n, middle, spot] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  const pull = (at: Vector3): number => {
    q.subVectors(at, heart);
    const below = q.dot(down);
    const beside = p.copy(q).addScaledVector(down, -below).length();
    if (beside < hidden) return 0;
    const far = below > 0 ? Math.hypot(beside * (1 + 1.2 * Math.min(1, below / reach)), 0.42 * below) : Math.hypot(beside, 1.5 * below);
    return smooth(reach, hidden, far);
  };
  /** Whether a triangle, `wide` from its middle, lies where nothing gets to. Most of a radiator does. */
  const beyond = (middle: Vector3, wide: number): boolean => {
    q.subVectors(middle, heart);
    const below = q.dot(down);
    return below - wide > reach / 0.42 || -below - wide > reach / 1.5 || q.addScaledVector(down, -below).length() - wide > reach;
  };
  const corners = (k: number) => {
    a.fromBufferAttribute(position, index.getX(k));
    b.fromBufferAttribute(position, index.getX(k + 1));
    c.fromBufferAttribute(position, index.getX(k + 2));
  };
  // Places all over the skin, as many to every bit of it. Those that are drawn first are likelier to lie near the heart.
  const places: { at: Vector3; out: Vector3; near: number; rank: number }[] = [];
  let looked = 0;
  for (let k = 0; k < index.count; k += 3) {
    corners(k);
    n.crossVectors(q.subVectors(b, a), p.subVectors(c, a));
    const area = n.length() / 2;
    // Nothing dries on the underside, it drips off.
    if (area < 1e-9 || n.normalize().dot(down) > 0.55) continue;
    middle.copy(a).add(b).add(c).divideScalar(3);
    if (beyond(middle, Math.max(middle.distanceTo(a), middle.distanceTo(b), middle.distanceTo(c)))) continue;
    const many = area / 0.0000012;
    for (let i = 0; i < many; i++) {
      if (i + 1 > many && chance(name, k * 7 + i) > many - i) break;
      if (++looked % 4096 === 0) yield;
      let u = chance(name, k * 131 + i * 2);
      let v = chance(name, k * 131 + i * 2 + 1);
      if (u + v > 1) {
        u = 1 - u;
        v = 1 - v;
      }
      spot.copy(a).multiplyScalar(1 - u - v).addScaledVector(b, u).addScaledVector(c, v);
      let near = pull(spot);
      if (near > LEAST) near *= 0.62 + 0.38 * wander(spot.x * 140, spot.y * 140, spot.z * 140);
      if (near > LEAST) places.push({ at: spot.clone(), out: n.clone(), near, rank: -Math.log(1 - chance(`${name} rank`, k * 131 + i)) / near ** 3 });
    }
  }
  yield;
  places.sort((one, other) => one.rank - other.rank);
  yield;
  const clay = new Clay();
  const [roots, ranks]: [number[], number[]] = [[], []];
  const [side, across] = [new Vector3(), new Vector3()];
  const ring = 5;
  // Side by side and hardly on top of each other, or they'd run together to one smooth plate.
  const laid: { at: Vector3; out: Vector3; size: number }[] = [];
  for (const [i, { at, out, near }] of places.entries()) {
    if (laid.length === count) break;
    const size = big * (0.0004 + 0.0026 * chance(`${name} size ${i}`) ** 4) * (0.35 + 0.75 * near);
    if (laid.every((one) => one.at.distanceTo(at) > 0.55 * (one.size + size))) laid.push({ at, out, size });
  }
  yield;
  laid.forEach(({ at, out, size }, k) => {
    const near = pull(at);
    side.set(out.y, out.z, out.x).cross(out).normalize();
    across.crossVectors(out, side);
    const tone = chance(`${name} tone ${k}`);
    const colour: ColourName = tone < 0.62 ? 'chalk' : tone < 1 - 0.24 * near ? 'white' : 'plaster_green';
    const top = clay.point(p.copy(at).addScaledVector(out, 0.0002 + size * 0.24), out, ['plaster', colour, 100]);
    for (let r = 0; r < ring; r++) {
      const angle = (r / ring) * 2 * Math.PI;
      const wide = size * (0.7 + 0.6 * chance(name, k * 17 + r));
      q.copy(side).multiplyScalar(Math.cos(angle)).addScaledVector(across, Math.sin(angle));
      clay.point(p.copy(at).addScaledVector(q, wide).addScaledVector(out, -0.0002), q.multiplyScalar(0.5).add(out).normalize(), ['plaster', colour, 100], 0.8);
      clay.face(top, top + 1 + r, top + 1 + ((r + 1) % ring));
    }
    for (let v = 0; v <= ring; v++) {
      roots.push(at.x, at.y, at.z);
      ranks.push(0.02 + 0.8 * (k / laid.length));
    }
  });
  return { geometry: clay.done(), roots: new Float32Array(roots), ranks: new Float32Array(ranks) };
}

/** The dark hole a bolt leaves, with a rim of metal its washer kept clean. */
export function hole(radius: number): BufferGeometry {
  const clay = new Clay();
  const up = new Vector3(0, 1, 0);
  const sides = 12;
  const rings = [[0, 'black', 0], [0.52, 'black', 0.03], [0.56, 'steel', 0.6], [1.05, 'grey_warm', 1]] as const;
  for (const [r, colour, open] of rings) {
    for (let a = 0; a < sides; a++) {
      const angle = (a / sides) * 2 * Math.PI;
      const x = r * radius * (r > 1 ? 0.94 + 0.12 * wander(a * 1.7, 3, r) : 1);
      clay.point(new Vector3(Math.cos(angle) * x, 0.0004 + (r < 0.55 ? 0 : 0.0001), Math.sin(angle) * x), up, [r < 0.55 ? 'rubber' : 'steel', colour, 90], open);
    }
  }
  for (let k = 0; k + 1 < rings.length; k++) {
    for (let a = 0; a < sides; a++) {
      const b = (a + 1) % sides;
      const [p, q, r, s] = [k * sides + a, k * sides + b, (k + 1) * sides + a, (k + 1) * sides + b];
      clay.face(p, q, r, q, s, r);
    }
  }
  return clay.done();
}

/** How much of a lump is there when fur has grown `much`. */
export const grown = (much: number, rank: number): number => smooth(rank - 0.1, rank + 0.22, much);

/** What a nut leaves when it has gone or come a long way out: a bare stud. */
export function stud(radius: number, length: number): BufferGeometry {
  const clay = new Clay();
  const sides = 9;
  const up = new Vector3(0, 1, 0);
  const turns = 7;
  // A thread seen from an arm's length: rings, light and dark in turn.
  for (let k = 0; k <= turns * 2; k++) {
    for (let a = 0; a < sides; a++) {
      const angle = (a / sides) * 2 * Math.PI;
      const r = radius * (k === turns * 2 ? 0.7 : k % 2 === 0 ? 0.86 : 1);
      const out = new Vector3(Math.cos(angle), k === turns * 2 ? 0.8 : 0, Math.sin(angle)).normalize();
      clay.point(new Vector3(Math.cos(angle) * r, (k / (turns * 2)) * length, Math.sin(angle) * r), out, ['steel', k % 2 === 0 ? 'grey_dark' : 'steel', 140], k % 2 === 0 ? 0.35 : 1);
      if (k === 0) continue;
      const b = (a + 1) % sides;
      const [p, q] = [(k - 1) * sides, k * sides];
      clay.face(p + a, q + a, p + b, p + b, q + a, q + b);
    }
  }
  const tip = clay.point(new Vector3(0, length, 0), up, ['steel', 'steel', 140]);
  for (let a = 0; a < sides; a++) clay.face(tip, turns * 2 * sides + ((a + 1) % sides), turns * 2 * sides + a);
  return clay.done();
}

/** What one sees of a bolt that is in: everything above the metal it sits on, with the corners it has. */
export function headOnly(geometry: BufferGeometry): BufferGeometry {
  const [all, position] = [(geometry.index as BufferAttribute).array, geometry.getAttribute('position')];
  const index: number[] = [];
  for (let k = 0; k < all.length; k += 3) {
    const face = [all[k] as number, all[k + 1] as number, all[k + 2] as number];
    if (face.some((i) => position.getY(i) > 0.0005)) index.push(...face);
  }
  return only(geometry, index);
}

/** A nut or the head of a bolt from the other side of the shop: six sides and a top, in the colour it has. */
export function plainHead(geometry: BufferGeometry): BufferGeometry {
  if (geometry.boundingBox === null) geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox as NonNullable<BufferGeometry['boundingBox']>;
  const [mat, mask, uv] = [geometry.getAttribute('mat'), geometry.getAttribute('mask'), geometry.getAttribute('uv')];
  const [x, z, r] = [(min.x + max.x) / 2, (min.z + max.z) / 2, (max.x - min.x + max.z - min.z) / 4.3];
  const position: number[] = [];
  const normal: number[] = [];
  const corner = (angle: number, y: number, n: readonly [number, number, number]) => {
    position.push(x + Math.cos(angle) * r, y, z + Math.sin(angle) * r);
    normal.push(...n.map((c) => Math.round(c * 127)), 0);
    return position.length / 3 - 1;
  };
  const index: number[] = [];
  const sixth = Math.PI / 3;
  for (let i = 0; i < 6; i++) {
    const [from, to] = [i * sixth, (i + 1) * sixth];
    const side = [Math.cos(from + sixth / 2), 0, Math.sin(from + sixth / 2)] as const;
    const [a, b, c, d] = [corner(from, 0, side), corner(from, max.y, side), corner(to, 0, side), corner(to, max.y, side)];
    index.push(a, b, c, c, b, d);
  }
  const top = position.length / 3;
  for (let i = 0; i < 6; i++) corner(i * sixth, max.y, [0, 1, 0]);
  for (let i = 1; i < 5; i++) index.push(top, top + i + 1, top + i);
  const count = position.length / 3;
  const plain = new BufferGeometry();
  plain.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  plain.setAttribute('normal', new BufferAttribute(new Int8Array(normal), 4, true));
  plain.setAttribute('uv', new BufferAttribute(new Float32Array(count * 2).map((_, i) => uv.getComponent(0, i % 2) + (position[Math.floor(i / 2) * 3 + (i % 2) * 2] as number)), 2));
  plain.setAttribute('mat', new BufferAttribute(new Uint8Array(count * 4).map((_, i) => (i % 4 === 3 ? 0 : mat.getComponent(0, i % 4))), 4));
  plain.setAttribute('mask', new BufferAttribute(new Uint8Array(count * 4).map((_, i) => (i % 4 === 0 ? 215 : 255 * mask.getComponent(0, i % 4))), 4, true));
  plain.setIndex(index);
  plain.computeBoundingBox();
  plain.computeBoundingSphere();
  return plain;
}
