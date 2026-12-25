/**
 * The two hands as they belong to whoever looks: they come up when somebody leans in where they work, go
 * with the eye when that leaves, get dirty by what they have done, and push back at the head.
 */
import type { Rig } from '../world/camera/rig.ts';
import { smudge } from './dirt.ts';
import { Elsewhere } from './elsewhere.ts';
import { Presence } from './presence.ts';
import type { Work } from './work.ts';

export class Pair {
  /** For what one does without leaning over the engine. */
  readonly elsewhere: Elsewhere;
  readonly #work: Work;
  readonly #rig: Rig;
  readonly #presence = new Presence();
  /** Notes of the work that have left something on a hand already. */
  #read = 0;

  constructor(work: Work, rig: Rig) {
    [this.#work, this.#rig] = [work, rig];
    this.elsewhere = new Elsewhere(work.limbs);
  }

  /** Whether they can be seen over the engine. */
  get shown(): boolean {
    return this.#presence.shown;
  }

  /** Away at once, as for another game. */
  hide(): void {
    this.elsewhere.stop();
    this.leave();
  }

  /** Away from the engine at once: it is another one. What they do elsewhere they go on with. */
  leave(): void {
    this.#presence.hide();
    this.#show();
  }

  /** Right after the eye. `here`: it is where these hands work, or on its way there. */
  frame(dt: number, here: boolean): void {
    const work = this.#work;
    const { out } = work;
    if (work.here && !here) work.drop();
    work.here = here;
    this.#presence.frame(dt, this.#rig, here);
    this.elsewhere.frame(this.#rig);
    this.#show();
    if (out && !work.out) work.pocket();
  }

  #show(): void {
    const { shown, moved } = this.#presence;
    const work = this.#work;
    // Back over the engine they are what they are there, and nothing else.
    if (shown && this.elsewhere.out) {
      this.elsewhere.stop();
      work.pocket();
    }
    work.out = shown;
    for (const limb of Object.values(work.limbs)) {
      const arm = this.elsewhere.arms[limb.side];
      if (arm.out) limb.show(true, arm.moved);
      else limb.show(shown, moved);
    }
  }

  /** After the work itself. */
  step(dt: number): void {
    this.elsewhere.step(dt);
    const { notes, limb, push, blow } = this.#work;
    for (; this.#read < notes.length; this.#read++) smudge(limb.hand.wear, notes[this.#read]!.what);
    this.#rig.shake.copy(push);
    if (blow > 0) this.#rig.jolt(blow);
  }
}
