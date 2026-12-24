import type { Container } from 'pixi.js';
import { InkBatch } from '../ink.ts';
import { ROW_Y } from '../street/backdrop.ts';
import type { Sheet } from './art.ts';
import { clamp01 } from './camera.ts';

/** The windows of the last street, from the middle of the foot of each house: as `street/dusk/places/last.ts` paints them. */
const HOUSES = [
  { x: 1150, left: -116, wide: 116, top: -518, high: 146, first: 0 },
  { x: -620, left: -136, wide: 136, top: -428, high: 122, first: 6 },
  { x: 2500, left: -136, wide: 136, top: -428, high: 122, first: 6 },
] as const;
/** When somebody comes home and finds the switch, in seconds of the last bars; and what is seen of them. */
const HOME_AT = [
  [3.7, 'curtain'], [11.4, 'cat'], [6.2, 'head'], [8.3, 'plant'], [2.2, 'head'], [13.8, 'plain'],
  [1.4, 'plain'], [4.5, 'head'], [7.1, 'plant'], [2.9, 'curtain'], [9.4, 'cat'], [5.3, 'plain'],
] as const;

/** One window after another, also in the street where nobody was left. */
export class Windows {
  readonly batch: InkBatch;
  constructor(private readonly sheet: Sheet) {
    this.batch = new InkBatch(sheet.source, 'lit windows');
    this.batch.boil = 0.35;
  }
  /** Behind everything that stands before the houses. `street` = the whole street. */
  hang(street: Container): void {
    if (this.batch.view.parent) return;
    street.getChildByLabel('dusk row', true)?.addChildAt(this.batch.view, 2);
  }
  /** `x` = where the middle of the stop is in the row, `h` = seconds of the last bars. */
  update(x: number, h: number, t: number): void {
    const { batch, sheet } = this;
    batch.begin();
    for (const o of HOUSES) for (let i = 0; i < 6; i++) {
      const [at, who] = HOME_AT[o.first + i]!;
      const u = h - at;
      if (u < 0) continue;
      // It flickers once, as they do.
      if (u > 0.07 && u < 0.15) continue;
      const pop = 1 + 0.12 * Math.exp(-u * 7) * Math.cos(u * 24) * clamp01(u * 12);
      batch.pic(sheet.pics[`lit:${who}`]!, { x: x + o.x + o.left + (i % 3) * o.wide, y: ROW_Y + o.top + Math.floor(i / 3) * o.high, sx: pop, sy: pop });
    }
    batch.end(t);
  }
}
