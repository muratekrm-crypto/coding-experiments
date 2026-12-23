/** Rearranging: two presses, two seconds. */
import { describe, expect, it } from 'vitest';
import { carriedBy } from '../../src/sim/systems/cartons';
import { before, lookInto, PEAS, piecesOf, put, rowOf, slotOf, startStocking, TEA } from './shelf';

async function shelf() {
  const lab = await startStocking();
  const row = rowOf(lab, 2);
  for (const id of row) put(lab, id, null, 0);
  const [a, b, c] = row as [string, string, string];
  put(lab, a, TEA, 30, 2);
  put(lab, b, PEAS, 22, 4);
  return { lab, a, b, c, at: (id: string) => ({ ...slotOf(lab, id).slot }), verbs: () => lab.offers.map(({ verb }) => verb) };
}

describe('rearranging', () => {
  it('takes a whole place with one press and sets it out elsewhere with another', async () => {
    const { lab, a, c, at, verbs } = await shelf();
    before(lab, a);
    expect(verbs()).toContain('Take all');
    lab.tap('MouseRight');
    expect(at(a)).toMatchObject({ product: TEA, count: 0 });
    expect(carriedBy(lab.state, 0)).toMatchObject({ kind: 'tray', product: TEA, count: 30 });
    lookInto(lab, c);
    lab.frame();
    expect(verbs()).toContain('Set out');
    lab.tap('MouseLeft');
    expect(at(c)).toMatchObject({ product: TEA, count: 30 });
    expect(carriedBy(lab.state, 0)).toBeNull();
    // The old place is free for anything.
    expect(at(a)).toMatchObject({ product: null, count: 0 });
  });

  it('dropped on another place, both change places', async () => {
    const { lab, a, b, at, verbs } = await shelf();
    before(lab, a);
    lab.tap('MouseRight');
    lookInto(lab, b);
    lab.frame();
    expect(verbs()).toContain('Change places');
    lab.tap('MouseLeft');
    expect(at(a)).toMatchObject({ product: PEAS, count: 22 });
    expect(at(b)).toMatchObject({ product: TEA, count: 30 });
    expect(carriedBy(lab.state, 0)).toBeNull();
  });

  it('what was driven out stays on the tray if its new place is out of reach, and can go on from there', async () => {
    const { lab, a, b, at } = await shelf();
    const far = piecesOf(lab, 'low_aisle_shelf')[0];
    if (!far) throw new Error('No shelf');
    before(lab, a);
    lab.tap('MouseRight');
    const id = `${far.id}:1:0`;
    const was = at(id);
    before(lab, id);
    lab.tap('MouseLeft');
    expect(at(id)).toMatchObject({ product: TEA, count: 30 });
    expect(carriedBy(lab.state, 0)).toMatchObject({ kind: 'tray', product: was.product, count: was.count });
    expect(at(b)).toMatchObject({ product: PEAS, count: 22 });
  });
});
