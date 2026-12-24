/**
 * A belt that runs: laid along its way round the pulleys in every frame. It hangs where it is slack,
 * flaps where nothing pulls it straight, stands stiff when it is tight, and moves with the turns the
 * simulation says it has made, so it falls behind the pulley when it slips.
 *
 * Seen from behind, along +Z, everything turns anticlockwise. The run that goes into the crank
 * pulley is the one that pulls; the one that leaves it is slack.
 */
import { BufferAttribute, BufferGeometry, Mesh } from 'three';
import type { SceneMaterial } from '../render/materials.ts';
import { colourIndex, craftIndex } from '../render/vertex.ts';
import { ledger } from './ledger.ts';
import { chance, clamp, mix, smooth } from './sums.ts';

export interface Pulley {
  slot: string;
  x: number;
  y: number;
  r: number;
}

/** What the belt does right now. */
export interface BeltState {
  /** Turns of the crank pulley it has followed. */
  turns: number;
  /** Turns a second. */
  speed: number;
  /** 1 is right, 0 hangs loose, 2 sings. */
  tension: number;
  /** Share of its speed that is lost. */
  slip: number;
  /** Frayed edges, 0 to 1. */
  frayed: number;
}

/** Metres a belt without any tension is longer than its way. */
const SPARE = 0.017;
/** Turns of the belt for one of the crank. */
const ROUND = 0.43;
const THREADS = 26;
const TAU = 2 * Math.PI;

/** Numbers of a stretch of the way: an arc round a pulley, then the straight run to the next. */
const STEP = { arc: 0, run: 1, x: 2, y: 3, r: 4, from: 5, px: 6, py: 7, tx: 8, ty: 9 } as const;
const SIZE = 10;

export class Belt {
  readonly mesh: Mesh<BufferGeometry, SceneMaterial>;
  /** Where the pulleys are now. Move them, and the belt follows. */
  readonly pulleys: readonly Pulley[];
  readonly #way: Float64Array;
  readonly #waves: Float64Array;
  readonly #free: readonly Pulley[];
  /** Per vertex: how far along, 0 to 1, how far out, how deep; the normal in the same frame; and for threads how they stick out. */
  readonly #points: Float32Array;
  readonly #position: BufferAttribute;
  readonly #normal: BufferAttribute;
  /** Corners of the belt itself. The rest are threads. */
  readonly #clean: number;
  #looks = -1;
  #steps = 0;
  #length = 1;
  /** Off its pulleys it is only a loop. */
  loose = false;

