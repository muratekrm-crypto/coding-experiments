/**
 * A belt that runs: laid along its way round the pulleys in every frame. It hangs where it is slack,
 * flaps where nothing pulls it straight, stands stiff when it is tight, and moves with the turns the
 * simulation says it has made, so it falls behind the pulley when it slips.
 *
 * Seen from behind, along +Z, everything turns anticlockwise. The run that goes into the crank
 * pulley is the one that pulls; the one that leaves it is slack.
 */
import { Mesh } from 'three';
import type { BufferAttribute, BufferGeometry } from 'three';
import type { SceneMaterial } from '../render/materials.ts';
import { ledger } from './ledger.ts';
import { strapOf } from './strap.ts';
import type { Edge, Out, Strap, Thread } from './strap.ts';
import { clamp, mix, ramp, smooth, wrap } from './sums.ts';

export interface Pulley {
  slot: string;
  x: number;
  y: number;
  r: number;
}

/** A pulley as it stands right now: the middle of its groove, and which way its shaft leans, in metres sideways per metre of shaft. */
export interface Standing extends Pulley {
  z: number;
  leanX: number;
  leanY: number;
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
const TAU = 2 * Math.PI;

/** Numbers of a stretch of the way: an arc round a pulley, then the straight run to the next, and how deep that begins and ends. */
const STEP = { arc: 0, run: 1, x: 2, y: 3, r: 4, from: 5, px: 6, py: 7, tx: 8, ty: 9, za: 10, zb: 11 } as const;
const SIZE = 12;
/** Numbers of a ring of the belt: its middle, which way is outward there, and which way lies across the belt. */
const RING = 9;

export class Belt {
  readonly mesh: Mesh<BufferGeometry, SceneMaterial>;
  /** Where the pulleys are now. Move them, and the belt follows. */
  readonly pulleys: readonly Standing[];
  readonly #way: Float64Array;
  readonly #waves: Float64Array;
  readonly #strap: Strap;
  /** Where each ring is. The one after the last is the first again. */
  readonly #rings: Float64Array;
  /** The middle of each ring when nothing holds the belt. */
  readonly #lying: Float64Array;
  #looks = -1;
  #length = 1;
  /** Off its pulleys it is only a loop. */
  loose = false;

