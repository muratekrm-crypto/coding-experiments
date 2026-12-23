/** The shop behind the title, apart from all that draws, so that tools can play it. */
import { week2 } from '../../data/starts';
import { HOUR } from '../../shared/calendar';
import type { Arrival } from '../../sim/systems/arrivals';
import type { NewGame, Sim } from '../../sim/types';

/** The shop behind the title: Dot's, on a good evening, with people in it. It belongs to nobody and is never saved. */
export const titleGame: NewGame = { seed: 41, shop: week2, day: 12, visitors: 0.4, lines: ['garden_tins', 'cupboard', 'baking', 'soups_and_sauces', 'from_the_sea', 'breakfast', 'bars', 'crunch', 'biscuit_tin'] };
/** Seconds of the clock: the hours that go round and round, those before in which the shop fills, and the hour one sees. */
export const TITLE = { hour: 20.25, from: 16.8 * HOUR, to: 18.6 * HOUR };
const FILLS = 1.2 * HOUR;

/** Everybody who comes in these hours, as they were planned when the sign was turned. */
let evening: Arrival[] = [];

export function prepareTitle(sim: Sim): void {
  sim.do({ type: 'clock.set', time: TITLE.from - FILLS });
  sim.do({ type: 'shop.open' });
  // Nobody of those who would have come since the morning: they would all turn up at once. And nobody with a trolley full
  // of children, who stands in the door for a while: it is the middle of the picture.
  evening = sim.state.arrivals.plan.filter(({ time, kind }) => time >= TITLE.from - FILLS && kind !== 'parent');
  sim.state.arrivals.plan = structuredClone(evening);
  while (sim.state.clock.time < TITLE.from) sim.tick();
}

/** The evening ends for nobody who looks at the title: its people come round again. */
export function goRound(sim: Sim): void {
  if (sim.state.clock.time < TITLE.to) return;
  sim.do({ type: 'clock.set', time: TITLE.from });
  sim.state.arrivals.plan = structuredClone(evening.filter(({ time }) => time >= TITLE.from));
}