  constructor(from: BufferGeometry, material: SceneMaterial, pulleys: readonly Pulley[]) {
    this.pulleys = inOrder(pulleys).map((one) => ({ ...one }));
    this.#way = new Float64Array(SIZE * this.pulleys.length);
    this.#waves = new Float64Array(3 * this.pulleys.length);
    this.#lay(this.pulleys);
    const geometry = withThreads(from, this.#length);
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    const threads = geometry.userData.threads as Float32Array;
    this.#points = new Float32Array(position.count * 10);
    const all = from.getAttribute('position').count;
    this.#clean = all;
    for (let i = 0; i < position.count; i++) {
      if (i >= all) {
        this.#points.set(threads.subarray((i - all) * 10, (i - all + 1) * 10), i * 10);
        continue;
      }
      const [x, y] = [position.getX(i), position.getY(i)];
      const s = this.#nearest(x, y);
      at.s = s;
      this.#at();
      const [dx, dy] = [x - at.x, y - at.y];
      const [nx, ny] = [normal.getX(i), normal.getY(i)];
      this.#points.set([s / this.#length, dx * at.ty - dy * at.tx, position.getZ(i), nx * at.ty - ny * at.tx, nx * at.tx + ny * at.ty, normal.getZ(i), 0, 0, 0, 2], i * 10);
    }
    this.#position = position as BufferAttribute;
    this.#normal = normal as BufferAttribute;
    this.mesh = new Mesh(geometry, material);
    this.mesh.name = 'belt';
    this.mesh.frustumCulled = false;
    this.mesh.raycast = () => {};
    // A loop of the same length, as it falls together by itself.
    const r = 0.052;
    const [top] = [...this.pulleys].sort((a, b) => b.y - a.y) as [Pulley];
    const far = Math.max(0.01, (this.#length - TAU * r) / 2 - 0.003);
    this.#free = [{ slot: '', x: top.x * 0.5, y: top.y - far, r }, { slot: '', x: top.x * 0.5 + 0.004, y: top.y, r: r * 0.92 }];
  }

  get length(): number {
    return this.#length;
  }

  /** The way round the pulleys: from each, along its rim and straight to the next. */
  #lay(pulleys: readonly Pulley[]): void {
    const way = this.#way;
    const n = pulleys.length;
    this.#steps = n;
    for (let i = 0; i < n; i++) {
      const a = pulleys[i] as Pulley;
      const b = pulleys[(i + 1) % n] as Pulley;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      const k = (a.r - b.r) / d;
      const h = Math.sqrt(Math.max(0, 1 - k * k));
      // Which way the belt looks outward on the run from a to b.
      const nx = (dx / d) * k + (dy / d) * h;
      const ny = (dy / d) * k - (dx / d) * h;
      const o = i * SIZE;
      way[o + STEP.x] = a.x;
      way[o + STEP.y] = a.y;
      way[o + STEP.r] = a.r;
      way[o + STEP.run] = d * h;
      way[o + STEP.px] = a.x + nx * a.r;
      way[o + STEP.py] = a.y + ny * a.r;
      way[o + STEP.tx] = -ny;
      way[o + STEP.ty] = nx;
    }
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const o = i * SIZE;
      const before = ((i + n - 1) % n) * SIZE;
      const ax = way[before + STEP.ty] as number;
      const ay = -(way[before + STEP.tx] as number);
      const bx = way[o + STEP.ty] as number;
      const by = -(way[o + STEP.tx] as number);
      const from = Math.atan2(ay, ax);
      const over = Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
      way[o + STEP.from] = from;
      way[o + STEP.arc] = (over < 0 ? over + TAU : over) * (way[o + STEP.r] as number);
      sum += (way[o + STEP.arc] as number) + (way[o + STEP.run] as number);
    }
    this.#length = sum;
  }

  /** Finds what is at `at.s`. */
  #at(): void {
    const way = this.#way;
    let left = at.s - Math.floor(at.s / this.#length) * this.#length;
    for (let i = 0; i < this.#steps; i++) {
      const o = i * SIZE;
      const arc = way[o + STEP.arc] as number;
      const run = way[o + STEP.run] as number;
      if (left <= arc) {
        const r = way[o + STEP.r] as number;
        const a = (way[o + STEP.from] as number) + left / r;
        const c = Math.cos(a);
        const d = Math.sin(a);
        at.x = (way[o + STEP.x] as number) + c * r;
        at.y = (way[o + STEP.y] as number) + d * r;
        at.tx = -d;
        at.ty = c;
        at.run = -1;
        return;
      }
      left -= arc;
      if (left <= run || i === this.#steps - 1) {
        at.tx = way[o + STEP.tx] as number;
        at.ty = way[o + STEP.ty] as number;
        at.x = (way[o + STEP.px] as number) + at.tx * left;
        at.y = (way[o + STEP.py] as number) + at.ty * left;
        at.run = i;
        at.along = clamp(left / run);
        return;
      }
      left -= run;
    }
  }

  #nearest(x: number, y: number): number {
    let [best, found] = [Infinity, 0];
    const steps = 900;
    for (let k = 0; k < steps; k++) {
      at.s = (k / steps) * this.#length;
      this.#at();
      const away = Math.hypot(at.x - x, at.y - y);
      if (away < best) [best, found] = [away, k];
    }
    // Between two steps the foot of the way down to the line.
    const s = (found / steps) * this.#length;
    at.s = s;
    this.#at();
    return s + (x - at.x) * at.tx + (y - at.y) * at.ty;
  }

