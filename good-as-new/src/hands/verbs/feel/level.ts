/**
 * What is in a bottle, seen through its glass: it stands level whichever way the bottle is held, there is
 * always as much of it as there was, and it swills when somebody moves it.
 */
import { BufferAttribute, BufferGeometry, Mesh, Vector3 } from 'three';
import type { SceneMaterial } from '../../../world/render/materials.ts';
import { SHINE_NEUTRAL, colourIndex, craftIndex } from '../../../world/render/vertex.ts';
import type { ColourName } from '../../../world/render/vertex.ts';
import { Wobble, clamp } from '../../ease.ts';

/** Radius and height, from the middle of the foot up to the neck. */
export type Inside = readonly (readonly [r: number, y: number])[];

const SIDES = 18;
/** Points by which it is weighed: so many slices, rings and turns. */
const [SLICES, RINGS, TURNS] = [16, 3, 10];
/** How far the surface tips when it swills, and how fast: a bottle of water goes to and fro three times a second. */
const SWILL = { much: 0.55, beat: 3, dies: 0.11 } as const;
/** Below this nobody sees that anything has moved. */
const SAME = 2e-4;

interface Weighed {
  readonly at: Vector3;
  readonly share: number;
}

export class Level {
  readonly mesh: Mesh<BufferGeometry, SceneMaterial>;
  /** Of a full one, 0 to 1. */
  share: number;
  readonly #full: number;
  /** It has been put somewhere else, and nobody has carried it there. */
  #rests = true;
  readonly #triangles: readonly (readonly [Vector3, Vector3, Vector3])[];
  readonly #points: readonly Weighed[];
  readonly #position: BufferAttribute;
  readonly #normal: BufferAttribute;
  readonly #swill = [new Wobble(), new Wobble()] as const;
  readonly #was = new Vector3();
  readonly #pace = new Vector3();
  readonly #drawn = { up: new Vector3(), share: -1 };
  #high = 0;

