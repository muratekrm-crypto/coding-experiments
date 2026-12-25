/**
 * Things that turn, each as fast as it really does. The eye can follow a blade up to a point; past
 * that a camera would show it standing still or running backwards. Here it is smeared instead, the
 * way puppet films do it: the blades go, down to their roots, and a veil in their colour takes their
 * place, with streaks that creep forward and never back. Hub and bolts stay as they are.
 */
import { BufferAttribute, BufferGeometry, DataTexture, LinearFilter, LinearMipmapLinearFilter, Mesh, Quaternion, RedFormat, RepeatWrapping, UnsignedByteType, Vector3 } from 'three';
import type { InterleavedBufferAttribute, Object3D } from 'three';
import type { Materials, SceneMaterial } from '../render/materials.ts';
import type { Batch, Outline, Piece, Sheet } from './batch.ts';
import { clamp, smooth, wander, wrap } from './sums.ts';

const TAU = 2 * Math.PI;
/** Turns a second up to which every one of them is shown, and the share of it to which a smear has to slow down again: a starter turns a fan right in between. */
const SHARP = 5.5;
const AGAIN = 0.8;
/** Past that it shows one in so many. So many keep even a fan at full speed from running backwards. */
const CREEP = 24;
const SECTORS = 24;

/** The veil: how thick at which angle and how far out. */
const VEIL = { wide: 128, high: 32 };

/** The blades of something that turns, and the veil that takes their place. They belong to its model. */
export interface Blades {
  /** Their corners, counted from the first of the part. */
  readonly corners: readonly number[];
  readonly veil: BufferGeometry;
  readonly ink: DataTexture;
}

export class Spinner {
  readonly node: Object3D;
  readonly axis: Vector3;
  readonly #rest = { at: new Vector3(), turn: new Quaternion() };
  readonly #piece: Piece;
  readonly #batch: Batch;
  readonly #blades: Blades | null;
  readonly veil: Mesh<BufferGeometry, SceneMaterial> | null = null;
  #smeared = false;

  constructor(node: Object3D, axis: Vector3, batch: Batch, piece: Piece, blades: Blades | null, materials: Materials) {
    this.node = node;
    this.axis = axis;
    this.#rest.at.copy(node.position);
    this.#rest.turn.copy(node.quaternion);
    this.#batch = batch;
    this.#piece = piece;
    this.#blades = blades;
    if (blades === null) return;
    this.veil = new Mesh(blades.veil, materials.decal({ ink: blades.ink }));
    this.veil.raycast = () => {};
    this.veil.name = `${node.name} smear`;
    this.veil.visible = false;
    node.add(this.veil);
  }

