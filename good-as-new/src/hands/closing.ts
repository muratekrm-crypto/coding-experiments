/**
 * Closes a hand round the real thing: every joint bends until skin meets metal, and not a hair further.
 *
 * Asked once for each thing a hand takes (some milliseconds) and never again; the answer is a pose.
 * It looks with points of the real skin, so what holds in the sums also holds in the picture.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { FINGERS, flat, jointsOf, threeLying } from './pose.ts';
import type { Finger, Fingers, Pose } from './pose.ts';

/** Metres. Triangles further away than this aren't looked for. */
const NEAR = 0.022;
const CELL = 0.006;
/** From the middle of a cell to its corner. */
const CORNER = CELL * Math.sqrt(3) / 2;
/** How far a fingertip gives before the bone inside it stops. */
export const GIVES = 0.0009;

/** What is near one cell, the nearest to its middle first. */
interface Cell {
  readonly middle: Vector3;
  readonly triangles: Uint32Array;
  readonly far: Float64Array;
}

/** A thing as a cloud of triangles that knows how far away its skin is, below zero inside. */
export class Around {
  readonly #corners: Float32Array;
  readonly #normals: Float32Array;
  /** Boxes as wide as `NEAR` and the triangles that reach into them. Out of these a cell is filled when somebody asks there. */
  readonly #boxes = new Map<number, number[]>();
  readonly #cells = new Map<number, Cell | null>();
  /** Which cell has looked at a triangle last. */
  readonly #seen: Uint32Array;
  #asked = 0;

