/**
 * The paper on the Scribbler: from the roll under the nose of the machine, over the drum where the
 * pens stand, down in front of the box and away over the bench, where it rolls itself up. All of it
 * is one band whose newest end is under the pens. Millimetres of paper in, two meshes out.
 */
import { Object3D, Vector3 } from 'three';
import type { Materials } from '../world/render/materials.ts';
import { FINE, Ink, dot, scribble } from '../world/fx/strip.ts';
import type { Roll } from '../world/fx/strip.ts';
import { Leaf, inkLeaf, inkMaterial, inkTexture, paperMaterial, steps } from '../world/fx/leaf.ts';
import type { Line } from '../world/fx/leaf.ts';

const mm = 0.001;
const RIGHT = new Vector3(1, 0, 0);

/**
 * Where the paper runs, height and depth from the axle of the drum. It is the line of the model
 * (`assets-src/tools/scribbler.py`), which was drawn round the same drum.
 */
const OVER = 0.0186;
const round = (degrees: number): readonly [number, number] => [Math.cos((degrees * Math.PI) / 180) * OVER, Math.sin((degrees * Math.PI) / 180) * OVER];
const BEHIND = [[0.0277, -0.0566], [0.009, -0.049], [0.0062, -0.034], round(-24), round(-8), round(3)] as const;
/** The feet of the box are 124 mm below the axle. */
const FEET = -0.1236;
const FRONT = [round(3), round(24), round(48), round(72), round(94), [-0.026, 0.0355], [-0.063, 0.0515]] as const;
/** From the front of the box down to where the paper comes to lie: a table, or the floor under a car. */
const down = (fall: number): readonly (readonly [number, number])[] => (fall < 0.03
  ? [...FRONT, [-0.1, 0.0575], [-0.119, 0.068], [FEET, 0.092], [FEET, FLOOR]]
  : [...FRONT, [-0.13, 0.058], ...steps(0, 1, 4).map((share): [number, number] => [-0.17 + (FEET - fall + 0.05 + 0.17) * share, 0.0585 + 0.004 * share]),
    [FEET - fall + 0.008, 0.074], [FEET - fall, 0.095], [FEET - fall, FLOOR]]);
/** How far in front of the axle it begins to roll itself up. */
const FLOOR = 0.112;

/** A smooth line through points, by its length. */
class Way {
  readonly long: number;
  readonly #at: { s: number; y: number; z: number }[] = [];

  constructor(points: readonly (readonly [number, number])[]) {
    const get = (i: number) => points[Math.min(points.length - 1, Math.max(0, i))] as readonly [number, number];
    let s = 0;
    for (let i = 0; i < points.length - 1; i++) for (let k = i === 0 ? 0 : 1; k <= 8; k++) {
      const f = k / 8;
      const of = (c: 0 | 1) => {
        const [a, b, d, e] = [get(i - 1)[c], get(i)[c], get(i + 1)[c], get(i + 2)[c]];
        return 0.5 * (2 * b + (d - a) * f + (2 * a - 5 * b + 4 * d - e) * f * f + (3 * b - a - 3 * d + e) * f ** 3);
      };
      const [y, z] = [of(0), of(1)];
      const last = this.#at.at(-1);
      if (last !== undefined) s += Math.hypot(y - last.y, z - last.z);
      this.#at.push({ s, y, z });
    }
    this.long = s;
  }

