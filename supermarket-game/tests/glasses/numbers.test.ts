/** What the glasses say is what has happened: the numbers of ten slots after a whole day, the reasons, and the lamps along the shelves. */
import { describe, expect, it } from 'vitest';
import { slipOn } from '../../src/game/glasses/report';
import { lampsFor, MOST_LAMPS } from '../../src/game/glasses/levels';
import { createTrails, MARK, THREAD } from '../../src/render/overlay/trail';
import { slotAt, type SlotPlace } from '../../src/sim/state/displays';
import type { Sim, SimEvent } from '../../src/sim/types';
import { startPreset } from '../../src/test/presets';
import { describeOnce, SIM } from '../lib/once.mjs';
import { playDay } from '../sim/minds-lab';
import { must } from '../sim/shop-helpers';

/** Counts for itself what the events of the day say about each slot. */
function count(sim: Sim) {
  const seen: Record<string, { taken: number; sold: number }> = {};
  const row = (slot: string) => (seen[slot] ??= { taken: 0, sold: 0 });
  const isShopper = (by: number) => sim.state.bodies[by]?.role === 'shopper';
  playDay(sim, 'clerk', (events: SimEvent[]) => {
    for (const event of events) {
      if (event.type === 'slot.taken' && isShopper(event.by)) row(event.slot).taken += event.count;
      if (event.type === 'goods.sold') for (const { slot } of event.units) if (slot) row(slot).sold++;
    }
  });
  return seen;
}

/** Slots whose goods stand nowhere beside them: their slip is about them alone. */
function alone({ state, derived }: Sim): string[] {
  const productOf = (id: string | null) => {
    const place = id === null ? undefined : derived.slots.get(id);
    return place ? slotAt(state.shop, place)?.product : null;
  };
  return [...derived.slots.values()].filter(({ id, left, right }) => productOf(id) && productOf(left) !== productOf(id) && productOf(right) !== productOf(id)).map(({ id }) => id);
}

describe('the ticket', () => {
  const sim = startPreset('week2', { seed: 5 });
  const counted = count(sim);

  it('shows for ten slots and more what the simulation has counted, also in the evening', () => {
    const slots = sim.state.stats.days.at(-1)?.slots ?? {};
    const ids = alone(sim).toSorted((a, b) => (slots[b]?.looks ?? 0) - (slots[a]?.looks ?? 0));
    const some = [...ids.slice(0, 8), ...ids.slice(-6)];
    expect(some.length).toBeGreaterThan(10);
    for (const id of some) {
      const slip = slipOn(sim, id);
      expect(slip?.today, id).toEqual({ seen: slots[id]?.looks ?? 0, taken: slots[id]?.taken ?? 0, sold: slots[id]?.sold ?? 0 });
      expect({ taken: slip?.today.taken, sold: slip?.today.sold }, id).toEqual(counted[id] ?? { taken: 0, sold: 0 });
    }
    expect(some.some((id) => (slipOn(sim, id)?.today.sold ?? 0) > 0)).toBe(true);
  });

  it('has an answer for every dark slot: three words, five words, and what to do', () => {
    const slips = [...sim.derived.slots.keys()].flatMap((id) => slipOn(sim, id) ?? []);
    const words = (text: string | null) => (text === null ? 0 : text.split(' ').length);
    for (const { title, why, remedy, isWell, today } of slips) {
      expect(words(title), title).toBeLessThanOrEqual(title === 'Too early to say' ? 4 : 3);
      expect(words(why), why ?? '').toBeLessThanOrEqual(5);
      expect(words(remedy), remedy ?? '').toBeLessThanOrEqual(6);
      if (isWell) expect([why, remedy]).toEqual([null, null]);
      if (today.seen === 0) expect(title).toMatch(/^(Nobody looked|Sold out)$/);
    }
    const dark = slips.filter(({ today, title }) => today.seen === 0 && title !== 'Sold out');
    // Enough of them to say something: how many there are is up to the people of that day, and 6 to 22 in thirty days tried.
    expect(dark.length).toBeGreaterThan(4);
    expect(dark.filter(({ why, remedy }) => why && remedy).length / dark.length).toBeGreaterThan(0.95);
    expect(new Set(dark.map(({ why }) => why)).size).toBeGreaterThan(2);
  });

  it('is empty where nothing stands', () => {
    const free = [...sim.derived.slots.values()].find((place) => !slotAt(sim.state.shop, place)?.product);
    expect(free && slipOn(sim, free.id)).toBeNull();
  });

  it('knows the day before, as long as somebody can still say which slot it was', () => {
    const ids = alone(sim);
    const before = new Map(ids.map((id) => [id, slipOn(sim, id)?.today]));
    must(sim, { type: 'day.end' });
    // Until somebody comes in, the last day is the one to talk about.
    for (const id of ids) expect(slipOn(sim, id), id).toMatchObject({ isToday: false, today: before.get(id) });
    let checked = 0;
    playDay(sim, 'clerk', () => {
      if (checked > 0 || sim.state.stats.today.visitors < 3) return;
      for (const id of ids) {
        const slip = slipOn(sim, id);
        if (!slip) continue;
        expect(slip, id).toMatchObject({ isToday: true, yesterday: before.get(id) });
        checked++;
      }
    });
    expect(checked).toBeGreaterThan(10);
    // In the evening the slots of the day before are gone. Only what stood nowhere else can still be told.
    const known = ids.filter((id) => slipOn(sim, id)?.yesterday);
    for (const id of known) expect(slipOn(sim, id)?.yesterday, id).toEqual(before.get(id));
    expect(known.length).toBeLessThan(ids.length);
  });
});

