/** The day sheet of a good evening, for the example pages: long names, three changes, and something missing. */
import type { ScreenView } from '../screens/stack';
import { DaySheet } from '../screens/daysheet';
import type { Sheet } from '../screens/daysheet.lines';

const SHEET: Sheet = {
  day: 9,
  weekday: 'Tuesday',
  profit: 4_310,
  remark: 'Nobody bends for tea. I said so for forty-one years.',
  remarks: [],
  lines: [
    { kind: 'head', shop: 'D. Quill · Provisions' },
    { kind: 'entry', name: 'Tuesday, Spring 9', value: '19:04' },
    { kind: 'rule', weight: 'line' },
    { kind: 'entry', name: 'In the till this morning', value: 'ƒ124.60' },
    { kind: 'entry', name: 'Sales', value: 'ƒ98.40' },
    { kind: 'entry', name: 'New goods', value: '−ƒ48.20' },
    { kind: 'entry', name: 'Light and power', value: '−ƒ3.10' },
    { kind: 'entry', name: 'In the till tonight', value: 'ƒ171.70', strong: true },
    { kind: 'entry', name: 'Profit', value: 'ƒ43.10' },
    { kind: 'rule', weight: 'hair' },
    { kind: 'count', of: [{ name: 'People', value: 24 }, { name: 'Bought', value: 19 }, { name: 'Found all', value: 17 }] },
    { kind: 'say', text: 'Looked in vain for' },
    { kind: 'miss', goods: 'tinned fish (3)', why: 'among other goods' },
    { kind: 'miss', goods: 'sweets (2)', why: 'too high' },
    { kind: 'miss', goods: 'eggs (2)', why: 'not stocked' },
    { kind: 'miss', goods: 'jam (1)', why: 'too dark' },
    { kind: 'rule', weight: 'double' },
    { kind: 'title', text: 'Small Changes' },
    { kind: 'change', name: 'Breakfast Tea', how: 'to eye level', looks: { before: 3, now: 19 }, sold: { before: 1, now: 6 }, outcome: 'Six times the looks, and it sells.', pair: null },
    { kind: 'change', name: 'Butter Biscuits', how: 'to another shelf, next to the tea', looks: { before: 5, now: 14 }, sold: { before: 2, now: 7 }, outcome: '4 took both.', pair: 'tea + biscuits' },
    { kind: 'change', name: 'Chopped Tomatoes and 3 more', how: 'has more light', looks: { before: 11, now: 12 }, sold: { before: 4, now: 4 }, outcome: 'It made no difference.', pair: null },
    { kind: 'rule', weight: 'hair' },
    { kind: 'entry', name: 'Only looked at', value: 'Wine Vinegar, 9 looks' },
    { kind: 'entry', name: 'Darkest corner', value: 'by the Plum Jam' },
    { kind: 'rule', weight: 'double' },
    { kind: 'title', text: 'Ahead' },
    { kind: 'ahead', when: 'Tomorrow', what: 'New: Bars' },
    { kind: 'ahead', when: 'Thursday', what: 'New: Crunch' },
    { kind: 'ahead', when: 'Sunday', what: 'Rent ƒ60.00', note: 'As things go, the till will do.' },
  ],
};

export function DaySheetSample({ close, sheet = SHEET }: ScreenView & { sheet?: Sheet | undefined }) {
  return <DaySheet sheet={sheet} onOrder={close} close={close} />;
}
