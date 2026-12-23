import { expect, test } from 'vitest';
import { stageLooks } from '../../tools/bots/looks';
import type { WorldState } from '../../src/sim/types'

const { views, hours, strips } = stageLooks();
const stateOf = ({ state }: { state: string }) => JSON.parse(state) as WorldState;
const peopleIn = (name: string) => {
  const view = views.find((one) => one.name === name);
  return view ? Object.keys(stateOf(view).shoppers).length : -1;
};

test('the set has eight views, five hours of the first one, and three strips', () => {
  expect(views.map(({ hour }) => hour)).toEqual([9, 10.5, 10, 10, 10, 18.5, 7.5, 21]);
  expect(hours.map(({ hour }) => hour)).toEqual([7, 9, 13, 17, 21]);
  expect(strips).toHaveLength(3);
});

test('who has to be there is there', () => {
  expect(peopleIn('2-aisle')).toBe(3);
  expect(peopleIn('7-morning')).toBe(0);
  const till = views.find(({ name }) => name === '5-till') as (typeof views)[number];
  expect(Object.values(stateOf(till).tills)[0]?.belt.length).toBeGreaterThanOrEqual(4);
});

test('nobody shops behind a sign that says closed', () => {
  for (const view of [...views, ...hours]) {
    const { clock, shoppers } = stateOf(view);
    if (Object.keys(shoppers).length > 0) expect([clock.phase, clock.closes > clock.time], view.name).toEqual(['open', true]);
  }
});
