/**
 * A noise one can see: shapes cut from painted card, each on a wire that somebody bent by eye. They
 * jump out of the place the noise comes from, sway, and are folded away again, on twos.
 *
 * The shape is the kind of noise (a tick is a sharp little star with one long point), its size is how
 * loud it is, and the wire always leads back to where it was made.
 */
import { Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import { Many } from '../../render/instances.ts';
import type { Colour } from '../../render/palette.ts';
import type { Stage } from '../../render/stage.ts';
import { made } from './made.ts';
import type { Points } from './made.ts';
import { Twos, luck } from './twos.ts';

/** Metres. Cut with scissors, so no two points are alike. */
const STAR: readonly (readonly [number, number])[] = [
  [0.004, 0.066], [0.013, 0.019], [0.043, 0.030], [0.022, 0.003], [0.050, -0.021], [0.013, -0.015],
  [0.006, -0.047], [-0.009, -0.016], [-0.039, -0.029], [-0.020, 0.004], [-0.044, 0.024], [-0.010, 0.018],
];
const CARD = 0.0045;
const LIFE = 11;

/** A flat shape with a front, a back and an edge, a little bent as card is after a day under lamps. */
function cutOut(outline: readonly (readonly [number, number])[]): Points {
  const points = { position: [], normal: [], uv: [], index: [], bare: [] } as Required<Points>;
  const bent = (x: number, y: number) => 7 * x * x - 3.5 * y * y;
  const n = outline.length;
  for (const side of [1, -1]) {
    const first = points.position.length / 3;
    // Three rings, so that the paint can be worn at the rim alone.
    for (const [x, y, worn] of [[0, 0, 0] as const, ...outline.map(([x, y]) => [x * 0.8, y * 0.8, 0] as const), ...outline.map(([x, y]) => [x, y, 0.55] as const)]) {
      points.position.push(x, y, bent(x, y) + (side * CARD) / 2);
      const [nx, ny] = [-14 * x * side, 7 * y * side];
      const l = Math.hypot(nx, ny, 1);
      points.normal.push(nx / l, ny / l, side / l);
      points.uv.push(x + side, y);
      points.bare.push(worn);
    }
    // The outline runs clockwise as seen from the front.
    for (let i = 0; i < n; i++) {
      const [a, b, c, d] = [first + 1 + i, first + 1 + ((i + 1) % n), first + 1 + n + i, first + 1 + n + ((i + 1) % n)];
      for (const [p, q, r] of [[first, b, a], [a, b, d], [a, d, c]] as const) points.index.push(p, ...(side > 0 ? [q, r] : [r, q]));
    }
  }
  outline.forEach(([x, y], i) => {
    const [u, v] = outline[(i + 1) % n] as readonly [number, number];
    const l = Math.hypot(u - x, v - y);
    const first = points.position.length / 3;
    for (const [p, q] of [[x, y], [u, v]] as const) {
      for (const side of [1, -1]) {
        points.position.push(p, q, bent(p, q) + (side * CARD) / 2);
        points.normal.push(-(v - y) / l, (u - x) / l, 0);
        points.uv.push(p + 3, q + side * 0.01);
        points.bare.push(0.9);
      }
    }
    points.index.push(first, first + 2, first + 1, first + 1, first + 2, first + 3);
  });
  return points;
}

/** A wire from the origin to (0, 0, 1), with a belly along Y. Thickness is in metres after scaling by `long`. */
function wire(): Points {
  const points: Points = { position: [], normal: [], uv: [], index: [] };
  const [rows, sides, r] = [11, 4, 0.0055];
  for (let k = 0; k < rows; k++) {
    const t = k / (rows - 1);
    const y = 0.34 * Math.sin(t * Math.PI) * (1 - 0.25 * t) + 0.02 * Math.sin(t * 17);
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * 2 * Math.PI;
      points.position.push(Math.cos(a) * r, y + Math.sin(a) * r, t);
      points.normal.push(Math.cos(a), Math.sin(a), 0);
      points.uv.push(s * 0.004, t * 0.1);
      if (k > 0) {
        const [i, j] = [(k - 1) * sides + s, (k - 1) * sides + ((s + 1) % sides)];
        points.index.push(i, j, i + sides, j, j + sides, i + sides);
      }
    }
  }
  return points;
}

