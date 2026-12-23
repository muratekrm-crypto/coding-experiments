/** Lines at the till, and doors. */
import { describe, expect, it } from 'vitest';
import { hasArrived, lineOf, standsAt } from '../../src/sim/nav/ask';
import { inHandsOfCustomer } from '../../src/sim/state/tills';
import type { Sim, SimEvent } from '../../src/sim/types';
import { startPreset } from '../../src/test/presets';
import { arrivals, bodyOf, deepest, play, put, send } from './nav-helpers';
import { must } from './shop-helpers';

const TILL = 1;
const queue = { to: 'queue', piece: TILL } as const;
const away = { to: 'away' } as const;

/** People who come one after the other, and wait until all of them stand. */
function lineUp(count: number, radius = 0.28): { sim: Sim; events: SimEvent[]; ids: number[] } {
  const sim = startPreset('slice', { bot: true });
  const ids: number[] = [];
  const events: SimEvent[] = [];
  for (let i = 0; i < count; i++) {
    const id = put(sim, 3.6, -1.2, { radius });
    ids.push(id);
    send(sim, id, queue);
    events.push(...play(sim, 60, (all) => all.some(({ type }) => type === 'queue.joined')));
  }
  events.push(...play(sim, 80, () => lineOf(sim, TILL).length === count && ids.every((id) => bodyOf(sim, id).speed === 0)));
  return { sim, events, ids };
}

const gaps = (sim: Sim) => {
  const line = lineOf(sim, TILL).map((id) => bodyOf(sim, id));
  return line.slice(1).map((body, i) => Math.hypot(body.x - line[i]!.x, body.z - line[i]!.z));
};

