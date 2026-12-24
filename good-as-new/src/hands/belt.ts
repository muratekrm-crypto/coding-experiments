/**
 * The fan belt as something that is really looped over its pulleys. It is as long as it is: swing
 * the alternator in and it hangs, swing it out and it is a string. Everything is in the plane of the
 * pulleys, as seen by the engine.
 */
import { BufferAttribute, BufferGeometry, Mesh, Vector2, Vector3 } from 'three';
import type { Stage } from '../world/render/stage.ts';
import { Wobble, clamp, mix } from './ease.ts';
import { BELT } from './feel.ts';

export interface Round {
  readonly x: number;
  readonly y: number;
  readonly r: number;
}

/** Points on a pulley and on the free piece after it. */
const [ON, FREE] = [13, 20];
const RINGS = 3 * (ON + FREE);
/** Corners of the section, outside first: how far across, how far out. */
const SECTION = [[-0.5, 0.5], [0.5, 0.5], [0.5, 0.35], [0.33, -0.5], [-0.33, -0.5], [-0.5, 0.35]] as const;

interface Piece {
  readonly from: Vector2;
  readonly to: Vector2;
}

/** The outer line round three rounds that touches each: where it leaves one and meets the next. */
function pieces(rounds: readonly Round[]): Piece[] {
  return rounds.map((a, i) => {
    const b = rounds[(i + 1) % rounds.length]!;
    const [x, y] = [b.x - a.x, b.y - a.y];
    const far = Math.max(1e-6, Math.hypot(x, y));
    // Anticlockwise, so the outside is to the right of the way.
    const lean = Math.asin(clamp((a.r - b.r) / far, -1, 1));
    const way = Math.atan2(y, x) - Math.PI / 2 + lean;
    const [nx, ny] = [Math.cos(way), Math.sin(way)];
    return { from: new Vector2(a.x + nx * a.r, a.y + ny * a.r), to: new Vector2(b.x + nx * b.r, b.y + ny * b.r) };
  });
}

function lengthOf(rounds: readonly Round[], all: readonly Piece[]): number {
  return rounds.reduce((sum, round, i) => sum + all[i]!.from.distanceTo(all[i]!.to) + round.r * wrap(round, all, i), 0);
}

