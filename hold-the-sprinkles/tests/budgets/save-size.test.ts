// Layer 8, budgets (docs/SPEC.md, "Budgets"): a save is "Under 1 MB compressed at any point in a run". Measured on the
// record the game stores (src/app/save.ts): the glaze and the finished tiles, compressed, and the state's header and the run log,
// which are kept as text. MB here is a million bytes, the smaller reading.
//
//   - Along the reference player's whole shift, a save every minute from the new game to the bell: the largest of them.
//   - The worst shift that could be built within the rules (time.ts, saveWorst), at its largest, and on top of it the
//     longest run log a shift can come to: more than either is likely to meet.

import { describe, expect, it } from 'vitest';
import { REGIONS } from '../../src/sim/serialize.ts';
import { record, shown } from '../../tools/budgets.ts';
import { timeInNode } from './child.ts';

interface Size {
  minute: number;
  mask: number;
  header: number;
  log: number;
  total: number;
  file: number;
}

const parts = (x: Size): string => `at ${Math.floor(x.minute / 60)}:${String(x.minute % 60).padStart(2, '0')}, glaze ${x.mask}, header ${x.header}, log ${x.log}`;

describe('budget: a save is under 1 MB', () => {
  it('at every minute of a whole reference run', { timeout: 900_000 }, () => {
    const r = timeInNode<{ finished: boolean; saves: number; first: Size; last: Size; largest: Size }>('saves');
    const m = record('saveRun', [r.largest.total], { note: parts(r.largest) });
    console.log(`${shown(m)}\n  ${r.saves} saves; the first ${r.first.total} bytes, the last (after the bell) ${r.last.total}; the largest as an exported file ${r.largest.file}`);
    expect(r.finished).toBe(true);
    expect(r.saves).toBeGreaterThan(200);
    expect(m.figure).toBeLessThan(m.fails);
    // exported, its glaze in base64, too
    expect(r.largest.file).toBeLessThan(m.fails);
  });

  it('in the worst shift built, with the longest run log there can be', { timeout: 900_000 }, () => {
    const r = timeInNode<{ regions: number; levels: number; perks: number; crew: number; poured: number; sizes: number[]; largest: Size; fullLog: number }>('savesWorst');
    const { largest } = r;
    const m = record('saveWorst', [largest.total - largest.log + r.fullLog], { note: `${parts(largest)}; log at its cap ${r.fullLog}` });
    console.log(`${shown(m)}\n  every ten minutes: ${r.sizes.join(', ')}; ${r.regions} of ${REGIONS} regions changed, ${r.crew} units out, ${r.poured} sprinkles poured`);
    // the glaze was a mess nearly everywhere, and the largest save was behind it: this is its worst, not a step on the way to it
    expect(r.regions).toBeGreaterThan(0.75 * REGIONS);
    expect(r.crew).toBe(8 + 8 + 8 + 8 + 1);
    expect(largest.total).toBeGreaterThan(r.sizes[r.sizes.length - 1]);
    expect(m.figure).toBeLessThan(m.fails);
  });
});
