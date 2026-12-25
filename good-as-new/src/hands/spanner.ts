/**
 * The ring spanner: where its ring sits when the handle points somewhere, and how it bends.
 * One model makes all sizes; the pack brings a flat 13. It gets the deep offset such spanners have,
 * because without it the fingers would be in whatever the bolt holds down. The handle is softer
 * than any real one: the bend is how a hand on a mouse gets to feel the load.
 */
import { Bone, BufferAttribute, BufferGeometry, Matrix4, Object3D, Quaternion, Skeleton, SkinnedMesh, Vector3 } from 'three';
import type { SceneMaterial } from '../world/render/materials.ts';

/**
 * Measured on the model: the middle of each ring, the way out of a bolt, and where the middle of the fist is. That is as
 * far out as the handle goes: there the force is, and the bolt stays in sight. The little finger ends before the free ring.
 */
const MODEL = { size: 13, thumb: [-0.122, -0.0032, -0.0356], little: [0.0901, -0.0032, 0.0393], out: [0.322, 0.413, -0.852], grip: [0.026, 0, 0.0103] } as const;
/** Where along the handle its bones are, on the model. */
const JOINTS = [-0.105, -0.07, -0.035, 0, 0.035, 0.07];

export interface Ring {
  /** Middle of the ring, and of the hand around the handle, in the space of the spanner. */
  readonly ring: Vector3;
  readonly grip: Vector3;
  /** Metres between the two, across the axis. */
  readonly lever: number;
  /** Turns the handle's own directions (along, out, across) into the space of the spanner. */
  readonly frame: Quaternion;
}

/** How much longer and thicker than the model the handle is. A 17 isn't a 13 seen from nearer. */
const handleScale = (size: number) => Math.sqrt(size / MODEL.size);

/** How far the handle lies above the ring that works, and over which part of the way from there it gets up to that, on the model. */
const OFFSET = 0.026;
const NECK = [0.014, 0.052] as const;
/** The free ring is nearly in line with the handle, because a hand lies right beside it: how far it is below that, and from where. */
const FREE = { below: 0.006, neck: [0.01, 0.026] } as const;
const OUT = new Vector3(...MODEL.out).normalize();

const soft = (t: number) => t * t * (3 - 2 * t);
const share = (value: number, [low, high]: readonly [number, number]) => Math.min(1, Math.max(0, (value - low) / (high - low)));

/** Moves a point of the model to where it is on a spanner of this size, and turns its normal along. */
function shape(size: number, p: Vector3, normal: Vector3): void {
  const s = size / MODEL.size;
  const h = handleScale(size);
  const end = p.x < 0 ? 'thumb' : 'little';
  const middle = new Vector3(...MODEL[end]);
  const away = p.clone().sub(middle);
  away.addScaledVector(OUT, -away.dot(OUT));
  const far = away.length();
  const near = 1 - soft(share(far, [0.015, 0.035]));
  const [offset, neck] = end === 'thumb' ? [OFFSET, NECK] : [FREE.below, FREE.neck];
  const t = share(far, neck);
  p.multiplyScalar(h).lerp(middle.clone().multiplyScalar(h).add(p.clone().divideScalar(h).sub(middle).multiplyScalar(s)), near);
  p.addScaledVector(OUT, (OFFSET - offset * (1 - soft(t))) * h);
  const steep = (offset * 6 * t * (1 - t)) / (neck[1] - neck[0]);
  if (far > 1e-6) normal.applyAxisAngle(away.cross(OUT).normalize(), Math.atan(steep));
}

const rings = new Map<number, Ring>();

/**
 * A nut deep down is reached with a tube on it, and the ring spanner sits on the other end of that. Its number is
 * that of the spanner and this on top, and the ring of such a tool is the end of the tube.
 */
export const LONG = 100;
/** Metres of tube. */
export const TUBE = 0.105;
/** Screws and the clips of hoses are turned with a driver, that stands on them. */
export const DRIVER = 200;
/** The bar one gets behind an alternator. It stands on its tip like a driver, and is pulled over. */
export const BAR = 250;
/** What a whole hand turns, a cap, and what two fingers do: wing nuts and spring clips. */
export const FINGERS = 300;
export const PINCH = 400;
/** What is in the fist. */
export const sizeOf = (tool: number): number => (tool < DRIVER ? tool % LONG : 13);
/** Whether it has a handle that is pulled round, or is turned on the spot. */
export const levers = (tool: number): boolean => tool < DRIVER;

