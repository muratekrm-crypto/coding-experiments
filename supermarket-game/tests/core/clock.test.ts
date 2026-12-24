import { describe, expect, it } from 'vitest';
import { HOUR } from '../../src/shared/calendar';
import { createSim } from '../../src/sim/kernel';
import type { Sim, SimEvent } from '../../src/sim/types';

const ticks = (sim: Sim, count: number) => {
  for (let i = 0; i < count; i++) sim.tick();
};
const types = (events: SimEvent[]) => events.map((event) => event.type);

describe('the clock', () => {
  it('stands still in the morning, however long one takes', () => {
    const sim = createSim({ seed: 1, visitors: 0 });
    ticks(sim, 5000);
    expect(sim.state.clock).toMatchObject({ day: 1, time: 8 * HOUR, phase: 'morning' });
    expect(sim.state.tick).toBe(5000);
    expect(sim.drain()).toEqual([]);
  });

  it('takes 40 seconds per hour and closes by itself at seven', () => {
    const sim = createSim({ seed: 1 });
    expect(sim.do({ type: 'shop.open' })).toEqual({ ok: true });
    ticks(sim, 400);
    expect(sim.state.clock.time).toBe(9 * HOUR);
    ticks(sim, 4000 - 1);
    expect(sim.state.clock.phase).toBe('open');
    sim.tick();
    expect(sim.state.clock).toMatchObject({ phase: 'closing', time: 19 * HOUR });

    const events = sim.drain();
    expect(events.filter((event) => event.type === 'hour.struck').map((event) => event.hour)).toEqual([9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19]);
    expect(events[0]).toEqual({ type: 'phase.changed', tick: 0, from: 'morning', to: 'open' });
    expect(events.at(-1)).toEqual({ type: 'phase.changed', tick: 4400, from: 'open', to: 'closing' });
  });

  it('waits for the last customer before it is evening', () => {
    const sim = createSim({ seed: 1 });
    const placed = sim.do({ type: 'body.place', body: { role: 'shopper', x: 3, z: -2 } });
    sim.do({ type: 'body.place', body: { role: 'staff', x: 6, z: -5 } });
    sim.do({ type: 'shop.open' });
    ticks(sim, 10);
    sim.do({ type: 'shop.close' });
    ticks(sim, 200);
    expect(sim.state.clock.phase).toBe('closing');
    expect(sim.state.clock.time).toBe(8 * HOUR + 210 * 9);
    sim.do({ type: 'body.remove', id: placed.ok ? placed.id : -1 });
    sim.tick();
    expect(sim.state.clock.phase).toBe('evening');
    const { time } = sim.state.clock;
    ticks(sim, 100);
    expect(sim.state.clock.time).toBe(time);
  });

  it('begins the next day when one goes to bed, with short hours on Sunday', () => {
    const sim = createSim({ seed: 1, day: 6 });
    sim.do({ type: 'shop.open' });
    sim.do({ type: 'shop.close' });
    sim.tick();
    sim.drain();
    expect(sim.do({ type: 'day.end' })).toEqual({ ok: true });
    expect(sim.state.clock).toMatchObject({ day: 7, phase: 'morning', time: 9 * HOUR, opens: 9 * HOUR, closes: 13 * HOUR });
    expect(types(sim.drain()).filter((type) => type === 'day.began' || type === 'phase.changed')).toEqual(['day.began', 'phase.changed']);
    sim.do({ type: 'shop.open' });
    ticks(sim, 1600);
    expect(sim.state.clock.phase).toBe('closing');
  });

  it('refuses what does not fit the time of day, and changes nothing', () => {
    const sim = createSim({ seed: 1 });
    const before = structuredClone(sim.state);
    expect(sim.do({ type: 'shop.close' })).toEqual({ ok: false, reason: 'wrong_phase' });
    expect(sim.do({ type: 'day.end' })).toEqual({ ok: false, reason: 'wrong_phase' });
    expect(sim.do({ type: 'clock.pace', pace: 0 })).toEqual({ ok: false, reason: 'bad_value' });
    expect(sim.do({ type: 'clock.pace', pace: NaN })).toEqual({ ok: false, reason: 'bad_value' });
    expect(sim.do({ type: 'clock.set', time: -1 })).toEqual({ ok: false, reason: 'bad_value' });
    expect(sim.do({ type: 'clock.set', day: 1.5 })).toEqual({ ok: false, reason: 'bad_value' });
    expect(sim.state).toEqual(before);
    sim.do({ type: 'shop.open' });
    expect(sim.do({ type: 'shop.open' })).toEqual({ ok: false, reason: 'wrong_phase' });
  });

  it('keeps every hour at any pace', () => {
    for (const pace of [1, 4.5, 7, 60]) {
      const sim = createSim({ seed: 1 });
      sim.do({ type: 'clock.pace', pace });
      sim.do({ type: 'shop.open' });
      while (sim.state.clock.phase === 'open') sim.tick();
      expect(sim.drain().filter((event) => event.type === 'hour.struck')).toHaveLength(11);
      expect(sim.state.clock.time).toBeLessThan(19 * HOUR + pace);
    }
  });

  it('can be set for tests', () => {
    const sim = createSim({ seed: 1 });
    sim.do({ type: 'clock.set', day: 14, time: 17.5 * HOUR });
    expect(sim.state.clock).toMatchObject({ day: 14, time: 17.5 * HOUR, phase: 'morning', closes: 13 * HOUR });
    sim.do({ type: 'clock.set', phase: 'evening' });
    expect(types(sim.drain()).filter((type) => type === 'day.began' || type === 'phase.changed')).toEqual(['day.began', 'phase.changed']);
  });
});