  /** `held` is where a hand takes it. Loose, it hangs from there. */
  constructor(from: BufferGeometry, material: SceneMaterial, pulleys: readonly Pulley[], held: { x: number; y: number }) {
    this.pulleys = inOrder(pulleys).map((one) => ({ ...one, z: 0, leanX: 0, leanY: 0 }));
    this.#way = new Float64Array(SIZE * this.pulleys.length);
    this.#waves = new Float64Array(3 * this.pulleys.length);
    this.#lay();
    this.#strap = strapOf(from, this.#out, this.#length);
    this.#rings = new Float64Array((this.#strap.rings + 1) * RING);
    this.#lying = lying(this.#strap.rings, this.#length + SPARE, held);
    this.mesh = new Mesh(this.#strap.geometry, material);
    this.mesh.name = 'belt';
    this.mesh.frustumCulled = false;
    this.mesh.raycast = () => {};
    this.run({ turns: 0, speed: 0, tension: 1, slip: 0, frayed: 0 });
  }

  get length(): number {
    return this.#length;
  }

  /** The way round the pulleys: from each, along its rim and straight to the next. */
  #lay(): void {
    const { pulleys } = this;
    const way = this.#way;
    const n = pulleys.length;
    for (let i = 0; i < n; i++) {
      const a = pulleys[i] as Standing;
      const b = pulleys[(i + 1) % n] as Standing;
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
      // A groove that leans takes the belt along: at each end the run is as deep as the groove is there.
      way[o + STEP.za] = a.z - (a.leanX * nx + a.leanY * ny) * a.r;
      way[o + STEP.zb] = b.z - (b.leanX * nx + b.leanY * ny) * b.r;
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
    const steps = this.pulleys.length;
    let left = at.s - Math.floor(at.s / this.#length) * this.#length;
    for (let i = 0; i < steps; i++) {
      const o = i * SIZE;
      const arc = way[o + STEP.arc] as number;
      const run = way[o + STEP.run] as number;
      const pulley = this.pulleys[i] as Standing;
      if (left <= arc) {
        const r = way[o + STEP.r] as number;
        const a = (way[o + STEP.from] as number) + left / r;
        const c = Math.cos(a);
        const d = Math.sin(a);
        at.x = pulley.x + c * r;
        at.y = pulley.y + d * r;
        at.z = pulley.z - (pulley.leanX * c + pulley.leanY * d) * r;
        at.outX = c;
        at.outY = d;
        at.leanX = pulley.leanX;
        at.leanY = pulley.leanY;
        at.run = -1;
        return;
      }
      left -= arc;
      if (left <= run || i === steps - 1) {
        const tx = way[o + STEP.tx] as number;
        const ty = way[o + STEP.ty] as number;
        const next = this.pulleys[(i + 1) % steps] as Standing;
        const t = clamp(left / run);
        at.x = (way[o + STEP.px] as number) + tx * left;
        at.y = (way[o + STEP.py] as number) + ty * left;
        at.z = mix(way[o + STEP.za] as number, way[o + STEP.zb] as number, t);
        at.outX = ty;
        at.outY = -tx;
        at.leanX = mix(pulley.leanX, next.leanX, t);
        at.leanY = mix(pulley.leanY, next.leanY, t);
        at.run = i;
        at.along = t;
        return;
      }
      left -= run;
    }
  }

  /** How far outward from the way a corner of the model lies. */
  #out: Out = (x, y) => {
    const way = this.#way;
    let best = { away: Infinity, x: 1, y: 0 };
    for (let o = 0; o < way.length; o += SIZE) {
      const of = (step: number) => way[o + step] as number;
      const [dx, dy] = [x - of(STEP.x), y - of(STEP.y)];
      const far = Math.hypot(dx, dy);
      const arc = { away: far - of(STEP.r), x: dx / far, y: dy / far };
      if (wrap(Math.atan2(dy, dx) - of(STEP.from), TAU) * of(STEP.r) <= of(STEP.arc) && Math.abs(arc.away) < Math.abs(best.away)) best = arc;
      const [px, py] = [x - of(STEP.px), y - of(STEP.py)];
      const along = px * of(STEP.tx) + py * of(STEP.ty);
      const run = { away: px * of(STEP.ty) - py * of(STEP.tx), x: of(STEP.ty), y: -of(STEP.tx) };
      if (along >= 0 && along <= of(STEP.run) && Math.abs(run.away) < Math.abs(best.away)) best = run;
    }
    return best;
  };

  /** How each free run hangs and swings: as waves with one, two and three bellies, outward from the straight line. */
  #hang({ turns, speed, tension, slip }: BeltState): void {
    // Rubber that is stretched at all is straight. It takes a good deal less than right before any is left over to hang.
    const slack = ramp(0.85, 0, tension);
    const running = smooth(0.4, 4, speed);
    const p = TAU * ROUND * turns;
    for (let i = 0; i < this.pulleys.length; i++) {
      const long = this.#way[i * SIZE + STEP.run] as number;
      // The crank pulls the last run before it straight. What it gains, the others hang through.
      const pulled = i === this.pulleys.length - 1 ? 1 - (0.93 - 0.5 * slack) * running : 1 + 0.25 * running;
      const deep = Math.sqrt((3 * long * SPARE * slack * (long / this.#length) * 1.7) / 8) * pulled;
      // Gravity pulls down what lies on top; everything else springs outward like any bent rubber.
      const top = -(this.#way[i * SIZE + STEP.tx] as number) > 0.3;
      const wild = (0.0002 + 0.75 * deep * (0.35 + slack)) * running;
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
    for (let v = 0; v < (this.#strap.rings + 1) * this.#strap.cut.length; v++) {
      m[v * 4 + 2] = Math.min(255, 118 + 120 * Math.max(glazed, wet));
      k[v * 4 + 2] = 90 * sooty * (1 - glazed);
      k[v * 4 + 3] = 255 * Math.max(0.55 * glazed, 0.95 * wet);
    }
    mat.needsUpdate = mask.needsUpdate = true;
  }

  /** Lays it anew. */
  run(state: BeltState): void {
    if (this.loose) this.#drop();
    else this.#wind(state);
    this.#face();
    const { geometry, rings, cut, threads, clean } = this.#strap;
    const [position, normal] = [geometry.getAttribute('position'), geometry.getAttribute('normal')] as [BufferAttribute, BufferAttribute];
    const p = position.array as Float32Array;
    const n = normal.array as Int8Array;
    let v = 0;
    for (let k = 0; k <= rings; k++) for (let c = 0; c < cut.length; c++) this.#corner(p, n, v++, (k % rings) * RING, cut[c] as Edge);
    for (let i = 0; i < threads.length; i++) this.#thread(p, n, v++, threads[i] as Thread, state.frayed);
    geometry.setDrawRange(0, state.frayed > 0 ? Infinity : clean);
    position.needsUpdate = normal.needsUpdate = true;
  }

  /** Triangles in the last picture. */
  get triangles(): number {
    const { drawRange, index } = this.mesh.geometry;
    return this.mesh.visible ? Math.min(drawRange.count, index?.count ?? 0) / 3 : 0;
  }

  /** The middles of the rings, round the pulleys. */
  #wind(state: BeltState): void {
    this.#lay();
    this.#hang(state);
    // Too fast for the eye it only creeps, or its marks would seem to run backwards.
    const travel = state.turns * (this.pulleys[0] as Standing).r * TAU * (state.speed > FAST ? 1 / 12 : 1);
    const rings = this.#rings;
    for (let k = 0; k < this.#strap.rings; k++) {
      const o = k * RING;
      at.s = (k / this.#strap.rings) * this.#length + travel;
      this.#at();
      let away = 0;
      if (at.run >= 0) {
        // Bent like a rod that both pulleys hold: it leaves them straight, whatever it does in between.
        const a = Math.PI * at.along;
        const w = at.run * 3;
        away = Math.sin(a) * ((this.#waves[w] as number) * Math.sin(a) + (this.#waves[w + 1] as number) * Math.sin(2 * a) + (this.#waves[w + 2] as number) * Math.sin(3 * a));
      }
      rings[o] = at.x + at.outX * away;
      rings[o + 1] = at.y + at.outY * away;
      rings[o + 2] = at.z;
      rings[o + 6] = at.leanX;
      rings[o + 7] = at.leanY;
      rings[o + 8] = 1;
    }
  }

  /** The middles of the rings when nothing holds them. */
  #drop(): void {
    for (let k = 0; k < this.#strap.rings; k++) {
      const o = k * RING;
      this.#rings.fill(0, o, o + RING);
      this.#rings[o] = this.#lying[k * 2] as number;
      this.#rings[o + 1] = this.#lying[k * 2 + 1] as number;
      this.#rings[o + 8] = 1;
    }
  }

  /** Turns every ring to face the way it goes: from the one before it to the one after. */
  #face(): void {
    const rings = this.#rings;
    const n = this.#strap.rings;
    for (let k = 0; k < n; k++) {
      const o = k * RING;
      const a = ((k + n - 1) % n) * RING;
      const b = ((k + 1) % n) * RING;
      let tx = (rings[b] as number) - (rings[a] as number);
      let ty = (rings[b + 1] as number) - (rings[a + 1] as number);
      let tz = (rings[b + 2] as number) - (rings[a + 2] as number);
      const t = Math.sqrt(tx * tx + ty * ty + tz * tz);
      tx /= t;
      ty /= t;
      tz /= t;
      let x = rings[o + 6] as number;
      let y = rings[o + 7] as number;
      let z = rings[o + 8] as number;
      const along = x * tx + y * ty + z * tz;
      x -= tx * along;
      y -= ty * along;
      z -= tz * along;
      const d = Math.sqrt(x * x + y * y + z * z);
      x /= d;
      y /= d;
      z /= d;
      rings[o + 3] = ty * z - tz * y;
      rings[o + 4] = tz * x - tx * z;
      rings[o + 5] = tx * y - ty * x;
      rings[o + 6] = x;
      rings[o + 7] = y;
      rings[o + 8] = z;
    }
  }

  #corner(p: Float32Array, n: Int8Array, v: number, o: number, { out, deep, looks }: Edge): void {
    for (let i = 0; i < 3; i++) {
      const outward = this.#rings[o + 3 + i] as number;
      const across = this.#rings[o + 6 + i] as number;
      p[v * 3 + i] = (this.#rings[o + i] as number) + outward * out + across * deep;
      n[v * 4 + i] = Math.round((outward * looks[0] + across * looks[1]) * 127);
    }
  }

  #thread(p: Float32Array, n: Int8Array, v: number, { where, deep, side, off, rank }: Thread, frayed: number): void {
    const grown = smooth(rank - 0.12, rank + 0.12, frayed);
    const { rings } = this.#strap;
    const s = wrap(where + (off[0] * grown) / this.#length) * rings;
    const k = Math.floor(s) % rings;
    const o = k * RING;
    const b = ((k + 1) % rings) * RING;
    for (let i = 0; i < 3; i++) {
      const outward = this.#rings[o + 3 + i] as number;
      const across = this.#rings[o + 6 + i] as number;
      p[v * 3 + i] = mix(this.#rings[o + i] as number, this.#rings[b + i] as number, s - Math.floor(s)) + outward * (0.0005 + off[1] * grown) + across * (deep + off[2] * grown);
      n[v * 4 + i] = Math.round((outward * 0.65 + across * side * 0.75) * 127);
    }
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
  }
}

/** Turns of the crank a second from which nobody can follow a mark any more. */
export const FAST = 5.5;
/** What `#at` finds at `s` metres along: place, outward, lean of the groove, which free run it is on (-1 for none), and how far along that. */
const at = ledger(['s', 'x', 'y', 'z', 'outX', 'outY', 'leanX', 'leanY', 'run', 'along']);

/** The way the belt goes round them, starting with the crank. */
function inOrder(pulleys: readonly Pulley[]): Pulley[] {
  const x = pulleys.reduce((sum, one) => sum + one.x, 0) / pulleys.length;
  const y = pulleys.reduce((sum, one) => sum + one.y, 0) / pulleys.length;
  const angle = (one: Pulley) => Math.atan2(one.y - y, one.x - x);
  const sorted = [...pulleys].sort((a, b) => angle(a) - angle(b));
  const first = Math.max(0, sorted.findIndex(({ slot }) => slot === 'crank_pulley'));
  return [...sorted.slice(first), ...sorted.slice(0, first)];
}

/**
 * A loop of rubber that nothing pulls at: an egg, never quite even, with its narrow end where the
 * hand holds it. The middles of so many rings, evenly spaced, the same way round as on the pulleys.
 */
function lying(rings: number, length: number, held: { x: number; y: number }): Float64Array {
  const steps = 720;
  const egg = Array.from({ length: steps + 1 }, (_, i): [number, number] => {
    const a = (i / steps) * TAU;
    return [-0.57 * Math.sin(a) * (1 - 0.16 * Math.cos(a)) + 0.09 * Math.sin(a) ** 2, Math.cos(a) - 1];
  });
  const far = [0];
  for (let i = 1; i <= steps; i++) {
    const [a, b] = [egg[i - 1], egg[i]] as [[number, number], [number, number]];
    far.push((far[i - 1] as number) + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const round = far[steps] as number;
  const out = new Float64Array(rings * 2);
  for (let k = 0, i = 0; k < rings; k++) {
    const s = (k / rings) * round;
    while ((far[i + 1] as number) < s) i++;
    const t = (s - (far[i] as number)) / ((far[i + 1] as number) - (far[i] as number));
    const [a, b] = [egg[i], egg[i + 1]] as [[number, number], [number, number]];
    out[k * 2] = held.x + (mix(a[0], b[0], t) * length) / round;
    out[k * 2 + 1] = held.y + (mix(a[1], b[1], t) * length) / round;
  }
  return out;
}