/** Radians a round is wrapped by. */
function wrap(round: Round, all: readonly Piece[], i: number): number {
  const [on, off] = [all[(i + all.length - 1) % all.length]!.to, all[i]!.from];
  const turn = Math.atan2(off.y - round.y, off.x - round.x) - Math.atan2(on.y - round.y, on.x - round.x);
  return ((turn % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
}

export class Belt {
  readonly mesh: Mesh;
  /** Crank, pump, and whatever it goes over at the alternator's end, which may be nothing but a hand. */
  readonly #rounds: [Round, Round, Round];
  readonly #long: number;
  readonly #wide: number;
  readonly #thick: number;
  readonly #z: number;
  /** How deep a thumb is in the upper piece, and where on it. */
  readonly #dent = new Wobble();
  readonly #hum = new Wobble();
  dented = 0;
  tight = 1;
  /** How far the loose end stands off towards the player. */
  off = 0;

  constructor(stage: Stage, still: readonly [Round, Round], end: Round, { long, wide, thick, z }: { long: number; wide: number; thick: number; z: number }) {
    this.#rounds = [still[0], still[1], end];
    [this.#long, this.#wide, this.#thick, this.#z] = [long, wide, thick, z];
    this.mesh = new Mesh(ribbon(long, wide, thick), stage.materials.set());
    this.mesh.name = 'belt';
    this.mesh.frustumCulled = false;
    this.draw();
  }

  /** Length of the shortest line round the pulleys with the far one there. */
  static round(still: readonly [Round, Round], end: Round): number {
    const all = [...still, end];
    return lengthOf(all, pieces(all));
  }

  set end(end: Round) {
    this.#rounds[2] = end;
  }

  get end(): Round {
    return this.#rounds[2];
  }

  /** How much longer it is than its way. */
  get slack(): number {
    return Math.max(0, this.#long - Belt.round([this.#rounds[0], this.#rounds[1]], this.#rounds[2]));
  }

  /** Twang. */
  let(speed: number): void {
    this.#hum.velocity += speed;
  }

  step(dt: number): void {
    const { least, most, calm } = BELT.hum;
    const beat = mix(least, most, clamp(this.tight / 2, 0, 1));
    this.#dent.step(dt, this.dented, this.dented > 0 ? 9 : beat, this.dented > 0 ? 0.8 : calm);
    this.#hum.step(dt, 0, beat, calm);
    this.draw();
  }

  /** The upper piece at a share of its way from the pump to the alternator, with the dent. */
  top(share: number, into = new Vector3()): Vector3 {
    const all = pieces(this.#rounds);
    const { at } = this.#along(all, 1, share);
    return into.set(at.x, at.y + this.#thick / 2, this.#z + this.off * share);
  }

  #along(all: readonly Piece[], i: number, t: number): { at: Vector2; out: Vector2 } {
    const { from, to } = all[i]!;
    const way = to.clone().sub(from);
    const far = Math.max(1e-6, way.length());
    way.divideScalar(far);
    const out = new Vector2(way.y, -way.x);
    // What it has too much hangs mostly in the upper piece, and more where there is more room.
    const free = this.slack * [0.22, 0.56, 0.22][i]!;
    const hang = Math.sqrt((3 * far * free) / 8 + (3 * free * free) / 8);
    const at = from.clone().lerp(to, t);
    const sag = hang * 4 * t * (1 - t);
    // The upper one hangs inwards, the others are pushed out by the stiffness of the rubber.
    if (i === 1) at.y -= sag;
    else if (i === 2) at.addScaledVector(out, sag * 0.9).add(new Vector2(0, -sag * 0.5));
    else at.addScaledVector(out, sag * 0.4);
    if (i === 1) {
      const { at: where } = BELT;
      const tent = t < where ? t / where : (1 - t) / (1 - where);
      at.y -= this.#dent.value * (1 - (1 - tent) ** 1.35);
    }
    at.addScaledVector(out, this.#hum.value * Math.sin(Math.PI * t) * [0.6, 1, 0.8][i]!);
    return { at, out };
  }

  draw(): void {
    const all = pieces(this.#rounds);
    const line: Vector3[] = [];
    this.#rounds.forEach((round, i) => {
      const on = all[(i + 2) % 3]!.to;
      const start = Math.atan2(on.y - round.y, on.x - round.x);
      const much = wrap(round, all, i);
      const z = this.#z + (i === 2 ? this.off : 0);
      for (let k = 0; k < ON; k++) {
        const a = start + (much * k) / (ON - 1);
        line.push(new Vector3(round.x + Math.cos(a) * round.r, round.y + Math.sin(a) * round.r, z));
      }
      for (let k = 1; k <= FREE; k++) {
        const t = k / (FREE + 1);
        const { at } = this.#along(all, i, t);
        line.push(new Vector3(at.x, at.y, this.#z + this.off * (i === 1 ? t : i === 2 ? 1 - t : 0)));
      }
    });
    const position = this.mesh.geometry.getAttribute('position') as BufferAttribute;
    const normal = this.mesh.geometry.getAttribute('normal') as BufferAttribute;
    const [out, n] = [new Vector3(), new Vector3()];
    line.forEach((at, i) => {
      const way = line[(i + 1) % RINGS]!.clone().sub(line[(i + RINGS - 1) % RINGS]!);
      out.set(way.y, -way.x, 0).normalize();
      SECTION.forEach(([x, y], k) => {
        const next = SECTION[(k + 1) % SECTION.length]!;
        // Two corners for each side, or the light would round it off.
        n.set(0, 0, -(next[1] - y) * this.#thick).addScaledVector(out, (next[0] - x) * this.#wide).normalize();
        for (const [j, [sx, sy]] of [[0, [x, y]], [1, next]] as const) {
          const v = (i * SECTION.length + k) * 2 + j;
          position.setXYZ(v, at.x + out.x * sy * this.#thick, at.y + out.y * sy * this.#thick, at.z + sx * this.#wide);
          normal.setXYZ(v, n.x, n.y, n.z);
        }
      });
    });
    position.needsUpdate = normal.needsUpdate = true;
  }
}

function ribbon(long: number, wide: number, thick: number): BufferGeometry {
  const sides = SECTION.length;
  const count = RINGS * sides * 2;
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Int8Array(count * 4), 4, true));
  const uv = new Float32Array(count * 2);
  const mat = new Uint8Array(count * 4);
  const mask = new Uint8Array(count * 4);
  const index: number[] = [];
  for (let i = 0; i < RINGS; i++) {
    // There and back, so that the pattern has no seam.
    const u = Math.abs(((i * 2) / RINGS) - 1) * long * 0.5;
    for (let k = 0; k < sides; k++) {
      for (let j = 0; j < 2; j++) {
        const v = (i * sides + k) * 2 + j;
        uv.set([u, (k + j) * (wide + thick) * 0.4], v * 2);
        mat.set(BELT.skin, v * 4);
        mask.set([170, k === 0 ? 40 : 90, k > 2 ? 90 : 60, 0], v * 4);
      }
      const [a, b] = [(i * sides + k) * 2, (((i + 1) % RINGS) * sides + k) * 2];
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  geometry.setAttribute('uv', new BufferAttribute(uv, 2));
  geometry.setAttribute('mat', new BufferAttribute(mat, 4));
  geometry.setAttribute('mask', new BufferAttribute(mask, 4, true));
  return geometry.setIndex(index);
}
