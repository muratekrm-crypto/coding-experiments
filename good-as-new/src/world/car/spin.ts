/**
 * Things that turn, each as fast as it really does. The eye can follow a blade up to a point; past
 * that a camera would show it standing still or running backwards. Here it is smeared instead, the
 * way puppet films do it: what sticks out of the round goes, and a veil in its colour takes its
 * place, with streaks that creep forward and never back.
 */
import { BufferAttribute, BufferGeometry, DataTexture, LinearFilter, LinearMipmapLinearFilter, Mesh, Quaternion, RedFormat, RepeatWrapping, UnsignedByteType, Vector3 } from 'three';
import type { Object3D } from 'three';
import type { Materials, SceneMaterial } from '../render/materials.ts';
import type { Batch, Piece } from './batch.ts';
import { clamp, smooth, wander, wrap } from './sums.ts';

const TAU = 2 * Math.PI;
/** Turns a second up to which every one of them is shown. */
const SHARP = 5.5;
/** Past that it shows one in so many. So many keep even a fan at full speed from running backwards. */
const CREEP = 24;
const SECTORS = 24;

/** The veil: how thick at which angle and how far out. */
const VEIL = { wide: 128, high: 32 };

export class Spinner {
  readonly node: Object3D;
  readonly axis: Vector3;
  readonly #rest = { at: new Vector3(), turn: new Quaternion() };
  readonly #piece: Piece | null;
  readonly #batch: Batch;
  /** Corners that stick out of the round, and how far from the axis the round ends. */
  readonly #blades: readonly number[];
  readonly #where: Float32Array;
  readonly #round: number;
  readonly veil: Mesh<BufferGeometry, SceneMaterial> | null = null;
  #smeared = false;

  constructor(node: Object3D, axis: Vector3, batch: Batch, piece: Piece | null, materials: Materials) {
    this.node = node;
    this.axis = axis;
    this.#rest.at.copy(node.position);
    this.#rest.turn.copy(node.quaternion);
    this.#batch = batch;
    this.#piece = piece;
    const shape = piece === null ? null : sticksOut(batch.geometry, piece, axis);
    this.#blades = shape?.blades ?? [];
    this.#round = shape?.round ?? 0;
    this.#where = Float32Array.from(this.#blades.flatMap((v) => [0, 1, 2].map((k) => (batch.geometry.getAttribute('position').array[v * 3 + k] as number))));
    if (shape === null || shape.blades.length === 0) return;
    this.veil = veilOf(shape, axis, materials);
    this.veil.name = `${node.name} smear`;
    this.veil.visible = false;
    node.add(this.veil);
  }