interface Shape {
  born: number;
  number: number;
}

export interface NoiseSource {
  /** Where it is made, and which way it leaves. */
  at: Vector3;
  way: Vector3;
}

export class Ticks {
  readonly #shapes: Many;
  readonly #wires: Many;
  readonly #twos = new Twos();
  readonly #live: Shape[] = [];
  readonly #source: () => NoiseSource;
  #next = 0;
  #count = 0;
  /** Ticks per second, 0 for silence. */
  rate = 0;
  /** 0..1 */
  loud = 0.7;

  constructor(stage: Stage, source: () => NoiseSource, colour: Colour = 'tomato') {
    this.#source = source;
    const material = stage.materials.set();
    this.#shapes = new Many(made(cutOut(STAR), 'wood_painted', 'paint_a'), material, 6, stage.book);
    this.#wires = new Many(made(wire(), 'brass', 'brass'), material, 6, stage.book);
    const slots = [{ paint_a: colour }, { paint_a: 'mustard' as Colour }];
    for (let i = 0; i < 6; i++) {
      this.#shapes.put(HIDDEN, slots[i % 2]);
      this.#wires.put(HIDDEN);
    }
    for (const many of [this.#shapes, this.#wires]) {
      many.frustumCulled = false;
      stage.join(many);
    }
  }

  pass(dt: number): void {
    this.#twos.pass(dt, (step) => this.#pose(step));
  }

  #pose(step: number): void {
    if (this.rate > 0 && step >= this.#next) {
      this.#live.push({ born: step, number: this.#count++ });
      this.#next = step + Math.round(12 / this.rate);
    }
    while (this.#live.length > 0 && step - (this.#live[0] as Shape).born > LIFE) this.#live.shift();
    for (let i = 0; i < 6; i++) {
      const shape = this.#live.find(({ number }) => number % 6 === i);
      const [card, thread] = shape === undefined ? [HIDDEN, HIDDEN] : this.#where(shape, step - shape.born);
      this.#shapes.move(i, card);
      this.#wires.move(i, thread);
    }
  }

  #where({ number }: Shape, age: number): readonly [Matrix4, Matrix4] {
    const { at, way } = this.#source();
    const r = (k: number) => luck(number, k + 40);
    // Out fast, a little too far, back, and then it only sways on its wire until it is folded away.
    const out = [0.05, 0.20, 0.31, 0.285, 0.30, 0.305, 0.31, 0.315, 0.325, 0.335, 0.34, 0.34][age] as number;
    const size = [0.35, 0.9, 1.25, 1.12, 1.18, 1.15, 1.15, 1.13, 1.1, 0.95, 0.55, 0.2][age] as number;
    const sway = Math.sin(age * 1.35 + r(1) * 3) * 0.05 * Math.max(0, 1 - age / 14);
    const side = new Vector3(0, 1, 0).cross(way).normalize();
    const up = new Vector3().crossVectors(way, side);
    const aim = way.clone().addScaledVector(side, (r(2) - 0.5) * 0.75 + sway).addScaledVector(up, (r(3) - 0.5) * 0.4).normalize();
    const place = at.clone().addScaledVector(aim, out * (0.75 + 0.35 * this.loud));

    const holder = new Object3D();
    holder.position.copy(at);
    holder.up.set(0, 1, 0);
    holder.lookAt(place);
    const long = Math.max(0.01, place.distanceTo(at) - 0.01);
    holder.scale.set(long * 0.55, long, long);
    holder.updateMatrix();

    const turn = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), (r(4) - 0.5) * 1.1 + sway * 5);
    const facing = new Object3D();
    facing.position.copy(place);
    facing.lookAt(place.clone().add(new Vector3(way.x * 0.4, 0.45, -1)));
    const scale = size * (0.8 + 0.7 * this.loud);
    const flat = age >= LIFE - 1 ? 0.4 : 1;
    const card = new Matrix4().compose(place, facing.quaternion.multiply(turn), new Vector3(scale, scale * flat, scale));
    return [card, holder.matrix.clone()];
  }

  dispose(): void {
    for (const many of [this.#shapes, this.#wires]) {
      many.removeFromParent();
      many.dispose();
    }
  }
}

const HIDDEN = new Matrix4().makeScale(0, 0, 0);
