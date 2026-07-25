import { MALL_CONFIGS } from '../src/data/malls.config';
import { generateMall } from '../src/data/mallGenerator';
import { buildGraph } from '../src/engine/graph';
import { planRoute } from '../src/engine/directions';

/**
 * Guarantees behind "works for every mall and every store pair":
 * for each of the malls we generate, the nav graph must be a single
 * connected component containing every store door — which makes any
 * store-to-store query routable — and the layout must be self-consistent.
 */
describe.each(MALL_CONFIGS.map((c) => [c.id, c] as const))('%s', (_id, config) => {
  const mall = generateMall(config);
  const graph = buildGraph(mall);

  it('has unique node, edge-endpoint and store ids', () => {
    expect(new Set(mall.nodes.map((n) => n.id)).size).toBe(mall.nodes.length);
    expect(new Set(mall.stores.map((s) => s.id)).size).toBe(mall.stores.length);
    for (const e of mall.edges) {
      expect(graph.nodes.has(e.a)).toBe(true);
      expect(graph.nodes.has(e.b)).toBe(true);
    }
  });

  it('never repeats a brand inside the mall', () => {
    const names = mall.stores.map((s) => s.name);
    const dupes = names.filter((n, i) => names.indexOf(n) !== i);
    expect(dupes).toEqual([]);
  });

  it('has a door node for every store', () => {
    for (const s of mall.stores) {
      expect(graph.storeNode.has(s.id)).toBe(true);
    }
  });

  it('is one connected component: every store reaches every other', () => {
    // BFS from the first store door; reaching all nodes proves any-to-any.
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

  it('links every adjacent floor pair with an escalator and an elevator', () => {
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

  it('keeps stores inside the floor plate and doors on store edges', () => {
    for (const s of mall.stores) {
      const floor = mall.floors.find((f) => f.level === s.floor)!;
      expect(floor).toBeDefined();
      expect(s.rect.x).toBeGreaterThanOrEqual(0);
      expect(s.rect.y).toBeGreaterThanOrEqual(0);
      expect(s.rect.x + s.rect.w).toBeLessThanOrEqual(floor.width);
      expect(s.rect.y + s.rect.h).toBeLessThanOrEqual(floor.height);
      // Door sits on the top or bottom edge of the footprint.
      const onEdge =
        Math.abs(s.entrance.y - s.rect.y) < 0.01 ||
        Math.abs(s.entrance.y - (s.rect.y + s.rect.h)) < 0.01;
      expect(onEdge).toBe(true);
      expect(s.entrance.x).toBeGreaterThanOrEqual(s.rect.x);
      expect(s.entrance.x).toBeLessThanOrEqual(s.rect.x + s.rect.w);
    }
  });

  it('does not overlap stores with each other or with atrium voids', () => {
    const byFloor = new Map<number, typeof mall.stores>();
    for (const s of mall.stores) {
      byFloor.set(s.floor, [...(byFloor.get(s.floor) ?? []), s]);
    }
    for (const [level, stores] of byFloor) {
      const floor = mall.floors.find((f) => f.level === level)!;
      for (let i = 0; i < stores.length; i++) {
        for (let j = i + 1; j < stores.length; j++) {
          expect(rectsOverlap(stores[i].rect, stores[j].rect)).toBe(false);
        }
        for (const v of floor.voids) {
          expect(rectsOverlap(stores[i].rect, v)).toBe(false);
        }
      }
    }
  });

  it('carries a sensible amount of stores', () => {
    expect(mall.stores.length).toBeGreaterThan(25);
    expect(mall.stores.some((s) => s.anchor)).toBe(true);
  });

  it('generates deterministically', () => {
    const again = generateMall(config);
    expect(again.stores.map((s) => `${s.id}:${s.name}:${s.floor}`)).toEqual(
      mall.stores.map((s) => `${s.id}:${s.name}:${s.floor}`),
    );
    expect(again.edges.length).toBe(mall.edges.length);
  });

  it('plans an actual route between the two farthest floors', () => {
    const low = mall.stores.find((s) => s.floor === mall.floors[0].level)!;
    const high = mall.stores.find((s) => s.floor === mall.floors[mall.floors.length - 1].level)!;
    const plan = planRoute(mall, low.id, high.id);
    expect(plan).not.toBeNull();
    expect(plan!.steps.length).toBeGreaterThanOrEqual(2);
    expect(plan!.steps[0].kind).toBe('depart');
    expect(plan!.steps[plan!.steps.length - 1].kind).toBe('arrive');
  });
});

function rectsOverlap(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}
