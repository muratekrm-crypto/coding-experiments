/** The judge behind tools/ears.mjs: it has to find the three mistakes it was made for, and nothing in a clean day. */
import { expect, it } from 'vitest';
import { judgeDay, writeDay } from '../../tools/lib/ears.mjs';

const sound = (id, take, time, more = {}) => ({ id, take, time, delay: 0, db: -10, why: 'tick', not: 'blocked', ...more });
const row = (tick, { events = [], sounds = [] }) => ({ tick, hour: 9, day: 1, phase: 'open', inside: 1, player: [0, 0], events, sounds });
const rules = { reasons: { 'bill.paid': 'a line on the day sheet' }, takesOf: () => 4 };
const near = { source: { id: 4, far: 0.3, moved: 0.1 } };

it('a day in which every sound has somebody who made it is in order', () => {
  const { silent, nobody, twice, table } = judgeDay([
    row(1, { events: [{ type: 'carton.taken', by: 0 }, { type: 'bill.paid', by: 0 }], sounds: [sound('carton_take', 0, 0.1, { why: 'carton.taken' })] }),
    row(2, { sounds: [sound('tread_boot_wood', 1, 0.2, near), sound('tread_boot_wood', 2, 0.2, { ...near, delay: 0.3 })] }),
    row(3, { sounds: [sound('tread_boot_wood', 3, 0.3, near)] }),
  ], rules);
  expect([silent.size, nobody.size, twice]).toEqual([0, 0, []]);
  expect(table.get('carton.taken')).toMatchObject({ count: 1, heard: 1 });
});

it('finds what we do in silence, what nobody did, and what is heard twice', () => {
  const rows = [
    row(1, { events: [{ type: 'carton.taken', by: 0 }], sounds: [sound('carton_take', 0, 0.1, { why: 'carton.taken', not: 'too soon' })] }),
    row(2, { sounds: [sound('coat', 0, 0.2, { source: { id: 4, far: 3, moved: 0 } }), sound('tread_boot_wood', 1, 0.2, { source: { id: 4, far: 0.1, moved: 0 } })] }),
    // Asked for later, heard earlier: between the two others.
    row(3, { sounds: [sound('heed', 2, 0.3), sound('heed', 2, 0.3, { delay: 0.5 }), sound('heed', 1, 0.4)] }),
    row(9, { sounds: [sound('heed', 2, 0.9)] }),
  ];
  const { silent, nobody, twice } = judgeDay(rows, rules);
  expect([...silent.keys()]).toEqual(['carton.taken']);
  expect([...nobody.keys()]).toEqual(['coat (tick), 3 m from anybody', 'tread_boot_wood of somebody who stands']);
  expect(twice).toEqual(['heed 2 at tick 9']);
  expect(writeDay(rows)).toContain('(too soon) carton_take');
});