  constructor(parts: readonly { geometry: BufferGeometry; matrix?: Matrix4 }[]) {
    const corners: number[] = [];
    const normals: number[] = [];
    const [a, b, c, n, low, high] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];
    for (const { geometry, matrix } of parts) {
      const position = geometry.getAttribute('position');
      const index = geometry.index!;
      for (let i = 0; i < index.count; i += 3) {
        [a, b, c].forEach((p, k) => {
          p.fromBufferAttribute(position, index.getX(i + k));
          if (matrix !== undefined) p.applyMatrix4(matrix);
        });
        n.copy(b).sub(a).cross(low.copy(c).sub(a));
        if (n.lengthSq() < 1e-20) continue;
        n.normalize();
        const number = corners.length / 9;
        corners.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
        normals.push(n.x, n.y, n.z);
        low.copy(a).min(b).min(c).divideScalar(NEAR).floor();
        high.copy(a).max(b).max(c).divideScalar(NEAR).floor();
        for (let x = low.x; x <= high.x; x++) for (let y = low.y; y <= high.y; y++) for (let z = low.z; z <= high.z; z++) {
          const key = keyOf(x, y, z);
          const box = this.#boxes.get(key);
          if (box === undefined) this.#boxes.set(key, [number]);
          else box.push(number);
        }
      }
    }
    this.#corners = Float32Array.from(corners);
    this.#normals = Float32Array.from(normals);
    this.#seen = new Uint32Array(normals.length / 3);
  }

  /** Metres to its surface, below zero inside. `NEAR` where nothing is near. */
  far(p: Vector3): number {
    const [x, y, z] = [Math.floor(p.x / CELL), Math.floor(p.y / CELL), Math.floor(p.z / CELL)];
    const key = keyOf(x, y, z);
    let cell = this.#cells.get(key);
    if (cell === undefined) this.#cells.set(key, (cell = this.#fill(x, y, z)));
    if (cell === null) return NEAR;
    const { middle, triangles, far } = cell;
    // Nobody further from the middle than this can be nearer to `p` than the best so far.
    const aside = middle.distanceTo(p) + 1e-9;
    let best = NEAR * NEAR;
    let most = NEAR + aside;
    let plumb = 0;
    let sign = 1;
    for (let k = 0; k < triangles.length && far[k]! <= most; k++) {
      const i = triangles[k]!;
      const [nx, ny, nz] = [this.#normals[i * 3]!, this.#normals[i * 3 + 1]!, this.#normals[i * 3 + 2]!];
      // Its plane alone is too far away.
      const plane = (p.x - this.#corners[i * 9]!) * nx + (p.y - this.#corners[i * 9 + 1]!) * ny + (p.z - this.#corners[i * 9 + 2]!) * nz;
      if (plane * plane > best * 1.0001 + 1e-12) continue;
      const d2 = nearestOn(this.#corners, i * 9, p, close);
      if (d2 > best + 1e-12) continue;
      const over = close.x * nx + close.y * ny + close.z * nz;
      // On an edge two faces are equally near: the one that is looked at more squarely knows the side.
      const square = Math.abs(over) / Math.sqrt(d2 + 1e-18);
      if (d2 < best - 1e-12 || square > plumb) {
        plumb = square;
        sign = over < 0 ? -1 : 1;
      }
      if (d2 < best) {
        best = d2;
        most = Math.sqrt(best + 1e-12) + aside;
      }
    }
    return sign * Math.sqrt(best);
  }

  #fill(x: number, y: number, z: number): Cell | null {
    const middle = new Vector3((x + 0.5) * CELL, (y + 0.5) * CELL, (z + 0.5) * CELL);
    const reach = NEAR + CORNER;
    const [low, high] = [middle.clone().subScalar(reach).divideScalar(NEAR).floor(), middle.clone().addScalar(reach).divideScalar(NEAR).floor()];
    const turn = ++this.#asked;
    const found: { i: number; far: number }[] = [];
    for (let a = low.x; a <= high.x; a++) for (let b = low.y; b <= high.y; b++) for (let c = low.z; c <= high.z; c++) {
      for (const i of this.#boxes.get(keyOf(a, b, c)) ?? []) {
        if (this.#seen[i] === turn) continue;
        this.#seen[i] = turn;
        const far = Math.sqrt(nearestOn(this.#corners, i * 9, middle, close));
        if (far <= reach) found.push({ i, far });
      }
    }
    if (found.length === 0) return null;
    found.sort((one, other) => one.far - other.far || one.i - other.i);
    return { middle, triangles: Uint32Array.from(found, ({ i }) => i), far: Float64Array.from(found, ({ far }) => far) };
  }
}

const keyOf = (x: number, y: number, z: number): number => ((x + 512) * 1024 + (y + 512)) * 1024 + (z + 512);
const close = new Vector3();
const [ab, ac, ap, bp, cp] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];

/** Squared distance to one triangle; `away` is the way from its nearest point to `p`. */
function nearestOn(t: Float32Array, o: number, p: Vector3, away: Vector3): number {
  const [ax, ay, az] = [t[o]!, t[o + 1]!, t[o + 2]!];
  ab.set(t[o + 3]! - ax, t[o + 4]! - ay, t[o + 5]! - az);
  ac.set(t[o + 6]! - ax, t[o + 7]! - ay, t[o + 8]! - az);
  ap.set(p.x - ax, p.y - ay, p.z - az);
  const [d1, d2] = [ab.dot(ap), ac.dot(ap)];
  bp.copy(ap).sub(ab);
  const [d3, d4] = [ab.dot(bp), ac.dot(bp)];
  cp.copy(ap).sub(ac);
  const [d5, d6] = [ab.dot(cp), ac.dot(cp)];
  let v: number;
  let w: number;
  const [va, vb, vc] = [d3 * d6 - d5 * d4, d5 * d2 - d1 * d6, d1 * d4 - d3 * d2];
  if (d1 <= 0 && d2 <= 0) [v, w] = [0, 0];
  else if (d3 >= 0 && d4 <= d3) [v, w] = [1, 0];
  else if (vc <= 0 && d1 >= 0 && d3 <= 0) [v, w] = [d1 / (d1 - d3), 0];
  else if (d6 >= 0 && d5 <= d6) [v, w] = [0, 1];
  else if (vb <= 0 && d2 >= 0 && d6 <= 0) [v, w] = [0, d2 / (d2 - d6)];
  else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
    w = (d4 - d3) / (d4 - d3 + (d5 - d6));
    v = 1 - w;
  } else {
    const all = 1 / (va + vb + vc);
    [v, w] = [vb * all, vc * all];
  }
  return away.copy(ap).addScaledVector(ab, -v).addScaledVector(ac, -w).lengthSq();
}

/** Points of the skin that belong to one bone each, seen from that bone. */
export type Pads = Readonly<Record<Finger, readonly [readonly Vector3[], readonly Vector3[], readonly Vector3[]]>> & {
  /** The inside of the hand itself, in the space of the hand. */
  readonly palm: readonly Vector3[];
};

/**
 * The inside and the flanks of all fingers, from the mesh itself. `names` are the bones of its skin,
 * `inverse` takes a point of the mesh into each of them.
 */
export function padsOf(geometry: BufferGeometry, names: readonly string[], inverse: readonly Matrix4[]): Pads {
  const [position, normal, joints, weights] = ['position', 'normal', 'skinIndex', 'skinWeight'].map((name) => geometry.getAttribute(name)) as [Attribute, Attribute, Attribute, Attribute];
  const pads = Object.fromEntries(FINGERS.map((finger) => [finger, [[], [], []]])) as unknown as Record<Finger, [Vector3[], Vector3[], Vector3[]]>;
  const palm: Vector3[] = [];
  const seen = new Set<string>();
  const v = new Vector3();
  for (let i = 0; i < position.count; i++) {
    let main = 0;
    for (let k = 1; k < 4; k++) if (weights.getComponent(i, k) > weights.getComponent(i, main)) main = k;
    if (weights.getComponent(i, main) < 0.72) continue;
    const bone = joints.getComponent(i, main);
    if (names[bone] === 'hand') {
      if (normal.getY(i) < -0.2) palm.push(new Vector3().fromBufferAttribute(position, i));
      continue;
    }
    const [, finger, number] = /^([a-z]+)([123])$/.exec(names[bone]!) ?? [];
    if (!FINGERS.includes(finger as Finger)) continue;
    v.fromBufferAttribute(position, i).applyMatrix4(inverse[bone]!);
    // −z is the back of a finger. What a thing touches is the other side.
    if (v.z < -0.35 * Math.hypot(v.x, v.z)) continue;
    const key = `${bone} ${Math.round(v.x / 0.003)} ${Math.round(v.y / 0.003)} ${Math.round(v.z / 0.003)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    pads[finger as Finger][Number(number) - 1]!.push(v.clone());
  }
  return { ...pads, palm };
}

type Attribute = ReturnType<BufferGeometry['getAttribute']>;

/** How a hand that has closed sits on a thing: both poses, and how far each finger and the palm are from it. */
export interface Closed {
  /** The open pose, with no finger already in the thing. */
  readonly open: Float64Array;
  readonly joints: Float64Array;
  readonly gaps: Readonly<Record<Finger | 'palm', number>>;
}

/** What of a grip matters here, see `grips.ts`. */
export interface Closing {
  readonly open: Pose;
  readonly shut: Pose;
  /** Fingers that wrap themselves round it, bending until they touch. */
  readonly round: readonly Finger[];
  /** Fingers that touch with the pad of their tip, and find a place for it near where `shut` has them. */
  readonly tips: readonly Finger[];
}

const STEPS = 48;
const FINER = 4;
/** An open finger keeps this far off, metres. */
const CLEAR = 0.007;
/** Two fingers may press into each other as deep as this. */
const SOFT = 0.0025;
const DEGREE = Math.PI / 180;

/** Closes round `thing`. `into` takes a point in the space of the hand to it. */
export function closeRound(fingers: Fingers, pads: Pads, thing: Around, into: Matrix4, grip: Closing): Closed {
  return new Closer(fingers, pads, thing, into).close(grip);
}

class Closer {
  readonly #fingers: Fingers;
  readonly #pads: Pads;
  readonly #thing: Around;
  readonly #into: Matrix4;
  readonly #bones = threeLying();
  /** Bones that already have their place, for others to keep out of. */
  readonly #placed: { from: Vector3; to: Vector3; r: number }[] = [];
  readonly #p = new Vector3();
  readonly #whole = new Matrix4();

  constructor(fingers: Fingers, pads: Pads, thing: Around, into: Matrix4) {
    this.#fingers = fingers;
    this.#pads = pads;
    this.#thing = thing;
    this.#into = into;
  }

  close({ open, shut, round, tips }: Closing): Closed {
    const [from, to] = [flat(open), flat(shut)];
    const joints = to.slice();
    const free = from.slice();
    const gaps = {} as Record<Finger | 'palm', number>;
    // The thumb comes last and finds the room the others leave.
    for (const finger of [...FINGERS.slice(1), FINGERS[0]]) {
      if (tips.includes(finger)) this.#pinch(finger, from, joints);
      else if (round.includes(finger)) this.#wrap(finger, from, to, joints);
      gaps[finger] = this.#deepest(finger, joints, 0);
      this.#place(finger, joints);
    }
    this.#placed.length = 0;
    for (const finger of FINGERS) if (this.#deepest(finger, free, 0) < CLEAR * 0.7) this.#settle(finger, free, CLEAR);
    gaps.palm = this.#pads.palm.reduce((least, pad) => Math.min(least, this.#thing.far(this.#p.copy(pad).applyMatrix4(this.#into))), NEAR);
    return { open: free, joints, gaps };
  }

  /** Lays the tip of a finger on the thing. One that starts too deep inside something thick never finds out, so it starts again further off. */
  #pinch(finger: Finger, from: Float64Array, joints: Float64Array): void {
    const [first, last] = jointsOf(finger);
    const to = joints.slice();
    let least = Infinity;
    let best = to;
    for (const back of [0, 0.5, 1]) {
      for (let i = first; i < last; i++) joints[i] = to[i]! + (from[i]! - to[i]!) * back;
      const bad = this.#settle(finger, joints, -GIVES);
      if (bad < least) [least, best] = [bad, joints.slice()];
      if (least < GOOD) break;
    }
    joints.set(best.subarray(first, last), first);
  }

  /** The deepest point of a finger from bone `least` on. `padded` asks only for the soft inside of its tip. */
  #deepest(finger: Finger, joints: Float64Array, least: number, padded = false): number {
    this.#fingers.bend(finger, joints, this.#bones);
    const half = this.#fingers.long(finger, 2) * 0.35;
    let best = NEAR;
    for (let i = least; i < 3; i++) {
      this.#whole.compose(this.#bones[i]!.at, this.#bones[i]!.turned, ONE).premultiply(this.#into);
      for (const pad of this.#pads[finger][i]!) {
        if (padded && (pad.y < half || pad.z < 0.6 * Math.abs(pad.x))) continue;
        best = Math.min(best, this.#thing.far(this.#p.copy(pad).applyMatrix4(this.#whole)));
      }
    }
    return best;
  }

  /** All joints bend together; one that would push skin into metal waits while the others go on. */
  #wrap(finger: Finger, from: Float64Array, to: Float64Array, joints: Float64Array): void {
    const [first] = jointsOf(finger);
    const groups = finger === 'thumb' ? [[0, 1, 2, 3, 4, 5], [6], [7]] : [[0, 3], [1], [2]];
    const way = [0, 0, 0];
    const deepest = (least: number): number => {
      groups.forEach((group, j) => {
        for (const k of group) joints[first + k] = from[first + k]! + (to[first + k]! - from[first + k]!) * way[j]!;
      });
      return this.#deepest(finger, joints, least);
    };
    let step = 1 / STEPS;
    for (let round = 0; round <= FINER; round++, step /= 2) {
      for (let moved = true; moved;) {
        moved = false;
        for (let j = 0; j < 3; j++) {
          const was = way[j]!;
          if (was >= 1) continue;
          way[j] = Math.min(1, was + step);
          if (deepest(j) < -GIVES) way[j] = was;
          else moved = true;
        }
        if (round > 0) break;
      }
    }
    deepest(0);
  }

  #place(finger: Finger, joints: Float64Array): void {
    this.#fingers.bend(finger, joints, this.#bones);
    this.#placed.push(...this.#segments(finger));
  }

  #segments(finger: Finger): { from: Vector3; to: Vector3; r: number }[] {
    return this.#bones.map(({ at, turned }, i) => ({
      from: at.clone(), to: new Vector3(0, this.#fingers.long(finger, i as 0 | 1 | 2) * (i === 2 ? 0.8 : 1), 0).applyQuaternion(turned).add(at),
      r: (this.#fingers.thick(finger, i as 0 | 1 | 2) + this.#fingers.thick(finger, (i + 1) as 1 | 2 | 3)) / 2,
    }));
  }

  /**
   * Moves a finger as little as it can so that the pad of its tip is `gap` from the thing and nothing
   * of it is nearer. Tries small turns of every joint, then smaller ones. Returns how bad it still is.
   */
  #settle(finger: Finger, joints: Float64Array, gap: number): number {
    const [first, last] = jointsOf(finger);
    const wish = joints.slice(first, last);
    const turns = new Float64Array(finger === 'thumb' ? 5 : 4);
    const trial = joints.slice();
    const touching = gap < 0;
    const set = (): void => {
      for (let i = first; i < last; i++) trial[i] = wish[i - first]!;
      if (finger === 'thumb') turnThumb(trial, turns);
      else for (let i = 0; i < 4; i++) trial[first + i]! += turns[i]!;
    };
    const cost = (stay: number): number => {
      set();
      let bad = 0;
      for (let i = 0; i < turns.length; i++) bad += (turns[i]! * LOTH[i]!) ** 2;
      bad *= stay;
      const deep = Math.max(0, gap - this.#deepest(finger, trial, 0)) * 1000;
      bad += 3 * deep * deep;
      if (touching) {
        const off = Math.max(0, this.#deepest(finger, trial, 2, true) - gap) * 1000;
        bad += off * off;
      }
      this.#fingers.bend(finger, trial, this.#bones);
      if (finger === 'thumb') for (const one of this.#segments(finger).slice(1)) for (const other of this.#placed) {
        const into = Math.max(0, one.r + other.r - SOFT - apart(one, other)) * 1000;
        bad += into * into;
      }
      // Joints have ends.
      const [middle, tip] = finger === 'thumb' ? [trial[6]!, trial[7]!] : [trial[first + 1]!, trial[first + 2]!];
      for (const [value, low, high] of [[middle, -4, finger === 'thumb' ? 62 : 112], [tip, -16, finger === 'thumb' ? 78 : 76]] as const) {
        bad += Math.max(0, low - value, value - high) ** 2;
      }
      return bad;
    };
    let best = Infinity;
    for (const [step, stay] of [[14, 0.004], [7, 0.003], [3.5, 0.002], [1.7, 0.001], [0.8, 0.0004], [0.35, 0.0002]] as const) {
      best = cost(stay);
      for (let round = 0; round < 7; round++) {
        let better = false;
        for (let i = 0; i < turns.length; i++) for (const way of [step, -step]) {
          const was = turns[i]!;
          turns[i] = was + way;
          const now = cost(stay);
          if (now < best - 1e-6) {
            best = now;
            better = true;
            break;
          }
          turns[i] = was;
        }
        if (!better) break;
      }
    }
    set();
    joints.set(trial.subarray(first, last), first);
    return best;
  }
}

const ONE = new Vector3(1, 1, 1);
/** So bad may a place be that no better one is looked for: about a millimetre and a half off. */
const GOOD = 6;
/** How little each joint likes to leave its place: rolling a thumb about itself least of all. */
const LOTH = [1, 1, 1.1, 1.6, 1.6] as const;

/** Turns of a thumb in degrees: middle joint, last joint, towards the fingers, across the palm, about itself. */
function turnThumb(joints: Float64Array, turns: Float64Array): void {
  const [middle, tip, down, across, about] = turns as unknown as readonly [number, number, number, number, number];
  const d = new Vector3(joints[0], joints[1], joints[2]).normalize();
  const up = new Vector3(joints[3], joints[4], joints[5]);
  up.addScaledVector(d, -up.dot(d)).normalize();
  const side = new Vector3().crossVectors(d, up);
  const q = new Quaternion().setFromAxisAngle(side, -down * DEGREE);
  q.multiply(new Quaternion().setFromAxisAngle(up, across * DEGREE)).multiply(new Quaternion().setFromAxisAngle(d, about * DEGREE));
  joints.set([...d.applyQuaternion(q), ...up.applyQuaternion(q)], 0);
  joints[6]! += middle;
  joints[7]! += tip;
}

/** How near two bones come to each other. */
function apart(one: { from: Vector3; to: Vector3 }, other: { from: Vector3; to: Vector3 }): number {
  const [d1, d2, r] = [one.to.clone().sub(one.from), other.to.clone().sub(other.from), one.from.clone().sub(other.from)];
  const [a, e, f, b, c] = [d1.lengthSq(), d2.lengthSq(), d2.dot(r), d1.dot(d2), d1.dot(r)];
  const flatness = a * e - b * b;
  let s = flatness > 1e-14 ? Math.min(1, Math.max(0, (b * f - c * e) / flatness)) : 0;
  let t = (b * s + f) / e;
  if (t < 0) [t, s] = [0, Math.min(1, Math.max(0, -c / a))];
  else if (t > 1) [t, s] = [1, Math.min(1, Math.max(0, (b - c) / a))];
  return r.addScaledVector(d1, s).addScaledVector(d2, -t).length();
}
