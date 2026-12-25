/** The door: who goes in when, who lets whom out, and that the day comes to an end whoever stands in the way. */
import { beforeAll, describe, expect, it } from 'vitest';
import { createSim } from '../../src/sim/kernel';
import { quickestDoor } from '../../src/sim/mind/doors';
import { hasGoods } from '../../src/sim/mind/pay';
import type { SimEvent } from '../../src/sim/types';
import { describeOnce, SIM } from '../lib/once.mjs';
import { BISCUITS, only, openShop, PEAS, playUntil, send, shopOf, TEA, wants, type Piece, type Who } from './minds-helpers';
import { busyShop, startShop } from './minds-lab';
import { must } from './shop-helpers';

/** Forty people within half a minute. */
function rush(pieces: Piece[]) {
  const sim = openShop(shopOf(pieces));
  const events: SimEvent[] = [];
  /** Ticks since each of them wanted out, and the tick at which each of them had to stop before the door. */
  const since: Record<number, number> = {};
  const stopped: Record<number, number> = {};
  const seen = { inside: 0, waiting: 0, waited: 0, leaving: 0, unpaid: 0 };
  for (let tick = 0; tick < 2600; tick++) {
    if (tick % 8 === 0 && tick < 320) send(sim, { kind: (['pensioner', 'commuter', 'parent', 'commuter'] as const)[(tick / 8) % 4]!, luck: tick, needs: wants('tea', 'tinned_vegetables', 'soups') });
    sim.tick();
    for (const event of sim.drain()) {
      events.push(event);
      const body = event.type === 'door.passed' && event.way === 'out' ? sim.state.bodies[event.id] : undefined;
      if (body && hasGoods(body)) seen.unpaid++;
    }
    const shoppers = Object.values(sim.state.shoppers);
    for (const { id, doing } of shoppers) if (doing === 'leaves') seen.leaving = Math.max(seen.leaving, (since[id] = (since[id] ?? 0) + 1) / 10);
    seen.inside = Math.max(seen.inside, Object.values(sim.state.bodies).filter(({ role }) => role === 'shopper').length);
    const waiting = shoppers.filter(({ id, doing }) => doing === 'comes' && sim.state.bodies[id]!.gait === 'stand');
    seen.waiting = Math.max(seen.waiting, waiting.length);
    for (const { id } of waiting) if (Math.hypot(sim.state.bodies[id]!.x - 6.5, sim.state.bodies[id]!.z) < 5) stopped[id] ??= tick;
    for (const { id, doing } of shoppers) if (doing === 'comes') seen.waited = Math.max(seen.waited, (tick - (stopped[id] ?? tick)) / 10);
    if (tick > 320 && shoppers.length === 0) break;
  }
  return { sim, events, seen };
}

