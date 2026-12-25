/** What Dot says on the first days, and when she is silent. */
import { expect, it } from 'vitest';
import { notes } from '../../src/data/text/dot.slice';
import { whatIsNext, type Seen } from '../../src/game/day/guide';
import { must } from '../sim/shop-helpers';
import { join, openShop, PEAS, shopFor } from '../sim/till-helpers';

const seen: Seen = { hasEmptied: true, hasServed: false, sheet: 'none', till: null, knowsGlasses: false, hasJustLooked: false, knowsClipboard: false, hasPost: false };

it('shows the counter for as long as the first customer waits at it alone', () => {
  const { sim, till } = openShop();
  sim.state.clock.day = 1;
  const next = (more: Partial<Seen> = {}) => whatIsNext(sim.state, { ...seen, ...more }, () => null);
  const alone = { thing: { piece: till.id }, note: 'serve' };
  expect(next().note).toBeNull();
  join(sim, shopFor(sim, [PEAS]));
  expect(next()).toEqual(alone);
  must(sim, { type: 'till.enter', till: till.id });
  expect(next().note).toBeNull();
  must(sim, { type: 'till.leave' });
  expect(next()).toEqual(alone);
  // Whoever has done it once knows the way.
  expect(next({ hasServed: true }).note).toBeNull();
  sim.state.clock.day = 2;
  expect(next().note).toBeNull();
});

it('says it in twelve words at most', () => {
  for (const note of Object.values(notes)) expect(note.split(' ').length, note).toBeLessThanOrEqual(12);
});
