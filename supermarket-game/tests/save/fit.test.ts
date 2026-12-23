/** Old shops in a build whose content has changed. The change is made in the save, because the tables are those of today. */
import { describe, expect, it } from 'vitest';
import { slotPacking } from '../../src/data/fitting';
import { products } from '../../src/data/index';
import { hashState, loadSim } from '../../src/sim/kernel';
import { frontOf, slotId } from '../../src/sim/state/shop';
import type { Sim, WorldState } from '../../src/sim/types';
import { fit } from '../../src/save/fit';
import { retired } from '../../src/save/retired';
import { audit } from '../../src/test/audit';
import { presets, startPreset, type PresetName } from '../../src/test/presets';

const PEAS = 'vob_garden_peas';
const none = { products: {}, furniture: {}, others: {} };

const copy = (state: WorldState): WorldState => JSON.parse(JSON.stringify(state));
/** The same shop from a build in which this had another id. */
const renamed = (state: WorldState, id: string, old: string): WorldState => JSON.parse(JSON.stringify(state).replaceAll(`"${id}"`, `"${old}"`));

/** Peas everywhere: on shelves, in cartons, in hands, on paper, in the books, on shopping lists and in people's minds. */
function busyShop(): Sim {
  const sim = startPreset('week2', { bot: true, visitors: 0 });
  const does = (command: Parameters<Sim['do']>[0]) => {
    const result = sim.do(command);
    if (!result.ok) throw new Error(`${JSON.stringify(command)}: ${result.reason}`);
  };
  const [slot = ''] = Object.values(sim.state.shop.furniture).flatMap(({ id, slots }) =>
    slots.flatMap((level, l) => level.flatMap(({ product, count }, i) => (product === PEAS && count > 3 ? [slotId(id, l, i)] : []))),
  );
  does({ type: 'order.write', product: PEAS, cartons: 3 });
  does({ type: 'order.write', product: 'bramble_end_honey', cartons: 1 });
  does({ type: 'order.send' });
  does({ type: 'order.write', product: PEAS, cartons: 1 });
  does({ type: 'order.express', product: PEAS });
  does({ type: 'shop.open' });
  const by = 700;
  sim.state.nextId = by;
  const [piece = 0, level = 0, index = 0] = slot.split(':').map(Number);
  const { x, z } = frontOf(sim.state.shop.furniture[piece]!, level, index);
  does({ type: 'body.place', body: { role: 'staff', x, z, hands: { left: { kind: 'basket', goods: [] }, right: null } } });
  does({ type: 'slot.take', slot, count: 2, into: 'basket', by });
  does({ type: 'slot.take', slot, count: 1, into: 'hand' });
  does({ type: 'goods.discard', what: 'all' });
  does({ type: 'slot.take', slot, count: 1, into: 'hand' });
  const { group } = products.get(PEAS);
  for (const luck of [1, 2, 3, 4]) does({ type: 'shopper.send', kind: 'parent', luck, needs: [{ group, product: PEAS, units: 2 }, { group: 'spreads', units: 1 }] });
  for (let i = 0; i < 600; i++) sim.tick();
  expect(audit(sim)).toEqual([]);
  expect(Object.values(sim.state.shoppers).filter(({ aim, seen }) => aim?.product === PEAS || PEAS in seen).length).toBeGreaterThan(0);
  return sim;
}

/** Two more days without an error, and everything adds up. */
function livesOn(state: WorldState): void {
  const sim = loadSim(state);
  expect(audit(sim)).toEqual([]);
  for (let i = 0; i < 10_000; i++) {
    if (sim.state.clock.phase === 'evening') sim.do({ type: 'day.end' });
    if (sim.state.clock.phase === 'morning') sim.do({ type: 'shop.open' });
    sim.tick();
  }
  expect(sim.state.clock.day).toBeGreaterThan(13);
  expect(audit(sim)).toEqual([]);
}

