/**
 * Which picture the crowd holds up, and who holds which colour. With a few hundred people there is none; then more and more of them
 * join in, until from a few thousand on nearly everybody does. When there are enough for a finer picture with more giants in it,
 * it comes in through the door and wanders to the cab. The shader has the same sums. Pure: no DOM, no Pixi.
 */
import { PICTURES, SHEET } from './giants.ts';
import { wearDice } from './looks.ts';
import { heightOf } from './order.ts';

/** Giants beside the rim are a little narrower than those in the middle, as on a belly. */
export const RIM = 0.022;
/** From how many people on they begin to join in, and with how many all do who ever will. */
const FIRST = 400;
const ALL = 2800;
const MOST = 0.96;
/** Between these numbers of people the next picture comes in. */
const NEXT = [[11_000, 16_000], [60_000, 85_000]] as const;

export interface Show {
  /** Number of the picture; how far the next one has come, 0..1; share of those who join in. */
  which: number;
  next: number;
  share: number;
}

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function showFor(n: number, o: Show): Show {
  o.share = MOST * smooth(Math.log2(FIRST), Math.log2(ALL), Math.log2(Math.max(1, n)));
  o.which = 0;
  o.next = 0;
  for (const [a, b] of NEXT) {
    if (n >= b) o.which++;
    else if (n > a) o.next = (n - a) / (b - a);
  }
  return o;
}

/** The colour (0xrrggbb) that person k of n holds up, or -1: their own. */
export function shownBy(sheet: Uint8Array, k: number, n: number, door: 'left' | 'right', w: Show): number {
  const d = wearDice(k);
  // (Before the first frame nobody has a place yet.)
  if (k >= n || ((d & 255) / 255) > w.share * 1.1 - 0.05) return -1;
  const s = (k + 0.5) / n;
  let x = door === 'left' ? 1 - s : s;
  let y = heightOf(k);
  x += RIM * Math.sin(x * Math.PI * 2);
  y += RIM * Math.sin(y * Math.PI * 2);
  const turn = (1 - s) * 0.8 + (((d >>> 4) & 255) / 255) * 0.2;
  const [x0, y0, W, H] = PICTURES[w.which + (turn < w.next * 1.06 - 0.03 ? 1 : 0)]!.at;
  const o = ((y0 + Math.min(H - 1, Math.floor(y * H))) * SHEET + x0 + Math.min(W - 1, Math.floor(x * W))) * 4;
  return (sheet[o]! << 16) | (sheet[o + 1]! << 8) | sheet[o + 2]!;
}
