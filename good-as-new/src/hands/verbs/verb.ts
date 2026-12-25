/** What a verb is: something one can do to a car with one's hands. The manual is in docs/hands.md, "How a verb hooks in". */
import type { Ray, Vector3 } from 'three';
import type { GestureHandler } from '../../input/gestures/gestures.ts';
import type { GestureKind, GestureTypes, Press, PullReport } from '../../input/gestures/types.ts';
import type { SlotId } from '../../sim/index.ts';
import type { Hint } from '../job.ts';
import type { Found } from '../touch.ts';

/** What the pointer is on, as an eye sees it: the nearest thing that is there just now. */
export interface Under extends Found {
  readonly ray: Ray;
  /** Metres from the eye. */
  readonly far: number;
  /** The part it belongs to, on the car or lying somewhere. Null for the body, the dish and the cloth. */
  readonly slot: SlotId | null;
  /** That part isn't on the car: it lies where the hands have put it. */
  readonly lies: boolean;
  /** One that lies somewhere and belongs just there. */
  readonly gap: SlotId | null;
}

/** One gesture a press may turn into, and what happens then. */
export type Doing = {
  readonly [K in GestureKind]?: Omit<GestureHandler<K>, 'grab'> & { readonly spec: GestureTypes[K]['spec'] };
} & {
  /** For a verb that only `feels`: whether a hand that pulls that far still does so, as one does that turns a wheel. */
  readonly stays?: (report: PullReport) => boolean;
};

export interface Verb {
  readonly id: string;
  /**
   * What has to be in the hand for it. Left out, it is for a bare one. As long as a thing is in the hand,
   * every press belongs to the verbs of that thing, and nobody else is asked.
   */
  readonly tool?: string;
  /**
   * It only asks how something is, and does nothing to it. Such a verb gets a press before all the others,
   * and as soon as somebody pulls in earnest it lets go, and the press is theirs.
   */
  readonly feels?: true;
  /**
   * Somebody presses there. The hand has to answer in this very frame: `work.start(job)`, and give back what
   * the press may become. Null means that there is nothing here for this verb, and the next one is asked.
   */
  grab(under: Under, press: Press): Doing | null;
  /** The pointer is there and nothing is pressed: where the hand waits. Null leaves it where it is. */
  hover?(under: Under): Hint | null;
  /** After the player has moved, once a frame. */
  frame?(dt: number): void;
  /** Before the hands do, 60 times a second. */
  step?(dt: number): void;
  /** Right after the car has moved by itself: what this does to it comes on top. */
  show?(): void;
  /** Dish and cloth have gone to another side of the car. */
  moved?(): void;
  /**
   * The car goes, or the hands go to another one. `verbs.view` and `verbs.rules` still speak of the old one: give
   * back what you have taken out of it, and forget whatever you know of it. Everybody has put things down before.
   */
  leaves?(): void;
  /** Another car, another game, or the same one from a save: look at the car as if you had never seen it, and hold nothing. */
  recall?(): void;
  /** Q, or something else comes first: let go of what you hold, where it makes sense. `true` if there was anything. */
  putDown?(): boolean;
  /** A place that a script or a test may point at, by a name of your own. */
  point?(name: string): Vector3 | null;
}