  /** `full`: how much of all the room in there is taken when it is full. `warp` moves its skin where the glass has a dent. */
  constructor(inside: Inside, material: SceneMaterial, { full = 0.72, share = 1, colour = 'blue_pale' as ColourName, warp = (at: Vector3): Vector3 => at } = {}) {
    this.share = this.#full = share;
    const ring = (i: number, k: number): Vector3 => {
      const [r, y] = inside[i]!;
      const a = (k / SIDES) * Math.PI * 2;
      return warp(new Vector3(r * Math.cos(a), y, r * Math.sin(a)));
    };
    const triangles: [Vector3, Vector3, Vector3][] = [];
    for (let i = 1; i < inside.length; i++) for (let k = 0; k < SIDES; k++) {
      const [a, b, c, d] = [ring(i - 1, k), ring(i - 1, k + 1), ring(i, k + 1), ring(i, k)];
      triangles.push([a, d, c], [a, c, b]);
    }
    this.#triangles = triangles;
    this.#points = weighed(inside, full);
    const room = triangles.length * 9 * 3;
    const geometry = new BufferGeometry();
    this.#position = new BufferAttribute(new Float32Array(room), 3);
    this.#normal = new BufferAttribute(new Float32Array(room), 3);
    const count = room / 3;
    const [mat, mask] = [new Uint8Array(count * 4), new Uint8Array(count * 4)];
    for (let i = 0; i < count; i++) {
      mat.set([craftIndex('lens'), colourIndex(colour), SHINE_NEUTRAL, 0], i * 4);
      mask.set([255, 0, 0, 0], i * 4);
    }
    geometry.setAttribute('position', this.#position).setAttribute('normal', this.#normal);
    geometry.setAttribute('uv', new BufferAttribute(new Float32Array(count * 2), 2));
    geometry.setAttribute('mat', new BufferAttribute(mat, 4)).setAttribute('mask', new BufferAttribute(mask, 4, true));
    this.mesh = new Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.raycast = () => {};
  }

  /** As full as it was at first, and at rest. */
  fills(): void {
    this.share = this.#full;
    for (const each of this.#swill) each.value = each.velocity = 0;
    this.#pace.set(0, 0, 0);
    this.#rests = true;
  }

  /** How high it stands along `up`, both as the bottle has them. */
  high(up: Vector3): number {
    const all = this.#points.map(({ at, share }) => ({ h: at.dot(up), share })).sort((a, b) => a.h - b.h);
    let left = clamp(this.share, 0, 1);
    // Between the last bit that is under water and the first that isn't.
    for (const [i, { h, share }] of all.entries()) if ((left -= share) <= share * 1e-3) return (h + (all[i + 1]?.h ?? h)) / 2;
    return all.at(-1)!.h;
  }

  /** `at` and `up` of the bottle: where it is in the world, and which way the world's up goes as it sees it. */
  show(dt: number, at: Vector3, up: Vector3): void {
    if (this.#rests) this.#was.copy(at);
    this.#rests = false;
    if (dt > 0) {
      // Whoever moves a bottle leaves the water behind for a moment.
      const pace = at.clone().sub(this.#was).divideScalar(dt);
      const push = pace.clone().sub(this.#pace).clampLength(0, 1.2);
      this.#was.copy(at);
      this.#pace.copy(pace);
      this.#swill[0].velocity -= push.x * SWILL.much * 6;
      this.#swill[1].velocity -= push.z * SWILL.much * 6;
      for (const each of this.#swill) each.value = clamp(each.step(dt, 0, SWILL.beat, SWILL.dies), -SWILL.much, SWILL.much);
    }
    const level = up.clone().add(new Vector3(this.#swill[0].value, 0, this.#swill[1].value)).normalize();
    if (level.distanceToSquared(this.#drawn.up) < SAME ** 2 && Math.abs(this.share - this.#drawn.share) < SAME) return;
    this.#drawn.up.copy(level);
    this.#drawn.share = this.share;
    this.#high = this.high(level);
    this.#cut(level, this.#high);
  }

  /**
   * Which way a side of it looks. Beads run down whatever wet thing stands upright, so that a leak glitters; behind
   * glass that looks like gravel. Leaning up by half, it is one still body.
   */
  #leans(out: Vector3, up: Vector3): Vector3 {
    out.addScaledVector(up, -out.dot(up));
    return out.lengthSq() < 1e-14 ? out.copy(up) : out.normalize().multiplyScalar(0.6).addScaledVector(up, 0.8);
  }

  /** Everything below the plane, and a lid on it. */
  #cut(up: Vector3, high: number): void {
    let n = 0;
    const [position, normal] = [this.#position, this.#normal];
    const put = (a: Vector3, b: Vector3, c: Vector3, way: Vector3 | null) => {
      const flat = way ?? this.#leans(b.clone().sub(a).cross(c.clone().sub(a)), up);
      for (const at of [a, b, c]) {
        position.setXYZ(n, at.x, at.y, at.z);
        normal.setXYZ(n++, flat.x, flat.y, flat.z);
      }
    };
    const rim: [Vector3, Vector3][] = [];
    if (this.share > 0.002) {
      for (const corners of this.#triangles) {
        const over = corners.map((at) => at.dot(up) - high);
        const wet: Vector3[] = [];
        const edge: Vector3[] = [];
        corners.forEach((at, i) => {
          const j = (i + 1) % 3;
          if (over[i]! <= 0) wet.push(at);
          if (over[i]! <= 0 === over[j]! <= 0) return;
          const cut = at.clone().lerp(corners[j]!, over[i]! / (over[i]! - over[j]!));
          wet.push(cut);
          edge.push(cut);
        });
        for (let i = 2; i < wet.length; i++) put(wet[0]!, wet[i - 1]!, wet[i]!, null);
        if (edge.length === 2) rim.push([edge[0]!, edge[1]!]);
      }
      const middle = rim.reduce((sum, [a, b]) => sum.add(a).add(b), new Vector3()).divideScalar(Math.max(1, rim.length * 2));
      for (const [a, b] of rim) {
        const round = a.clone().sub(middle).cross(b.clone().sub(middle)).dot(up);
        if (round > 0) put(middle, a, b, up);
        else put(middle, b, a, up);
      }
    }
    this.mesh.geometry.setDrawRange(0, n);
    position.needsUpdate = normal.needsUpdate = true;
  }
}

function weighed(inside: Inside, full: number): Weighed[] {
  const [low, top] = [inside[0]![1], inside.at(-1)![1]];
  const wide = (y: number): number => {
    const i = Math.max(1, inside.findIndex(([, h]) => h >= y));
    const [[r0, y0], [r1, y1]] = [inside[i - 1]!, inside[i]!];
    return y1 === y0 ? Math.max(r0, r1) : r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
  };
  const points: { at: Vector3; share: number }[] = [];
  for (let s = 0; s < SLICES; s++) {
    const y = low + ((s + 0.5) / SLICES) * (top - low);
    for (let k = 0; k < RINGS; k++) for (let t = 0; t < TURNS; t++) {
      const [r, a] = [wide(y) * Math.sqrt((k + 0.5) / RINGS), ((t + (k % 2) / 2) / TURNS) * Math.PI * 2];
      points.push({ at: new Vector3(r * Math.cos(a), y, r * Math.sin(a)), share: wide(y) ** 2 });
    }
  }
  const all = points.reduce((sum, { share }) => sum + share, 0) * full;
  for (const point of points) point.share /= all;
  return points;
}
