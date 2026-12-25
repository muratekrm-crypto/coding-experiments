// How the second order is ordered (src/app/shift.ts; docs/SPEC.md, "Stretch goals"): after a finished shift the title
// asks what to serve, a donut or an everything bagel, and then with or without the crew. The slot's card says which
// order it holds, one of its kind stands behind the title when it is the shift to continue, and after a bagel both are
// offered again.

import { describe, expect, it } from 'vitest';
import { PLATE_BAGEL, PLATE_DONUT } from '../../src/content/plates.ts';
import { HOUSE_SEED, ZONES } from '../../src/content/zones.ts';
import { t, toppingNameKey } from '../../src/i18n/index.ts';
import { MemoryRecords } from '../../src/platform/storage.ts';
import { TOTAL_SPRINKLES } from '../../src/sim/geom.ts';
import { MODE_FIRST, MODE_NO_CREW, MODE_SECONDS } from '../../src/sim/modes.ts';
import { attachSim, newGameState, type Sim } from '../../src/sim/state.ts';
import { receiptOf } from '../../src/ui/receiptdata.ts';
import { shiftTime } from '../../src/ui/title.ts';
import { desk, type Desk } from './desk.ts';
import { run, worldFor } from './helpers.ts';

const SERVE = [t('dlg.seconds'), t('dlg.secondsPlate')];
const CREW = [t('dlg.secondsNoCrew')];

/** A shift finished as far as the title can tell: the bell has rung. */
function finish(d: Desk): void {
  run(d.sim(), 600);
  d.sim().s.endTick = d.sim().s.tick;
}

describe('the second order', () => {
  it('is offered beside another donut, each with or without the crew', async () => {
    for (const [answers, mode, plate] of [
      [['donut', 'seconds'], MODE_SECONDS, PLATE_DONUT],
      [['donut', 'noCrew'], MODE_NO_CREW, PLATE_DONUT],
      [['bagel', 'seconds'], MODE_SECONDS, PLATE_BAGEL],
      [['bagel', 'noCrew'], MODE_NO_CREW, PLATE_BAGEL],
    ] as const) {
      const d = await desk(new MemoryRecords(), [], [...answers]);
      finish(d);
      await d.shift.secondsAfterShift();
      expect(d.onTitle, answers.join(', ')).toEqual([SERVE, CREW]);
      expect(d.helped).toEqual([{ mode, plate }]);
      expect([d.shift.slot, d.sim().s.mode, d.sim().s.plate]).toEqual([2, mode, plate]);
    }
  });

  it('is not begun when either question is cancelled', async () => {
    for (const answers of [[], ['bagel']]) {
      const d = await desk(new MemoryRecords(), [], [...answers]);
      finish(d);
      await d.shift.secondsAfterShift();
      expect(d.onTitle).toEqual([SERVE, CREW].slice(0, answers.length + 1));
      expect([d.helped, d.shift.slot]).toEqual([[], null]);
    }
  });

  it('is on its slot\'s card and in the question before that is cleared, and once it has ended both are offered again', async () => {
    const d = await desk(new MemoryRecords(), [], ['bagel', 'seconds', 'donut', 'noCrew']);
    finish(d);
    await d.shift.secondsAfterShift();
    // the bagel, finished in its turn: both are offered again
    finish(d);
    const time = shiftTime(d.sim().s.tick);
    await d.shift.secondsAfterShift();
    expect(d.onTitle).toEqual([SERVE, CREW, SERVE, CREW]);
    expect(d.helped.map((h) => h.plate)).toEqual([PLATE_BAGEL, PLATE_DONUT]);
    await d.shift.leave();
    expect(d.title().cards.map((c) => (c.state.t === 'ok' ? c.state.info.plate : null))).toEqual([PLATE_DONUT, PLATE_BAGEL, PLATE_DONUT]);
    d.onTitle.length = 0;
    d.shift.card(2, 'clear');
    await expect.poll(() => d.onTitle.length).toBe(1);
    expect(d.onTitle[0]).toEqual([t('dlg.clear', { n: 2, order: 'Everything bagel', time, pct: '0%' })]);
  });

  it('stands behind the title of a page opened later when Continue opens one, untouched, for its own seeds are not laid yet; a donut does when Continue opens a donut', async () => {
    const store = new MemoryRecords();
    const look = (s: Sim): number[] => [s.s.plate, s.world.seed, s.s.remaining, s.s.tick];
    const whole = [PLATE_BAGEL, HOUSE_SEED, TOTAL_SPRINKLES, 0];
    const first = await desk(store, [], ['bagel', 'seconds']);
    finish(first);
    await first.shift.secondsAfterShift();
    run(first.sim(), 60);
    await first.shift.leave();
    // (where it was played it stays as it was left)
    expect(first.shown).toEqual([]);

    const later = await desk(store, [], [], true);
    expect(later.shown.map(look)).toEqual([whole]);
    // the title is drawn again now and then: nothing is put there a second time
    await later.shift.refresh();
    await later.shift.showing;
    expect(later.shown.length).toBe(1);
    // a new shift from there is a donut, in the empty slot
    later.shift.newShift();
    await expect.poll(() => later.shift.slot).toBe(3);
    run(later.sim(), 120);
    await later.shift.leave();

    const last = await desk(store, [], ['yes'], true);
    expect(last.shown.map(look)).toEqual([[PLATE_DONUT, HOUSE_SEED, TOTAL_SPRINKLES, 120]]);
    // that one cleared, the bagel is the shift to continue again
    last.shift.card(3, 'clear');
    await expect.poll(() => last.shown.length).toBe(2);
    expect(look(last.shown[1])).toEqual(whole);
  });

  it('is itemised on its receipt by its own kinds, whatever is on screen when the receipt is read', () => {
    const w = worldFor(HOUSE_SEED);
    const kinds = (plate: number): string[] => receiptOf(attachSim(w, newGameState(w, MODE_FIRST, plate))).byType.map((l) => l.key);
    expect(kinds(PLATE_BAGEL)).toEqual(ZONES.map((z) => toppingNameKey(z.topping, PLATE_BAGEL)));
    expect(kinds(PLATE_BAGEL)[0]).toBe('topping.sesame.name');
    expect(kinds(PLATE_DONUT)[0]).toBe('topping.jimmies.name');
  });
});
