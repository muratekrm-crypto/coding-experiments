/** A shop from any published build has to open in this one. The saves are made with tests/golden/make.mjs. */
import { describe, expect, it } from 'vitest';
import { loadSim, STATE_VERSION } from '../../src/sim/kernel';
import type { WorldState } from '../../src/sim/types';
import { encode, encodeNow, readHeader } from '../../src/save/codec';
import { factsOf } from '../../src/save/header';
import { lift, migrations, type Migration } from '../../src/save/migrations';
import { audit } from '../../src/test/audit';
import { checkGolden } from './check';
import { playDay, playGoldenShop } from './play';
import { newInShape, shapeOf } from './shape';

const saves = Object.entries(import.meta.glob<string>('./*.save', { query: '?raw', import: 'default', eager: true })).map(
  ([path, text]) => ({ name: path.slice(2), text: text.trim(), from: Number(/^\.\/(\d+)-/.exec(path)?.[1]) }),
);
const golden = playGoldenShop();
const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value));
const headerOf = (state: WorldState) => ({ ...factsOf(state), shop: 'golden', name: 'Golden shop', begun: 1, at: 2, count: 1, why: 'asked' as const, picture: null });

describe('golden saves', () => {
  it.each(saves)('$name opens, has everything a shop has today, and lives through a day', async ({ name, text, from }) => {
    expect(readHeader(text)?.version).toBe(from);
    expect(await checkGolden(name, text, from, golden)).toEqual([]);
  });

  it('there is one for every version that was ever published, and a migration from each', () => {
    const versions = Array.from({ length: STATE_VERSION - 1 }, (_, i) => i + 1);
    expect(Object.keys(migrations).map(Number)).toEqual(versions);
    const missing = versions.filter((version) => !saves.some(({ from }) => from === version));
    expect(missing, 'versions without a golden save').toEqual([]);
  });
});

describe('the golden shop', () => {
  it('is in order, holds a bit of everything, and is the same each time', () => {
    expect(audit(golden)).toEqual([]);
    expect(playGoldenShop().state).toEqual(golden.state);
    const { clock, player, bodies, orders, money } = golden.state;
    expect(clock).toMatchObject({ day: 13, phase: 'open' });
    expect(player.hands.right?.kind).toBe('carton');
    expect(Object.values(bodies)[0]?.hands.left).toMatchObject({ kind: 'basket', goods: [{}, {}] });
    expect([orders.underway.length, money.books.length]).toEqual([1, 1]);
    const [till] = Object.values(golden.state.tills);
    expect(till).toMatchObject({ clerk: {}, divider: expect.any(Number), visits: [{ stage: 'goods' }, { stage: 'goods', rung: [] }] });
    expect(till!.returns.length).toBeGreaterThan(0);
    expect(till!.visits[0]!.rung.length).toBeGreaterThan(1);
    expect(new Set(till!.belt.map(({ customer }) => customer)).size).toBe(2);
    const shoppers = Object.values(golden.state.shoppers);
    expect(shoppers.some(({ aim }) => aim)).toBe(true);
    expect(shoppers.some(({ thought }) => thought)).toBe(true);
    expect([golden.state.arrivals.plan.length, Object.keys(golden.state.looks.places).length].every((many) => many > 0)).toBe(true);
  });

  it('passes its own test', async () => {
    const text = await encode(headerOf(golden.state), JSON.stringify(golden.state));
    expect(await checkGolden('today.save', text, STATE_VERSION, golden)).toEqual([]);
  });
});

describe('a change of the state', () => {
  /** Today's shop with this change, against a save from before it. */
  async function complaints(change: (state: Record<string, never> & WorldState) => void, from = STATE_VERSION) {
    const today = loadSim(copy(golden.state));
    change(today.state as Record<string, never> & WorldState);
    return checkGolden('1-old.save', encodeNow(headerOf(golden.state), JSON.stringify(golden.state)), from, today);
  }

  it('without a migration is found, and one is told what to do', async () => {
    const [first, ...others] = await complaints(({ shop }) => {
      for (const carton of Object.values(shop.cartons)) Object.assign(carton, { since: 3 });
    });
    expect(others).toEqual([]);
    expect(first).toBe(
      `shop.cartons.*<carton>.since is new, and shops like 1-old.save do not have it that way. Raise STATE_VERSION in src/sim/kernel.ts to ${STATE_VERSION + 1} ` +
        `and write migration ${STATE_VERSION} in src/save/migrations.ts, which gives it to them. How: docs/architecture.md, 10.`,
    );
  });

  it.each<[string, (state: WorldState) => void, string]>([
    ['a field of another type', ({ player }) => Object.assign(player, { crouched: 0.5 }), 'player.crouched was a boolean and is a number now'],
    ['a field with another name', ({ clock }) => Object.assign(clock, { speed: 9 }), 'clock.speed is new'],
    ['a list instead of a value', ({ shop }) => Object.assign(shop, { front: ['as_found'] }), 'shop.front was a string and is a list now'],
    ['a field deep in the goods', ({ shop }) => void Object.values(shop.furniture).flatMap(({ slots }) => slots.flat()).forEach((slot) => Object.assign(slot, { dust: 0 })), 'shop.furniture.*.slots[][].dust is new'],
    ['a field on the belt', ({ tills }) => Object.values(tills)[0]!.belt.forEach((thing) => Object.assign(thing, { wet: 0 })), 'tills.*.belt[].wet is new'],
    ['a branch that no system sets up', (state) => Object.assign(state, { pigeons: { fed: 1 } }), 'pigeons is new'],
  ])('is found: %s', async (_, change, what) => {
    const found = await complaints(change);
    expect(found).toHaveLength(1);
    expect(found[0]).toContain(`${what}, and`);
  });

  it('is not suspected where only the shop is another one', () => {
    const other = loadSim(copy(golden.state));
    playDay(other);
    other.do({ type: 'price.rule', department: 'groceries', rule: { percent: 10, rounding: 95 } });
    other.do({ type: 'room.paint', room: 'shop', floor: 'lino' });
    playDay(other);
    // Only those who were at a till have a purse, and they have gone home.
    other.do({ type: 'body.place', body: { purse: [500] } });
    expect(newInShape(shapeOf(golden.state), shapeOf(other.state))).toEqual([]);
    expect(newInShape(shapeOf(other.state), shapeOf(golden.state))).toEqual([]);
  });
});

describe('migrations', () => {
  const steps: Record<number, Migration> = {
    1: (state) => void (state.till = { drawer: state.drawer }),
    2: (state) => void state.till.drawer.push('spare key'),
  };

  it('are taken one after the other, and leave alone what they do not know', () => {
    const old = { version: 1, drawer: ['coins'], note: { from: 'Dot' } };
    expect(lift(old, steps, 3)).toEqual({ version: 3, drawer: ['coins', 'spare key'], till: { drawer: ['coins', 'spare key'] }, note: { from: 'Dot' } });
    expect(lift({ version: 2, till: { drawer: [] } }, steps, 3)).toEqual({ version: 3, till: { drawer: ['spare key'] } });
    expect(lift({ version: 3 }, steps, 3)).toEqual({ version: 3 });
  });

  it('do not go backwards, and do not jump over a gap', () => {
    expect(() => lift({ version: 4 }, steps, 3)).toThrow('version 4, this build knows 3');
    expect(() => lift({ version: 1 }, { 2: steps[2]! }, 3)).toThrow('no migration from version 1 to 2');
  });
});
