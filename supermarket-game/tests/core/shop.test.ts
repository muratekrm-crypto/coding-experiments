import { describe, expect, it } from 'vitest';
import { cartonPacking, slotPacking } from '../../src/data/fitting';
import { furniture, packages, products } from '../../src/data/index';
import type { ShopStart, StartPiece } from '../../src/data/types';
import { contains, footprint, isInside } from '../../src/shared/grid';
import { stableStringify } from '../../src/shared/hash';
import { takenPlaces, type Place } from '../../src/shared/packing';
import { createSim } from '../../src/sim/kernel';
import { progressOf } from '../../src/sim/state/people';
import { cartonsInRacks, findSlot, frontOf, placeInRack, slotId, unitAt } from '../../src/sim/state/shop';
import { canReach } from '../../src/sim/systems/player';
import type { Sim } from '../../src/sim/types';
import { presets, startPreset, type PresetName } from '../../src/test/presets';

const names = Object.keys(presets) as PresetName[];

describe.each(names)('the situation %s', (name) => {
  const { state } = startPreset(name);
  const pieces = Object.values(state.shop.furniture);

  it('is plain data with a number for everything', () => {
    expect(() => stableStringify(state)).not.toThrow();
    const numbers = [...pieces, ...Object.values(state.shop.cartons)].map(({ id }) => id);
    expect(new Set(numbers).size).toBe(numbers.length);
    expect(Math.max(...numbers)).toBeLessThan(state.nextId);
  });

  it('has every unit inside its piece of furniture, standing on a board', () => {
    let units = 0;
    for (const piece of pieces) {
      const spec = furniture.get(piece.kind);
      const area = footprint(spec, piece);
      piece.slots.forEach((slots, level) => {
        slots.forEach(({ product, count, pulled }, index) => {
          if (!product) return;
          const front = frontOf(piece, level, index);
          const packing = slotPacking(piece.kind, level, product);
          const { h } = packages.get(products.get(product).package);
          for (const i of takenPlaces(packing, pulled, count)) {
            const { x, y, z } = unitAt(front, packing.places[i] as Place);
            expect(contains(area, { x: [x, x], z: [z, z] })).toBe(true);
            expect(y).toBeGreaterThanOrEqual(front.y);
            expect(y + h).toBeLessThan(front.y + spec.levels![level]!.h);
            units++;
          }
        });
      });
    }
    expect(units).toBeGreaterThan(30);
  });

  it('has every carton of a rack inside the rack', () => {
    const inRacks = cartonsInRacks(state.shop);
    expect(inRacks.size).toBeGreaterThan(0);
    for (const carton of inRacks.values()) {
      if (carton.at.where !== 'rack') throw new Error('is not in a rack');
      const rack = state.shop.furniture[carton.at.piece]!;
      const spot = placeInRack(rack, carton.at.level, carton.at.index);
      const { w, d, h } = cartonPacking(carton.product);
      expect(contains(footprint(furniture.get(rack.kind), rack), footprint({ w, d }, spot))).toBe(true);
      expect(h).toBeLessThan(furniture.get(rack.kind).levels![carton.at.level]!.h);
    }
  });
});

describe('slots', () => {
  const { shop } = startPreset('slice').state;
  const lowShelf = Object.values(shop.furniture).find(({ kind }) => kind === 'low_aisle_shelf')!;

  it('are found by name', () => {
    expect(findSlot(shop, slotId(lowShelf.id, 1, 0))).toMatchObject({ level: 1, index: 0, slot: { product: 'osk_sweetcorn', count: 36 } });
    for (const name of ['', '999:0:0', `${lowShelf.id}:9:0`, `${lowShelf.id}:0:2`, `${lowShelf.id}`, 'shelf:0:0']) expect(findSlot(shop, name)).toBeNull();
  });

  it('are counted from the left for whoever stands in front of them', () => {
    // It stands at x 2, z −1.5 and is turned once: its front looks to +x, its back to −x.
    const [left, right] = [frontOf(lowShelf, 0, 0), frontOf(lowShelf, 0, 1)];
    expect(left).toMatchObject({ rot: 1, y: 0.14 });
    expect([left.x, left.z, right.z].map((n) => n.toFixed(3))).toEqual(['2.485', '-1.265', '-1.735']);
    const behind = frontOf(lowShelf, 3, 0);
    expect([behind.rot, behind.x.toFixed(3), behind.z.toFixed(3)]).toEqual([3, '1.515', '-1.735']);
  });
});