  /**
   * `turns` it has made, `speed` in turns a second. `off` and `lean` are the play of a bearing: how
   * far the shaft is out of the middle, and round what it leans.
   */
  show(turns: number, speed: number, off: Vector3 | null, lean: Quaternion | null): void {
    const fast = speed > SHARP;
    turn.setFromAxisAngle(this.axis, wrap(fast ? turns / CREEP : turns) * TAU);
    this.node.quaternion.copy(this.#rest.turn);
    if (lean !== null) this.node.quaternion.premultiply(lean);
    this.node.quaternion.multiply(turn);
    this.node.position.copy(this.#rest.at);
    if (off !== null) this.node.position.add(off);
    if (this.veil !== null) {
      this.veil.visible = speed > SHARP * 0.6;
      this.#thick(smooth(SHARP * 0.6, SHARP * 1.25, speed));
    }
    if (fast !== this.#smeared) this.#smear(fast);
  }

  /** It has been taken off: as sharp as anything that lies still. */
  stop(): void {
    if (this.#smeared) this.#smear(false);
    if (this.veil !== null) this.veil.visible = false;
  }

  get rest(): Vector3 {
    return this.#rest.at;
  }

  #thick(much: number): void {
    if (this.veil !== null) (this.veil.material.uniforms.uFading as { value: number }).value = 0.98 * (1 - much);
  }

  /** Pulls the blades in to where it is round, or lets them out again. */
  #smear(on: boolean): void {
    this.#smeared = on;
    if (this.#piece === null || this.#blades.length === 0) return;
    const { array } = this.#batch.geometry.getAttribute('position') as BufferAttribute;
    this.#blades.forEach((v, i) => {
      p.fromArray(this.#where, i * 3);
      if (on) {
        const along = p.dot(this.axis);
        p.addScaledVector(this.axis, -along);
        p.multiplyScalar(Math.min(1, (this.#round * 0.9) / p.length())).addScaledVector(this.axis, along);
      }
      p.toArray(array, v * 3);
    });
    this.#batch.touch(this.#piece, 'position');
  }

  dispose(): void {
    if (this.veil === null) return;
    this.veil.removeFromParent();
    this.veil.geometry.dispose();
    this.veil.material.dispose();
  }
}

const turn = new Quaternion();
const p = new Vector3();

interface Shape {
  blades: number[];
  round: number;
  far: number;
  /** How much of a turn something is there, from the round to the tips. */
  filled: number[];
  /** Along the axis. */
  deep: number;
  /** Craft and colour of its blades, in one number. */
  look: number;
}

/** What of a turning thing isn't round: the blades of a fan. Null for a plain pulley. */
function sticksOut(geometry: BufferGeometry, { spans }: Piece, axis: Vector3): Shape | null {
  const position = geometry.getAttribute('position');
  const mat = geometry.getAttribute('mat');
  const index = geometry.index as BufferAttribute;
  const span = spans[0] as { from: number; count: number };
  const farthest = new Float32Array(SECTORS);
  const [u, v] = across(axis);
  const cornersOf = ({ from, count }: { from: number; count: number }) => Array.from({ length: count }, (_, c) => index.getX(from + c));
  const polar = (i: number) => {
    p.fromBufferAttribute(position, i);
    const [x, y] = [p.dot(u), p.dot(v)];
    return { r: Math.hypot(x, y), sector: Math.floor(wrap(Math.atan2(y, x) / TAU) * SECTORS) % SECTORS, along: p.dot(axis) };
  };
  for (const i of cornersOf(span)) {
    const { r, sector } = polar(i);
    farthest[sector] = Math.max(farthest[sector] as number, r);
  }
  const far = Math.max(...farthest);
  const round = Math.min(...farthest);
  if (round > far * 0.75 || far < 0.03) return null;
  // Copies that the model brought have blades of their own. Those worked out here come after the end of the list, and share the finest ones.
  const blades = [...new Set(spans.filter(({ from, count }) => from + count <= index.count).flatMap(cornersOf))].filter((i) => polar(i).r > round);
  const steps = 12;
  // A corner stands for the way to the next one too, so every triangle fills the sectors it spans.
  const there = Array.from({ length: steps }, () => new Uint8Array(SECTORS));
  for (let c = span.from; c < span.from + span.count; c += 3) {
    const three = [0, 1, 2].map((k) => polar(index.getX(c + k)));
    for (let k = 0; k <= 8; k++) {
      const [a, b] = [three[k % 3], three[(k + 1) % 3]] as [ReturnType<typeof polar>, ReturnType<typeof polar>];
      const r = (a.r + b.r + (k > 5 ? (three[(k + 2) % 3] as { r: number }).r : (a.r + b.r) / 2)) / 3;
      const step = Math.floor(((r - round) / (far - round)) * steps);
      if (step >= 0 && step < steps) (there[step] as Uint8Array)[a.sector] = 1;
    }
  }
  const filled = there.map((ring) => ring.reduce((sum, one) => sum + one, 0) / SECTORS);
  // Its colour is that of most of the tin, not of the many small corners of its rivets.
  const tin = new Map<number, number>();
  for (let c = span.from; c < span.from + span.count; c += 3) {
    const three = [0, 1, 2].map((k) => index.getX(c + k)) as [number, number, number];
    if (three.every((i) => polar(i).r <= round)) continue;
    const [a, b, d] = three.map((i) => new Vector3().fromBufferAttribute(position, i)) as [Vector3, Vector3, Vector3];
    const key = (mat.getX(three[0]) << 8) + mat.getY(three[0]);
    tin.set(key, (tin.get(key) ?? 0) + b.sub(a).cross(d.sub(a)).length());
  }
  const [look] = [...tin].sort((a, b) => b[1] - a[1])[0] ?? [0];
  const deep = blades.reduce((sum, i) => sum + polar(i).along, 0) / Math.max(1, blades.length);
  return { blades, round, far, filled, deep, look };
}

function across(axis: Vector3): [Vector3, Vector3] {
  const u = new Vector3(Math.abs(axis.y) > 0.9 ? 1 : 0, Math.abs(axis.y) > 0.9 ? 0 : 1, 0).cross(axis).normalize();
  return [u, axis.clone().cross(u)];
}

function veilOf({ round, far, filled, deep, look }: Shape, axis: Vector3, materials: Materials): Mesh<BufferGeometry, SceneMaterial> {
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
      picture[y * wide + x] = 255 * clamp(clamp(there, 0.12, 0.62) * (0.92 + 0.62 * streak) + rim) * smooth(1, 0.965, out);
    }
  }
  const ink = new DataTexture(picture, wide, high, RedFormat, UnsignedByteType);
  ink.wrapS = RepeatWrapping;
  ink.magFilter = LinearFilter;
  ink.minFilter = LinearMipmapLinearFilter;
  ink.generateMipmaps = true;
  ink.needsUpdate = true;

  const [u, w] = across(axis);
  const [sides, rings] = [40, 3];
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
  const material = materials.decal({ ink });
  material.addEventListener('dispose', () => ink.dispose());
  const mesh = new Mesh(out, material);
  mesh.raycast = () => {};
  return mesh;
}
