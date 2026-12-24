import type { InkBatch, Pic, Place as At } from '../../ink.ts';
import type { Box, Light, Paint } from './pen.ts';
import type { PlaceId } from './light.ts';

/** One picture of a district. Origin: the middle of its foot. Long ones are painted in several steps. */
export interface Art {
  box: Box;
  draw: Paint | readonly Paint[];
  /** Windows in it that are lit as long as somebody is at home. */
  lights?: readonly Light[];
  /** Half the width of its shadow. Pavement only. */
  shade?: number;
}
export interface Put {
  pic: string;
  /** From the middle of the main thing of the place, which stands where the giant waits. */
  x: number;
  /** Below the line of the houses, or on the pavement below that one. Default 0. */
  y?: number;
  s?: number;
  flip?: boolean;
  /** Rocks in the wind, as signs do. */
  sway?: number;
  /** Swims. */
  bob?: number;
  /** Drawn after `live`. */
  over?: boolean;
}

/** One of the ten districts, or the last stop. */
export interface Place {
  id: PlaceId;
  /** On the board of the stop. */
  name: string;
  /** Pixels for each unit against the usual. */
  scale?: number;
  art: Readonly<Record<string, Art>>;
  row: readonly Put[];
  /** On the pavement, behind bus and giant. */
  walk?: readonly Put[];
  /** On our side of the road, dark and close; x from the left edge of the window in parts of its width, 0 .. 1. */
  near?: readonly { pic: string; x: number; s?: number; flip?: boolean }[];
  /** The river of dusk behind the pavement in place of a street. */
  water?: boolean;
  /** What moves there. After the row, before things that are `over`. */
  live?: (w: Live) => void;
  /** The same on the pavement. */
  liveWalk?: (w: Live) => void;
}

export interface Live {
  b: InkBatch;
  pics: Readonly<Record<string, Pic>>;
  time: number;
  dt: number;
  wind: number;
  /** Share of the people of this place who are aboard, 0 .. 1. */
  gone: number;
  /** What has just happened, fading: 1 .. 0. */
  poke: { pop: number; honk: number; burst: number; pay: number };
  /** Numbers of its own that stay from frame to frame. */
  memo: Record<string, number>;
  /** Is lamp number `k` still on? Each has its turn. */
  lit: (k: number) => boolean;
  /** A picture at a place of the district. */
  put: (pic: string, x: number, y: number, o?: Omit<At, 'x' | 'y'> & { alpha?: number }) => void;
  /** The same with a light in it: it keeps its colour to the end. */
  glow: (pic: string, x: number, y: number, o?: Omit<At, 'x' | 'y'> & { alpha?: number }) => void;
  /** A cord through places of the district. */
  cord: (pts: readonly number[], w: number, color?: number) => void;
}

export const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const wave = (t: number): number => Math.sin(t * Math.PI * 2);
/** Goes from 0 to 1 again and again, every `long` seconds. */
export const round = (t: number, long: number): number => t / long - Math.floor(t / long);
