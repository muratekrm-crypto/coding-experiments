/**
 * What a fist holds that isn't a plain spanner. Everything here is made for the hand it is in: small tools are
 * longer than they would be in a drawer, or nobody would see them.
 */
import { CylinderGeometry, Mesh, Object3D, Quaternion, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import type { SceneMaterial } from '../world/render/materials.ts';
import { mergeStill } from '../world/render/merge.ts';
import type { Book } from '../world/render/book.ts';
import { BAR, DRIVER, FINGERS, LONG, Spanner, TUBE, placeSpanner, ringOf } from './spanner.ts';
import type { Held, Tool } from './spanner.ts';
import type { Model } from './model.ts';
import { dressed } from './things.ts';

/** Millimetres of wall round a nut. */
const WALL = 2.2;

/** A piece of steel tube that has been beaten into six sides at one end, bright where it has been turned for years. */
function tubeShape(size: number): BufferGeometry {
  const [inside, outside] = [size * 0.00058, (size * 0.577 + WALL) / 1000];
  const long = TUBE + 0.004;
  const shape = new CylinderGeometry(outside * 0.96, outside, long, 18, 6);
  const p = shape.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const angle = Math.atan2(z, x);
    // Six sides at the foot, round further up.
    const six = inside / Math.cos(((angle + Math.PI * 2) % (Math.PI / 3)) - Math.PI / 6);
    const share = Math.max(0, Math.min(1, (0.026 - (y + long / 2)) / 0.012));
    const r = Math.hypot(x, z);
    if (r < 1e-6) continue;
    const wanted = r + (Math.max(six * 1.16, r * 0.94) - r) * share;
    p.setXYZ(i, (x / r) * wanted, y, (z / r) * wanted);
  }
  shape.computeVertexNormals();
  return dressed(shape, { craft: 'steel', colour: 'steel', grain: [0.03, 0.02], mask: (_, y) => [0.75, 0.55 + 0.3 * Math.sin(y * 90), 0.1, 0] });
}

/** A ring spanner on a tube, for a nut that sits deep. */
export class Tube extends Spanner {
  readonly #tube: Mesh;

  constructor(size: number, spanner: BufferGeometry, material: SceneMaterial) {
    super(size, spanner, material);
    const { ring, frame } = ringOf(size + LONG);
    this.#tube = new Mesh(tubeShape(size), material);
    this.#tube.quaternion.copy(frame);
    this.#tube.position.copy(ring).addScaledVector(new Vector3(0, 1, 0).applyQuaternion(frame), TUBE / 2 - 0.004);
    this.object.add(this.#tube);
    this.object.name = `tube ${size}`;
  }

  override hold(held: Held, share = 1): void {
    super.hold(held, share);
    // It is stuck on last and comes off first.
    this.#tube.scale.set(1, Math.max(1e-3, share), 1);
  }
}

/** The driver of the shop's own roll, or its bar, in the fist and not in the palm: so one sees blade and screw past the hand. */
export class Driver implements Tool {
  readonly object = new Object3D();

  constructor(size: number, tools: Model, material: SceneMaterial, book: Book) {
    const name = size === BAR ? 'take:lever' : 'take:driver_flat';
    const mesh = new Mesh(mergeStill(tools.parts([name], tools.node(name)), book), material);
    // It lies on its side there, its blade towards +x. `placeSpanner` speaks of the tip and of the space a fist lives in.
    const { ring, frame } = ringOf(size);
    const turn = new Quaternion().setFromUnitVectors(new Vector3(-1, 0, 0), new Vector3(0, 1, 0).applyQuaternion(frame));
    mesh.quaternion.copy(turn);
    mesh.position.fromArray(tools.props(name).tip as number[]).applyQuaternion(turn).negate().add(ring);
    this.object.add(mesh);
    this.object.name = name.slice('take:'.length);
  }

  hold(held: Held, share = 1): void {
    placeSpanner(held, this.object.position, this.object.quaternion);
    this.object.scale.setScalar(Math.max(1e-3, share));
  }
}

/** Nothing at all: a cap comes off with the fingers. */
export class Bare implements Tool {
  readonly object = new Object3D();

  hold(): void {}
}

export interface Drawer {
  readonly spanner: BufferGeometry;
  readonly tools: Model;
  readonly material: SceneMaterial;
  readonly book: Book;
}

/** Everything a hand may need for these sizes. */
export function toolsFor(sizes: Iterable<number>, { spanner, tools: roll, material, book }: Drawer): ReadonlyMap<number, Tool> {
  const tools = new Map<number, Tool>();
  for (const size of sizes) {
    if (size >= FINGERS) tools.set(size, new Bare());
    else if (size >= DRIVER) tools.set(size, new Driver(size, roll, material, book));
    else tools.set(size, new Spanner(size, spanner, material)).set(size + LONG, new Tube(size, spanner, material));
  }
  return tools;
}