  /**
   * `turns` it has made, `speed` in turns a second. `off` and `lean` are the play of a bearing: how
   * far the shaft is out of the middle, and round what it leans.
   */
  show(turns: number, speed: number, off: Vector3 | null, lean: Quaternion | null): void {
    const fast = speed > SHARP * (this.#smeared ? AGAIN : 1);
    turn.setFromAxisAngle(this.axis, wrap(fast ? turns / CREEP : turns) * TAU);
    this.node.quaternion.copy(this.#rest.turn);
    if (lean !== null) this.node.quaternion.premultiply(lean);
    this.node.quaternion.multiply(turn);
    this.node.position.copy(this.#rest.at);
    if (off !== null) this.node.position.add(off);
    if (fast !== this.#smeared) this.#smear(fast);
    if (this.veil !== null) (this.veil.material.uniforms.uFading as { value: number }).value = 0.98 * (1 - smooth(SHARP * 0.6, SHARP * 1.25, speed));
  }

  /** It has been taken off: as sharp as anything that lies still. */
  stop(): void {
    if (this.#smeared) this.#smear(false);
  }

  get rest(): Vector3 {
    return this.#rest.at;
  }

  /** Blades or their veil, never both: where the two cut through each other the eye sees torn tin. */
  #smear(on: boolean): void {
    this.#smeared = on;
    if (this.#blades === null || this.veil === null) return;
    this.veil.visible = on;
    const positions = ({ geometry }: { geometry: BufferGeometry }) => (geometry.getAttribute('position') as BufferAttribute).array;
    const [rest, to] = [positions(this.#batch.sheet), positions(this.#batch)];
    // All in one place they are too small to draw.
    for (const corner of this.#blades.corners) {
      const v = (this.#piece.from + corner) * 3;
      for (let k = v; k < v + 3; k++) to[k] = on ? 0 : rest[k] as number;
    }
    this.#batch.touch(this.#piece, 'position');
  }

  /** The veil itself is the model's. */
  dispose(): void {
    this.veil?.removeFromParent();
    this.veil?.material.dispose();
  }
}

/** What there is to smear on a turning thing, given with all its copies. Null if it has no blades. */
export function bladesOf({ geometry, outlines }: Sheet, axis: Vector3): Blades | null {
  const shape = shapeOf(geometry, outlines[0] as Outline, axis);
  return shape === null ? null : { corners: shape.blades, ...veilOf(shape, axis) };
}

const turn = new Quaternion();
const p = new Vector3();

interface Polar {
  r: number;
  /** 0 to 1. */
  turn: number;
}

interface Shape {
  blades: number[];
  /** Metres from the axis to where the solid middle ends and nothing but blades is left, and to their tips. */
  round: number;
  far: number;
  /** How much of a turn something is there, from the round to the tips. */
  filled: number[];
  /** Along the axis. */
  deep: number;
  /** Craft and colour of its blades, in one number. */
  look: number;
}

/** A piece of a turning thing that hangs together. */
interface Lump {
  /** Corners of its triangles, three each. */
  corners: number[];
  near: number;
  far: number;
  /** In which parts of a turn something of it is. */
  there: Set<number>;
}

/** The blades of a turning thing: whatever reaches far outward and isn't there all the way round. Null if it has none. */
function shapeOf(geometry: BufferGeometry, { spans }: Outline, axis: Vector3): Shape | null {
  const position = geometry.getAttribute('position');
  const mat = geometry.getAttribute('mat');
  const index = geometry.index as BufferAttribute;
  const [u, v] = across(axis);
  const polar = (i: number) => {
    p.fromBufferAttribute(position, i);
    const [x, y] = [p.dot(u), p.dot(v)];
    return { r: Math.hypot(x, y), turn: wrap(Math.atan2(y, x) / TAU), along: p.dot(axis) };
  };
  // Copies that the model brought have blades of their own. Those worked out here share the finest ones.
  const [finest, ...others] = spans.filter(({ own }) => own)
    .map(({ from, count }) => lumpsIn(position, Array.from({ length: count }, (_, c) => index.getX(from + c)), polar));
  const whole = (finest as Lump[]).reduce((most, { far }) => Math.max(most, far), 0);
  // Too small to be seen while it turns.
  if (whole < 0.04) return null;
  const isBlade = ({ near, far, there }: Lump) => there.size < SECTORS && far - near > whole * 0.3;
  const reach = (finest as Lump[]).filter(isBlade);
  if (reach.length === 0) return null;
  const tips = Math.max(...reach.map((one) => one.far));
  const round = Math.max(...(finest as Lump[]).filter((one) => !isBlade(one) && one.near < tips * 0.5 && one.far < tips).map((one) => one.far), Math.min(...reach.map(({ near }) => near)));
  // A ring that only the blades hold goes with them.
  const goes = (one: Lump) => isBlade(one) || one.near > round;
  const blades = (finest as Lump[]).filter(goes);
  const far = Math.max(...blades.map((one) => one.far));

  const steps = 12;
  const there = Array.from({ length: steps }, () => new Uint8Array(SECTORS));
  // Its colour is that of most of the tin, not of the many small corners of its rivets.
  const tin = new Map<number, number>();
  const corners = blades.flatMap((one) => one.corners);
  for (let c = 0; c < corners.length; c += 3) {
    const three = corners.slice(c, c + 3) as [number, number, number];
    const [a, b, d] = three.map((i) => new Vector3().fromBufferAttribute(position, i)) as [Vector3, Vector3, Vector3];
    const key = (mat.getX(three[0]) << 8) + mat.getY(three[0]);
    tin.set(key, (tin.get(key) ?? 0) + b.clone().sub(a).cross(d.clone().sub(a)).length());
    // A few places on every triangle say where in the turn it is, and how far out.
    for (let k = 0; k <= 8; k++) {
      const [e, f] = [(k % 3) / 2, Math.floor(k / 3) / 2];
      p.copy(a).lerp(b, e).lerp(d, f);
      const [x, y] = [p.dot(u), p.dot(v)];
      const step = Math.floor(((Math.hypot(x, y) - round) / (far - round)) * steps);
      if (step >= 0 && step < steps) (there[step] as Uint8Array)[Math.floor(wrap(Math.atan2(y, x) / TAU) * SECTORS) % SECTORS] = 1;
    }
  }
  const filled = there.map((ring) => ring.reduce((sum, one) => sum + one, 0) / SECTORS);
  const [look] = [...tin].sort((a, b) => b[1] - a[1])[0] ?? [0];
  const outside = corners.map(polar).filter(({ r }) => r > round);
  const deep = outside.reduce((sum, { along }) => sum + along, 0) / Math.max(1, outside.length);
  return { blades: [...new Set([...corners, ...others.flatMap((all) => all.filter(goes).flatMap((one) => one.corners))])], round, far, filled, deep, look };
}

/** What hangs together, however often its corners are doubled for their normals. */
function lumpsIn(position: BufferAttribute | InterleavedBufferAttribute, corners: readonly number[], polar: (i: number) => Polar): Lump[] {
  const above = new Map<string, string>();
  const key = (i: number) => [position.getX(i), position.getY(i), position.getZ(i)].map((x) => Math.round(x * 2e4)).join();
  const top = (one: string): string => {
    let at = one;
    for (let next = above.get(at); next !== undefined; next = above.get(at)) at = next;
    return at;
  };
  const keys = corners.map(key);
  for (let c = 0; c < keys.length; c += 3) {
    for (const k of [1, 2]) {
      const [a, b] = [top(keys[c] as string), top(keys[c + k] as string)];
      if (a !== b) above.set(b, a);
    }
  }
  const lumps = new Map<string, Lump>();
  for (let c = 0; c < keys.length; c += 3) {
    const name = top(keys[c] as string);
    const lump = lumps.get(name) ?? { corners: [], near: Infinity, far: 0, there: new Set<number>() };
    lumps.set(name, lump);
    const three = corners.slice(c, c + 3).map(polar) as [Polar, Polar, Polar];
    lump.corners.push(...corners.slice(c, c + 3));
    three.forEach(({ r, turn: from }, k) => {
      lump.near = Math.min(lump.near, r);
      lump.far = Math.max(lump.far, r);
      // A corner stands for the way to the next one, too.
      const way = wrap((three[(k + 1) % 3] as Polar).turn - from + 0.5) - 0.5;
      for (let t = 0; t <= 8; t++) lump.there.add(Math.floor(wrap(from + (way * t) / 8) * SECTORS) % SECTORS);
    });
  }
  return [...lumps.values()];
}

function across(axis: Vector3): [Vector3, Vector3] {
  const u = new Vector3(Math.abs(axis.y) > 0.9 ? 1 : 0, Math.abs(axis.y) > 0.9 ? 0 : 1, 0).cross(axis).normalize();
  return [u, axis.clone().cross(u)];
}

function veilOf({ round, far, filled, deep, look }: Shape, axis: Vector3): { veil: BufferGeometry; ink: DataTexture } {
  const { wide, high } = VEIL;
  const picture = new Uint8Array(wide * high);
  for (let y = 0; y < high; y++) {
    const out = y / (high - 1);
    const there = filled[Math.min(filled.length - 1, Math.floor(out * filled.length))] as number;
    for (let x = 0; x < wide; x++) {
      const a = (x / wide) * TAU;
      // Streaks run round, so they are long in the angle and short in the radius.
      const streak = wander(Math.cos(a) * 1.6 + 5, Math.sin(a) * 1.6 + 5, out * 15) - 0.5;
      const rim = smooth(0.8, 0.95, out) * 0.12;
      picture[y * wide + x] = 255 * clamp(clamp(there, 0.12, 0.62) * (0.92 + 0.62 * streak) + rim) * smooth(1, 0.965, out) * smooth(0, 0.08, out);
    }
  }
  const ink = new DataTexture(picture, wide, high, RedFormat, UnsignedByteType);
  ink.wrapS = RepeatWrapping;
  ink.magFilter = LinearFilter;
  ink.minFilter = LinearMipmapLinearFilter;
  ink.generateMipmaps = true;
  ink.needsUpdate = true;

  const [u, w] = across(axis);
  const [sides, rings] = [64, 3];
  const shape = { position: [] as number[], normal: [] as number[], uv: [] as number[], ink: [] as number[], mat: [] as number[], mask: [] as number[], index: [] as number[] };
  for (const face of [1, -1]) {
    const base = shape.position.length / 3;
    for (let j = 0; j <= rings; j++) {
      const r = round * 0.9 + (far - round * 0.9) * (j / rings);
      for (let i = 0; i <= sides; i++) {
        const a = (i / sides) * TAU;
        p.copy(u).multiplyScalar(Math.cos(a) * r).addScaledVector(w, Math.sin(a) * r).addScaledVector(axis, deep + face * 0.004);
        shape.position.push(p.x, p.y, p.z);
        // Blades stand at a slant: light falls on them differently all the way round, so the veil is a flat cone.
        p.copy(u).multiplyScalar(Math.cos(a) * 0.32).addScaledVector(w, Math.sin(a) * 0.32).addScaledVector(axis, face).normalize();
        shape.normal.push(Math.round(p.x * 127), Math.round(p.y * 127), Math.round(p.z * 127), 0);
        shape.uv.push(a * r, r);
        shape.ink.push(i / sides, j / rings);
        shape.mat.push(look >> 8, look & 255, 100, 0);
        shape.mask.push(235, 0, 40, 0);
        if (i === sides || j === rings) continue;
        const o = base + j * (sides + 1) + i;
        const n = o + sides + 1;
        shape.index.push(...(face > 0 ? [o, n, o + 1, o + 1, n, n + 1] : [o, o + 1, n, o + 1, n + 1, n]));
      }
    }
  }
  const out = new BufferGeometry();
  out.setAttribute('position', new BufferAttribute(new Float32Array(shape.position), 3));
  out.setAttribute('normal', new BufferAttribute(new Int8Array(shape.normal), 4, true));
  out.setAttribute('uv', new BufferAttribute(new Float32Array(shape.uv), 2));
  out.setAttribute('ink', new BufferAttribute(new Float32Array(shape.ink), 2));
  out.setAttribute('mat', new BufferAttribute(new Uint8Array(shape.mat), 4));
  out.setAttribute('mask', new BufferAttribute(new Uint8Array(shape.mask), 4, true));
  out.setIndex(new BufferAttribute(new Uint16Array(shape.index), 1));
  out.computeBoundingSphere();
  return { veil: out, ink };
}
