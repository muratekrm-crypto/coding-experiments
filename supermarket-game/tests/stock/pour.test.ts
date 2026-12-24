/** Pouring: a first unit with the press, a stream that gathers speed, and an end where one wants it. */
import { describe, expect, it } from 'vitest';
import type { Lab } from '../game/lab';
import { slotPacking } from '../../src/data/fitting';
import { thumpsOf } from '../../src/game/stock/feel';
import { POURS, startOf } from '../../src/render/goods/pace';
import { createStream } from '../../src/render/goods/stream';
import type { EventOf } from '../../src/sim/types';
import { before, hold, lookInto, PEAS, put, rowOf, slotOf, startStocking } from './shelf';

const poursOf = ({ events }: Lab) => events.filter((event): event is EventOf<'slot.poured'> => event.type === 'slot.poured');

/** An empty shelf, and an open carton in the hands. */
async function ready(count = 40) {
  const lab = await startStocking();
  const row = rowOf(lab, 2);
  for (const id of row) put(lab, id, null, 0);
  hold(lab, PEAS, count);
  const slot = row[1] as string;
  before(lab, slot);
  lab.events.length = 0;
  return { lab, row, slot };
}

describe('pouring', () => {
  it('answers the press in the same picture and gets faster up to twelve a second, at any picture rate', async () => {
    for (const fps of [30, 60, 144]) {
      const { lab } = await ready();
      lab.down('MouseLeft');
      const times: number[] = [];
      for (let i = 0; i < fps * 1.6; i++) {
        lab.frame(1 / fps);
        while (times.length < poursOf(lab).length) times.push(i / fps);
      }
      expect(times[0], `${fps} pictures`).toBe(0);
      times.forEach((time, n) => expect(Math.abs(time - startOf(n)), `unit ${n} at ${fps} pictures`).toBeLessThan(1.5 / fps));
      expect(startOf(1) - startOf(0)).toBeGreaterThan(1.8 / 12);
      expect(startOf(6) - startOf(5)).toBeCloseTo(1 / 12, 3);
    }
  });

  it('stops at exactly the unit one wants', async () => {
    for (const wanted of [1, 2, 3, 5, 8, 11]) {
      const { lab, slot } = await ready();
      lab.down('MouseLeft');
      // Whoever sees the last one land lets go: later than it was asked for, but before the next.
      lab.run(startOf(wanted - 1) + 0.03);
      lab.up('MouseLeft');
      lab.run(0.5);
      expect(slotOf(lab, slot).slot.count).toBe(wanted);
    }
  });

  it('goes on in the next place without a pause and at the speed it has', async () => {
    const { lab, row, slot } = await ready();
    const next = row[2] as string;
    const at: { slot: string; time: number }[] = [];
    let time = 0;
    const run = (seconds: number) => lab.run(seconds, () => {
      time += 1 / 60;
      while (at.length < poursOf(lab).length) at.push({ slot: poursOf(lab)[at.length]?.slot ?? '', time });
    });
    lab.down('MouseLeft');
    run(1);
    lookInto(lab, next);
    run(0.5);
    lab.up('MouseLeft');
    const first = at.findIndex((one) => one.slot === next);
    expect(at[0]?.slot).toBe(slot);
    expect(first).toBeGreaterThan(8);
    expect((at[first]?.time ?? 9) - (at[first - 1]?.time ?? 0)).toBeLessThan(0.12);
    expect(slotOf(lab, next).slot.count).toBeGreaterThan(4);
  });

  it('of a tray takes half the time from the third in a row on, until one has done something else for a while', () => {
    const stream = createStream();
    const last = (slot: string, tick: number) => stream.poured({ slot, count: 40, tick, by: 0 })(39);
    const [first, second, third, fourth] = [last('a', 0), last('b', 60), last('c', 130), last('d', 180)];
    expect(second).toBe(first);
    expect(third).toBeCloseTo(first / 2);
    expect(fourth).toBe(third);
    // Two events for one pour are one tray, and what customers and single tins do is none.
    expect(stream.poured({ slot: 'd', count: 1, tick: 190, by: 0 })(5)).toBe(createStream().poured({ slot: 'd', count: 1, tick: 0, by: 0 })(5));
    expect(last('e', 500)).toBe(first);
    // Another shop begins at 0 again.
    expect(last('a', 3)).toBe(first);
  });

  it('gives a thump for each row that gets full, and a deeper one for the last', async () => {
    const { lab, slot } = await ready();
    lab.down('MouseLeft');
    lab.run(5);
    lab.up('MouseLeft');
    const { piece, level, slot: { count } } = slotOf(lab, slot);
    const { capacity, columns, layers } = slotPacking(piece.kind, level, PEAS);
    expect(count).toBe(capacity);
    const stream = createStream();
    const thumps = poursOf(lab).flatMap((event) => thumpsOf(lab.app.ctx, event, stream));
    expect(thumps).toHaveLength(capacity / (columns * layers));
    // Not before the unit is seen to touch the board.
    for (const { left } of thumps) expect(left).toBeCloseTo(POURS, 1);
  });
});