describe('a line at the till', () => {
  it('stands in the order in which people came, close but not too close', () => {
    const { sim, events, ids } = lineUp(6);
    expect(lineOf(sim, TILL)).toEqual(ids);
    for (const gap of gaps(sim)) {
      expect(gap).toBeGreaterThan(0.55);
      expect(gap).toBeLessThan(1.05);
    }
    // Only the first two are at the till; the others are told later.
    expect(events.filter(({ type }) => type === 'queue.reached')).toMatchObject([{ id: ids[0], piece: TILL, place: 0 }, { id: ids[1], piece: TILL, place: 1 }]);
    expect([standsAt(sim, TILL, 0), standsAt(sim, TILL, 1)]).toEqual([ids[0], ids[1]]);
    expect(ids.map((id) => hasArrived(sim, id))).toEqual([true, false, false, false, false, false]);
    // The points of the counter are 0.78 m from its middle, at x 6.25 and z −4.
    const [first, second] = [bodyOf(sim, ids[0]!), bodyOf(sim, ids[1]!)];
    expect(Math.hypot(first.x - 6.13, first.z + 3.22)).toBeLessThan(0.1);
    expect(Math.hypot(second.x - 5.35, second.z + 3.22)).toBeLessThan(0.1);
  });

  it('has the counter before the first two, whose goods lie on it, and is in front of it as a whole', () => {
    const { sim, ids } = lineUp(6);
    const headings = ids.map((id) => bodyOf(sim, id).heading);
    for (const heading of headings.slice(0, 2)) expect(Math.abs(Math.cos(heading) + 1)).toBeLessThan(0.01);
    // The others look at the back of whoever is before them.
    expect(Math.abs(Math.cos(headings[2]!) + 1)).toBeGreaterThan(0.1);
    const front = bodyOf(sim, ids[0]!);
    for (const id of ids) expect(bodyOf(sim, id).z).toBeGreaterThan(front.z - 0.35);
  });

  it('lets the next one finish unpacking before they step up', () => {
    const { sim, ids } = lineUp(2);
    const [first, second] = ids as [number, number];
    const goods = (count: number) => ({ kind: 'basket' as const, goods: Array.from({ length: count }, () => ({ product: 'vob_garden_peas', best: null, sticker: null, slot: null })) });
    sim.state.bodies[first]!.hands.left = goods(1);
    sim.state.bodies[second]!.hands.left = goods(6);
    for (const by of ids) must(sim, { type: 'till.join', till: TILL, by });
    play(sim, 60, (all) => all.some((event) => event.type === 'till.laid' && event.customer === second));
    const { x, z } = bodyOf(sim, second);
    send(sim, first, away);
    const left = () => inHandsOfCustomer(sim.state, second).length;
    play(sim, 100, () => left() === 0, () => {
      if (left() > 0) expect(Math.hypot(bodyOf(sim, second).x - x, bodyOf(sim, second).z - z)).toBeLessThan(0.02);
    });
    play(sim, 100, () => standsAt(sim, TILL, 0) === second);
  });

  it('closes up when the first one goes, one after the other', () => {
    const { sim, ids } = lineUp(6);
    const [first, second, third] = ids as [number, number, number];
    send(sim, first, away);
    const starts = new Map<number, number>();
    const note = () => {
      for (const id of ids.slice(1)) if (!starts.has(id) && bodyOf(sim, id).speed > 0.1) starts.set(id, sim.state.tick);
    };
    const events = play(sim, 100, (all) => all.filter(({ type }) => type === 'queue.reached').length === 2, () => {
      note();
      expect(deepest(sim)).toBeLessThan(0.1);
    });
    expect(standsAt(sim, TILL, 0)).toBe(second);
    expect(standsAt(sim, TILL, 1)).toBe(third);
    expect(events.filter(({ type }) => type === 'queue.left')).toMatchObject([{ id: first }]);
    expect(events).toContainEqual(expect.objectContaining({ type: 'walk.arrived', id: second, goal: queue }));
    play(sim, 60, () => ids.slice(1).every((id) => bodyOf(sim, id).speed === 0 && starts.has(id)), note);
    const order = ids.slice(1).map((id) => starts.get(id)!);
    expect(order).toEqual(order.toSorted((a, b) => a - b));
    expect(order.at(-1)! - order[0]!).toBeGreaterThan(4);
  });

  it('closes the gap when somebody in the middle has had enough', () => {
    const { sim, ids } = lineUp(5);
    send(sim, ids[2]!, away);
    play(sim, 100, () => lineOf(sim, TILL).length === 4 && ids.every((id) => id === ids[2] || bodyOf(sim, id).speed === 0) && Math.max(...gaps(sim)) < 1.05);
    expect(lineOf(sim, TILL)).toEqual([ids[0], ids[1], ids[3], ids[4]]);
  });

  it('keeps those at the till within reach of it, with a pram as well', () => {
    const { sim, ids } = lineUp(3, 0.5);
    expect(standsAt(sim, TILL, 0)).toBe(ids[0]);
    const second = bodyOf(sim, ids[1]!);
    // The till is content with this.
    expect(Math.hypot(second.x - 5.35, second.z + 3.22)).toBeLessThan(0.45);
  });

  it.each([0.28, 0.5])('lets whoever has paid get away: radius %d', (radius) => {
    const { sim, ids } = lineUp(4, radius);
    for (const id of ids) {
      send(sim, id, away);
      const from = { x: bodyOf(sim, id).x, z: bodyOf(sim, id).z };
      play(sim, 100, () => Math.hypot(bodyOf(sim, id).x - from.x, bodyOf(sim, id).z - from.z) > 1.5, () => expect(deepest(sim)).toBeLessThan(0.1));
      if (id !== ids.at(-1)) play(sim, 150, () => standsAt(sim, TILL, 0) !== null && standsAt(sim, TILL, 0) !== id);
    }
  });

  it('opens for somebody who has to get through, and closes again', () => {
    const { sim, ids } = lineUp(5);
    const places = ids.map((id) => ({ ...sim.state.bodies[id]! }));
    const middle = { x: (places[3]!.x + places[2]!.x) / 2, z: (places[3]!.z + places[2]!.z) / 2 };
    const along = { x: places[3]!.x - places[2]!.x, z: places[3]!.z - places[2]!.z };
    const far = Math.hypot(along.x, along.z);
    const across = (metres: number) => ({ x: middle.x + (along.z / far) * metres, z: middle.z - (along.x / far) * metres });
    const [from, to] = [across(1.6), across(-1.6)];
    const id = put(sim, from.x, from.z, { heading: Math.atan2(to.x - from.x, to.z - from.z) });
    send(sim, id, { to: 'point', ...to });
    let nearest = 9;
    play(sim, 100, (all) => arrivals(all).includes(id), () => {
      expect(deepest(sim)).toBeLessThan(0.1);
      nearest = Math.min(nearest, Math.hypot(bodyOf(sim, id).x - middle.x, bodyOf(sim, id).z - middle.z));
    });
    expect(nearest).toBeLessThan(0.4);
    play(sim, 60, () => ids.every((one, i) => Math.hypot(bodyOf(sim, one).x - places[i]!.x, bodyOf(sim, one).z - places[i]!.z) < 0.15));
    expect(lineOf(sim, TILL)).toEqual(ids);
  });

  it('takes only as many as it has room for, and says so to the next one', () => {
    const sim = startPreset('slice', { bot: true });
    let refusals = 0;
    for (let i = 0; i < 20 && refusals === 0; i++) {
      const id = put(sim, 6.5, 1.4, { heading: Math.PI });
      send(sim, id, queue);
      const events = play(sim, 150, (all) => all.some(({ type }) => type === 'queue.joined' || type === 'walk.failed'));
      const failed = events.find(({ type }) => type === 'walk.failed');
      if (failed) expect([refusals++, failed]).toMatchObject([0, { id, reason: 'taken' }]);
      if (failed) sim.do({ type: 'body.remove', id });
    }
    expect(refusals).toBe(1);
    expect(lineOf(sim, TILL).length).toBeGreaterThan(7);
    play(sim, 60, () => lineOf(sim, TILL).every((id) => bodyOf(sim, id).speed === 0));
    expect(deepest(sim)).toBeLessThan(0.05);
    expect(Math.min(...gaps(sim))).toBeGreaterThan(0.45);
  });

  it('breaks up when the till has gone', () => {
    const { sim, ids } = lineUp(2);
    delete sim.state.shop.furniture[TILL];
    sim.do({ type: 'furniture.buy', kind: 'pendant_lamp', x: 1.25, z: -1.25, rot: 0 });
    const events = play(sim, 5, (all) => all.filter(({ type }) => type === 'walk.failed').length === 2);
    expect(events.filter(({ type }) => type === 'walk.failed')).toMatchObject(ids.map((id) => ({ id, reason: 'gone' })));
  });
});

