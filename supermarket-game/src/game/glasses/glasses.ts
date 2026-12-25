/** Dot's opera glasses: whether they are at the eyes, how much they magnify, what one points at through them, and whose eyes one has borrowed. */
import type { KindId } from '../../data/kinds';
import type { Solid } from '../../render/solids/solids';
import type { Spot3 } from '../interact/things';

/** Seconds from the chest to the eyes. */
export const RISES = 0.25;

/** What everybody else can see of them: `ctx.glasses`. */
export interface Glasses {
  /** 0 in the pocket, 1 at the eyes; a quarter of a second lies between. */
  readonly raised: number;
  /** Wanted at the eyes, from the press of the key on. */
  readonly isUp: boolean;
  /** Seconds since they went up. */
  readonly seconds: number;
  /** How many times larger things look: 1 is as without. */
  readonly zoom: number;
  /** The slot one points at. */
  readonly slot: string | null;
  /** The shopper one points at. */
  readonly shopper: number | null;
  /** Whose eyes one has borrowed; still there on the way back. */
  readonly borrowed: number | null;
  /** How far one is behind those eyes, 0 to 1. */
  readonly inside: number;
  /** The pair on the counter, as the picture has it; null while it is in the hands, and without a picture. */
  lying: Solid | null;
  raise(): void;
  lower(): void;
  /** Sees with the eyes of a shopper until giveBack(). False if there is nobody with that number in the shop. */
  borrow(body: number): boolean;
  giveBack(): void;
}

declare module '../../app' {
  interface Ctx {
    glasses: Glasses;
  }
}

declare module '../../ui/cues' {
  interface UiCues {
    /** Up to the eyes, and down again. */
    'glasses.up': true;
    'glasses.down': true;
    /** Behind somebody else's eyes, and back. */
    'glasses.into': true;
    'glasses.out': true;
    /** Whoever lends their eyes has noticed something. `value` 1: it is on their list. */
    'glasses.notices': true;
  }
}

declare module '../interact/things' {
  interface Targets {
    /** The glasses themselves, on the counter with this number. */
    glasses: { piece: number };
  }
}

/** Under this name the settings know that somebody has looked through them, in whichever shop. */
export const KNOWN = 'glasses';
/** Seconds before the eyes after which one has. */
export const LOOKED = 2;

/** Where a pair of eyes is, and how it looks. */
export interface Sight extends Spot3 {
  heading: number;
  pitch: number;
  /** Degrees from top to bottom of the picture, as it is seen in this window. */
  field: number;
  /** Width of the window by its height. */
  aspect: number;
}

/** Something held before the eyes. As long as it is up, it decides how one sees and what one points at. */
export interface Lens {
  readonly isUp: boolean;
  /** One sees from somewhere else: own steps and turns do nothing. */
  readonly isAway: boolean;
  /** How many times larger things look; the view turns that much slower. */
  readonly zoom: number;
  /** Changes how the picture is seen; asked for every picture. */
  see(sight: Sight): void;
}

/** `usual` is the field in degrees without them. */
export function fieldThrough(usual: number, zoom: number): number {
  return (Math.atan(Math.tan((usual * Math.PI) / 360) / zoom) * 360) / Math.PI;
}

/** Strangers have no names. */
export const WHO: Record<KindId, string> = { commuter: 'A commuter', pensioner: 'A pensioner', parent: 'A parent', schoolchild: 'A schoolchild' };
