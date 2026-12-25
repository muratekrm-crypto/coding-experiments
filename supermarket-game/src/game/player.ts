/** What the first person offers to the rest of the game, as `ctx.player`. docs/architecture.md 7.12 has examples. */
import type { Ctx } from '../app';
import type { Point } from '../shared/grid';
import type { CommandOf, CommandResult, CommandType } from '../sim/types';
import type { Carry } from './carry/carry';
import type { Lens } from './glasses/glasses';
import type { ActionId } from './input/actions';
import type { PointerMode } from './input/pointer';
import type { Aimed } from './interact/aim';
import type { Ray } from './interact/ray';
import type { Spot3, Things } from './interact/things';
import type { Verbs, Why } from './interact/verbs';

export interface Pose extends Point {
  /** Radians, growing counter-clockwise seen from above; 0 looks to the street. */
  heading: number;
  /** Radians above the horizon. */
  pitch: number;
  crouched: boolean;
}

export interface Player {
  /** Where the feet are and where one looks, in this picture. The simulation hears of it once per tick. */
  readonly pose: Readonly<Pose>;
  /** Where the eyes are, steps and bent knees included. */
  readonly eye: Readonly<Spot3>;
  /** How the window shows the shop without anything before the eyes: degrees from top to bottom, and width by height. */
  readonly pane: { readonly field: number; readonly aspect: number };
  /** What one points at, or null. */
  readonly aim: Aimed | null;
  /** Who has the mouse. In 'free' the cursor is the aim. */
  readonly mode: PointerMode;
  /** From within the click on a page that closes for good with it: the mouse will belong to the view when the shop is there. */
  catchMouse(): void;
  readonly things: Things;
  readonly verbs: Verbs;
  /** What is in the hands, on its way from and to them. */
  readonly carry: Carry;
  /** True while the key for it is down. */
  isDown(action: ActionId): boolean;
  /** The key for it, to be shown on a page: KeyboardEvent.code, or a mouse code of src/ui/keys.ts. */
  codeOf(action: ActionId): string;
  /** True in the picture in which the key went down, however short the press was. Never while a page is open. */
  isPressed(action: ActionId): boolean;
  /** Gives a command. If the rules refuse it, the player is told why. */
  act<K extends CommandType>(command: CommandOf<K>): CommandResult<K>;
  /** Tells why something cannot be done: at the aim, with a sound. */
  refuse(why: Why): void;
  /** Something of this weight left the hands: 1 is a full carton of tins. */
  dip(weight: number): void;
  /** What is held before the eyes, if there is something: see glasses/glasses.ts. */
  lens: Lens | null;
  /** Walks there by itself, straight, within so many seconds: a step up to the till. Any key ends it. */
  glideTo(place: Point, seconds: number): void;
  /** Turns the head there within so many seconds. Whoever moves the mouse does it on top of that, and with more than a twitch instead of it. */
  lookTo(heading: number, pitch: number, seconds: number): void;
  /** Shuts the shop door first, if it stands open, and then does this: whoever turns the sign needs it in front of them. */
  shutDoorFor(then: () => void): void;
  /** That is being done right now, by the hand at the sign. */
  readonly isAtSign: boolean;
  /** Seconds since the player turned the head themselves. */
  readonly stillFor: number;
  /** Seconds since the mouse was moved, whether it turns the head or a free cursor only points with it. */
  readonly mouseStillFor: number;
  /** From the eye through the middle of the picture, or through a free cursor. */
  readonly ray: Ray;
  /** The head is so many metres away from where it would be over the feet, until something else is said: leaning over a counter. */
  lean(by: Spot3): void;
  /**
   * What one works at lies in this direction and is in the picture, and stays there: a free cursor turns the view only at
   * the very edge, not all the way round, and never from something that waits for a click. null: one is not at work.
   */
  seat(front: number | null): void;
}

declare module '../app' {
  interface Ctx {
    player: Player;
  }
}

/** Without `?test=1`, a picture or an interface some parts of `ctx` are missing. */
export type Partly = { [K in 'view' | 'audio' | 'ui' | 'glasses' | 'day']: Ctx[K] | undefined };
/** The parts of `ctx` that need not be there: `?blind=1` has no picture, tests in Node have no interface and seldom glasses. */
export const partly = (ctx: Ctx): Partly => ctx;

/** Asked at `carton.put`: the player has thrown it, so it has come all the way already, and touches the ground at this moment. */
export const isThrown = (ctx: { player?: Partial<Player> }): boolean => ctx.player?.carry?.isLanding ?? false;

/** Asked at `carton.flattened` and `cards.dropped`: so many flat cartons leave the hands in one movement with the one that is folded right now. */
export const letsGo = (ctx: { player?: Partial<Player> }): number | null => ctx.player?.carry?.letsGo ?? null;

/** The player points at this place or its tag, so what happens to it is their doing. */
export const isAimedAt = (ctx: { player?: Partial<Player> }, slot: string): boolean => {
  const target = ctx.player?.aim?.target;
  return target !== undefined && 'slot' in target && target.slot === slot;
};