describe('a new shop', () => {
  const { shop: day1 } = presets.day1.game;
  const open = (changes: Partial<ShopStart>) => createSim({ seed: 1, shop: { ...day1, furniture: [], cartons: [], ...changes } });

  it('has the usual colours, or those that were chosen', () => {
    const lamp = { kind: 'pendant_lamp', x: 1, z: -1 } as const;
    const { state } = open({ furniture: [lamp, { ...lamp, colours: ['teal'] }] });
    expect(Object.values(state.shop.furniture).map(({ colours }) => colours)).toEqual([['tomato'], ['teal']]);
  });

  it('has walls, open where two of its rooms meet', () => {
    const tailor = { use: 'sales', floor: 'old_boards', wall: 'paint_oat' } as const;
    const isWalled = ({ derived }: Sim) => derived.walls.some((block) => block.y[0] === 0 && isInside(block, { x: 8.25, z: -3 }));
    expect(isWalled(open({}))).toBe(true);
    expect(isWalled(open({ rooms: { ...day1.rooms, tailor } }))).toBe(false);
  });

  it('does not begin with goods that have no place', () => {
    const shelf = (goods: StartPiece['goods']) => () => open({ furniture: [{ kind: 'wall_shelf', x: 1.5, z: -5.75, goods }] });
    expect(shelf({ '0:0': ['osk_garden_peas', 38, 2] })).not.toThrow();
    expect(shelf({ '0:0': ['osk_garden_peas', 38, 3] })).toThrow('38 osk_garden_peas do not fit into slot 0:0 of wall_shelf');
    expect(shelf({ '0:2': ['osk_garden_peas', 1] })).toThrow('do not fit into slot 0:2');
    expect(() => open({ cartons: [{ product: 'osk_garden_peas', rack: 0, level: 0, index: 0 }] })).toThrow('a rack that does not exist');
  });
});

describe('the player', () => {
  const shelf = { x: 6.5, y: 1.3, z: -3 };

  it('reaches what is near, from where they said they are', () => {
    const { state, ...sim } = createSim({ seed: 1 });
    expect(canReach(state, undefined, shelf)).toBe(true);
    expect(sim.do({ type: 'player.pose', x: 6.5, z: 1, heading: 0, pitch: 0, crouched: true })).toEqual({ ok: true });
    expect(canReach(state, undefined, shelf)).toBe(false);
    expect(sim.do({ type: 'player.pose', x: NaN, z: 1, heading: 0, pitch: 0, crouched: true })).toEqual({ ok: false, reason: 'bad_value' });
    expect(state.player).toMatchObject({ x: 6.5, z: 1, crouched: true });
  });

  it('needs no legs when a script plays', () => {
    expect(canReach(createSim({ seed: 1, bot: true }).state, undefined, { x: 0, y: 0, z: -9 })).toBe(true);
  });
});

describe('bodies', () => {
  it('are placed, changed and removed', () => {
    const { state, ...sim } = createSim({ seed: 1 });
    const placed = sim.do({ type: 'body.place', body: { role: 'staff', person: 'pip', x: 6, z: -5 } });
    const id = placed.ok ? placed.id : -1;
    expect(state.bodies[id]).toMatchObject({ id, role: 'staff', person: 'pip', gesture: null, hands: { left: null, right: null } });
    sim.do({ type: 'body.place', body: { id, gesture: { kind: 'wave', start: 10, duration: 20, target: null } } });
    expect(state.bodies[id]).toMatchObject({ person: 'pip', gesture: { kind: 'wave' } });
    expect(canReach(state, id, { x: 6, y: 1, z: -6 })).toBe(true);
    expect(canReach(state, id, { x: 1, y: 1, z: -6 })).toBe(false);

    expect(sim.do({ type: 'body.remove', id })).toEqual({ ok: true });
    expect(sim.do({ type: 'body.remove', id })).toEqual({ ok: false, reason: 'bad_value' });
    expect(sim.do({ type: 'body.place', body: { id, x: 1 } })).toEqual({ ok: false, reason: 'bad_value' });
    expect(canReach(state, id, { x: 6, y: 1, z: -6 })).toBe(false);
  });

  it('are as far with a gesture as time has passed', () => {
    const wave = { kind: 'wave', start: 10, duration: 20, target: null } as const;
    expect([0, 10, 15, 20.5, 30, 99].map((tick) => progressOf(wave, tick))).toEqual([0, 0, 0.25, 0.525, 1, 1]);
    expect(progressOf({ ...wave, duration: null }, 99)).toBe(0);
  });
});
