/**
 * The brake cable between the Scribbler and the rod. It is as long as it has to be, hangs through
 * between its two ends and swings a little when one of them moves.
 */
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Mesh, Vector3 } from 'three';
import type { Materials, SceneMaterial } from '../world/render/materials.ts';
import { every, fewer } from '../world/fx/sparse.ts';
import { colourIndex, craftIndex } from '../world/render/vertex.ts';

const RADIUS = 0.0033;
const SIDES = 7;
const RINGS = 44;
const UP = new Vector3(0, 1, 0);

export class Cable extends Mesh<BufferGeometry, SceneMaterial> {
  /** Where the middle hangs, seen from where it would hang still, and how fast that moves. */
  readonly #swing = new Vector3();
  readonly #speed = new Vector3();
  readonly #middle = new Vector3(NaN, NaN, NaN);
  readonly #ends = [new Vector3(), new Vector3()] as const;

  constructor(materials: Materials) {
    const geometry = new BufferGeometry();
    const many = (RINGS + 1) * (SIDES + 1);
    const [mat, mask, index]: [number[], number[], number[]] = [[], [], []];
    for (let i = 0; i < many; i++) {
      mat.push(craftIndex('vinyl'), colourIndex('cream'), 128, 0);
      mask.push(255, 0, 50, 0);
      if (i < SIDES + 1 || i % (SIDES + 1) === 0) continue;
      const [a, b, c, d] = [i - SIDES - 2, i - SIDES - 1, i - 1, i];
      index.push(a, c, b, b, c, d);
    }
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]] as const) geometry.setAttribute(name, new BufferAttribute(new Float32Array(many * size), size).setUsage(DynamicDrawUsage));
    geometry.setAttribute('mat', new BufferAttribute(Uint8Array.from(mat), 4));
    geometry.setAttribute('mask', new BufferAttribute(Uint8Array.from(mask), 4, true));
    geometry.setIndex(index);
    fewer(geometry, SIDES + 1, every(2, RINGS), [[0, 2], [2, 4], [4, SIDES]], true);
    super(geometry, materials.set());
    this.name = 'cable of the rod';
  }

  /**
   * Hangs it between two places in the space it is in. `out` is the way in which it leaves the first
   * one, `away` that in which it leaves the second, both a unit long.
   */
  hang(dt: number, from: Vector3, out: Vector3, to: Vector3, away: Vector3): void {
    const middle = new Vector3().lerpVectors(from, to, 0.5);
    if (Number.isNaN(this.#middle.x)) this.#middle.copy(middle);
    // What the ends do, the belly does a moment later.
    this.#swing.sub(middle).add(this.#middle).clampLength(0, 0.06);
    this.#middle.copy(middle);
    for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120);
      this.#speed.addScaledVector(this.#swing, -90 * h).multiplyScalar(1 - 2.6 * h);
      this.#swing.addScaledVector(this.#speed, h);
    }
    const still = this.#ends[0].distanceToSquared(from) + this.#ends[1].distanceToSquared(to) < 1e-12;
    if (still && this.#swing.lengthSq() + this.#speed.lengthSq() < 1e-9) return;
    this.#ends[0].copy(from);
    this.#ends[1].copy(to);
    const far = from.distanceTo(to);
    const stiff = 0.35 * far + 0.02;
    const [a, b] = [new Vector3().copy(from).addScaledVector(out, stiff), new Vector3().copy(to).addScaledVector(away, stiff)];
    // Longer than the way by about a tenth, and that hangs through.
    const sag = 0.27 * far + 0.02;
    for (const bend of [a, b]) bend.addScaledVector(UP, -sag).addScaledVector(this.#swing, 1.3);
    this.#lay((t, p) => {
      const u = 1 - t;
      p.set(0, 0, 0).addScaledVector(from, u ** 3).addScaledVector(a, 3 * u * u * t).addScaledVector(b, 3 * u * t * t).addScaledVector(to, t ** 3);
    });
  }

  #lay(line: (t: number, p: Vector3) => void): void {
    const [position, normal, uv] = ['position', 'normal', 'uv'].map((name) => this.geometry.getAttribute(name)) as [BufferAttribute, BufferAttribute, BufferAttribute];
    const [p, q, way, side, up] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];
    let long = 0;
    line(0, q);
    for (let r = 0; r <= RINGS; r++) {
      line(r / RINGS, p);
      long += p.distanceTo(q);
      line((r + 0.5) / RINGS, way);
      line((r - 0.5) / RINGS, q);
      way.sub(q).normalize();
      q.copy(p);
      // Carried on from ring to ring, or it would twist where the cable hangs straight down.
      if (r === 0) side.crossVectors(way, Math.abs(way.y) > 0.9 ? new Vector3(1, 0, 0) : UP);
      side.addScaledVector(way, -side.dot(way)).normalize();
      up.crossVectors(side, way);
      for (let s = 0; s <= SIDES; s++) {
        const turn = (s / SIDES) * 2 * Math.PI;
        const [c, d] = [Math.cos(turn), Math.sin(turn)];
        const i = r * (SIDES + 1) + s;
        const [x, y, z] = [side.x * c + up.x * d, side.y * c + up.y * d, side.z * c + up.z * d];
        position.setXYZ(i, p.x + x * RADIUS, p.y + y * RADIUS, p.z + z * RADIUS);
        normal.setXYZ(i, x, y, z);
        uv.setXY(i, turn * RADIUS, long);
      }
    }
    position.needsUpdate = normal.needsUpdate = uv.needsUpdate = true;
    this.geometry.computeBoundingSphere();
  }

  override dispose(): void {
    this.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }
}
