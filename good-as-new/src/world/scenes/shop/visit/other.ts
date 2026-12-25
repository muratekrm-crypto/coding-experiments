/** Whoever you have to do with: where their face is, whether one sees it, and whether they have finished talking. */
import { MathUtils } from 'three';
import type { Vector3 } from 'three';
import type { ActId } from '../../../../content/story/acts.ts';
import type { PersonId } from '../../../../sim/index.ts';
import type { Cast } from '../../cast.ts';
import type { Shop } from '../../shop.ts';
import type { Glance } from './glance.ts';
import type { Pointing } from './pointing.ts';

/** Metres from the chin to the belt. Whoever has a number in the air is looked at with everything he has: face, hand and all. */
export const BELT = 0.5;
/** And no farther away than that: money goes from hand to hand. */
const NEAR = 2.2;
/** Seconds between two looks whether somebody who is asked to come over can be seen now, and at most until they are there. */
const [LOOKS, COMES] = [0.5, 12] as const;
/** So far round, degrees, somebody may be turned away and still have their face to you. */
const TOWARDS = 40;
/** And seconds one waits for that at most. Some people look at the wall while they talk. */
export const TURNS = 2;

export class Other {
  readonly glance: Glance;
  readonly #shop: Shop;
  readonly #pointing: Pointing;
  /** Seconds since somebody was asked to come over, because there is a car between you, or half the shop. 0: nobody was. */
  #comes = 0;

  constructor(shop: Shop, glance: Glance, pointing: Pointing) {
    [this.#shop, this.glance, this.#pointing] = [shop, glance, pointing];
  }

  get cast(): Cast | undefined {
    return this.#shop.part('cast') as Cast | undefined;
  }

  /** Whether one could see them: whoever is out for a walk is nobody's opposite number. */
  isHere(who: PersonId): boolean {
    return this.cast?.troupe.all.has(who) ?? true;
  }

  readonly face = (who: PersonId) => (): Vector3 | null => this.cast?.troupe.face(who) ?? null;

  /** What somebody does just now, for whoever wants to see it. */
  does(who: PersonId): ActId | null {
    return this.cast?.troupe.all.get(who)?.plays.now.asked?.does ?? null;
  }

  /** Whether they have their face to you. Whoever has just come over still has to turn round. */
  isTurned(who: PersonId): boolean {
    const face = this.face(who)();
    const ahead = this.cast?.troupe.facing(who) ?? null;
    if (face === null || ahead === null) return true;
    const you = this.#shop.player.rig.eye.clone().sub(face).setY(0);
    return MathUtils.radToDeg(ahead.setY(0).angleTo(you)) < TOWARDS;
  }

  /** The side on which nobody's face is. */
  side(who: PersonId): 'left' | 'right' {
    const face = this.face(who)();
    return face !== null && this.glance.side(face) === 'right' ? 'left' : 'right';
  }

  /** Whether they are too far away, or one would talk to the hat of somebody, or to nothing at all. A head turns just above the chin. `down`: and how far below that one wants to see them. */
  #apart(who: PersonId, down: number): boolean {
    const chin = this.face(who)();
    if (chin === null) return false;
    const { eye } = this.#shop.player.rig;
    return Math.hypot(chin.x - eye.x, chin.z - eye.z) > NEAR || this.#pointing.hides(eye, chin) || (down > 0 && this.#pointing.hides(eye, chin.setY(chin.y - down)));
  }

  /** Nobody talks across a roof, or through half the shop. True if they have been asked to come over. */
  calls(who: PersonId, down = 0): boolean {
    if (!this.#apart(who, down)) return false;
    this.cast!.does({ type: 'you.tells', who, across: true });
    return true;
  }

  /** They come over first. True once they are there, or as good as. */
  meets(dt: number, who: PersonId, down = 0): boolean {
    if (this.#comes === 0 && !this.calls(who, down)) return true;
    const before = this.#comes;
    this.#comes += dt;
    // They finish their sentence first, and stand there as if they weren't coming.
    const looks = Math.floor(before / LOOKS) < Math.floor(this.#comes / LOOKS);
    if (this.#comes < COMES && (!this.glance.stands || !looks || this.#apart(who, down))) return false;
    this.#comes = 0;
    return true;
  }

  /** They have something to say to this that they haven't begun with yet. */
  hasMore(who: PersonId): boolean {
    return this.cast?.director.hasMore(who) ?? false;
  }

  /** Whether anybody at all is speaking. */
  get speaks(): boolean {
    return (this.cast?.speaker ?? null) !== null;
  }
}
