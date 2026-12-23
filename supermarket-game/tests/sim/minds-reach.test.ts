/** An arm goes out to what is in front of somebody who stands: not behind their back, and not in passing. */
import { expect, it } from 'vitest';
import { headingTo, turnBetween } from '../../src/shared/heading';
import { nextMove } from '../../src/sim/till/clerk';
import { standAt } from '../../src/sim/state/tills';
import { startPreset } from '../../src/test/presets';

/** Plays a morning with a good clerk at the till, and looks at every hand at the moment it goes out. */
function watchHands(seed: number) {
  const sim = startPreset('week2', { seed });
  const { state } = sim;
  sim.do({ type: 'shop.open' });
  const [till] = Object.values(state.tills);
  const post = standAt(state.shop.furniture[till!.id]!, 'operator');
  sim.do({ type: 'player.pose', x: post.x, z: post.z, heading: 0, pitch: 0, crouched: false });
  sim.do({ type: 'till.enter', till: till!.id });
  const begun = new Map<number, number>();
  const seen = { hands: 0, behind: 0, inPassing: 0 };
  let ready = 0;
  for (let t = 0; t < 3000; t++) {
    const move = state.tick >= ready && nextMove(state, till!);
    if (move) {
      sim.do(move);
      ready = state.tick + 11;
    }
    sim.tick();
    for (const { id, doing } of Object.values(state.shoppers)) {
      const body = state.bodies[id];
      const gesture = body?.gesture;
      if (!gesture?.target || begun.get(id) === gesture.start) continue;
      if (!['reach', 'put'].includes(gesture.kind) || !['reaches', 'weighs', 'returns'].includes(doing)) continue;
      begun.set(id, gesture.start);
      seen.hands++;
      if (Math.abs(turnBetween(body!.heading, headingTo(body!, gesture.target))) > 1.2) seen.behind++;
      if (body!.speed > 0.4) seen.inPassing++;
    }
  }
  return seen;
}

it('people stop and turn to a shelf before they reach', () => {
  const mornings = [1, 2].map(watchHands);
  const sum = (key: 'hands' | 'behind' | 'inPassing') => mornings.reduce((all, seen) => all + seen[key], 0);
  expect(sum('hands')).toBeGreaterThan(150);
  // Somebody has just stepped aside for others, or finds no room to turn with a pram.
  expect(sum('behind')).toBeLessThan(sum('hands') * 0.03);
  expect(sum('inPassing')).toBeLessThan(sum('hands') * 0.03);
}, 60_000);
