// The map's news at late-game rates (job M6-16, VER-045): the feedback table's cap of four outlines and wipes
// waiting for the map (FEEDBACK_CAPS.mapNews), half of each kind, holds when many come together, and what is past
// it joins the youngest of its kind (it plays across all its zones), so that nothing is dropped.

import { describe, expect, it } from 'vitest';
import { FEEDBACK_CAPS } from '../../src/content/feedback.ts';
import { MapFx } from '../../src/ui/mapfx.ts';

describe('the map news', () => {
  it('holds four waiting at most, two of each kind, and merges the rest into the youngest of its kind', () => {
    const fx = new MapFx();
    // nine certificates and nine zones finished while the map was shut (a late-game burst)
    for (let z = 2; z <= 10; z++) fx.event({ t: 'cert', zone: z, credit: false, mc: 0 });
    for (let z = 1; z <= 9; z++) fx.event({ t: 'zoneDone', zone: z, bonus: 0 });
    const p = fx.peek();
    expect(p.waiting).toBe(FEEDBACK_CAPS.mapNews);
    expect(p.seen.queued).toBe(18);
    expect(p.seen.merged).toBe(18 - FEEDBACK_CAPS.mapNews);
    // every zone is still in one of them: merged, not dropped
    const all = (fx as unknown as { news: { kind: string; zones: number }[] }).news;
    const zones = (kind: string): number[] =>
      all
        .filter((n) => n.kind === kind)
        .flatMap((n) => Array.from({ length: 31 }, (_, z) => z).filter((z) => (n.zones & (1 << z)) !== 0))
        .sort((a, b) => a - b);
    expect(zones('outline')).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(zones('wipe')).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });
});
