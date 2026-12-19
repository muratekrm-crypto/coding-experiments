import { planRoute, sideOf, simplifyPolyline, turnOf } from '../src/engine/directions';
import { getMall } from '../src/data/registry';

/**
 * Handedness convention (y grows DOWN, screen coordinates):
 * facing east (1,0), north (0,-1) is on your LEFT, south (0,1) on your RIGHT.
 */
describe('sideOf / turnOf handedness (y-down)', () => {
  const east = { x: 1, y: 0 };
  const west = { x: -1, y: 0 };
  const north = { x: 0, y: -1 };
  const south = { x: 0, y: 1 };

  it('facing east: north is left, south is right', () => {
    expect(sideOf(east, north)).toBe('left');
    expect(sideOf(east, south)).toBe('right');
    expect(sideOf(east, east)).toBe('ahead');
    expect(sideOf(east, west)).toBe('behind');
  });

  it('facing south: east is left, west is right', () => {
    expect(sideOf(south, east)).toBe('left');
    expect(sideOf(south, west)).toBe('right');
  });

  it('turning from east to south is a right turn', () => {
    expect(turnOf(east, south)).toBe('right');
    expect(turnOf(east, north)).toBe('left');
    expect(turnOf(east, east)).toBe('straight');
  });
});

describe('simplifyPolyline', () => {
  it('merges collinear runs and keeps corners', () => {
    const poly = simplifyPolyline([
      { x: 0, y: 0 },
      { x: 5, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 5 },
      { x: 10, y: 10 },
    ]);
    expect(poly).toEqual([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
    ]);
  });

  it('drops duplicate points', () => {
    const poly = simplifyPolyline([
      { x: 0, y: 0 },
      { x: 0, y: 0 },
      { x: 4, y: 0 },
    ]);
    expect(poly).toEqual([
      { x: 0, y: 0 },
      { x: 4, y: 0 },
    ]);
  });
});

describe('planRoute on a generated mall', () => {
  const mall = getMall('cevahir')!;

  it('plans a same-floor route with depart and arrive steps', () => {
    const ground = mall.stores.filter((s) => s.floor === 0);
    const from = ground[0];
    const to = ground[ground.length - 1];
    const plan = planRoute(mall, from.id, to.id)!;

    expect(plan).not.toBeNull();
    expect(plan.steps[0].kind).toBe('depart');
    expect(plan.steps[0].text).toContain(from.name);
    expect(plan.steps[plan.steps.length - 1].kind).toBe('arrive');
    expect(plan.steps[plan.steps.length - 1].text).toContain(to.name);
    expect(plan.floors).toEqual([0]);
    expect(plan.connectorRides).toBe(0);
    expect(plan.walkDistance).toBeGreaterThan(0);
    expect(plan.etaMinutes).toBeGreaterThanOrEqual(1);
  });

  it('plans a multi-floor route with a connector step', () => {
    const lowest = mall.floors[0].level;
    const highest = mall.floors[mall.floors.length - 1].level;
    const from = mall.stores.find((s) => s.floor === lowest)!;
    const to = mall.stores.find((s) => s.floor === highest)!;
    const plan = planRoute(mall, from.id, to.id)!;

    expect(plan.floors[0]).toBe(lowest);
    expect(plan.floors[plan.floors.length - 1]).toBe(highest);
    const connectors = plan.steps.filter((s) => s.kind === 'connector');
    expect(connectors.length).toBeGreaterThanOrEqual(1);
    expect(connectors.every((s) => s.up)).toBe(true);
    // Every announced floor transition must land on a real floor.
    for (const c of connectors) {
      expect(mall.floors.some((f) => f.level === c.toFloor)).toBe(true);
    }
    // Route polylines exist for both endpoint floors.
    const segFloors = plan.segments.map((s) => s.floor);
    expect(segFloors).toContain(lowest);
    expect(segFloors).toContain(highest);
  });

  it('describes nearby stores without a hike', () => {
    // Pick the closest same-floor pair anywhere in the mall.
    let best: { a: (typeof mall.stores)[0]; b: (typeof mall.stores)[0]; d: number } | null = null;
    for (const a of mall.stores) {
      for (const b of mall.stores) {
        if (a.id === b.id || a.floor !== b.floor) continue;
        const d = Math.hypot(a.entrance.x - b.entrance.x, a.entrance.y - b.entrance.y);
        if (!best || d < best.d) best = { a, b, d };
      }
    }
    const plan = planRoute(mall, best!.a.id, best!.b.id)!;

    expect(plan.walkDistance).toBeLessThan(40);
    expect(plan.connectorRides).toBe(0);
    expect(plan.steps[plan.steps.length - 1].kind).toBe('arrive');
  });

  it('returns null for identical or unknown stores', () => {
    const s = mall.stores[0];
    expect(planRoute(mall, s.id, s.id)).toBeNull();
    expect(planRoute(mall, s.id, 'nope')).toBeNull();
  });

  it('is deterministic for the same query', () => {
    const from = mall.stores[3];
    const to = mall.stores[mall.stores.length - 1];
    const p1 = planRoute(mall, from.id, to.id)!;
    const p2 = planRoute(mall, from.id, to.id)!;
    expect(p1.steps.map((s) => s.text)).toEqual(p2.steps.map((s) => s.text));
    expect(p1.walkDistance).toBe(p2.walkDistance);
  });
});