/** Metres from the tip of a driver to the middle of the fist, and those of a wrist that count for a pull. */
const DRIVES = { long: 0.176, bar: 0.285, lever: 0.05 } as const;
/** The thumb is the end of the fist that its blade comes out of, and the forearm goes off to the side. */
const DOWN = new Vector3(-0.9333, 0, -0.3593).normalize();
/** A handle as thick as a driver's lies this much further from the palm than that of a spanner. */
export const THICK = new Vector3(0, -0.0076, -0.002);
/** The top of a cap between thumb and fingers, as seen from the wrist, and what `arm.ts` calls the middle of a fist. */
export const CAP = new Vector3(-0.012, -0.058, -0.098);
const MIDDLE = new Vector3(-0.0064, -0.0317, -0.089);
/** What two fingers hold, seen from the wrist, and the way out of its thread when they do: across the line from pad to pad. */
const HELD = { at: new Vector3(-0.03, -0.069, -0.11), out: new Vector3(-0.701, 0.516, 0.39).normalize() } as const;

/** What is turned on the spot has no arc: `along` is where the forearm goes, and with it the hand turns about the thread. */
function onTheSpot(tool: number): Ring {
  const fore = new Vector3(0, 0, 1);
  const level = (out: Vector3) => fore.addScaledVector(out, -fore.dot(out)).normalize();
  if (tool >= PINCH) return { ring: HELD.at, grip: MIDDLE, lever: DRIVES.lever, frame: framed(level(HELD.out), HELD.out) };
  if (tool >= FINGERS) return { ring: CAP, grip: MIDDLE, lever: DRIVES.lever, frame: framed(fore, new Vector3(0, 1, 0)) };
  const out = DOWN.clone().negate();
  return { ring: DOWN.clone().multiplyScalar(tool === BAR ? DRIVES.bar : DRIVES.long).add(THICK), grip: new Vector3(), lever: DRIVES.lever, frame: framed(level(out), out) };
}

const framed = (along: Vector3, out: Vector3): Quaternion => new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(along, out, along.clone().cross(out)));

/** The working end is always the one by the thumb. */
export function ringOf(size: number): Ring {
  let known = rings.get(size);
  if (known === undefined && size >= DRIVER) {
    rings.set(size, (known = onTheSpot(size)));
  } else if (known === undefined && size > LONG) {
    const own = ringOf(sizeOf(size));
    known = { ...own, ring: own.ring.clone().addScaledVector(OUT, -TUBE) };
    rings.set(size, known);
  } else if (known === undefined) {
    const h = handleScale(size);
    const out = OUT;
    const ring = new Vector3(...MODEL.thumb).multiplyScalar(h);
    const grip = new Vector3(...MODEL.grip).addScaledVector(OUT, OFFSET).multiplyScalar(h);
    const along = grip.clone().sub(ring).addScaledVector(out, -grip.clone().sub(ring).dot(out));
    const lever = along.length();
    along.normalize();
    known = { ring, grip, lever, frame: framed(along, out) };
    rings.set(size, known);
  }
  return known;
}

/** How far the handle has bent at a share of the way from the ring to the hand: turned, and moved sideways in levers. */
export function bendAt(share: number, bend: number): { turned: number; moved: number } {
  const u = Math.min(1, Math.max(0, share));
  // A beam held at the ring and pulled at the hand; beyond the hand it stays straight.
  return { turned: bend * (2 * u - u * u), moved: bend * (u * u - (u * u * u) / 3 + Math.max(0, share - 1)) };
}

export interface Held {
  /** The middle of the ring, the way out of the bolt, and the way from the ring to the hand. */
  ring: Vector3;
  out: Vector3;
  along: Vector3;
  size: number;
  /** Radians between the ring and the hand. Positive is anticlockwise, seen from outside the bolt. */
  bend: number;
}

const across = new Vector3();
const basis = new Matrix4();
const point = new Vector3();
const spin = new Quaternion();

/** Where the spanner itself has to be. */
export function placeSpanner({ ring, out, along, size }: Held, position: Vector3, rotation: Quaternion): void {
  const spec = ringOf(size);
  across.copy(along).cross(out);
  rotation.setFromRotationMatrix(basis.makeBasis(along, out, across)).multiply(spin.copy(spec.frame).invert());
  position.copy(spec.ring).applyQuaternion(rotation).negate().add(ring);
}

/** Where the hand holds it, with the bend, and which way the spanner is turned there. */
export function gripOf(held: Held, position: Vector3, rotation: Quaternion): void {
  const { out, along, size, bend } = held;
  const { grip, lever } = ringOf(size);
  placeSpanner(held, position, rotation);
  const { turned, moved } = bendAt(1, bend);
  position.add(point.copy(grip).applyQuaternion(rotation));
  position.addScaledVector(across.copy(out).cross(along), moved * lever);
  rotation.premultiply(spin.setFromAxisAngle(out, turned));
}

