// While the giant's hand is there for the plate (content/ending.ts), the tool in the player's hand sinks out of the view,
// so that nothing stands before the one picture the whole shift was for. Nothing is taken from the player (D174): the
// tool is back, at once, the moment they use it or take another, and stays; and it comes back by itself when the hand has
// gone. With reduced motion it does the same without a slide. Drawn only: the rules know nothing of it, and like the hand
// it goes by the ending's own clock, not by the frames drawn.

import { ENDING_SHOW } from '../content/ending.ts';

/** Seconds the tool takes to sink out of the view, and to come back by itself. */
export const PUT_BY = { sink: 0.6, rise: 0.5 } as const;

const ease = (x: number): number => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
};

export class PutBy {
  /** The tool in hand when the giant's came (-1: it is not there); and whether the player has asked for theirs since. */
  private tool = -1;
  private asked = false;

  reset(): void {
    this.tool = -1;
    this.asked = false;
  }

  /** `t`: seconds since the bell (app/ending.ts; -1 before it, Infinity long after). How far out of the view the tool is: 0 in the hand, 1 gone from sight. */
  update(t: number, tool: number, using: boolean, calm: boolean): number {
    const { reachIn, gone } = ENDING_SHOW;
    if (t <= reachIn || t >= gone + PUT_BY.rise) {
      this.reset();
      return 0;
    }
    if (this.tool < 0) this.tool = tool;
    if (using || tool !== this.tool) this.asked = true;
    if (this.asked) return 0;
    if (calm) return t < gone ? 1 : 0;
    return t < gone ? ease((t - reachIn) / PUT_BY.sink) : 1 - ease((t - gone) / PUT_BY.rise);
  }
}