  /** How each free run hangs and swings: as waves with one, two and three bellies, outward from the straight line. */
  #hang({ turns, speed, tension, slip }: BeltState): void {
    const slack = clamp(1 - tension);
    const running = smooth(0.4, 4, speed);
    const p = TAU * ROUND * turns;
    for (let i = 0; i < this.#steps; i++) {
      const long = this.#way[i * SIZE + STEP.run] as number;
      // The crank pulls the last run before it straight. What it gains, the others hang through.
      const pulled = i === this.#steps - 1 ? 1 - (0.93 - 0.5 * slack) * running : 1 + 0.25 * running;
      const deep = Math.sqrt((3 * long * SPARE * slack * (long / this.#length) * 1.7) / 8) * pulled;
      // Gravity pulls down what lies on top; everything else springs outward like any bent rubber.
      const top = -(this.#way[i * SIZE + STEP.tx] as number) > 0.3;
      const wild = (0.0004 + 0.75 * deep * (0.35 + slack)) * running;
      const o = i * 3;
      this.#waves[o] = deep * mix(top ? -1 : 0.8, top ? -0.35 : 0.5, running)
        + wild * (0.62 * Math.sin(p + i * 2.1) + 0.5 * Math.sin(2 * p + 1.3 * i + 0.7));
      this.#waves[o + 1] = wild * 0.55 * Math.sin(3 * p + i);
      // Rubber that slides sticks and lets go, many times a turn.
      this.#waves[o + 2] = 0.0011 * smooth(0.06, 0.5, slip) * running * Math.sin(17 * p);
    }
  }

  /** 0 to 1 each: polished by slipping, black dust on it, wet. */
  look(glazed: number, sooty: number, wet: number): void {
    const now = Math.round(glazed * 20) + 32 * Math.round(sooty * 20) + 1024 * Math.round(wet * 20);
    if (now === this.#looks) return;
    this.#looks = now;
    const [mat, mask] = [this.mesh.geometry.getAttribute('mat'), this.mesh.geometry.getAttribute('mask')] as [BufferAttribute, BufferAttribute];
    const [m, k] = [mat.array as Uint8Array, mask.array as Uint8Array];
    for (let v = 0; v < this.#clean; v++) {
      m[v * 4 + 2] = Math.min(255, 118 + 120 * Math.max(glazed, wet));
      k[v * 4 + 2] = 90 * sooty * (1 - glazed);
      k[v * 4 + 3] = 255 * Math.max(0.55 * glazed, 0.95 * wet);
    }
    mat.needsUpdate = mask.needsUpdate = true;
  }

  /** Lays it anew. */
  run(state: BeltState): void {
    this.#lay(this.loose ? this.#free : this.pulleys);
    // Too fast for the eye it only creeps, or its marks would seem to run backwards.
    const crank = this.loose ? 0 : (this.#way[STEP.r + SIZE * this.#crank()] as number) * TAU;
    const travel = state.turns * crank * (state.speed > FAST ? 1 / 12 : 1);
    const p = this.#position.array as Float32Array;
    const n = this.#normal.array as Int8Array;
    const all = this.#points;
    this.#hang(this.loose ? LOOP : state);
    const count = p.length / 3;
    for (let i = 0; i < count; i++) {
      const o = i * 10;
      const grown = i < this.#clean ? 0 : smooth(all[o + 9] as number - 0.12, (all[o + 9] as number) + 0.12, state.frayed);
      at.s = (all[o] as number) * this.#length + travel - (all[o + 6] as number) * grown;
      this.#at();
      let away = (all[o + 1] as number) + (all[o + 7] as number) * grown;
      if (at.run >= 0) {
        const a = Math.PI * at.along;
        const w = at.run * 3;
        away += (this.#waves[w] as number) * Math.sin(a) + (this.#waves[w + 1] as number) * Math.sin(2 * a) + (this.#waves[w + 2] as number) * Math.sin(3 * a);
      }
      p[i * 3] = at.x + at.ty * away;
      p[i * 3 + 1] = at.y - at.tx * away;
      p[i * 3 + 2] = (all[o + 2] as number) + (all[o + 8] as number) * grown;
      const across = all[o + 3] as number;
      const along = all[o + 4] as number;
      n[i * 4] = Math.round((at.ty * across + at.tx * along) * 127);
      n[i * 4 + 1] = Math.round((-at.tx * across + at.ty * along) * 127);
    }
    this.#position.needsUpdate = this.#normal.needsUpdate = true;
  }

  #crank(): number {
    for (let i = 0; i < this.pulleys.length; i++) if ((this.pulleys[i] as Pulley).slot === 'crank_pulley') return i;
    return 0;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
  }
}

/** Turns of the crank a second from which nobody can follow a mark any more. */
export const FAST = 5.5;
const LOOP: BeltState = { turns: 0, speed: 0, tension: -1.2, slip: 0, frayed: 0 };
/** What `#at` finds at `s` metres along: place, direction, which free run it is on (-1 for none), and how far along that. */
const at = ledger(['s', 'x', 'y', 'tx', 'ty', 'run', 'along']);

/** The way the belt goes round them, starting with the crank. */
function inOrder(pulleys: readonly Pulley[]): Pulley[] {
  const x = pulleys.reduce((sum, one) => sum + one.x, 0) / pulleys.length;
  const y = pulleys.reduce((sum, one) => sum + one.y, 0) / pulleys.length;
  const angle = (one: Pulley) => Math.atan2(one.y - y, one.x - x);
  const sorted = [...pulleys].sort((a, b) => angle(a) - angle(b));
  const first = Math.max(0, sorted.findIndex(({ slot }) => slot === 'crank_pulley'));
  return [...sorted.slice(first), ...sorted.slice(0, first)];
}

/** The mesh of the model with threads at its edges that nobody sees until they come loose. */
function withThreads(from: BufferGeometry, length: number): BufferGeometry {
  const [size, corners] = [from.getAttribute('position').count, (from.index as BufferAttribute).count];
  const box = from.boundingBox ?? (from.computeBoundingBox(), from.boundingBox);
  const half = box === null ? 0.007 : (box.max.z - box.min.z) / 2;
  const middle = box === null ? 0 : (box.max.z + box.min.z) / 2;
  const each = 6;
  const total = size + THREADS * each;
  const out = new BufferGeometry();
  const grown = <T extends Float32Array | Int8Array | Uint8Array>(name: string, make: (n: number) => T, normalized: boolean): T => {
    const old = from.getAttribute(name) as BufferAttribute;
    const array = make(total * old.itemSize);
    array.set(old.array);
    out.setAttribute(name, new BufferAttribute(array, old.itemSize, normalized));
    return array;
  };
  grown('position', (n) => new Float32Array(n), false);
  grown('normal', (n) => new Int8Array(n), true);
  grown('uv', (n) => new Float32Array(n), false);
  const mat = grown('mat', (n) => new Uint8Array(n), false);
  const mask = grown('mask', (n) => new Uint8Array(n), true);
  const index = new Uint16Array(corners + THREADS * 24);
  index.set((from.index as BufferAttribute).array);
  const threads = new Float32Array(THREADS * each * 10);
  for (let k = 0; k < THREADS; k++) {
    const [where, side, long, back] = [chance('thread', k), chance('side', k) < 0.62 ? -1 : 1, 0.006 + 0.02 * chance('long', k) ** 2, chance('back', k)];
    const pale = colourIndex(chance('pale', k) < 0.6 ? 'wool_cream' : 'wool_grey');
    for (let j = 0; j < 3; j++) {
      for (let e = 0; e < 2; e++) {
        const v = k * each + j * 2 + e;
        const t = j / 2;
        // Along, out, deep, normal, and how it stands off once it has come loose.
        threads.set([where + (e * 0.0011) / length, 0.0005, middle + side * half * 0.96, 0.6, 0, side * 0.7,
          t * long * (0.4 + back), t * long * (0.35 + 0.5 * chance('out', k)) - t * t * long * 0.3, side * (0.0006 + t * long * 0.55), 0.12 + 0.85 * chance('rank', k)], v * 10);
        mat.set([craftIndex('rope'), pale, 110, 0], (size + v) * 4);
        mask.set([210, 0, 60, 0], (size + v) * 4);
      }
    }
    for (let j = 0; j < 2; j++) {
      const v = size + k * each + j * 2;
      // From both sides: a thread has no back.
      index.set([v, v + 1, v + 2, v + 1, v + 3, v + 2, v, v + 2, v + 1, v + 1, v + 2, v + 3], corners + k * 24 + j * 12);
    }
  }
  out.setIndex(new BufferAttribute(index, 1));
  out.userData.threads = threads;
  return out;
}