describe('an old shop', () => {
  it.each(Object.keys(presets) as PresetName[])('is not touched if it fits: %s', (name) => {
    const { state } = startPreset(name);
    const before = hashState(state);
    expect(fit(state)).toBeNull();
    expect(hashState(state)).toBe(before);
  });

  it('gets the successor of goods that are gone', () => {
    const { state } = busyShop();
    const old = renamed(state, PEAS, 'vob_marrowfat_peas');
    expect(fit(old, { ...none, products: { vob_marrowfat_peas: 'vob_split_peas', vob_split_peas: PEAS } })).toBeNull();
    expect(hashState(old)).toBe(hashState(state));
    livesOn(old);
  });

  it('adds up the counts if the successor was in the shop already', () => {
    const { state } = busyShop();
    const honey = 'bramble_end_honey';
    const before = [state.stats.ever[PEAS], state.stats.ever[honey]].map((row) => row!.arrived);
    // Both come in the same kind of slot here, whatever fits of it.
    const returned = fit(state, { ...none, products: { [honey]: PEAS } });
    expect(state.stats.ever[honey]).toBeUndefined();
    expect(state.stats.ever[PEAS]!.arrived).toBe(before[0]! + before[1]! - (returned?.units ?? 0));
    expect(state.prices.market[PEAS]!.cost).toBeLessThan(100);
    livesOn(state);
  });

  it('sends back goods without a successor, and is paid for them', () => {
    const { state } = busyShop();
    const cost = state.prices.market[PEAS]!.cost;
    const { arrived, sold, lost } = state.stats.ever[PEAS]!;
    const underway = state.orders.underway.flatMap(({ lines }) => lines).filter(({ product }) => product === PEAS);
    const old = renamed(state, PEAS, 'vob_marrowfat_peas');
    const { cash } = old.money;
    const returned = fit(old, { ...none, products: { vob_marrowfat_peas: null } });
    const there = arrived - sold - lost;
    expect(underway.length).toBeGreaterThan(0);
    expect(returned).toEqual({
      pieces: 0,
      units: there + underway.reduce((sum, { units }) => sum + units, 0),
      cents: there * cost + underway.reduce((sum, line) => sum + line.cost, 0),
    });
    expect(old.money.cash).toBe(cash + returned!.cents);
    expect(old.orders.form).toEqual({});
    expect(old.player.hands).toEqual({ left: null, right: null });
    expect(Object.values(old.shoppers).map(({ needs }) => needs.map(({ group }) => group))).toEqual(Array.from({ length: 4 }, () => ['spreads']));
    expect(Object.keys(old.prices.market)).toHaveLength(products.all.length - 1);
    livesOn(old);
  });

  it('gets another piece in place of one that is gone, and what does not fit goes back', () => {
    const { state } = startPreset('full_shop', { visitors: 0 });
    const old = renamed(state, 'wall_shelf', 'plank_shelf');
    expect(fit(old, { ...none, furniture: { plank_shelf: 'wall_shelf' } })).toBeNull();
    expect(hashState(old)).toBe(hashState(state));
    // Racks become shelves: their cartons go out to the pavement, or back.
    const racks = renamed(state, 'storage_rack', 'steel_rack');
    fit(racks, { ...none, furniture: { steel_rack: 'wall_shelf' } });
    livesOn(racks);
  });

  it('stands without a piece that nobody knows', () => {
    const { state } = startPreset('full_shop', { visitors: 0 });
    const old = renamed(state, 'low_aisle_shelf', 'plank_shelf');
    const pieces = Object.values(state.shop.furniture).filter(({ kind }) => kind === 'low_aisle_shelf').length;
    const returned = fit(old);
    expect(returned).toMatchObject({ pieces });
    expect(returned!.units).toBeGreaterThan(1000);
    livesOn(old);
  });

  it('survives lower boards, fewer slots, smaller cartons and other colours', () => {
    const { state } = startPreset('full_shop', { visitors: 0 });
    // As if everything had held more before.
    let added = 0;
    const more = (product: string, count: number) => ((state.stats.ever[product]!.arrived += count), (added += count), count);
    for (const piece of Object.values(state.shop.furniture)) {
      piece.colours = ['mauve' as never];
      piece.slots.forEach((level, l) => {
        for (const slot of level) {
          if (!slot.product) continue;
          slot.pulled += 2;
          slot.count += more(slot.product, Math.max(0, slotPacking(piece.kind, l, slot.product).capacity - slot.count) + 3);
        }
        if (level[0]?.product) level.push({ ...level[0], batches: [], count: more(level[0].product, 5) });
      });
    }
    for (const carton of Object.values(state.shop.cartons)) carton.count += more(carton.product, 4);
    const returned = fit(state);
    expect(returned!.units).toBeGreaterThan(added / 4);
    livesOn(state);
  });

  it('gets dates for goods that go off now, and loses those that do no longer matter', () => {
    const { state } = busyShop();
    const before = hashState(state);
    const [carton] = Object.values(state.shop.cartons);
    Object.assign(carton!, { batches: [{ count: carton!.count, best: 3, sticker: null }] });
    fit(state);
    expect(hashState(state)).toBe(before);

    const product = products.get(PEAS) as { keeps: number | null };
    product.keeps = 6;
    try {
      expect(fit(state)).toBeNull();
      livesOn(state);
    } finally {
      product.keeps = null;
    }
  });

  it('keeps what nobody knows', () => {
    const state = copy(startPreset('day1').state) as WorldState & Record<string, unknown>;
    state['pigeons'] = { cared_for: 3 };
    Object.assign(state.player, { hat: 'bowler' });
    fit(state);
    const sim = loadSim(state);
    sim.tick();
    expect(sim.state).toMatchObject({ pigeons: { cared_for: 3 }, player: { hat: 'bowler' } });
  });
});

describe('the list of what is gone', () => {
  it('names nothing that is still there, and ends with something that is', () => {
    const { products: goods } = retired;
    for (const [id, successor] of Object.entries(goods)) {
      expect(products.has(id), id).toBe(false);
      if (successor !== null) expect(products.has(successor) || successor in goods, `${id} → ${successor}`).toBe(true);
    }
  });
});
