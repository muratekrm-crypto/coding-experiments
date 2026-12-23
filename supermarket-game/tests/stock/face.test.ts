/** Facing up: one gesture for a whole shelf, however fast the hand goes. */
import { describe, expect, it } from 'vitest';
import { beside, passed } from '../../src/game/stock/along';
import type { SimEvent } from '../../src/sim/types';
import { before, lookInto, PEAS, place, put, rowOf, slotOf, startStocking } from './shelf';

/** Four places in a row that people have taken from. */
async function untidy(pulled = 14) {
  const lab = await startStocking();
  const row = rowOf(lab, 2);
  for (const id of row) put(lab, id, PEAS, 20, pulled);
  const all = () => row.map((id) => slotOf(lab, id).slot.pulled);
  const faced = () => lab.events.filter((event): event is Extract<SimEvent, { type: 'slot.faced' }> => event.type === 'slot.faced').map(({ slot }) => slot);
  return { lab, row, all, faced };
}

describe('facing up', () => {
  it('tidies the place one points at in the picture of the press, and those the aim passes in their order', async () => {
    const { lab, row, all, faced } = await untidy();
    before(lab, row[0] as string);
    lab.down('MouseLeft');
    lab.frame();
    expect(faced()).toEqual([row[0]]);
    const [from, to] = [place(lab, row[0] as string), place(lab, row[3] as string)];
    for (let i = 1; i <= 24; i++) {
      const share = i / 24;
      lab.lookAt(from.x + (to.x - from.x) * share, from.y + 0.12, from.z);
      lab.frame();
    }
    expect(faced()).toEqual(row);
    expect(all()).toEqual([0, 0, 0, 0]);
  });

  it('leaves nothing out when the hand flies along the shelf in one picture', async () => {
    const { lab, row, all } = await untidy();
    before(lab, row[0] as string, 1.1);
    lab.down('MouseLeft');
    lab.frame();
    lookInto(lab, row[3] as string);
    lab.frame();
    expect(all()).toEqual([0, 0, 0, 0]);
  });

  it('may begin where all is tidy, and goes on over gaps', async () => {
    const { lab, row, all, faced } = await untidy();
    put(lab, row[0] as string, PEAS, 20, 0);
    put(lab, row[2] as string, null, 0);
    before(lab, row[0] as string);
    expect(lab.offers.map(({ verb }) => verb)).not.toContain('Face up');
    lab.down('MouseLeft');
    lab.run(0.1);
    for (const id of row.slice(1)) {
      lookInto(lab, id);
      lab.run(0.1);
    }
    lab.up('MouseLeft');
    expect(faced()).toEqual([row[1], row[3]]);
    expect(all()).toEqual([0, 0, 0, 0]);
  });

  it('ends with the button', async () => {
    const { lab, row, all } = await untidy();
    before(lab, row[0] as string);
    lab.tap('MouseLeft');
    lookInto(lab, row[1] as string);
    lab.run(0.3);
    expect(all()).toEqual([0, 14, 14, 14]);
  });

  it('knows where the aim came into a place, and what lies behind a corner it does not touch', async () => {
    const { lab, row } = await untidy();
    const { shop } = lab.state;
    const { slots } = lab.app.ctx.sim.derived;
    const [first, last] = [slots.get(row[0] as string), slots.get(row[3] as string)];
    if (!first || !last) throw new Error('No shelf');
    const middle = ({ front }: typeof first) => ({ x: front.x, y: front.y + 0.1, z: front.z });
    const way = passed(shop, slots, first, middle(first), middle(last));
    expect(way.map(({ place: { id } }) => id)).toEqual(row);
    // All but the first are entered at the edge that looks back to it.
    for (const { place: { w }, x } of way.slice(1)) expect(Math.abs(x)).toBeCloseTo(w / 2, 3);
    expect(way.map(({ after }) => after)).toEqual(way.map(({ after }) => after).toSorted((a, b) => a - b));
    expect(passed(shop, slots, first, middle(first), { ...middle(last), z: middle(last).z + 1 })).toEqual([]);
    expect(beside(first, { x: first.front.x + 9, z: first.front.z })).toBe(first.w / 2);
  });
});
