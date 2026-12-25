/**
 * What a hand comes across that sweeps over the goods with the button held. After a flick of the wrist it is ten centimetres
 * further in the next picture, so the way between two pictures counts as well.
 */
import type { Ctx } from '../../app';
import { enter, type Ray } from '../interact/ray';
import { ready } from '../interact/things';

export interface Stroke {
  /** The button goes down, or the hand has come to rest: from here on. */
  begins(): void;
  /** Goods between where it was and where it is now, by their number, as they come, and last the one that is aimed at. */
  across(aimed: number | undefined): number[];
}

/** Radians, two fingers at arm's length: nobody holds a mouse quite still while pressing, and that is no stroke yet. */
const TREMBLES = 0.022;
/** Radians from one look to the next, about a centimetre on the belt, and so many of them at most. */
const STEP = 0.012;
const MOST = 60;
/** Metres around a package. Of two that stand close together the nearer one is meant. */
const MARGIN = 0.008;

const between = (a: Ray, b: Ray): number => Math.hypot(b.dx - a.dx, b.dy - a.dy, b.dz - a.dz);

export function createStroke(ctx: Ctx): Stroke {
  let last: Ray | null = null;
  let isUnderWay = false;
  return {
    begins: () => void ([last, isUnderWay] = [ctx.player.ray, false]),
    across(aimed) {
      const now = ctx.player.ray;
      const from = last ?? now;
      const far = between(from, now);
      if (!isUnderWay && far < TREMBLES) return [];
      [last, isUnderWay] = [now, true];
      const goods = [...(ctx.player.things.of('ware')?.boxes(ctx, 1) ?? [])].map(ready);
      const found: number[] = [];
      const steps = Math.min(MOST, Math.max(1, Math.ceil(far / STEP)));
      for (let k = 1; k <= steps; k++) {
        const part = k / steps;
        const ray = { ...now, dx: from.dx + (now.dx - from.dx) * part, dy: from.dy + (now.dy - from.dy) * part, dz: from.dz + (now.dz - from.dz) * part };
        let [nearest, unit] = [Infinity, -1];
        for (const box of goods) {
          const distance = enter(ray, box, MARGIN);
          if (distance < nearest && box.target?.kind === 'ware') [nearest, unit] = [distance, box.target.unit];
        }
        if (unit >= 0 && !found.includes(unit)) found.push(unit);
      }
      if (aimed !== undefined && !found.includes(aimed)) found.push(aimed);
      return found;
    },
  };
}
