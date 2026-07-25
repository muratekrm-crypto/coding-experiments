import { MALL_CONFIGS } from '../src/data/malls.config';
import { buildMall } from '../src/data/mallBuilder';
import { RESEARCH } from '../src/data/research';
import { buildGraph } from '../src/engine/graph';
import { planRoute } from '../src/engine/directions';
import type { Point } from '../src/engine/types';

/**
 * Guarantees behind "works for every mall and every store pair":
 * for each researched mall the nav graph must be a single connected
 * component containing every store door — which makes any store-to-store
 * query routable — and the layout must be self-consistent across all
 * four archetypes (racetrack, linear, arc, triangle).
 */
describe.each(MALL_CONFIGS.map((c) => [c.id, c] as const))('%s', (_id, config) => {
  const mall = buildMall(config, RESEARCH[config.id] ?? null);
  const graph = buildGraph(mall);

  it('has unique node, edge-endpoint and store ids', () => {
    expect(new Set(mall.nodes.map((n) => n.id)).size).toBe(mall.nodes.length);
    expect(new Set(mall.stores.map((s) => s.id)).size).toBe(mall.stores.length);
    for (const e of mall.edges) {
      expect(graph.nodes.has(e.a)).toBe(true);
      expect(graph.nodes.has(e.b)).toBe(true);
    }
  });

  it('never repeats a store name inside the mall (multi-floor units share a group)', () => {
    const byName = new Map<string, typeof mall.stores>();
    for (const s of mall.stores) {
      const key = s.name.toLocaleLowerCase('tr');
      byName.set(key, [...(byName.get(key) ?? []), s]);
    }
    for (const [, entries] of byName) {
      if (entries.length === 1) continue;
      // Duplicates are legal only as units of one multi-floor group,
      // one per distinct floor.
      const gid = entries[0].groupId;
      expect(gid).toBeDefined();
      expect(entries.every((e) => e.groupId === gid)).toBe(true);
      expect(new Set(entries.map((e) => e.floor)).size).toBe(entries.length);
    }
  });

  it('keeps every researched store in the built mall', () => {
    const research = RESEARCH[config.id];
    if (!research) return;
    const built = new Set(mall.stores.map((s) => s.name.toLocaleLowerCase('tr')));
    const seen = new Set<string>();
    for (const rs of research.stores) {
      const key = rs.name.trim().toLocaleLowerCase('tr');
      if (!key || seen.has(key)) continue;
      seen.add(key);
      expect(built.has(key)).toBe(true);
    }
    // Everything researched is marked verified.
    expect(mall.stores.every((s) => s.verified)).toBe(true);
  });

  it('has a door node for every store', () => {
    for (const s of mall.stores) {
      expect(graph.storeNode.has(s.id)).toBe(true);
    }
  });

  it('is one connected component: every store reaches every other', () => {
    const start = graph.storeNode.get(mall.stores[0].id)!;
    const seen = new Set<string>([start]);
    const queue = [start];
    while (queue.length) {
      const u = queue.pop()!;
      for (const e of graph.adj.get(u) ?? []) {
        if (!seen.has(e.to)) {
          seen.add(e.to);
          queue.push(e.to);
        }
      }
    }
    expect(seen.size).toBe(mall.nodes.length);
  });

  it('links every adjacent floor pair with escalators, an elevator and stairs', () => {
    const levels = mall.floors.map((f) => f.level).sort((a, b) => a - b);
    for (let i = 0; i < levels.length - 1; i++) {
      const between = (kind: string) =>
        mall.edges.filter((e) => {
          if (e.kind !== kind) return false;
          const fa = graph.nodes.get(e.a)!.floor;
          const fb = graph.nodes.get(e.b)!.floor;
          return Math.min(fa, fb) === levels[i] && Math.max(fa, fb) === levels[i + 1];
        });
      expect(between('escalator').length).toBeGreaterThanOrEqual(2);
      expect(between('elevator').length).toBeGreaterThanOrEqual(1);
      expect(between('stairs').length).toBeGreaterThanOrEqual(1);
    }
  });

  it('keeps store footprints inside the floor plate with doors on the corridor edge', () => {
    for (const s of mall.stores) {
      const floor = mall.floors.find((f) => f.level === s.floor)!;
      expect(floor).toBeDefined();
      expect(s.poly).toHaveLength(4);
      for (const p of s.poly) {
        expect(p.x).toBeGreaterThanOrEqual(-0.5);
        expect(p.y).toBeGreaterThanOrEqual(-0.5);
        expect(p.x).toBeLessThanOrEqual(floor.width + 0.5);
        expect(p.y).toBeLessThanOrEqual(floor.height + 0.5);
      }
      // The door sits at the midpoint of the corridor-side polygon edge.
      const mid = {
        x: (s.poly[0].x + s.poly[1].x) / 2,
        y: (s.poly[0].y + s.poly[1].y) / 2,
      };
      expect(dist(mid, s.entrance)).toBeLessThan(0.1);
      // facing is a unit normal.
      expect(Math.hypot(s.facing.x, s.facing.y)).toBeCloseTo(1, 3);
    }
  });

  it('never double-books a slot', () => {
    const byFloor = new Map<number, typeof mall.stores>();
    for (const s of mall.stores) {
      byFloor.set(s.floor, [...(byFloor.get(s.floor) ?? []), s]);
    }
    for (const [, stores] of byFloor) {
      for (let i = 0; i < stores.length; i++) {
        for (let j = i + 1; j < stores.length; j++) {
          // Two distinct stores may touch but never share a door.
          expect(dist(stores[i].entrance, stores[j].entrance)).toBeGreaterThan(1);
          // Centroids of unit slots can't practically collide.
          expect(dist(centroid(stores[i].poly), centroid(stores[j].poly))).toBeGreaterThan(4);
        }
      }
    }
  });

  it('carries a sensible amount of stores', () => {
    expect(mall.stores.length).toBeGreaterThan(12);
    expect(mall.stores.some((s) => s.anchor)).toBe(true);
  });

  it('respects researched floor pins where the level exists', () => {
    const research = RESEARCH[config.id];
    if (!research) return;
    const levels = new Set(mall.floors.map((f) => f.level));
    for (const rs of research.stores) {
      if (rs.floor === null || !levels.has(rs.floor)) continue;
      const built = mall.stores.find(
        (s) => s.name.toLocaleLowerCase('tr') === rs.name.trim().toLocaleLowerCase('tr'),
      );
      if (built) expect(built.floor).toBe(rs.floor);
    }
  });

  it('builds deterministically', () => {
    const again = buildMall(config, RESEARCH[config.id] ?? null);
    expect(again.stores.map((s) => `${s.id}:${s.name}:${s.floor}`)).toEqual(
      mall.stores.map((s) => `${s.id}:${s.name}:${s.floor}`),
    );
    expect(again.edges.length).toBe(mall.edges.length);
  });

  it('plans an actual route between the two farthest floors', () => {
    const low = mall.stores.find((s) => s.floor === mall.floors[0].level)!;
    const high = mall.stores.find((s) => s.floor === mall.floors[mall.floors.length - 1].level)!;
    expect(low).toBeDefined();
    expect(high).toBeDefined();
    const plan = planRoute(mall, low.id, high.id);
    expect(plan).not.toBeNull();
    expect(plan!.steps[0].kind).toBe('depart');
    expect(plan!.steps[plan!.steps.length - 1].kind).toBe('arrive');
  });
});

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const centroid = (poly: Point[]): Point => ({
  x: poly.reduce((s, p) => s + p.x, 0) / poly.length,
  y: poly.reduce((s, p) => s + p.y, 0) / poly.length,
});
