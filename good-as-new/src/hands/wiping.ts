/** The cloth on the wing: a hand is rubbed on it, takes a fold between its fingers, and is cleaner. The other one does the same where nobody sees it. */
import { Vector3 } from 'three';
import type { BufferAttribute } from 'three';
import { palmAt } from './arm.ts';
import type { Bench } from './bay.ts';
import { wash } from './days.ts';
import { soft } from './ease.ts';
import { RAG, SCRUNCH } from './holds.ts';
import type { Goal, Job } from './job.ts';
import { Rag } from './rag.ts';
import { reachFor } from './reach.ts';
import { PLACES } from './skin.ts';
import type { Wear } from './skin.ts';
import { asSeen } from './stand.ts';
import type { Work } from './work.ts';

/** The way the back of the hand faces that lies on it. */
const BACK = asSeen(...new Vector3(-0.15, 0.95, 0.3).normalize().toArray());
/** Seconds: nobody waits longer for the hand to be there, one stroke, how many there are, and pulling a fold through the fingers. */
const LATE = 0.6;
const STROKE = 0.2;
const STROKES = 5;
const PULLS = 0.42;
/** Metres: how far a stroke goes to either side, and how far a fold comes along. */
const [FAR, FOLD] = [0.026, 0.05];
/** Share of a stroke the cloth goes along, before the hand slides on it. */
const DRAGS = 0.8;
/** Share of the pull after which the fold slips out of the fingers. */
const SLIPS = 0.55;
/** Metres round the middle of it all where the cloth gets blacker, and by how much at most. */
const STAIN = { wide: 0.05, much: 0.3 } as const;

const dirty = ({ oil, soot }: Wear): number => PLACES.reduce((sum, place) => sum + Math.max(oil[place], soot[place]), 0) / PLACES.length;

export class Wiping implements Job {
  readonly side = 'right';
  readonly #work: Work;
  readonly #bay: Bench;
  readonly #at: Vector3;
  readonly #lean: Vector3;
  readonly #elbow: number;
  readonly #fore: Vector3;
  readonly #rag: Rag;
  #time = 0;
  #on = false;
  #strokes = 0;

  constructor(work: Work, at: Vector3) {
    this.#work = work;
    this.#bay = work.bay;
    this.#at = at.clone();
    this.#rag = new Rag(this.#bay.cloth, at);
    const { lean, elbow, fore } = reachFor(this.#at, SCRUNCH, BACK, work.limbs.right.shoulder(), work.bay.tris);
    [this.#lean, this.#elbow, this.#fore] = [lean, elbow, fore];
  }

  leave(): void {
    this.#rag.rest();
  }

  #rubs(well: number): void {
    const { foley, limbs } = this.#work;
    foley.cloth(0.45, this.#at.toArray());
    const wears = [limbs.right.hand.wear, limbs.left.hand.wear];
    this.#stains(Math.max(...wears.map(dirty)));
    for (const wear of wears) wash(wear, well, false);
  }

  /** What was on the hands is on the cloth. */
  #stains(much: number): void {
    const { cloth } = this.#bay;
    const [mask, position] = [cloth.geometry.getAttribute('mask') as BufferAttribute, cloth.geometry.getAttribute('position')];
    const at = cloth.worldToLocal(this.#at.clone());
    for (let i = 0; i < mask.count; i++) {
      const near = 1 - Math.hypot(position.getX(i) - at.x, position.getZ(i) - at.z) / STAIN.wide;
      if (near > 0) mask.setW(i, Math.min(1, mask.getW(i) + STAIN.much * much * near * (0.6 + 0.4 * Math.sin(i * 2.4))));
    }
    mask.needsUpdate = true;
  }

  step(dt: number, into: Goal): boolean {
    this.#time += dt;
    if (!this.#on) {
      if (this.#work.there(0.008) || this.#time > LATE) [this.#on, this.#time] = [true, 0];
      this.#put(into, 0, 0, 0.35);
      return true;
    }
    const all = STROKE * STROKES;
    const t = this.#time;
    if (t < all) {
      const nth = Math.floor(t / STROKE);
      if (nth >= this.#strokes) {
        this.#strokes = nth + 1;
        this.#rubs(0.3);
      }
      this.#put(into, FAR * Math.sin((t / STROKE) * Math.PI) * (nth % 2 === 0 ? 1 : -1), 0, 0.45 + 0.2 * Math.sin((t / all) * Math.PI));
      return true;
    }
    if (this.#strokes === STROKES) {
      this.#strokes++;
      this.#rubs(0.85);
      this.#work.note('wiped', 'cloth');
    }
    // A fold of it, and the fingers are pulled through.
    const share = (t - all) / PULLS;
    this.#put(into, FOLD * soft(share), 0.012 * soft(share), share < 0.75 ? 1 : 0.4, 1 - soft((share - SLIPS) / (1 - SLIPS)));
    if (share < 1) return true;
    this.leave();
    return false;
  }

  /** `along` towards the arm, `up` off the cloth, which `goes` along by that share. */
  #put(into: Goal, along: number, up: number, closed: number, goes = DRAGS): void {
    const flat = this.#fore.clone().setY(0).normalize().multiplyScalar(along);
    palmAt(this.#at.clone().add(flat).add(new Vector3(0, up + 0.018, 0)), SCRUNCH, BACK, this.#fore, into);
    into.lean.copy(this.#lean);
    into.clear.set(0, 0.06, 0);
    Object.assign(into, { where: this.#on ? 'hold cloth' : 'near', hold: RAG, closed, elbow: this.#elbow });
    if (this.#on) this.#rag.drag(flat.multiplyScalar(goes), up * goes);
  }
}