/** Undoes `gripOf` for a straight handle: where the ring would be, and its frame (+x along, +y out). */
export function ringFrom(position: Vector3, rotation: Quaternion, size: number, ring: Vector3, frame: Quaternion): void {
  const spec = ringOf(size);
  ring.copy(spec.ring).sub(spec.grip).applyQuaternion(rotation).add(position);
  frame.copy(rotation).multiply(spec.frame);
}

/** Where a point of the model ends up on a spanner of this size. For tests, which need the metal without a picture. */
export function shaped(size: number, p: Vector3): Vector3 {
  shape(size, p, new Vector3(0, 1, 0));
  return p;
}

/** What a fist can hold and pull at. */
export interface Tool {
  readonly object: Object3D;
  /** `share` of it is out of the fist, 0 to 1. */
  hold(held: Held, share?: number): void;
}

/** The spanner of one size as something to look at. */
export class Spanner implements Tool {
  readonly object = new Object3D();
  readonly size: number;
  readonly #mesh: SkinnedMesh;
  readonly #bones: Bone[];
  readonly #rest: Vector3[];

  constructor(size: number, model: BufferGeometry, material: SceneMaterial) {
    this.size = size;
    const from = model.getAttribute('position');
    const facing = model.getAttribute('normal');
    const position = new Float32Array(from.count * 3);
    const normal = new Int8Array(from.count * 4);
    const [joints, weights] = [new Uint8Array(from.count * 4), new Uint8Array(from.count * 4)];
    const [p, n] = [new Vector3(), new Vector3()];
    for (let i = 0; i < from.count; i++) {
      p.fromBufferAttribute(from, i);
      const x = p.x;
      shape(size, p, n.fromBufferAttribute(facing, i));
      p.toArray(position, i * 3);
      normal.set([Math.round(n.x * 127), Math.round(n.y * 127), Math.round(n.z * 127)], i * 4);
      const at = Math.min(JOINTS.length - 1, Math.max(0, (x - JOINTS[0]!) / 0.035));
      const low = Math.min(JOINTS.length - 2, Math.floor(at));
      joints.set([low, low + 1, 0, 0], i * 4);
      const share = Math.round((at - low) * 255);
      weights.set([255 - share, share, 0, 0], i * 4);
    }
    const geometry = new BufferGeometry();
    for (const [name, attribute] of Object.entries(model.attributes)) geometry.setAttribute(name, attribute);
    geometry.setAttribute('position', new BufferAttribute(position, 3));
    geometry.setAttribute('normal', new BufferAttribute(normal, 4, true));
    geometry.setAttribute('skinIndex', new BufferAttribute(joints, 4));
    geometry.setAttribute('skinWeight', new BufferAttribute(weights, 4, true));
    geometry.setIndex(model.index);

    const h = handleScale(size);
    this.#rest = JOINTS.map((x) => new Vector3(x, 0, x * 0.385).multiplyScalar(h).addScaledVector(OUT, OFFSET * h));
    this.#bones = this.#rest.map((at) => {
      const bone = new Bone();
      bone.position.copy(at);
      return bone;
    });
    this.#mesh = new SkinnedMesh(geometry, material);
    this.#mesh.frustumCulled = false;
    this.object.add(this.#mesh, ...this.#bones);
    this.object.updateMatrixWorld(true);
    this.#mesh.bind(new Skeleton(this.#bones), new Matrix4());
    this.object.name = `spanner ${size}`;
  }

  /** As it is when nobody pulls at it. */
  get shape(): BufferGeometry {
    return this.#mesh.geometry;
  }

  hold(held: Held, share = 1): void {
    const { object } = this;
    placeSpanner(held, object.position, object.quaternion);
    const { ring, grip, lever } = ringOf(sizeOf(held.size));
    object.position.add(point.copy(grip).multiplyScalar(1 - share).applyQuaternion(object.quaternion));
    object.scale.setScalar(Math.max(1e-3, share));
    this.#bones.forEach((bone, i) => {
      const rest = this.#rest[i]!;
      const away = rest.clone().sub(ring);
      const { turned, moved } = bendAt(away.length() / lever, held.bend);
      const side = OUT.clone().cross(away).normalize();
      bone.position.copy(rest).addScaledVector(side, moved * lever);
      bone.quaternion.setFromAxisAngle(OUT, turned);
    });
  }
}