  /** Its written side looks up, or away from the box. */
  at(s: number, p: Vector3, n: Vector3): void {
    let i = 1;
    while (i < this.#at.length - 1 && (this.#at[i] as { s: number }).s < s) i++;
    const [a, b] = [this.#at[i - 1], this.#at[i]] as [{ s: number; y: number; z: number }, { s: number; y: number; z: number }];
    const f = (s - a.s) / (b.s - a.s);
    p.set(0, a.y + (b.y - a.y) * f, a.z + (b.z - a.z) * f);
    n.set(0, b.z - a.z, a.y - b.y).normalize();
  }
}
const behind = new Way(BEHIND);
/** Metres of paper from the pens to the edge of the lid, over which it is torn. They are clean when a strip begins. */
const EDGE = 0.0445;

/** Tightest it rolls itself, and how far its turns are apart. */
const CORE = 0.0085;
const APART = 0.0021;
/** Ink is drawn this far from the pens, metres. Beyond it the paper shows its back. */
const SEEN = 0.31;
const RING = 340;

export class Till extends Object3D {
  readonly #paper: Leaf;
  readonly #pens: Leaf;
  readonly #ink = new Ink(8, RING * 8);
  readonly #picture = inkTexture(this.#ink, true);
  /** Millimetres of the roll that are drawn, and that are clean. */
  #drawn = 0;
  #clean = 0;
  #samples = 0;
  /** Whether the graphics card gets the whole picture next time. Without parts, that is what it takes. */
  #all = true;
  #long = 0;
  #laid = NaN;
  #blot = 0;
  #fall = 0;
  #before = new Way(down(0));

  constructor(materials: Materials) {
    super();
    const slack = behind.long;
    // Shares of the way: the rows are where the paper bends.
    this.#paper = new Leaf(paperMaterial(materials), [...steps(-slack, 0, 14), ...steps(0, 1, 150).slice(1).map((share) => share ** 1.25)], [-31, -10, 10, 31], () => 'paper', { mirrored: true });
    this.#pens = inkLeaf(inkMaterial(materials, this.#picture), steps(0, 1, 100), (share) => share, this.#ink, undefined, { lift: 0.00025, mirrored: true });
    this.add(this.#paper.mesh, this.#pens.mesh);
    this.#picture.onUpdate = () => { this.#all = false; };
    this.#lay();
  }

  /** Metres from the feet of the box down to what the paper comes to lie on. */
  get fall(): number {
    return this.#fall;
  }

  set fall(fall: number) {
    this.#fall = Math.max(0, fall);
    this.#before = new Way(down(this.#fall));
    this.#lay();
  }

  /** Where the paper is `s` metres after the pens. */
  readonly #way: Line = (s, p, n) => {
    if (s <= 0) return behind.at(behind.long + s, p, n);
    const before = this.#before;
    const long = EDGE + this.#long;
    const left = long - s;
    if (long <= before.long) {
      before.at(s, p, n);
      // The free end remembers the roll it was on, and turns its written side in.
      const end = Math.min(0.06, 0.4 * long);
      const near = Math.max(0, 1 - left / end);
      const turned = 1.9 * near * near;
      p.addScaledVector(n, end * 0.42 * near ** 3);
      tangent.set(0, n.z, -n.y);
      n.multiplyScalar(Math.cos(turned)).addScaledVector(tangent, Math.sin(turned));
      return;
    }
    if (s <= before.long) return before.at(s, p, n);
    // Rolled up from its end: r² grows evenly with the length of what is inside.
    const b = APART / Math.PI;
    const radius = (inside: number) => Math.sqrt(CORE * CORE + inside * b);
    const [outer, here] = [radius(long - before.long), radius(left)];
    const turned = (2 / b) * (outer - here);
    const [sin, cos] = [Math.sin(turned), Math.cos(turned)];
    p.set(0, FEET - this.#fall + outer - here * cos, FLOOR + here * sin);
    n.set(0, cos, -sin);
  };

  /** Draws what the pens have written since last time, and moves the paper on. */
  follow(roll: Roll): void {
    const { long, line, dots, gone } = roll;
    if (long < this.#drawn) this.#anew(long);
    const from = this.#drawn;
    this.#wipe(long + 4);
    for (let i = this.#samples + 1; i < gone * FINE + line.length; i++) {
      const at = i - gone * FINE;
      if (at < 1) continue;
      scribble(this.#ink, (i - 1) / FINE, line[at - 1] as number, line[at] as number);
      this.#samples = i;
    }
    for (const at of dots) if (at > from && at <= long) dot(this.#ink, at);
    this.#drawn = long;
    if (long > from) {
      this.#send(from - 2, long + 4);
      this.#blot = 0;
    }
    this.#long = long * mm;
    if (this.#long !== this.#laid) this.#lay();
  }

  /** The paper stands, and the pen is still on it: ink runs into the fibres. */
  rest(needle: number, dt: number): void {
    if (this.#drawn < 1 || this.#blot > 1.1) return;
    this.#blot += dt * 1.6;
    this.#ink.stroke(this.#drawn, -6 - needle, this.#drawn + 0.02, -6 - needle, 0.5 + this.#blot, 0.5 + this.#blot, 1.1);
    this.#send(this.#drawn - 2, this.#drawn + 2);
  }

  /** Torn off, or another roll. */
  #anew(long: number): void {
    this.#ink.data.fill(0);
    this.#clean = 0;
    this.#drawn = 0;
    this.#samples = 0;
    this.#wipe(long);
    this.#sendAll();
  }

  #wipe(to: number): void {
    if (to <= this.#clean) return;
    this.#ink.clean(Math.max(this.#clean, to - RING), to);
    this.#send(this.#clean, to);
    this.#clean = to;
  }

  /** Tells the graphics card which rows are new. three.js counts four numbers to a pixel, whatever the format. */
  #send(from: number, to: number): void {
    const { rows, wide, fine } = this.#ink;
    this.#picture.needsUpdate = true;
    if (this.#all) return;
    // Nobody has looked for a while: then all of it is sent at once, and until then no parts.
    if (this.#picture.updateRanges.length > rows / 2) return this.#sendAll();
    for (let y = Math.floor(from * fine); y <= to * fine; y++) this.#picture.addUpdateRange((((y % rows) + rows) % rows) * wide * 4, wide * 4);
  }

  #sendAll(): void {
    this.#all = true;
    this.#picture.clearUpdateRanges();
    this.#picture.needsUpdate = true;
  }

  #lay(): void {
    this.#laid = this.#long;
    const long = EDGE + this.#long;
    // Beyond the pens the rows are shares of what there is, so that the coil always has enough of them.
    const share: Line = (s, p, n) => this.#way(s <= 0 ? s : s * long, p, n);
    this.#paper.lay(share, RIGHT);
    const seen = Math.min(SEEN, Math.max(mm, this.#long));
    this.#pens.lay((s, p, n) => this.#way(s * seen, p, n), RIGHT);
    const { uInkPart } = this.#pens.mesh.material.uniforms;
    (uInkPart as { value: { set(x: number, y: number, z: number, w: number): void } }).value.set(0, (this.#drawn / RING) % 1 + 1, 1, -seen / mm / RING);
  }

  override dispose(): void {
    for (const leaf of [this.#paper, this.#pens]) {
      leaf.dispose();
      leaf.mesh.material.dispose();
    }
    this.#picture.dispose();
  }
}
const tangent = new Vector3();
