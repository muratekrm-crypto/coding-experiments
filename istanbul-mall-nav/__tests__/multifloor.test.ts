import { buildMall } from '../src/data/mallBuilder';
import type { MallConfig } from '../src/data/malls.config';
import type { ResearchedMall } from '../src/data/researchTypes';
import { planRoute } from '../src/engine/directions';

/**
 * Multi-floor stores: one unit per level sharing a groupId; routing uses
 * the nearest unit, so walking to a two-storey Boyner from Kat 1 must not
 * ride a connector down to its Zemin unit.
 */
const CONFIG: MallConfig = {
  id: 'test-multi',
  name: 'Test Multi',
  district: 'Test',
  side: 'european',
  size: 'M',
  levels: [0, 1],
  archetype: 'racetrack',
  blurb: 'test',
};

const RESEARCH: ResearchedMall = {
  id: 'test-multi',
  name: 'Test Multi',
  storeCountClaimed: null,
  floors: null,
  shapeNotes: '',
  sources: [],
  confidence: 'high',
  stores: [
    { name: 'Boyner', floor: 0, floors: [0, 1], floorVerified: true, category: 'department', anchor: true },
    { name: 'Solo Kat1', floor: 1, floorVerified: true, category: 'fashion' },
    { name: 'Solo Zemin', floor: 0, floorVerified: true, category: 'cafe' },
    ...Array.from({ length: 20 }, (_, i) => ({
      name: `Filler ${i}`,
      floor: null,
      category: 'fashion' as const,
    })),
  ],
};

describe('multi-floor stores', () => {
  const mall = buildMall(CONFIG, RESEARCH);

  it('expands into one unit per floor sharing a group', () => {
    const units = mall.stores.filter((s) => s.name === 'Boyner');
    expect(units).toHaveLength(2);
    expect(new Set(units.map((u) => u.floor))).toEqual(new Set([0, 1]));
    expect(units[0].groupId).toBeDefined();
    expect(units[0].groupId).toBe(units[1].groupId);
    expect(units.every((u) => u.floorVerified)).toBe(true);
  });

  it('routes to the nearest unit — no connector ride from the same floor', () => {
    const from = mall.stores.find((s) => s.name === 'Solo Kat1')!;
    const boyner = mall.stores.find((s) => s.name === 'Boyner')!;
    const plan = planRoute(mall, from.id, boyner.id)!;
    expect(plan).not.toBeNull();
    expect(plan.connectorRides).toBe(0);
    expect(plan.to.name).toBe('Boyner');
    expect(plan.to.floor).toBe(1);
  });

  it('routes from the nearest unit when the multi-floor store is the origin', () => {
    const boyner = mall.stores.find((s) => s.name === 'Boyner' && s.floor === 0)!;
    const to = mall.stores.find((s) => s.name === 'Solo Kat1')!;
    const plan = planRoute(mall, boyner.id, to.id)!;
    // Nearest Boyner unit to a Kat 1 destination is the Kat 1 unit.
    expect(plan.connectorRides).toBe(0);
    expect(plan.from.floor).toBe(1);
  });

  it('refuses a route between two units of the same store', () => {
    const units = mall.stores.filter((s) => s.name === 'Boyner');
    expect(planRoute(mall, units[0].id, units[1].id)).toBeNull();
  });
});