describe('the shop door', () => {
  it('lets people out and in without a jam, and closes behind them', () => {
    const sim = startPreset('slice', { bot: true });
    const inside = [0, 1, 2].map((i) => put(sim, 5 + i * 0.7, -1.6));
    const outside = [0, 1, 2].map((i) => put(sim, 5.5 + i * 0.7, 1.7, { heading: Math.PI }));
    for (const id of inside) send(sim, id, { to: 'point', x: 5 + (id % 3) * 0.7, z: 2.6 });
    for (const [i, id] of outside.entries()) send(sim, id, { to: 'point', x: 3.6 + i * 0.7, z: -2 });
    const events = play(sim, 250, (all) => all.filter(({ type }) => type === 'walk.arrived').length === 6, () => {
      expect(deepest(sim)).toBeLessThan(0.1);
    });
    const passed = events.flatMap((event) => (event.type === 'door.passed' ? [[event.id, event.way]] : []));
    expect(passed.toSorted((a, b) => Number(a[0]) - Number(b[0]))).toEqual([...inside.map((id) => [id, 'out']), ...outside.map((id) => [id, 'in'])]);
    expect(events.filter(({ type }) => type === 'door.opened')).toHaveLength(1);
    play(sim, 30, () => Object.keys(sim.state.walking.doors).length === 0);
  });
});