describeOnce('its advice', [...SIM, 'src/game/glasses', 'tests/sim', 'tests/glasses/numbers.test.ts'], () => {
  /** What stands in both slots changes places. */
  function swap({ state, derived }: Sim, one: string, other: string): void {
    const at = (id: string) => slotAt(state.shop, derived.slots.get(id) as SlotPlace) as object;
    const [a, b] = [at(one), at(other)];
    const kept = { ...a };
    Object.assign(a, b);
    Object.assign(b, kept);
  }

  it('is worth following: on the board it names, the same people look at the same goods more often', () => {
    const before = startPreset('week2', { seed: 5 });
    playDay(before, 'clerk');
    const used = new Set<string>();
    const moves: { from: string; to: string }[] = [];
    for (const id of alone(before)) {
      const better = slipOn(before, id)?.better;
      if (!better || used.has(id) || used.has(better)) continue;
      used.add(id).add(better);
      moves.push({ from: id, to: better });
    }
    expect(moves.length).toBeGreaterThan(7);
    const after = startPreset('week2', { seed: 5 });
    for (const { from, to } of moves) swap(after, from, to);
    playDay(after, 'clerk');
    const looks = (sim: Sim, ids: string[]) => ids.reduce((sum, id) => sum + (sim.state.stats.days.at(-1)?.slots[id]?.looks ?? 0), 0);
    expect(looks(after, moves.map(({ to }) => to))).toBeGreaterThan(1.3 * looks(before, moves.map(({ from }) => from)));
  }, 30_000);
});

describe('footlights', () => {
  it('none for nobody, one for the first look, all of them for the most looked at', () => {
    expect(lampsFor(0, 40)).toBe(0);
    expect(lampsFor(1, 40)).toBe(1);
    expect(lampsFor(40, 40)).toBe(MOST_LAMPS);
  });

  it('never fewer for more looks', () => {
    for (const most of [1, 5, 12, 60, 400]) {
      let before = 0;
      for (let looks = 0; looks <= most; looks++) {
        const now = lampsFor(looks, most);
        expect(now).toBeGreaterThanOrEqual(before);
        before = now;
      }
    }
  });

  it('the first look of the morning is no triumph', () => {
    expect(lampsFor(1, 1)).toBeLessThan(MOST_LAMPS);
  });
});

describe('threads', () => {
  it('follow the eyes, stay a few seconds, and forget whoever has left', () => {
    const sim = startPreset('week2', { seed: 9 });
    sim.do({ type: 'shop.open' });
    for (let i = 0; i < 6; i++) sim.do({ type: 'shopper.send', kind: 'pensioner', luck: i * 31 });
    const trails = createTrails();
    let [longest, marks] = [0, 0];
    for (let i = 0; i < 1500; i++) {
      sim.tick();
      for (const event of sim.drain()) if (event.type === 'shopper.noticed') trails.caught(sim, event.id, event.slot, event.isWanted);
      trails.tick(sim);
      const now = sim.state.tick * 0.1;
      marks = Math.max(marks, trails.marks.length);
      for (const { at } of trails.marks) expect(now - at).toBeLessThanOrEqual(MARK + 0.11);
      for (const [id, rests] of trails.rests) {
        expect(sim.state.shoppers[id]).toBeDefined();
        longest = Math.max(longest, rests.length);
        const { gaze } = sim.state.shoppers[id] ?? {};
        if (gaze) expect(rests.at(-1)?.shelf.place.id).toBe(gaze);
        // The last place they have left was left a moment ago.
        for (const { from } of rests.slice(1)) expect(rests.length === 1 || now - from <= THREAD + 0.11 || rests.at(-1)?.from === from).toBe(true);
      }
    }
    expect(longest).toBeGreaterThan(2);
    expect(marks).toBeGreaterThan(0);
  });
});
