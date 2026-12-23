/** Where one fits through, and whether a shop can be walked. */
import { describe, expect, it } from 'vitest';
import { furniture, rooms } from '../../src/data/index';
import type { FurnitureKind } from '../../src/data/types';
import { isInside, type Turn } from '../../src/shared/grid';
import { createRng, int, pick } from '../../src/shared/rng';
import { canGetTo, placeFor, walkingTime } from '../../src/sim/nav/ask';
import { roomAt } from '../../src/sim/nav/floor';
import type { Sim } from '../../src/sim/types';
import { startPreset } from '../../src/test/presets';
import { aisle, put, shopWith } from './nav-helpers';
import { cartonOf, must } from './shop-helpers';

const adult = { radius: 0.28, role: 'shopper' } as const;
const wheels = { radius: 0.5, role: 'shopper' } as const;
const STREET = { x: 6.5, z: 1.2 };
/** In the middle of the aisles below. */
const inAisle = (width: number) => ({ to: 'point', x: 1 + width / 2, z: -3 }) as const;

/** Everything on sale in this shop that somebody cannot stand in front of. */
function outOfReach(sim: Sim): string[] {
  return Object.values(sim.state.shop.furniture).flatMap(({ id, kind, x, z }) => {
    const { levels, points } = furniture.get(kind);
    const room = rooms.all.find((candidate) => isInside(candidate, { x, z }));
    const isStore = room !== undefined && sim.state.shop.rooms[room.id]?.use === 'storage';
    const walker = isStore ? ({ radius: 0.28, role: 'staff' } as const) : adult;
    const sides = [...new Set((levels ?? []).map(({ side }) => side))].filter((side) => !placeFor(sim, walker, STREET, { to: 'side', piece: id, side }));
    const missing = Object.keys(points ?? {}).filter((point) => !placeFor(sim, { ...walker, role: 'staff' }, STREET, { to: 'stand', piece: id, point }));
    return [...sides, ...missing].map((what) => `${kind} ${id} at ${x}, ${z}: ${what}`);
  });
}

describe('the width of a way', () => {
  it('has to be more than half a metre on foot, and a metre with wheels', () => {
    for (const [width, walks, rolls] of [[0.5, false, false], [1, true, true], [1.5, true, true]] as const) {
      const sim = shopWith(aisle(width));
      expect([width, placeFor(sim, adult, STREET, inAisle(width)) !== null, placeFor(sim, wheels, STREET, inAisle(width)) !== null]).toEqual([width, walks, rolls]);
    }
  });

  it('closes the gap between counter and wall to everybody', () => {
    const sim = startPreset('slice');
    for (const role of ['shopper', 'staff'] as const) {
      const id = put(sim, 7.7, -2.9, { role, radius: 0.24, pace: 1 });
      // Two and a half metres if one could walk straight on.
      expect(walkingTime(sim, id, { to: 'point', x: 7.7, z: -5.1 })).toBeGreaterThan(6);
      sim.do({ type: 'body.remove', id });
    }
    // The way behind the counter leads round its other end, and is open to staff.
    expect(placeFor(sim, { radius: 0.28, role: 'staff' }, STREET, { to: 'stand', piece: 1, point: 'operator' })).not.toBeNull();
  });

  it('shrinks where a carton stands, and people walk round it', () => {
    const sim = shopWith(aisle(1), [{ product: 'vob_garden_peas', x: 1.25, z: -3 }]);
    const beyond = { to: 'point', x: 1.5, z: -4 } as const;
    const [onFoot, pram] = [put(sim, 1.5, -1.8), put(sim, 1.5, -1, { radius: 0.5 })];
    const { grid } = sim.derived.walkFloor;
    expect(roomAt(sim.derived.walkFloor, 1.25, -3)).toBeLessThan(0.05);
    expect(walkingTime(sim, pram, beyond)).toBeGreaterThan(walkingTime(sim, onFoot, beyond) + 2);

    sim.do({ type: 'body.remove', id: onFoot });
    const { id } = cartonOf(sim, 'vob_garden_peas');
    sim.do({ type: 'player.pose', x: 1.6, z: -2.6, heading: 0, pitch: 0, crouched: false });
    expect(sim.do({ type: 'carton.take', carton: id })).toMatchObject({ ok: true });
    // Carrying a carton away does not measure the whole shop again.
    expect(sim.derived.walkFloor.grid).toBe(grid);
    expect(roomAt(sim.derived.walkFloor, 1.25, -3)).toBeCloseTo(0.25);
  });
});

describe('ways', () => {
  it('lead into the store for staff only', () => {
    const sim = startPreset('slice');
    const rack = Object.values(sim.state.shop.furniture).find(({ kind }) => kind === 'storage_rack')!.id;
    const [shopper, staff] = [put(sim, 5, -1.5), put(sim, 4, -1.5, { role: 'staff' })];
    expect([shopper, staff].map((id) => canGetTo(sim, id, { to: 'side', piece: rack }))).toEqual([false, true]);
    expect(canGetTo(sim, 999, { to: 'side', piece: rack })).toBe(false);
  });

  it('are open to customers as soon as a storage room becomes part of the shop', () => {
    const sim = startPreset('full_shop', { bot: true });
    const { x, z } = rooms.get('workroom');
    const goal = { to: 'point', x: (x[0] + x[1]) / 2, z: (z[0] + z[1]) / 2 } as const;
    const id = put(sim, STREET.x, STREET.z);
    const isOpen = () => canGetTo(sim, id, goal);
    const use = (as: 'sales' | 'storage') => must(sim, { type: 'room.use', room: 'workroom', use: as });
    expect(isOpen()).toBe(true);
    use('storage');
    expect(isOpen()).toBe(false);
    use('sales');
    expect(isOpen()).toBe(true);
  });

  it('take about as long as they are said to', () => {
    const sim = startPreset('slice');
    const id = put(sim, 6.5, 1.2, { pace: 1.25 });
    // Seven metres of floor and a corner.
    const seconds = walkingTime(sim, id, { to: 'slot', slot: '4:0:0' });
    expect(seconds).toBeGreaterThan(5);
    expect(seconds).toBeLessThan(9);
    expect(walkingTime(sim, id, { to: 'slot', slot: '4:0:0' }, { x: 2.5, z: -4.9 })).toBeLessThan(1);
    expect(walkingTime(sim, id, { to: 'slot', slot: '99:0:0' })).toBe(Infinity);
  });

  it('lead to everything in the presets', () => {
    for (const name of ['day1', 'slice', 'week2', 'full_shop']) expect([name, outOfReach(startPreset(name))]).toEqual([name, []]);
  });

  it('lead to everything that may be placed', () => {
    const kinds: FurnitureKind[] = ['low_aisle_shelf', 'wall_shelf', 'aisle_end', 'basket_stack', 'storage_rack'];
    let placed = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const rng = createRng(seed, 'layout');
      const sim = shopWith();
      sim.do({ type: 'player.pose', x: 6.5, z: 2.5, heading: 0, pitch: 0, crouched: false });
      for (let i = 0; i < 120; i++) {
        const where = { x: int(rng, 0, 32) / 4, z: -int(rng, 0, 40) / 4, rot: int(rng, 0, 3) as Turn };
        if (sim.do({ type: 'furniture.buy', kind: pick(rng, kinds), ...where }).ok) placed++;
      }
      expect([seed, outOfReach(sim)]).toEqual([seed, []]);
    }
    expect(placed).toBeGreaterThan(80);
  });
});
