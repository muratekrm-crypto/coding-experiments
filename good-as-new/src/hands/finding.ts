/**
 * Somebody has pulled at a thing that won't come, and has let go. The hand goes on to whatever still
 * holds it and feels that over with one finger, one bolt after the other, as anybody does who can't
 * see well down there. It says where to go on without a word, and any press comes first.
 */
import { palmAt } from './arm.ts';
import type { Bolt } from './bolts.ts';
import { clamp } from './ease.ts';
import { FINDS } from './feel.ts';
import { FINGER, TIP } from './holds.ts';
import type { Goal, Job } from './job.ts';
import { reachFor } from './reach.ts';
import type { Reach } from './reach.ts';
import { BACK } from './touch.ts';
import type { Work } from './work.ts';

export class Finding implements Job {
  readonly #work: Work;
  readonly #bolts: readonly Bolt[];
  readonly #shy: (bolt: Bolt) => boolean;
  readonly #sees: (bolt: Bolt) => void;
  #nth = 0;
  /** Seconds on the way to this one, and seconds a finger has been on it. */
  #goes = 0;
  #feels = 0;
  /** How the arm gets there past everything else. */
  #reach: Reach | null = null;

  /** `shy` says which ones nobody touches as things are: beside a belt that runs a finger only points. `sees` is told where it goes. */
  constructor(work: Work, bolts: readonly Bolt[], { shy = () => false, sees = () => {} }: { shy?: (bolt: Bolt) => boolean; sees?: (bolt: Bolt) => void } = {}) {
    [this.#work, this.#bolts, this.#shy, this.#sees] = [work, bolts, shy, sees];
  }

  leave(): void {
    for (const bolt of this.#bolts) bolt.gives = 0;
  }

  #next(): boolean {
    this.leave();
    this.#nth++;
    this.#goes = this.#feels = 0;
    this.#reach = null;
    return this.#nth < this.#bolts.length;
  }

  step(dt: number, into: Goal): boolean {
    const bolt = this.#bolts[this.#nth];
    // It may have come out meanwhile.
    if (bolt === undefined || !bolt.in) return false;
    this.#sees(bolt);
    const work = this.#work;
    const { size, seized, id } = bolt.spot;
    const { head, wide } = bolt.part;
    const out = bolt.out();
    const middle = bolt.ring(0).addScaledVector(out, head / 2);
    const { lean, elbow, fore } = this.#reach ??= reachFor(middle, TIP, BACK, work.limb.shoulder(), work.bay.tris);
    // The tip lies on the near edge of its head, so that one sees both, and goes to and fro with it, which isn't far.
    const share = clamp(this.#feels / FINDS.long, 0, 1);
    const turns = Math.sin(share * FINDS.turns * Math.PI * 2);
    const near = fore.clone().addScaledVector(out, -fore.dot(out)).normalize();
    const side = out.clone().cross(near);
    const shy = this.#shy(bolt);
    const at = middle.clone().addScaledVector(near, wide * 0.6).addScaledVector(side, turns * FINDS.goes).addScaledVector(out, FINDS.above);
    if (shy) at.addScaledVector(fore, FINDS.shy);
    Object.assign(into, { where: `find ${id}`, hold: FINGER, elbow, closed: 1 });
    into.lean.copy(lean);
    palmAt(at, TIP, BACK, fore, into);
    if (this.#feels === 0) {
      this.#goes += dt;
      if (!work.there(FINDS.near)) return this.#goes < FINDS.most || this.#next();
      if (!shy) work.foley.knock('iron', 0.2, middle.toArray());
      work.note('found', id);
    }
    const before = this.#feels;
    this.#feels += dt;
    if (shy) return this.#feels < FINDS.long || this.#next();
    bolt.gives = turns * FINDS.gives;
    work.foley.bolt.creak(0.3 * Math.abs(turns) * clamp(bolt.thread.turn, 0, 1), size, seized ? 0.3 : 0.15, middle.toArray());
    const jerks = (t: number) => Math.floor((t / FINDS.long) * FINDS.turns * 2);
    if (jerks(this.#feels) > jerks(before)) work.crumbs(bolt.ring(0), seized ? FINDS.crumbs * 2 : FINDS.crumbs, FINDS.coarse, out);
    return this.#feels < FINDS.long || this.#next();
  }
}