describeOnce('the door of a busy shop', [...SIM, 'tests/sim'], () => {
  describe('a packed shop', () => {
    let day: ReturnType<typeof rush>;
    beforeAll(() => {
      day = rush([{ kind: 'wall_shelf', x: 2.5, z: -5.75, goods: { '3:0': [TEA, 12], '3:1': [TEA, 12], '2:0': [PEAS, 12], '2:1': BISCUITS } }]);
    });

    it('keeps people waiting on the pavement: nobody squeezes in as well', () => {
      const { seen } = day;
      expect(seen.inside).toBeGreaterThan(8);
      expect(seen.inside).toBeLessThan(20);
      expect(seen.waiting).toBeGreaterThan(3);
    });

    it('and some of them walk on, which is no visit, but can be read on the day sheet', () => {
      const { sim, events } = day;
      const [entered, left, turnedAway] = [only(events, 'shopper.entered'), only(events, 'shopper.left'), only(events, 'shopper.turnedAway')];
      expect(turnedAway.length).toBeGreaterThan(3);
      expect(entered.length + turnedAway.length).toBe(40);
      expect(left).toHaveLength(entered.length);
      expect(sim.state.looks.today.visits).toMatchObject({ count: entered.length, turnedAway: turnedAway.length });
      expect(sim.state.stats.today.visitors).toBe(entered.length);
      expect(sim.state.shoppers).toEqual({});
    });

    it('whoever wants out gets out: those outside let them through first', () => {
      // From the far end of the shop, past everybody who stands at the only shelf: 8 to 33 s in sixteen such crowds.
      expect(day.seen.leaving).toBeGreaterThan(2);
      expect(day.seen.leaving).toBeLessThan(40);
    });

    it('but nobody stands outside for ever: they get in, or walk on', () => {
      // Before a packed shop people wait 14 s, and need a few more to come up and to step aside: 10 to 17 in sixteen such crowds.
      expect(day.seen.waited).toBeGreaterThan(4);
      expect(day.seen.waited).toBeLessThan(20);
    });
  });

  describe('two crowds at one door', () => {
    // Nothing to buy: everybody who is in wants out again at once, and there the others stand.
    const meet = (kinds: Who['kind'][]) => {
      const sim = openShop(shopOf([]));
      const crowd = () => Array.from({ length: 10 }, (_, i) => send(sim, { kind: kinds[i % kinds.length]!, luck: 10 + i, needs: wants('tea') }));
      crowd();
      let isSecond = false;
      const events = playUntil(sim, (all) => {
        if (!isSecond && only(all, 'shopper.entered').length >= 5) isSecond = crowd().length > 0;
        return isSecond && Object.keys(sim.state.shoppers).length === 0;
      }, 2600);
      const numbers = (type: 'shopper.entered' | 'shopper.left' | 'shopper.turnedAway') => only(events, type).map(({ id }) => id).toSorted((a, b) => a - b);
      return { entered: numbers('shopper.entered'), left: numbers('shopper.left'), turnedAway: numbers('shopper.turnedAway') };
    };

    it.each([
      ['of all kinds', ['parent', 'commuter', 'pensioner', 'parent', 'schoolchild']],
      ['with nothing but prams', ['parent']],
    ] as [string, Who['kind'][]][])('ten who want out and ten who want in, %s, get past each other', (_, kinds) => {
      const { entered, left, turnedAway } = meet(kinds);
      expect(left).toEqual(entered);
      expect(entered.length + turnedAway.length).toBe(20);
      expect(entered.length).toBeGreaterThan(14);
    });
  });

  it('nobody walks out with a full basket to wait on the pavement for a place at a shelf by the front wall', () => {
    const { events, seen } = rush([
      { kind: 'wall_shelf', x: 0.25, z: -1, rot: 1, goods: { '3:0': [TEA, 12], '3:1': [TEA, 12] } },
      { kind: 'wall_shelf', x: 3.5, z: -5.75, goods: { '3:0': [PEAS, 12], '3:1': [PEAS, 12] } },
    ]);
    expect(only(events, 'slot.taken').length).toBeGreaterThan(20);
    expect(seen.unpaid).toBe(0);
  });
});

it('whoever sees a line before the nearest door goes to the other one', () => {
  const sim = startShop(busyShop(), { seed: 1, day: 57 });
  const [me, ...others] = Array.from({ length: 11 }, (_, luck) => sim.state.bodies[send(sim, { kind: 'commuter', luck })]!);
  Object.assign(me!, { x: 3, z: 2 });
  expect(quickestDoor(sim, me!)?.id).toBe('shop_door');
  others.forEach((other, i) => Object.assign(other, { x: 5 - i * 0.1, z: 1.2 }));
  expect(quickestDoor(sim, me!)?.id).toBe('corner_side_door');
});

it.each([
  ['stands where the day began', null],
  ['is right in the way at the only door', { x: 6.5, z: -0.45 }],
])('the day ends even if the player serves nobody and %s', (_, place) => {
  const sim = createSim({ seed: 1 });
  if (place) must(sim, { type: 'player.pose', ...place, heading: 0, pitch: 0, crouched: false });
  must(sim, { type: 'shop.open' });
  // The bell rings at tick 4,400.
  const events: SimEvent[] = [];
  while (sim.state.clock.phase !== 'evening' && sim.state.tick < 7500) {
    sim.tick();
    events.push(...sim.drain());
  }
  expect(sim.state.clock.phase).toBe('evening');
  const [entered, left, turnedAway] = [only(events, 'shopper.entered'), only(events, 'shopper.left'), only(events, 'shopper.turnedAway')];
  // Between 3 and 7 of the 10 get past the player, depending on who comes when.
  expect(entered.length).toBeGreaterThan(2);
  expect(left).toHaveLength(entered.length);
  expect(entered.length + turnedAway.length).toBe(10);
});
